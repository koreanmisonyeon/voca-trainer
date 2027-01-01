(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG, Utils, State } = App;
  const { normDay, localDateKey, normalizeWordStatus, showToast, createSampleBook } = Utils;

  const downloadBlob = (content, filename, mimeType) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toCsvString = (rows) => '\uFEFF' + rows
    .map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const EXACT_HEADER_KWS = new Set([
    'day', 'days', 'unit', 'chapter', 'part', '일', '일차', '차', '주차', '단원',
    'word', 'words', 'vocab', 'vocabulary', 'english', 'eng', '단어', '영단어', '표제어', '영어',
    'meaning', 'mean', 'korean', 'kor', 'def', 'definition', '뜻', '의미', '한글', '한글뜻', '단어뜻',
    'example', 'exam', 'sentence', '예문', '영어예문', '문장',
    'translation', 'trans', '해석', '번역', '예문해석', '직독직해'
  ]);
  const SUBSTR_HEADER_KWS = [
    'word', 'vocab', '단어', '표제어', '영어', 'mean', '의미', '한글',
    'example', 'sentence', '예문', 'trans', '해석', '번역'
  ];
  const DAY_VALUE_RE = /^(?:(?:[a-z가-힣0-9_-]+\s+)?(?:day|unit|part|ch|chapter)\s*\d+|\d+\s*일차|\d+)$/i;

  const isHeaderCell = (cell) => {
    const low = String(cell || '').trim().toLowerCase();
    if (!low || low.length > 24) return false;
    if (DAY_VALUE_RE.test(low)) return false;
    if (EXACT_HEADER_KWS.has(low)) return true;
    if (/^(day|unit|part)\b/.test(low) && !/\d/.test(low)) return true;
    return SUBSTR_HEADER_KWS.some(k => low.includes(k));
  };

  const detectHasHeader = (rows) => {
    const first = rows?.[0] || [];
    if (!first.length) return true;
    const headerHits = first.filter(isHeaderCell).length;
    if (headerHits >= 2) return true;

    const hasDayValue = first.some(c => DAY_VALUE_RE.test(String(c || '').trim()));
    const hasEngWord = first.some(c => {
      const s = String(c || '').trim();
      return !DAY_VALUE_RE.test(s) && /^[a-zA-Z][a-zA-Z\s'-]{1,32}$/.test(s);
    });
    const hasKorMeaning = first.some(c => /[\uAC00-\uD7A3]/.test(String(c || '').trim()));
    if ((hasEngWord && hasKorMeaning) || (hasDayValue && (hasEngWord || hasKorMeaning))) {
      return false;
    }
    return headerHits >= 1;
  };

  const detectCsvCols = (rows, hasHeader = true) => {
    const hdr = rows[0] || [];
    if (hasHeader) {
      const find = (kws) => hdr.findIndex(h => kws.some(k => (h || '').toLowerCase().includes(k)));
      const dIdx = find(['day', '일', '차', 'unit']);
      const wIdx = find(['word', '단어', '표제어', '영어', 'eng']);
      const mIdx = find(['mean', '뜻', '의미', '한글', 'kor']);
      const exIdx = find(['exam', '예문', 'sentence']);
      const trIdx = find(['trans', '해석', '번역']);
      return {
        day: dIdx,
        word: wIdx !== -1 ? wIdx : (dIdx === 0 ? 1 : 0),
        meaning: mIdx !== -1 ? mIdx : (dIdx === 0 ? 2 : 1),
        example: exIdx,
        trans: trIdx
      };
    }
    const colCount = hdr.length;
    let dIdx = -1;
    let wIdx = 0;
    let mIdx = Math.min(1, colCount - 1);
    hdr.forEach((cell, i) => {
      const s = String(cell || '').trim();
      if (dIdx === -1 && DAY_VALUE_RE.test(s)) dIdx = i;
    });
    const engCol = hdr.findIndex((c, i) => i !== dIdx && /^[a-zA-Z][a-zA-Z\s'-]+$/.test(String(c || '').trim()));
    const korCol = hdr.findIndex((c, i) => i !== dIdx && i !== engCol && /[\uAC00-\uD7A3]/.test(String(c || '').trim()));
    if (engCol !== -1) wIdx = engCol;
    else if (dIdx === 0 && colCount > 1) wIdx = 1;
    if (korCol !== -1) mIdx = korCol;
    else if (wIdx + 1 < colCount) mIdx = wIdx + 1;
    return { day: dIdx, word: wIdx, meaning: mIdx, example: -1, trans: -1 };
  };

  /* =========================================================================
     STORAGE MANAGER (Lossless v6 -> beta_7 Mastery & Snapshot Migration)
     ========================================================================= */
  const Storage = {
    db: null,
    fileHandle: null,
    savedHandle: null,
    writeTimer: null,

    async openDB() {
      return new Promise((resolve) => {
        try {
          if (!('indexedDB' in window)) return resolve(null);
          const req = indexedDB.open(CFG.IDB_NAME, 1);
          req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(CFG.IDB_STORE)) db.createObjectStore(CFG.IDB_STORE);
          };
          req.onsuccess = (e) => { this.db = e.target.result; resolve(this.db); };
          req.onerror = () => resolve(null);
        } catch { resolve(null); }
      });
    },

    async idbGet(key) {
      if (!this.db) return null;
      return new Promise((resolve) => {
        try {
          const req = this.db.transaction(CFG.IDB_STORE, 'readonly').objectStore(CFG.IDB_STORE).get(key);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch { resolve(null); }
      });
    },

    async idbSet(key, val) {
      if (!this.db) return;
      return new Promise((resolve) => {
        try {
          const tx = this.db.transaction(CFG.IDB_STORE, 'readwrite');
          tx.objectStore(CFG.IDB_STORE).put(val, key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch { resolve(); }
      });
    },

    normalizeStore(raw) {
      const today = localDateKey();
      const data = (raw && Array.isArray(raw.books) && raw.books.length) ? raw : {
        books: [createSampleBook()],
        activityLog: {},
        unsavedChanges: 0,
        lastBackupAt: null,
        settings: { ttsAccent: 'en-US', skipMastered: true }
      };
      data.books.forEach(b => {
        b.dayOrder = (b.dayOrder || []).map(normDay);
        b.words = (b.words || []).map(w => ({
          ...w,
          day: normDay(w.day),
          example: String(w.example || ''),
          translation: String(w.translation || w.exKo || '')
        }));
        b.dayProgress = b.dayProgress || {};
        b.wordStats = b.wordStats || {};
        // Lossless migration: legacy 'learning' -> 'familiar', preserve mastered via past firstLearnedAt
        Object.keys(b.wordStats).forEach(wid => {
          const st = b.wordStats[wid];
          if (!st) return;
          const nextStatus = normalizeWordStatus(st.status);
          const firstLearnedAt = st.firstLearnedAt || (nextStatus === 'mastered' ? '2020-01-01' : (nextStatus !== 'unseen' ? today : null));
          b.wordStats[wid] = {
            status: nextStatus,
            wrongCount: Number(st.wrongCount || 0),
            streak: Number(st.streak || 0),
            firstLearnedAt,
            lastReviewedAt: st.lastReviewedAt || firstLearnedAt
          };
        });
        b.memos = b.memos || {};
        b.bookmarks = b.bookmarks || {};
        b.dailySnapshots = b.dailySnapshots || {};
        b.lastAiReport = b.lastAiReport || null;
        b.history = b.history || [];
        b.currentRound = b.currentRound || 1;
        b.lastStudiedDay = b.lastStudiedDay ? normDay(b.lastStudiedDay) : null;
      });
      data.activityLog = data.activityLog || {};
      data.unsavedChanges = Number(data.unsavedChanges || 0);
      data.lastBackupAt = data.lastBackupAt || null;
      data.settings = { ttsAccent: 'en-US', skipMastered: true, ...(data.settings || {}) };
      return data;
    },

    async load() {
      await this.openDB();
      let data = null;
      try {
        const raw = localStorage.getItem(CFG.STORE_KEY);
        if (raw) data = JSON.parse(raw);
      } catch {}
      if (!data || !Array.isArray(data.books) || !data.books.length) {
        const idb = await this.idbGet('store');
        if (idb && Array.isArray(idb.books) && idb.books.length) data = idb;
      }
      if (CFG.FS_OK) this.savedHandle = await this.idbGet('fs_handle');
      return this.normalizeStore(data);
    },

    save(countChange = true) {
      if (countChange && !this.fileHandle) {
        State.store.unsavedChanges = (State.store.unsavedChanges || 0) + 1;
      }
      try { localStorage.setItem(CFG.STORE_KEY, JSON.stringify(State.store)); } catch {}
      this.idbSet('store', State.store);

      if (this.fileHandle) {
        if (this.writeTimer) clearTimeout(this.writeTimer);
        this.writeTimer = setTimeout(() => this.writeLinkedFile(), 700);
      }
    },

    async writeLinkedFile() {
      if (!this.fileHandle) return;
      try {
        const w = await this.fileHandle.createWritable();
        await w.write(JSON.stringify(State.store, null, 2));
        await w.close();
        State.store.unsavedChanges = 0;
        State.store.lastBackupAt = localDateKey();
        try { localStorage.setItem(CFG.STORE_KEY, JSON.stringify(State.store)); } catch {}
      } catch {}
    },

    async createLinkedFile() {
      try {
        const h = await window.showSaveFilePicker({
          suggestedName: 'voca_trainer_data.json',
          types: [{ description: 'JSON Data', accept: { 'application/json': ['.json'] } }]
        });
        this.fileHandle = h;
        this.savedHandle = h;
        await this.idbSet('fs_handle', h);
        await this.writeLinkedFile();
        showToast('로컬 파일과 연결되었습니다 (실시간 자동 저장)');
        App.UI.render();
      } catch (e) {
        if (e.name !== 'AbortError') showToast('파일 연결에 실패했습니다');
      }
    },

    async openLinkedFile() {
      try {
        const [h] = await window.showOpenFilePicker({
          types: [{ description: 'JSON Data', accept: { 'application/json': ['.json'] } }]
        });
        const txt = await (await h.getFile()).text();
        const parsed = JSON.parse(txt);
        if (!Array.isArray(parsed.books)) return showToast('올바른 보카 트레이너 데이터 파일이 아닙니다');

        this.fileHandle = h;
        this.savedHandle = h;
        await this.idbSet('fs_handle', h);
        State.store = this.normalizeStore(parsed);
        State.store.unsavedChanges = 0;
        State.store.lastBackupAt = localDateKey();
        this.save(false);
        State.view = 'library';
        State.activeBookId = null;
        App.UI.closeModal();
        App.UI.render();
        showToast('로컬 데이터 파일을 불러오고 연결했습니다');
      } catch (e) {
        if (e.name !== 'AbortError') showToast('파일을 불러오지 못했습니다');
      }
    },

    async reconnectSaved() {
      if (!this.savedHandle) return;
      try {
        const perm = await this.savedHandle.requestPermission({ mode: 'readwrite' });
        if (perm === 'granted') {
          this.fileHandle = this.savedHandle;
          const txt = await (await this.fileHandle.getFile()).text();
          try {
            const parsed = JSON.parse(txt);
            if (Array.isArray(parsed.books) && parsed.books.length) {
              State.store = this.normalizeStore(parsed);
            }
          } catch {}
          State.store.unsavedChanges = 0;
          State.store.lastBackupAt = localDateKey();
          this.save(false);
          App.UI.render();
          showToast('이전 파일에 다시 연결되었습니다');
        }
      } catch {
        showToast('재연결에 실패했습니다. 파일을 다시 열어주세요');
      }
    },

    exportJson() {
      const today = localDateKey();
      State.store.unsavedChanges = 0;
      State.store.lastBackupAt = today;
      this.save(false);
      downloadBlob(JSON.stringify(State.store, null, 2), `voca_trainer_backup_${today}.json`, 'application/json');
      App.UI.render();
      showToast('백업 파일(JSON)을 저장했습니다');
    },

    exportBookCsv(book) {
      if (!book || !book.words.length) return showToast('내보낼 단어가 없습니다');
      const rows = [
        ['DAY', '영단어', '뜻', '예문', '해석', '내 메모', '별표'],
        ...book.words.map(w => [
          w.day || '',
          w.word || '',
          w.meaning || '',
          w.example || '',
          w.translation || '',
          book.memos?.[w.id] || '',
          book.bookmarks?.[w.id] ? 'Y' : ''
        ])
      ];
      const safeName = String(book.name || 'vocab').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'vocab';
      downloadBlob(toCsvString(rows), `${safeName}_${localDateKey()}.csv`, 'text/csv;charset=utf-8;');
      showToast(`'${book.name}' CSV 파일을 내보냈습니다`);
    },

    downloadSampleCsv() {
      const rows = [
        ['DAY', '영단어', '뜻', '예문', '해석'],
        ['DAY 1', 'submit', 'v. 제출하다', 'All applicants must submit their resumes by Friday.', '모든 지원자는 금요일까지 이력서를 제출해야 한다.'],
        ['DAY 1', 'confirm', 'v. 확인하다', 'Please confirm your attendance at the meeting.', '회의 참석 여부를 확인해 주세요.'],
        ['DAY 1', 'postpone', 'v. 연기하다', 'We had to postpone the launch due to bad weather.', '악천후로 인해 출시를 연기해야 했다.'],
        ['DAY 2', 'implement', 'v. 시행하다', 'The company will implement a new remote work policy.', '회사는 새로운 원격 근무 정책을 시행할 것이다.'],
        ['DAY 2', 'allocate', 'v. 배정하다', 'We need to allocate more budget to marketing.', '마케팅에 더 많은 예산을 배정해야 한다.']
      ];
      downloadBlob(toCsvString(rows), 'voca_trainer_sample.csv', 'text/csv;charset=utf-8;');
      showToast('샘플 CSV 파일을 다운로드했습니다');
    },

    importJsonFile(file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(ev.target.result);
          if (!Array.isArray(parsed.books)) throw new Error();
          State.store = this.normalizeStore(parsed);
          State.store.unsavedChanges = 0;
          State.store.lastBackupAt = localDateKey();
          this.save(false);
          State.view = 'library';
          State.activeBookId = null;
          App.UI.closeModal();
          App.UI.render();
          showToast('백업 데이터를 성공적으로 복원했습니다');
        } catch {
          showToast('올바른 보카 트레이너 JSON 파일이 아닙니다');
        }
      };
      reader.readAsText(file);
    },

    resetAll() {
      App.Timers.clearAll();
      State.store = this.normalizeStore(null);
      this.save(false);
      State.view = 'library';
      State.activeBookId = null;
      App.UI.closeModal();
      App.UI.render();
      showToast('모든 학습 데이터가 초기 상태로 리셋되었습니다');
    }
  };

  /* =========================================================================
     RFC-4180 CSV PARSER (Auto Header Detection + Column Persistence)
     ========================================================================= */
  const CSV = {
    detectHasHeader,
    detectCols: detectCsvCols,

    parseText(text) {
      if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
      const rows = [];
      let row = [];
      let field = '';
      let inQ = false;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        const nx = text[i + 1];
        if (inQ) {
          if (ch === '"' && nx === '"') { field += '"'; i++; }
          else if (ch === '"') inQ = false;
          else field += ch;
        } else {
          if (ch === '"') inQ = true;
          else if (ch === ',') { row.push(field.trim()); field = ''; }
          else if (ch === '\r' && nx === '\n') { row.push(field.trim()); if (row.some(c => c)) rows.push(row); row = []; field = ''; i++; }
          else if (ch === '\n' || ch === '\r') { row.push(field.trim()); if (row.some(c => c)) rows.push(row); row = []; field = ''; }
          else field += ch;
        }
      }
      if (field || row.length) { row.push(field.trim()); if (row.some(c => c)) rows.push(row); }
      return rows;
    },

    handleFile(file) {
      if (!file) return;
      State.csv.filename = file.name;
      State.csv.name = file.name.replace(/\.csv$/i, '');
      const reader = new FileReader();
      reader.onload = (ev) => {
        State.csv.buffer = ev.target.result;
        this.decode('utf-8', true);
      };
      reader.readAsArrayBuffer(file);
    },

    decode(enc, autoSwitch = false) {
      if (!State.csv.buffer) return;
      let txt = new TextDecoder(enc).decode(State.csv.buffer);
      if (autoSwitch && enc === 'utf-8' && txt.includes('\uFFFD')) {
        enc = 'euc-kr';
        txt = new TextDecoder('euc-kr').decode(State.csv.buffer);
      }
      State.csv.encoding = enc;
      const rows = this.parseText(txt);
      State.csv.rows = rows;
      State.csv.hasHeader = detectHasHeader(rows);
      State.csv.cols = detectCsvCols(rows, State.csv.hasHeader);
      App.UI.renderModal();
    }
  };

  App.Storage = Storage;
  App.CSV = CSV;
})();
