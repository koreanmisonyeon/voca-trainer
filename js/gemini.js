(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG } = App;

  const DEFAULT_MODEL = 'gemini-flash-latest';

  const PRESET_MODELS = [
    { id: 'gemini-flash-latest', label: 'gemini-flash-latest (최신 자동 · 권장)' },
    { id: 'gemini-flash-lite-latest', label: 'gemini-flash-lite-latest (초고속 경량)' },
    { id: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite (할당량 여유)' },
    { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash (기존 키 호환)' }
  ];

  const EXCLUDED_RE = /(embedding|aqa|imagen|veo|tts|audio|live|robotics|computer-use|image-generation|vision|learnlm|gemma)/i;
  const KEY_ERROR_RE = /(api key|api_key|key not valid|permission|unauthenticated)/i;

  const thinkingStrategyCache = new Map();
  const modelCooldownUntil = new Map();
  let cachedAvailableModels = [];

  const STRATEGY_PAYLOADS = {
    minimal: { thinkingLevel: 'minimal' },
    budget0: { thinkingBudget: 0 },
    low: { thinkingLevel: 'low' },
    none: null
  };

  const getCandidateStrategies = (model) => {
    const low = String(model || '').toLowerCase();
    if (thinkingStrategyCache.has(low)) return [thinkingStrategyCache.get(low)];
    if (/gemini-2\.5/.test(low)) return ['budget0', 'none'];
    if (/gemini-[3-9]|-latest$/.test(low)) return ['minimal', 'budget0', 'low', 'none'];
    return ['none'];
  };

  const scoreModelId = (id) => {
    const low = id.toLowerCase();
    if (low === 'gemini-flash-latest') return 1000;
    if (low === 'gemini-flash-lite-latest') return 980;
    if (low === 'gemini-2.5-flash-lite') return 960;
    let score = 0;
    const verMatch = low.match(/gemini-(\d+(?:\.\d+)?)/);
    if (verMatch) score += parseFloat(verMatch[1]) * 100;
    if (low.includes('flash-lite')) score += 65;
    else if (low.includes('flash')) score += 60;
    else if (low.includes('pro')) score += 20;
    if (low.includes('preview') || low.includes('exp')) score -= 15;
    if (/\d{3}$/.test(low)) score -= 5;
    return score;
  };

  const parseRetrySeconds = (detail) => {
    const txt = String(detail || '');
    const m1 = txt.match(/retry\s+(?:in|after)\s+(\d+(?:\.\d+)?)\s*s/i);
    if (m1) return Math.max(1, Math.ceil(parseFloat(m1[1])));
    const m2 = txt.match(/retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s/i);
    if (m2) return Math.max(1, Math.ceil(parseFloat(m2[1])));
    return null;
  };

  const markModelCooldown = (modelId, retrySec = null) => {
    const low = String(modelId || '').toLowerCase();
    if (!low) return;
    const waitMs = Math.max(15000, Math.min(180000, (retrySec || 60) * 1000));
    modelCooldownUntil.set(low, Date.now() + waitMs);
  };

  const isModelCoolingDown = (modelId) => {
    const low = String(modelId || '').toLowerCase();
    const until = modelCooldownUntil.get(low) || 0;
    if (until <= Date.now()) {
      modelCooldownUntil.delete(low);
      return false;
    }
    return true;
  };

  const cleanJsonText = (txt) => String(txt || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  const extractResponseText = (json) => {
    const parts = json?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts) || !parts.length) return '';
    const answer = parts
      .filter(p => !p.thought && typeof p.text === 'string')
      .map(p => p.text)
      .join('')
      .trim();
    if (answer) return answer;
    return parts
      .filter(p => typeof p.text === 'string')
      .map(p => p.text)
      .join('')
      .trim();
  };

  const fetchWithTimeout = async (url, options = {}, timeoutMs = 18000) => {
    const canAbort = typeof AbortController !== 'undefined' && timeoutMs > 0;
    const ctrl = canAbort ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      return await fetch(url, ctrl ? { ...options, signal: ctrl.signal } : options);
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw { status: 408, detail: 'AI 응답 시간이 초과되었습니다.' };
      }
      throw { status: 0, detail: err?.message || '네트워크/CORS 차단' };
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  const Gemini = {
    DEFAULT_MODEL,
    PRESET_MODELS,
    parseRetrySeconds,

    getKey() {
      try { return (localStorage.getItem(CFG.API_KEY) || '').trim(); }
      catch { return ''; }
    },

    getModel() {
      try { return (localStorage.getItem(CFG.API_MODEL) || '').trim() || DEFAULT_MODEL; }
      catch { return DEFAULT_MODEL; }
    },

    isConnected() {
      return !!this.getKey();
    },

    clearCooldowns() {
      modelCooldownUntil.clear();
    },

    get429FallbackCandidates(currentModel, extraModels = []) {
      const curLow = String(currentModel || '').toLowerCase();
      const ordered = [];
      const seen = new Set([curLow]);

      const pushId = (id) => {
        const s = String(id || '').trim();
        const low = s.toLowerCase();
        if (!s || seen.has(low)) return;
        seen.add(low);
        ordered.push(s);
      };

      ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-flash-latest'].forEach(pushId);

      const discovered = [...(extraModels || []), ...cachedAvailableModels];
      discovered.filter(m => /flash-lite/i.test(m.id || m)).forEach(m => pushId(m.id || m));
      discovered.filter(m => /flash/i.test(m.id || m)).forEach(m => pushId(m.id || m));

      return ordered;
    },

    async listModels(keyOverride = null) {
      const key = (keyOverride ?? this.getKey()).trim();
      if (!key) throw { status: 0, detail: 'API 키가 없습니다.' };

      const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`;
      const res = await fetchWithTimeout(url, { method: 'GET' }, 12000);
      if (!res.ok) {
        let detail = '';
        try { detail = (await res.json())?.error?.message || ''; } catch {}
        throw { status: res.status, detail, retrySec: res.status === 429 ? parseRetrySeconds(detail) : null };
      }
      const json = await res.json();
      const raw = Array.isArray(json?.models) ? json.models : [];

      const usable = raw
        .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
        .map(m => ({
          id: String(m.name || '').replace(/^models\//, ''),
          displayName: m.displayName || ''
        }))
        .filter(m => /^gemini-/i.test(m.id) && !EXCLUDED_RE.test(m.id));

      const uniqueMap = new Map();
      usable.forEach(m => { if (!uniqueMap.has(m.id)) uniqueMap.set(m.id, m); });
      const sorted = Array.from(uniqueMap.values())
        .sort((a, b) => scoreModelId(b.id) - scoreModelId(a.id))
        .slice(0, 8);
      cachedAvailableModels = sorted;
      return sorted;
    },

    pickBestModel(models, excludeId = '') {
      if (!Array.isArray(models) || !models.length) return null;
      const filtered = models.filter(m => m.id !== excludeId);
      const target = filtered.length ? filtered : models;
      const flash = target.find(m => /flash/i.test(m.id));
      return (flash || target[0])?.id || null;
    },

    async _sendGenerate(prompt, schema, key, model, strategy, opts = {}) {
      const { fast = true, temperature = null, timeoutMs = 18000 } = opts;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;

      const genCfg = {};
      if (schema) {
        genCfg.responseMimeType = 'application/json';
        genCfg.responseSchema = schema;
      }
      if (typeof temperature === 'number') genCfg.temperature = temperature;
      else if (fast) genCfg.temperature = 0.3;

      const thinkingPayload = fast ? STRATEGY_PAYLOADS[strategy] : null;
      if (thinkingPayload) genCfg.thinkingConfig = thinkingPayload;

      const res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: genCfg
          })
        },
        timeoutMs
      );

      if (!res.ok) {
        let detail = '';
        let retrySec = null;
        try {
          const errJson = await res.json();
          detail = errJson?.error?.message || '';
          const detailsArr = errJson?.error?.details;
          if (Array.isArray(detailsArr)) {
            const retryInfo = detailsArr.find(d => d?.retryDelay);
            if (retryInfo?.retryDelay) retrySec = parseRetrySeconds(`retryDelay:${retryInfo.retryDelay}`);
          }
        } catch {}
        if (res.status === 429 && retrySec == null) {
          retrySec = parseRetrySeconds(detail);
        }
        throw { status: res.status, detail, retrySec };
      }

      const json = await res.json();
      const txt = extractResponseText(json);
      if (!txt) {
        const reason = json?.candidates?.[0]?.finishReason || '';
        throw { status: 200, detail: reason ? `AI 응답이 비어 있습니다 (${reason}).` : 'AI 응답이 비어 있습니다.' };
      }
      if (!schema) return txt;
      try {
        return JSON.parse(cleanJsonText(txt));
      } catch {
        throw { status: 200, detail: 'AI JSON 응답 형식을 해석할 수 없습니다.' };
      }
    },

    async _rawCall(prompt, schema, key, model, opts = {}) {
      const lowModel = String(model || '').toLowerCase();
      const strategies = opts.fast === false ? ['none'] : getCandidateStrategies(model);
      let lastErr = null;

      for (let i = 0; i < strategies.length; i++) {
        const strat = strategies[i];
        try {
          const out = await this._sendGenerate(prompt, schema, key, model, strat, opts);
          if (opts.fast !== false) thinkingStrategyCache.set(lowModel, strat);
          return out;
        } catch (err) {
          lastErr = err;
          const isConfigReject = err?.status === 400 && strat !== 'none' && !KEY_ERROR_RE.test(err?.detail || '');
          if (isConfigReject && i + 1 < strategies.length) continue;
          throw err;
        }
      }
      throw lastErr;
    },

    async call(prompt, schema = null, keyOrOpts = null, modelOverride = null) {
      let opts = {};
      let keyOverride = null;
      let explicitModel = modelOverride;

      if (keyOrOpts && typeof keyOrOpts === 'object') {
        opts = keyOrOpts;
        keyOverride = keyOrOpts.keyOverride || null;
        explicitModel = keyOrOpts.modelOverride || null;
      } else {
        keyOverride = keyOrOpts;
      }

      const key = (keyOverride ?? this.getKey()).trim();
      if (!key) throw { status: 0, detail: 'API 키가 없습니다.' };

      const savedModel = (explicitModel || this.getModel()).trim();
      const allowAutoFallback = !keyOverride && !explicitModel;

      let primaryModel = savedModel;
      if (allowAutoFallback && isModelCoolingDown(savedModel)) {
        const healthy = this.get429FallbackCandidates(savedModel).find(id => !isModelCoolingDown(id));
        if (healthy) primaryModel = healthy;
      }

      try {
        return await this._rawCall(prompt, schema, key, primaryModel, opts);
      } catch (err) {
        if (!allowAutoFallback) {
          if (err?.status === 429) markModelCooldown(primaryModel, err.retrySec);
          throw err;
        }

        if (err?.status === 404) {
          try {
            const available = await this.listModels(key);
            const fallback = this.pickBestModel(available, primaryModel);
            if (fallback) {
              const out = await this._rawCall(prompt, schema, key, fallback, opts);
              try { localStorage.setItem(CFG.API_MODEL, fallback); } catch {}
              return out;
            }
          } catch {}
        }

        if (err?.status === 429) {
          markModelCooldown(primaryModel, err.retrySec);
          const candidates = this.get429FallbackCandidates(primaryModel).slice(0, 2);
          let bestErr = err;
          for (const altModel of candidates) {
            if (isModelCoolingDown(altModel)) continue;
            try {
              return await this._rawCall(prompt, schema, key, altModel, opts);
            } catch (altErr) {
              if (altErr?.status === 429) {
                markModelCooldown(altModel, altErr.retrySec);
                if (altErr.retrySec && (!bestErr.retrySec || altErr.retrySec < bestErr.retrySec)) {
                  bestErr = altErr;
                }
              }
            }
          }
          throw bestErr;
        }

        throw err;
      }
    }
  };

  App.Gemini = Gemini;
})();
