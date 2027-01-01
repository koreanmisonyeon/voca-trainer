(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG, Utils, State, MASTERY_META } = App;
  const {
    normDay, localDateKey, normalizeWordStatus, isJapanesePurpose, isJapaneseBook,
    hasJapaneseChars, isPureKana, splitKanaParen, showToast,
    createSampleBook, createJlptSampleBook
  } = Utils;

  const VALID_THEME_IDS = new Set((CFG.BRAND_THEMES || []).map(t => t.id));

  /* =========================================================================
     DOWNLOAD, CSV & GZIP COMPRESSION HELPERS
     ========================================================================= */
  const downloadBlob = (content, filename, mimeType) => {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toCsvString = (rows) => '\uFEFF' + rows
    .map(r => r.map(c => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const canNativeShareFile = () => {
    try {
      if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof File === 'undefined') {
        return false;
      }
      if (typeof navigator.canShare !== 'function') return false;
      const probe = new File(['{}'], 'probe.json', { type: 'application/json' });
      return navigator.canShare({ files: [probe] });
    } catch {
      return false;
    }
  };

  const compressJsonText = async (text) => {
    const rawBytes = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(text).length : text.length;
    try {
      if (typeof CompressionStream !== 'undefined' && typeof Blob !== 'undefined') {
        const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
        const ab = await new Response(stream).arrayBuffer();
        const bytes = new Uint8Array(ab);
        return { payload: bytes, compressed: true, sizeBytes: bytes.byteLength, rawBytes };
      }
    } catch {}
    return { payload: text, compressed: false, sizeBytes: rawBytes, rawBytes };
  };

  const decompressJsonPayload = async (snap) => {
    if (!snap) return null;
    if (snap.compressed && snap.payload && typeof DecompressionStream !== 'undefined') {
      const stream = new Blob([snap.payload]).stream().pipeThrough(new DecompressionStream('gzip'));
      return await new Response(stream).text();
    }
    if (typeof snap.payload === 'string') return snap.payload;
    if (snap.payload instanceof Uint8Array && typeof TextDecoder !== 'undefined') {
      return new TextDecoder().decode(snap.payload);
    }
    return null;
  };

  const computeStoreFingerprint = (store) => {
    if (!store || !Array.isArray(store.books)) return 'empty';
    const bCount = store.books.length;
    let wCount = 0;
    let statCount = 0;
    let progCount = 0;
    let memoCount = 0;
    for (const b of store.books) {
      wCount += (b.words || []).length;
      statCount += Object.keys(b.wordStats || {}).length;
      progCount += Object.keys(b.dayProgress || {}).length;
      memoCount += Object.keys(b.memos || {}).length;
    }
    const actSum = Object.values(store.activityLog || {}).reduce((s, v) => s + Number(v || 0), 0);
    return `${bCount}:${wCount}:${statCount}:${progCount}:${memoCount}:${actSum}`;
  };

  const formatSnapTime = (ts) => {
    const dt = new Date(ts || Date.now());
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${d} ${hh}:${mm}`;
  };

  const formatSizeKB = (bytes) => {
    const b = Number(bytes || 0);
    if (b < 1024) return `${b} B`;
    if (b < 1048576) return `${Math.max(1, Math.round(b / 1024))} KB`;
    return `${(b / 1048576).toFixed(1)} MB`;
  };

  /* =========================================================================
     SMART MERGE ENGINE (Lossless Multi-Device Backup Merge)
     ========================================================================= */
  const statRank = (st) => MASTERY_META[normalizeWordStatus(st?.status)]?.rank ?? -1;

  const mergeWordStat = (a, b) => {
    if (!a) return b ? { ...b } : undefined;
    if (!b) return { ...a };
    const dateA = a.lastReviewedAt || a.firstLearnedAt || '';
    const dateB = b.lastReviewedAt || b.firstLearnedAt || '';
    const primary = dateB > dateA ? b : (dateA > dateB ? a : (statRank(b) > statRank(a) ? b : a));
    const firstDates = [a.firstLearnedAt, b.firstLearnedAt].filter(Boolean).sort();
    return {
      status: normalizeWordStatus(primary.status),
      wrongCount: Math.max(Number(a.wrongCount || 0), Number(b.wrongCount || 0)),
      streak: primary.streak || 0,
      firstLearnedAt: firstDates[0] || primary.firstLearnedAt || null,
      lastReviewedAt: [dateA, dateB].filter(Boolean).sort().pop() || null
    };
  };

  const mergeSingleBook = (curBook, incBook) => {
    const merged = {
      ...curBook,
      dayOrder: [...(curBook.dayOrder || [])],
      words: (curBook.words || []).map(w => ({ ...w })),
      dayProgress: JSON.parse(JSON.stringify(curBook.dayProgress || {})),
      wordStats: JSON.parse(JSON.stringify(curBook.wordStats || {})),
      memos: { ...(curBook.memos || {}) },
      bookmarks: { ...(curBook.bookmarks || {}) },
      dailySnapshots: JSON.parse(JSON.stringify(curBook.dailySnapshots || {})),
      history: [...(curBook.history || [])],
      currentRound: Math.max(Number(curBook.currentRound || 1), Number(incBook.currentRound || 1)),
      lastStudiedDay: curBook.lastStudiedDay || incBook.lastStudiedDay || null,
      lastAiReport: (incBook.lastAiReport?.date || '') > (curBook.lastAiReport?.date || '')
        ? incBook.lastAiReport
        : curBook.lastAiReport
    };

    const existingById = new Map(merged.words.map(w => [w.id, w]));
    const existingByKey = new Map(merged.words.map(w => [`${w.day}::${String(w.word || '').trim().toLowerCase()}`, w]));
    const idRemap = new Map();

    for (const iw of (incBook.words || [])) {
      const key = `${iw.day}::${String(iw.word || '').trim().toLowerCase()}`;
      const match = existingById.get(iw.id) || existingByKey.get(key);
      if (match) {
        idRemap.set(iw.id, match.id);
        if (!match.reading && iw.reading) match.reading = iw.reading;
        if (!match.example && iw.example) match.example = iw.example;
        if (!match.translation && iw.translation) match.translation = iw.translation;
      } else {
        const newId = existingById.has(iw.id) ? `w_m_${Date.now()}_${Math.floor(Math.random() * 10000)}` : iw.id;
        const copy = { ...iw, id: newId };
        merged.words.push(copy);
        existingById.set(newId, copy);
        existingByKey.set(key, copy);
        idRemap.set(iw.id, newId);
        if (!merged.dayOrder.includes(copy.day)) merged.dayOrder.push(copy.day);
      }
    }

    for (const d of (incBook.dayOrder || [])) {
      if (!merged.dayOrder.includes(d) && merged.words.some(w => w.day === d)) {
        merged.dayOrder.push(d);
      }
    }

    Object.entries(incBook.wordStats || {}).forEach(([iwId, st]) => {
      const targetId = idRemap.get(iwId) || iwId;
      merged.wordStats[targetId] = mergeWordStat(merged.wordStats[targetId], st);
    });

    Object.entries(incBook.memos || {}).forEach(([iwId, txt]) => {
      const targetId = idRemap.get(iwId) || iwId;
      if (txt && !merged.memos[targetId]) merged.memos[targetId] = txt;
    });

    Object.entries(incBook.bookmarks || {}).forEach(([iwId, val]) => {
      if (!val) return;
      const targetId = idRemap.get(iwId) || iwId;
      merged.bookmarks[targetId] = true;
    });

    Object.entries(incBook.dayProgress || {}).forEach(([day, rounds]) => {
      if (!merged.dayProgress[day]) merged.dayProgress[day] = {};
      Object.entries(rounds || {}).forEach(([rKey, rec]) => {
        const prev = merged.dayProgress[day][rKey];
        if (!prev) {
          merged.dayProgress[day][rKey] = { ...rec };
        } else {
          const status = (prev.status === 'done' || rec.status === 'done') ? 'done' : 'inprogress';
          const lastCompletedAt = [prev.lastCompletedAt, rec.lastCompletedAt].filter(Boolean).sort().pop() || undefined;
          merged.dayProgress[day][rKey] = {
            status,
            bestAcc: Math.max(Number(prev.bestAcc || 0), Number(rec.bestAcc || 0)),
            ...(lastCompletedAt ? { lastCompletedAt } : {}),
            reviewStage: Math.max(Number(prev.reviewStage || 0), Number(rec.reviewStage || 0))
          };
        }
      });
    });

    Object.entries(incBook.dailySnapshots || {}).forEach(([dateKey, snap]) => {
      const prev = merged.dailySnapshots[dateKey];
      if (!prev || Number(snap?.solved || 0) > Number(prev.solved || 0)) {
        merged.dailySnapshots[dateKey] = { ...snap };
      }
    });

    const histSeen = new Set(merged.history.map(h => `${h.date}|${h.type}|${h.label}|${h.score}`));
    (incBook.history || []).forEach(h => {
      const k = `${h.date}|${h.type}|${h.label}|${h.score}`;
      if (!histSeen.has(k)) {
        histSeen.add(k);
        merged.history.push({ ...h });
      }
    });
    merged.history.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

    return merged;
  };

  const mergeStores = (curRaw, incRaw, normalizeFn) => {
    const cur = normalizeFn(JSON.parse(JSON.stringify(curRaw)));
    const inc = normalizeFn(JSON.parse(JSON.stringify(incRaw)));

    const mergedBooks = cur.books.map(b => ({ ...b }));
    for (const ib of inc.books) {
      const idx = mergedBooks.findIndex(cb =>
        cb.id === ib.id || (cb.name === ib.name && (cb.purpose || '') === (ib.purpose || ''))
      );
      if (idx !== -1) {
        mergedBooks[idx] = mergeSingleBook(mergedBooks[idx], ib);
      } else {
        mergedBooks.push(ib);
      }
    }

    const mergedActivity = { ...(cur.activityLog || {}) };
    Object.entries(inc.activityLog || {}).forEach(([dateKey, cnt]) => {
      mergedActivity[dateKey] = Math.max(Number(mergedActivity[dateKey] || 0), Number(cnt || 0));
    });

    return normalizeFn({
      books: mergedBooks,
      activityLog: mergedActivity,
      unsavedChanges: 0,
      lastBackupAt: localDateKey(),
      settings: { ...(inc.settings || {}), ...(cur.settings || {}) }
    });
  };

  /* =========================================================================
     HEADER & COLUMN AUTO-DETECTION (ENGLISH + JAPANESE READING)
     ========================================================================= */
  const EXACT_HEADER_KWS = new Set([
    'day', 'days', 'unit', 'chapter', 'part', '일', '일차', '차', '주차', '단원', '과', '課',
    'word', 'words', 'vocab', 'vocabulary', 'english', 'eng', '단어', '영단어', '표제어', '영어', '일본어', '어휘', '한자', '표기', 'kanji', 'japanese', '単語', '漢字', '表記',
    'reading', 'kana', 'hiragana', 'katakana', 'furigana', 'yomi', 'pronunciation', '읽기', '발음', '후리가나', '요미가나', '히라가나', '가나', '독음', '読み', '読み方', 'ふりがな', 'フリガナ', 'かな',
    'meaning', 'mean', 'korean', 'kor', 'def', 'definition', '뜻', '의미', '한글', '한글뜻', '단어뜻', '한국어', '意味',
    'example', 'exam', 'sentence', '예문', '영어예문', '일본어예문', '문장', '例文',
    'translation', 'trans', '해석', '번역', '예문해석', '직독직해', '訳', '翻訳'
  ]);
  const SUBSTR_HEADER_KWS = [
    'word', 'vocab', 'kanji', '단어', '표제어', '영어', '일본어', '한자', '표기', '単語', '漢字',
    'reading', 'furigana', 'hiragana', 'kana', '읽기', '후리가나', '히라가나', '요미가나', '読み', 'ふりがな',
    'mean', '의미', '한글', '한국어', '意味',
    'example', 'sentence', '예문', '例文',
    'trans', '해석', '번역', '翻訳'
  ];
  const DAY_VALUE_RE = /^(?:(?:[a-z가-힣0-9_-]+\s+)?(?:day|unit|part|ch|chapter)\s*\d+|\d+\s*(?:일차|과|課)|\d+)$/i;

  const isHeaderCell = (cell) => {
    const low = String(cell || '').trim().toLowerCase();
    if (!low || low.length > 26) return false;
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
    const hasJpWord = first.some(c => hasJapaneseChars(c) && !isHeaderCell(c));
    const hasKorMeaning = first.some(c => /[\uAC00-\uD7A3]/.test(String(c || '').trim()));
    if (((hasEngWord || hasJpWord) && hasKorMeaning) || (hasDayValue && (hasEngWord || hasJpWord || hasKorMeaning))) {
      return false;
    }
    return headerHits >= 1;
  };

  const detectCols = (rows, hasHeader = true) => {
    const hdr = rows[0] || [];
    if (hasHeader) {
      const find = (kws, exclude = []) => hdr.findIndex((h, idx) =>
        !exclude.includes(idx) && kws.some(k => String(h || '').trim().toLowerCase().includes(k))
      );
      const dIdx = find(['day', '일차', 'unit', 'chapter', '단원', '課']);
      const rIdx = find(['reading', 'furigana', 'hiragana', 'kana', 'yomi', '읽기', '후리가나', '히라가나', '요미가나', '독음', '読み', 'ふりがな', 'フリガナ'], [dIdx]);
      const wIdx = find(['word', '단어', '표제어', '영어', 'eng', '일본어', '한자', '표기', 'kanji', '単語', '漢字'], [dIdx, rIdx]);
      const mIdx = find(['mean', '뜻', '의미', '한글', 'kor', '한국어', '意味'], [dIdx, rIdx, wIdx]);
      const exIdx = find(['exam', '예문', 'sentence', '例文'], [dIdx, rIdx, wIdx, mIdx]);
      const trIdx = find(['trans', '해석', '번역', '翻訳'], [dIdx, rIdx, wIdx, mIdx, exIdx]);
      const used = new Set([dIdx, rIdx, wIdx, mIdx, exIdx, trIdx].filter(x => x !== -1));
      const fallbackWord = wIdx !== -1 ? wIdx : (dIdx === 0 ? 1 : 0);
      let fallbackMeaning = mIdx;
      if (fallbackMeaning === -1) {
        for (let i = 0; i < hdr.length; i++) {
          if (i !== dIdx && i !== fallbackWord && i !== rIdx && !used.has(i)) { fallbackMeaning = i; break; }
        }
        if (fallbackMeaning === -1) fallbackMeaning = Math.min(hdr.length - 1, fallbackWord + 1);
      }
      return {
        day: dIdx,
        word: fallbackWord,
        reading: rIdx,
        meaning: fallbackMeaning,
        example: exIdx,
        trans: trIdx
      };
    }

    const colCount = hdr.length;
    const sample = rows.slice(0, Math.min(10, rows.length));
    let dIdx = -1;
    let wIdx = -1;
    let rIdx = -1;
    let mIdx = -1;

    for (let c = 0; c < colCount; c++) {
      const vals = sample.map(r => String(r[c] || '').trim()).filter(Boolean);
      if (!vals.length) continue;
      if (dIdx === -1 && vals.filter(v => DAY_VALUE_RE.test(v)).length >= Math.ceil(vals.length * 0.6)) {
        dIdx = c;
      }
    }
    for (let c = 0; c < colCount; c++) {
      if (c === dIdx) continue;
      const vals = sample.map(r => String(r[c] || '').trim()).filter(Boolean);
      if (!vals.length) continue;
      if (rIdx === -1 && vals.filter(v => isPureKana(v)).length >= Math.ceil(vals.length * 0.7)) {
        rIdx = c;
      }
    }
    for (let c = 0; c < colCount; c++) {
      if (c === dIdx || c === rIdx) continue;
      const vals = sample.map(r => String(r[c] || '').trim()).filter(Boolean);
      if (!vals.length) continue;
      if (wIdx === -1 && vals.filter(v => /^[a-zA-Z][a-zA-Z\s'-]+$/.test(v) || hasJapaneseChars(v)).length >= Math.ceil(vals.length * 0.5)) {
        wIdx = c;
      }
    }
    // If all words are pure kana and rIdx grabbed the word col, swap back
    if (wIdx === -1 && rIdx !== -1) { wIdx = rIdx; rIdx = -1; }
    if (wIdx === -1) wIdx = (dIdx === 0 && colCount > 1) ? 1 : 0;

    for (let c = 0; c < colCount; c++) {
      if (c === dIdx || c === wIdx || c === rIdx) continue;
      const vals = sample.map(r => String(r[c] || '').trim()).filter(Boolean);
      if (!vals.length) continue;
      if (mIdx === -1 && vals.filter(v => /[\uAC00-\uD7A3]/.test(v)).length >= Math.ceil(vals.length * 0.5)) {
        mIdx = c;
      }
    }
    if (mIdx === -1) {
      for (let c = 0; c < colCount; c++) {
        if (c !== dIdx && c !== wIdx && c !== rIdx) { mIdx = c; break; }
      }
      if (mIdx === -1) mIdx = Math.min(colCount - 1, wIdx + 1);
    }

    return { day: dIdx, word: wIdx, reading: rIdx, meaning: mIdx, example: -1, trans: -1 };
  };

  /* =========================================================================
     STORAGE MANAGER (v6 Lossless + Gzip Time Machine + Smart Merge + Share)
     ========================================================================= */
  const Storage = {
    db: null,
    fileHandle: null,
    savedHandle: null,
    writeTimer: null,
    _lastDailySnapDate: null,
    _snapBusy: false,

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
        books: [createSampleBook(), createJlptSampleBook()],
        activityLog: {},
        unsavedChanges: 0,
        lastBackupAt: null,
        _jlptSampleSeeded: true,
        settings: { ttsAccent: 'en-US', skipMastered: true, themeAccent: 'indigo', showFurigana: true }
      };
      // One-time seed of JLPT N3 sample deck for existing pre-beta_9 users (never re-added if user later deletes it)
      if (!data._jlptSampleSeeded) {
        const hasAnyJa = data.books.some(b => b.id === 'book_jlpt_n3_sample' || b.lang === 'ja' || isJapanesePurpose(b.purpose));
        if (!hasAnyJa) {
          data.books.push(createJlptSampleBook());
        }
        data._jlptSampleSeeded = true;
      }
      data.books.forEach(b => {
        b.purpose = b.purpose || '기타';
        b.lang = b.lang || (isJapanesePurpose(b.purpose) ? 'ja' : 'en');
        b.dayOrder = (b.dayOrder || []).map(normDay);
        b.words = (b.words || []).map(w => ({
          ...w,
          day: normDay(w.day),
          reading: String(w.reading || ''),
          example: String(w.example || ''),
          translation: String(w.translation || w.exKo || '')
        }));
        b.dayProgress = b.dayProgress || {};
        b.wordStats = b.wordStats || {};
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
      data.savedAt = Number(data.savedAt || 0);
      const mergedSettings = {
        ttsAccent: 'en-US',
        skipMastered: true,
        themeAccent: 'indigo',
        showFurigana: true,
        ...(data.settings || {})
      };
      if (!VALID_THEME_IDS.has(mergedSettings.themeAccent)) mergedSettings.themeAccent = 'indigo';
      data.settings = mergedSettings;
      return data;
    },

    async load() {
      await this.openDB();
      let lsData = null;
      try {
        const raw = localStorage.getItem(CFG.STORE_KEY);
        if (raw) lsData = JSON.parse(raw);
      } catch {}
      const idbData = await this.idbGet('store');
      const lsValid = !!(lsData && Array.isArray(lsData.books) && lsData.books.length);
      const idbValid = !!(idbData && Array.isArray(idbData.books) && idbData.books.length);

      let data = null;
      if (lsValid && idbValid) {
        data = Number(idbData.savedAt || 0) > Number(lsData.savedAt || 0) ? idbData : lsData;
      } else if (idbValid) {
        data = idbData;
      } else if (lsValid) {
        data = lsData;
      }
      if (CFG.FS_OK) this.savedHandle = await this.idbGet('fs_handle');
      await this.refreshSnapshotList();
      return this.normalizeStore(data);
    },

    save(countChange = true) {
      if (countChange && !this.fileHandle) {
        State.store.unsavedChanges = (State.store.unsavedChanges || 0) + 1;
      }
      State.store.savedAt = Math.max(Date.now(), Number(State.store.savedAt || 0) + 1);
      try { localStorage.setItem(CFG.STORE_KEY, JSON.stringify(State.store)); } catch {}
      this.idbSet('store', State.store);

      if (countChange) {
        this.maybeCreateDailySnapshot();
      }

      if (this.fileHandle) {
        if (this.writeTimer) clearTimeout(this.writeTimer);
        this.writeTimer = setTimeout(() => this.writeLinkedFile(), 700);
      }
    },

    /* --- Time Machine Compressed Snapshots (IndexedDB ONLY, Fully Isolated) --- */
    async refreshSnapshotList() {
      try {
        const list = await this.idbGet(CFG.IDB_SNAP_KEY);
        if (Array.isArray(list)) {
          State.backupSnapshots = list.map(s => ({
            id: s.id,
            createdAt: s.createdAt,
            dateKey: s.dateKey || localDateKey(new Date(s.createdAt || Date.now())),
            timeLabel: formatSnapTime(s.createdAt),
            reason: s.reason || '자동 백업',
            bookCount: s.bookCount || 0,
            wordCount: s.wordCount || 0,
            sizeBytes: s.sizeBytes || 0,
            sizeLabel: formatSizeKB(s.sizeBytes || 0),
            compressed: !!s.compressed
          }));
          const today = localDateKey();
          if (list.some(s => s.dateKey === today && s.reason === '일일 자동 백업')) {
            this._lastDailySnapDate = today;
          }
        } else {
          State.backupSnapshots = [];
        }
      } catch {
        State.backupSnapshots = [];
      }
    },

    async createSnapshot(reason = '수동 스냅샷', force = false) {
      if (!this.db || this._snapBusy) return false;
      this._snapBusy = true;
      try {
        const fp = computeStoreFingerprint(State.store);
        const existing = (await this.idbGet(CFG.IDB_SNAP_KEY)) || [];
        if (!force && existing.length && existing[0].fingerprint === fp) {
          return false;
        }
        const jsonText = JSON.stringify(State.store);
        const packed = await compressJsonText(jsonText);
        const wordCount = (State.store.books || []).reduce((s, b) => s + (b.words || []).length, 0);
        const now = Date.now();
        const entry = {
          id: `snap_${now}_${Math.floor(Math.random() * 1000)}`,
          createdAt: now,
          dateKey: localDateKey(new Date(now)),
          reason,
          fingerprint: fp,
          bookCount: (State.store.books || []).length,
          wordCount,
          sizeBytes: packed.sizeBytes,
          rawBytes: packed.rawBytes,
          compressed: packed.compressed,
          payload: packed.payload
        };
        const nextList = [entry, ...existing].slice(0, CFG.MAX_SNAPSHOTS);
        await this.idbSet(CFG.IDB_SNAP_KEY, nextList);
        await this.refreshSnapshotList();
        return true;
      } catch {
        return false;
      } finally {
        this._snapBusy = false;
      }
    },

    maybeCreateDailySnapshot() {
      const today = localDateKey();
      if (this._lastDailySnapDate === today) return;
      this._lastDailySnapDate = today;
      this.createSnapshot('일일 자동 백업', false).catch(() => {});
    },

    async restoreSnapshot(snapId) {
      try {
        const list = (await this.idbGet(CFG.IDB_SNAP_KEY)) || [];
        const target = list.find(s => s.id === snapId);
        if (!target) return showToast('복구할 스냅샷을 찾을 수 없습니다');

        const jsonText = await decompressJsonPayload(target);
        if (!jsonText) return showToast('스냅샷 데이터를 해석할 수 없습니다');
        const parsed = JSON.parse(jsonText);
        if (!Array.isArray(parsed.books) || !parsed.books.length) {
          return showToast('유효한 단어장 데이터가 없는 스냅샷입니다');
        }

        // Safety net: snapshot current state before rolling back
        await this.createSnapshot('복구 직전 자동 백업', false);

        App.Timers.clearAll();
        State.store = this.normalizeStore(parsed);
        this.save(false);
        if (App.UI.applyThemeAccent) App.UI.applyThemeAccent(State.store.settings.themeAccent);
        State.view = 'library';
        State.activeBookId = null;
        App.UI.closeModal();
        App.UI.render();
        showToast(`${formatSnapTime(target.createdAt)} 시점으로 복구했습니다`);
      } catch {
        showToast('스냅샷 복구에 실패했습니다');
      }
    },

    async deleteSnapshot(snapId) {
      try {
        const list = (await this.idbGet(CFG.IDB_SNAP_KEY)) || [];
        const next = list.filter(s => s.id !== snapId);
        await this.idbSet(CFG.IDB_SNAP_KEY, next);
        await this.refreshSnapshotList();
        App.UI.renderModal();
        showToast('스냅샷을 삭제했습니다');
      } catch {}
    },

    /* --- Local File Handle (Chrome/Edge PC) --- */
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

        await this.createSnapshot('로컬 파일 열기 전', false);
        this.fileHandle = h;
        this.savedHandle = h;
        await this.idbSet('fs_handle', h);
        State.store = this.normalizeStore(parsed);
        State.store.unsavedChanges = 0;
        State.store.lastBackupAt = localDateKey();
        this.save(false);
        if (App.UI.applyThemeAccent) App.UI.applyThemeAccent(State.store.settings.themeAccent);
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
          const fileObj = await this.fileHandle.getFile();
          const txt = await fileObj.text();
          let modeUsed = 'file';
          try {
            const parsed = JSON.parse(txt);
            if (Array.isArray(parsed.books) && parsed.books.length) {
              await this.createSnapshot('로컬 파일 재연결 전', false);
              const fileTs = Number(parsed.savedAt || fileObj.lastModified || 0);
              const browserTs = Number(State.store.savedAt || 0);
              const browserNewer = (State.store.unsavedChanges || 0) > 0 || (browserTs > fileTs);
              if (browserNewer) {
                State.store = mergeStores(State.store, parsed, (r) => this.normalizeStore(r));
                modeUsed = 'merged';
              } else {
                State.store = this.normalizeStore(parsed);
                modeUsed = 'file';
              }
            }
          } catch {}
          State.store.unsavedChanges = 0;
          State.store.lastBackupAt = localDateKey();
          if (modeUsed === 'merged') {
            await this.writeLinkedFile();
          }
          this.save(false);
          if (App.UI.applyThemeAccent) App.UI.applyThemeAccent(State.store.settings.themeAccent);
          App.UI.closeModal();
          App.UI.render();
          showToast(modeUsed === 'merged'
            ? '이전 파일에 다시 연결하고 최신 학습 기록을 안전하게 병합했습니다'
            : '이전 파일에 다시 연결되었습니다');
        }
      } catch {
        showToast('재연결에 실패했습니다. 파일을 다시 열어주세요');
      }
    },

    /* --- Export, Native Share & Smart Merge Import --- */
    exportJson() {
      const today = localDateKey();
      State.store.unsavedChanges = 0;
      State.store.lastBackupAt = today;
      this.save(false);
      downloadBlob(JSON.stringify(State.store, null, 2), `voca_trainer_backup_${today}.json`, 'application/json');
      App.UI.render();
      showToast('백업 파일(JSON)을 저장했습니다');
    },

    async shareJsonBackup() {
      const today = localDateKey();
      const filename = `voca_trainer_backup_${today}.json`;
      const jsonText = JSON.stringify(State.store, null, 2);
      try {
        if (canNativeShareFile()) {
          const file = new File([jsonText], filename, { type: 'application/json' });
          await navigator.share({
            title: '보카 트레이너 학습 백업',
            text: `보카 트레이너 백업 파일 (${today})`,
            files: [file]
          });
          State.store.unsavedChanges = 0;
          State.store.lastBackupAt = today;
          this.save(false);
          App.UI.render();
          showToast('백업 파일을 공유했습니다');
          return;
        }
      } catch (e) {
        if (e?.name === 'AbortError') return;
      }
      this.exportJson();
    },

    canNativeShareFile,

    exportBookCsv(book) {
      if (!book || !book.words.length) return showToast('내보낼 단어가 없습니다');
      const isJa = isJapaneseBook(book);
      const rows = isJa
        ? [
          ['DAY', '단어', '읽기', '뜻', '예문', '해석', '내 메모', '별표'],
          ...book.words.map(w => [
            w.day || '', w.word || '', w.reading || '', w.meaning || '',
            w.example || '', w.translation || '', book.memos?.[w.id] || '', book.bookmarks?.[w.id] ? 'Y' : ''
          ])
        ]
        : [
          ['DAY', '영단어', '뜻', '예문', '해석', '내 메모', '별표'],
          ...book.words.map(w => [
            w.day || '', w.word || '', w.meaning || '',
            w.example || '', w.translation || '', book.memos?.[w.id] || '', book.bookmarks?.[w.id] ? 'Y' : ''
          ])
        ];
      const safeName = String(book.name || 'vocab').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'vocab';
      downloadBlob(toCsvString(rows), `${safeName}_${localDateKey()}.csv`, 'text/csv;charset=utf-8;');
      showToast(`'${book.name}' CSV 파일을 내보냈습니다`);
    },

    downloadSampleTemplate(lang = 'en') {
      const isJa = lang === 'ja';
      const rows = isJa
        ? [
          ['DAY', '단어', '읽기', '뜻', '예문', '해석'],
          ['DAY 1', '準備', 'じゅんび', '명. 준비', '会議の前に資料の準備を終わらせました。', '회의 전에 자료 준비를 끝냈습니다.'],
          ['DAY 1', '影響', 'えいきょう', '명. 영향', '強い台風が電車に大きな影響を与えた。', '강한 태풍이 전철에 큰 영향을 주었다.'],
          ['DAY 1', '落ち着く', 'おちつく', '동. 진정하다, 침착해지다', '試験の前は深呼吸して落ち着くことが大切だ。', '시험 전에는 심호흡하고 진정하는 것이 중요하다.'],
          ['DAY 2', '結果', 'けっか', '명. 결과', '毎日練習した結果、試験に合格できた。', '매일 연습한 결과 시험에 합격할 수 있었다.'],
          ['DAY 2', '説明', 'せつめい', '명. 설명', '先生が新しい文法をわかりやすく説明してくれた。', '선생님이 새 문법을 이해하기 쉽게 설명해 주셨다.']
        ]
        : [
          ['DAY', '영단어', '뜻', '예문', '해석'],
          ['DAY 1', 'submit', 'v. 제출하다', 'All applicants must submit their resumes by Friday.', '모든 지원자는 금요일까지 이력서를 제출해야 한다.'],
          ['DAY 1', 'confirm', 'v. 확인하다', 'Please confirm your attendance at the meeting.', '회의 참석 여부를 확인해 주세요.'],
          ['DAY 1', 'postpone', 'v. 연기하다', 'We had to postpone the launch due to bad weather.', '악천후로 인해 출시를 연기해야 했다.'],
          ['DAY 2', 'implement', 'v. 시행하다', 'The company will implement a new remote work policy.', '회사는 새로운 원격 근무 정책을 시행할 것이다.'],
          ['DAY 2', 'allocate', 'v. 배정하다', 'We need to allocate more budget to marketing.', '마케팅에 더 많은 예산을 배정해야 한다.']
        ];

      const filenameBase = isJa ? 'voca_trainer_jlpt_sample' : 'voca_trainer_english_sample';
      try {
        if (typeof window !== 'undefined' && window.XLSX && window.XLSX.utils) {
          const wb = window.XLSX.utils.book_new();
          const ws = window.XLSX.utils.aoa_to_sheet(rows);
          window.XLSX.utils.book_append_sheet(wb, ws, isJa ? 'JLPT 단어장' : '영어 단어장');
          const out = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
          downloadBlob(
            new Uint8Array(out),
            `${filenameBase}.xlsx`,
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          );
          showToast(`${isJa ? 'JLPT 일본어' : '영어'} 엑셀 양식(.xlsx)을 다운로드했습니다`);
          return;
        }
      } catch {}
      downloadBlob(toCsvString(rows), `${filenameBase}.csv`, 'text/csv;charset=utf-8;');
      showToast(`${isJa ? 'JLPT 일본어' : '영어'} 샘플 CSV 파일을 다운로드했습니다`);
    },

    importJsonFile(file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(ev.target.result);
          if (!Array.isArray(parsed.books) || !parsed.books.length) throw new Error();
          const wordCount = parsed.books.reduce((s, b) => s + (b.words || []).length, 0);
          State.importPending = {
            filename: file.name,
            parsed,
            bookCount: parsed.books.length,
            wordCount
          };
          State.modal = 'importBackupMode';
          App.UI.renderModal();
        } catch {
          showToast('올바른 보카 트레이너 JSON 파일이 아닙니다');
        }
      };
      reader.readAsText(file);
    },

    async applyPendingImport(mode = 'merge') {
      const pending = State.importPending;
      if (!pending || !pending.parsed) return;
      await this.createSnapshot(mode === 'merge' ? '스마트 병합 전' : '백업 덮어쓰기 전', false);

      App.Timers.clearAll();
      if (mode === 'merge') {
        State.store = mergeStores(State.store, pending.parsed, (r) => this.normalizeStore(r));
      } else {
        State.store = this.normalizeStore(pending.parsed);
        State.store.unsavedChanges = 0;
        State.store.lastBackupAt = localDateKey();
      }
      State.importPending = null;
      this.save(false);
      if (App.UI.applyThemeAccent) App.UI.applyThemeAccent(State.store.settings.themeAccent);
      State.view = 'library';
      State.activeBookId = null;
      App.UI.closeModal();
      App.UI.render();
      showToast(mode === 'merge' ? '기존 기록과 백업을 스마트 병합했습니다' : '백업 데이터로 전체 복원했습니다');
    },

    mergeStores(cur, inc) {
      return mergeStores(cur, inc, (r) => this.normalizeStore(r));
    },

    async resetAll() {
      await this.createSnapshot('전체 초기화 전', false);
      App.Timers.clearAll();
      const keptTheme = State.store.settings?.themeAccent || 'indigo';
      State.store = this.normalizeStore(null);
      State.store.settings.themeAccent = keptTheme;
      this.save(false);
      State.view = 'library';
      State.activeBookId = null;
      App.UI.closeModal();
      App.UI.render();
      showToast('모든 학습 데이터가 초기 상태로 리셋되었습니다');
    }
  };

  /* =========================================================================
     LOSSLESS CSV / TSV / EXCEL (.xlsx, .xls) IMPORTER
     ========================================================================= */
  const cleanCellStr = (v) => String(v == null ? '' : v)
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\r?\n+/g, ' ')
    .trim();

  const extractSheetRowsSafely = (ws) => {
    if (!ws || !window.XLSX?.utils) return [];
    // Non-destructive copy of cell values with safe merged-cell expansion
    const aoa = window.XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
    if (!Array.isArray(aoa) || !aoa.length) return [];

    // Expand merged cells ONLY into rows that already contain at least one non-empty cell
    const merges = Array.isArray(ws['!merges']) ? ws['!merges'] : [];
    const range = ws['!ref'] ? window.XLSX.utils.decode_range(ws['!ref']) : { s: { r: 0, c: 0 } };
    const rOff = range.s.r || 0;
    const cOff = range.s.c || 0;

    for (const m of merges) {
      const sr = m.s.r - rOff;
      const sc = m.s.c - cOff;
      const er = m.e.r - rOff;
      const ec = m.e.c - cOff;
      const baseVal = cleanCellStr(aoa[sr]?.[sc]);
      if (!baseVal) continue;
      for (let r = sr; r <= er && r < aoa.length; r++) {
        const row = aoa[r];
        if (!Array.isArray(row) || !row.some(c => cleanCellStr(c))) continue;
        for (let c = sc; c <= ec; c++) {
          if (!cleanCellStr(row[c])) row[c] = baseVal;
        }
      }
    }

    let maxCols = 0;
    const cleaned = [];
    for (const rawRow of aoa) {
      if (!Array.isArray(rawRow)) continue;
      const r = rawRow.map(cleanCellStr);
      if (!r.some(Boolean)) continue;
      if (r.length > maxCols) maxCols = r.length;
      cleaned.push(r);
    }
    return cleaned.map(r => {
      while (r.length < maxCols) r.push('');
      return r;
    });
  };

  const detectFillDownCandidate = (rows, cols, hasHeader) => {
    if (!rows.length || cols.day === -1) return false;
    const start = hasHeader ? 1 : 0;
    let seenDay = false;
    for (let i = start; i < rows.length; i++) {
      const r = rows[i];
      const d = (r[cols.day] || '').trim();
      const w = (r[cols.word] || '').trim();
      const m = (r[cols.meaning] || '').trim();
      if (d) seenDay = true;
      else if (seenDay && w && m) return true;
    }
    return false;
  };

  const detectKanaParenCandidate = (rows, cols, hasHeader) => {
    if (!rows.length || cols.word === -1) return false;
    const start = hasHeader ? 1 : 0;
    let hits = 0;
    for (let i = start; i < Math.min(rows.length, start + 60); i++) {
      const w = (rows[i]?.[cols.word] || '').trim();
      if (splitKanaParen(w)) hits++;
    }
    return hits >= 1;
  };

  const autoDetectPurposeFromRows = (rows, cols, hasHeader, curPurpose) => {
    const start = hasHeader ? 1 : 0;
    const sample = rows.slice(start, start + 25).map(r => String(r[cols.word] || '').trim()).filter(Boolean);
    if (!sample.length) return curPurpose;
    const jpCount = sample.filter(hasJapaneseChars).length;
    if (jpCount >= Math.ceil(sample.length * 0.5)) {
      return isJapanesePurpose(curPurpose) ? curPurpose : 'JLPT N3';
    }
    return isJapanesePurpose(curPurpose) ? '토익' : curPurpose;
  };

  const CSV = {
    detectHasHeader,
    detectCols,

    parseText(text, delimiter = null) {
      if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
      if (!delimiter) {
        const firstLine = text.split(/\r?\n/, 1)[0] || '';
        delimiter = ((firstLine.match(/\t/g) || []).length > (firstLine.match(/,/g) || []).length) ? '\t' : ',';
      }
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
          else if (ch === delimiter) { row.push(cleanCellStr(field)); field = ''; }
          else if (ch === '\r' && nx === '\n') { row.push(cleanCellStr(field)); if (row.some(Boolean)) rows.push(row); row = []; field = ''; i++; }
          else if (ch === '\n' || ch === '\r') { row.push(cleanCellStr(field)); if (row.some(Boolean)) rows.push(row); row = []; field = ''; }
          else field += ch;
        }
      }
      if (field || row.length) { row.push(cleanCellStr(field)); if (row.some(Boolean)) rows.push(row); }
      return rows;
    },

    isSupportedImportFile(filename) {
      const low = String(filename || '').toLowerCase();
      return /\.(csv|tsv|xlsx|xls|ods)$/.test(low);
    },

    handleFile(file) {
      if (!file) return;
      const lowName = file.name.toLowerCase();
      const isExcel = /\.(xlsx|xls|ods)$/.test(lowName);

      State.csv.filename = file.name;
      State.csv.name = file.name.replace(/\.(csv|tsv|xlsx|xls|ods)$/i, '');
      State.csv.isExcel = isExcel;
      State.csv.skippedOpen = false;

      const reader = new FileReader();
      reader.onload = (ev) => {
        State.csv.buffer = ev.target.result;
        if (isExcel) {
          this.parseExcelBuffer(State.csv.buffer);
        } else {
          State.csv.sheetNames = [];
          State.csv.selectedSheet = '';
          State.csv.sheetAsDay = false;
          State.csv.rawSheetMap = null;
          this.decode('utf-8', true);
        }
      };
      reader.readAsArrayBuffer(file);
    },

    parseExcelBuffer(buffer) {
      if (!buffer) return;
      if (typeof window === 'undefined' || !window.XLSX) {
        return showToast('엑셀 파서 모듈을 불러오지 못했습니다. 페이지를 새로고침해 주세요.');
      }
      try {
        const wb = window.XLSX.read(new Uint8Array(buffer), { type: 'array', cellDates: false });
        const rawSheetMap = {};
        const validSheets = [];
        for (const sName of (wb.SheetNames || [])) {
          const rows = extractSheetRowsSafely(wb.Sheets[sName]);
          if (rows.length) {
            rawSheetMap[sName] = rows;
            validSheets.push(sName);
          }
        }
        if (!validSheets.length) {
          State.csv.rows = [];
          showToast('엑셀 파일에서 읽을 수 있는 데이터 행을 찾지 못했습니다');
          return App.UI.renderModal();
        }
        State.csv.rawSheetMap = rawSheetMap;
        State.csv.sheetNames = validSheets;
        State.csv.selectedSheet = validSheets[0];
        // Auto-suggest sheetAsDay if 2+ sheets look like DAY/Unit sheets
        const dayLikeSheets = validSheets.filter(n => DAY_VALUE_RE.test(n.trim())).length;
        State.csv.sheetAsDay = validSheets.length >= 2 && dayLikeSheets >= Math.ceil(validSheets.length * 0.6);
        this.rebuildRows(true);
        App.UI.renderModal();
      } catch {
        showToast('엑셀 파일을 읽는 중 오류가 발생했습니다. 파일 형식을 확인해 주세요.');
      }
    },

    decode(enc, autoSwitch = false) {
      if (!State.csv.buffer) return;
      let txt = new TextDecoder(enc).decode(State.csv.buffer);
      if (autoSwitch && enc === 'utf-8' && txt.includes('\uFFFD')) {
        enc = 'euc-kr';
        txt = new TextDecoder('euc-kr').decode(State.csv.buffer);
      }
      State.csv.encoding = enc;
      State.csv.rawRows = this.parseText(txt);
      this.rebuildRows(true);
      App.UI.renderModal();
    },

    rebuildRows(redetectAll = true) {
      let rows = [];
      if (State.csv.isExcel && State.csv.rawSheetMap) {
        if (State.csv.sheetAsDay && State.csv.sheetNames.length > 1) {
          let headerAdded = false;
          let maxCols = 0;
          for (const sName of State.csv.sheetNames) {
            const sRows = State.csv.rawSheetMap[sName] || [];
            if (!sRows.length) continue;
            const sHasHdr = detectHasHeader(sRows);
            if (sHasHdr && !headerAdded) {
              rows.unshift(['DAY', ...sRows[0]]);
              headerAdded = true;
            }
            const start = sHasHdr ? 1 : 0;
            for (let i = start; i < sRows.length; i++) {
              rows.push([sName, ...sRows[i]]);
            }
          }
          rows.forEach(r => { if (r.length > maxCols) maxCols = r.length; });
          rows = rows.map(r => {
            const copy = [...r];
            while (copy.length < maxCols) copy.push('');
            return copy;
          });
        } else {
          const target = State.csv.rawSheetMap[State.csv.selectedSheet] ? State.csv.selectedSheet : State.csv.sheetNames[0];
          State.csv.selectedSheet = target || '';
          rows = (State.csv.rawSheetMap[target] || []).map(r => [...r]);
        }
      } else {
        rows = (State.csv.rawRows || []).map(r => [...r]);
      }

      State.csv.rows = rows;
      if (redetectAll) {
        State.csv.hasHeader = detectHasHeader(rows);
        State.csv.cols = detectCols(rows, State.csv.hasHeader);
        if (State.csv.isExcel && State.csv.sheetAsDay) {
          State.csv.cols.day = 0;
        }
        State.csv.purpose = autoDetectPurposeFromRows(rows, State.csv.cols, State.csv.hasHeader, State.csv.purpose);
      }
      this.refreshAssistFlags(redetectAll);
    },

    refreshAssistFlags(autoEnable = false) {
      const { rows, cols, hasHeader } = State.csv;
      const canFill = detectFillDownCandidate(rows, cols, hasHeader);
      const canSplit = detectKanaParenCandidate(rows, cols, hasHeader);
      State.csv.hasFillDownCandidate = canFill;
      State.csv.hasKanaParenCandidate = canSplit;
      if (autoEnable) {
        State.csv.fillDownDay = canFill;
        State.csv.splitKanaParen = canSplit && cols.reading === -1;
      } else {
        if (!canFill) State.csv.fillDownDay = false;
        if (!canSplit) State.csv.splitKanaParen = false;
      }
    },

    /** Single source of truth used by BOTH preview validation report and actual deck save */
    extractWordsWithReport(csvState = State.csv) {
      const rows = csvState.rows || [];
      const cols = csvState.cols || { day: -1, word: 0, reading: -1, meaning: 1, example: -1, trans: -1 };
      const startRow = csvState.hasHeader !== false ? 1 : 0;
      const words = [];
      const dayOrder = [];
      const skipped = [];

      let idx = 0;
      let lastValidDay = '';
      const baseTs = Date.now();

      for (let i = startRow; i < rows.length; i++) {
        const r = rows[i] || [];
        let word = cleanCellStr(r[cols.word]);
        let reading = cols.reading !== -1 ? cleanCellStr(r[cols.reading]) : '';
        const meaning = cleanCellStr(r[cols.meaning]);
        const example = cols.example !== -1 ? cleanCellStr(r[cols.example]) : '';
        const translation = cols.trans !== -1 ? cleanCellStr(r[cols.trans]) : '';

        if (!word && !meaning) {
          skipped.push({ rowNum: i + 1, reason: '단어·뜻 모두 비어 있음', preview: r.filter(Boolean).slice(0, 3).join(' | ') || '(빈 행)' });
          continue;
        }
        if (!word || !meaning) {
          skipped.push({
            rowNum: i + 1,
            reason: !word ? '단어 누락' : '뜻 누락',
            preview: [word || '(단어 없음)', meaning || '(뜻 없음)'].join(' · ')
          });
          continue;
        }

        if (csvState.splitKanaParen && !reading) {
          const split = splitKanaParen(word);
          if (split) {
            word = split.word;
            reading = split.reading;
          }
        }

        let rawDay = cols.day !== -1 ? cleanCellStr(r[cols.day]) : '';
        if (cols.day !== -1) {
          if (rawDay) {
            lastValidDay = rawDay;
          } else if (csvState.fillDownDay && lastValidDay) {
            rawDay = lastValidDay;
          }
        }

        let day = cols.day !== -1
          ? (rawDay || `DAY ${Math.floor(idx / 30) + 1}`)
          : `DAY ${Math.floor(idx / 30) + 1}`;
        if (/^\d+$/.test(day)) day = `DAY ${day}`;
        day = normDay(day);

        if (!dayOrder.includes(day)) dayOrder.push(day);
        words.push({
          id: `w_${baseTs}_${idx}`,
          day,
          word,
          reading,
          meaning,
          example,
          translation
        });
        idx++;
      }

      return {
        words,
        dayOrder,
        skipped,
        totalDataRows: Math.max(0, rows.length - startRow)
      };
    }
  };

  App.Storage = Storage;
  App.CSV = CSV;
})();
