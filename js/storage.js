(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG, Utils, State } = App;
  const { normDay, localDateKey, showToast, createSampleBook } = Utils;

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

  const detectCsvCols = (rows) => {
    const hdr = rows[0] || [];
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
  };

  /* =========================================================================
     STORAGE MANAGER (localStorage + IndexedDB + File System Access API)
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
      const data = (raw && Array.isArray(raw.books) && raw.books.length) ? raw : {
        books: [createSampleBook()],
        activityLog: {},
        unsavedChanges: 0,
        lastBackupAt: null,
        settings: { ttsAccent: 'en-US' }
      };
      data.books.forEach(b => {
        b.dayOrder = (b.dayOrder || []).map(normDay);
        b.words = (b.words || []).map(w => ({ ...w, day: normDay(w.day) }));
        b.dayProgress = b.dayProgress || {};
        b.wordStats = b.wordStats || {};
        b.memos = b.memos || {};
        b.bookmarks = b.bookmarks || {};
        b.aiTips = b.aiTips || {};
        b.daySentences = b.daySentences || {};
        b.lastAiReport = b.lastAiReport || null;
        b.history = b.history || [];
        b.currentRound = b.currentRound || 1;
        b.lastStudiedDay = b.lastStudiedDay ? normDay(b.lastStudiedDay) : null;
      });
      data.activityLog = data.activityLog || {};
      data.unsavedChanges = Number(data.unsavedChanges || 0);
      data.lastBackupAt = data.lastBackupAt || null;
      data.settings = { ttsAccent: 'en-US', ...(data.settings || {}) };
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
        const today = localDateKey();
        const w = await this.fileHandle.createWritable();
        await w.write(JSON.stringify({ ...State.store, unsavedChanges: 0, lastBackupAt: today }, null, 2));
        await w.close();
        State.store.unsavedChanges = 0;
        State.store.lastBackupAt = today;
        try { localStorage.setItem(CFG.STORE_KEY, JSON.stringify(State.store)); } catch {}
        App.UI.render();
      } catch {
        this.fileHandle = null;
        App.UI.render();
        showToast('파일 실시간 연동이 끊겼습니다. 다시 연결해 주세요.');
      }
    },

    async createLinkedFile() {
      try {
        const h = await window.showSaveFilePicker({
          suggestedName: 'voca_trainer_data.json',
          types: [{ description: 'JSON', accept: { 'application/json': ['.json'] } }]
        });
        this.fileHandle = h;
        this.savedHandle = h;
        await this.idbSet('fs_handle', h);
        await this.writeLinkedFile();
        App.UI.closeModal();
        showToast(`실시간 연동 시작: ${h.name}`);
      } catch {}
    },

    async openLinkedFile() {
      try {
        const [h] = await window.showOpenFilePicker({
          types: [{ description: 'JSON', accept: { 'application/json': ['.json'] } }]
        });
        const f = await h.getFile();
        const parsed = JSON.parse(await f.text());
        const books = parsed.books || parsed.decks;
        if (!Array.isArray(books) || !books.length) throw new Error('Invalid');
        App.Timers.clearAll();
        State.store = this.normalizeStore({ ...parsed, books, unsavedChanges: 0, lastBackupAt: localDateKey() });
        this.fileHandle = h;
        this.savedHandle = h;
        await this.idbSet('fs_handle', h);
        this.save(false);
        App.UI.closeModal();
        State.view = 'library';
        State.activeBookId = null;
        App.UI.render();
        showToast(`파일 연결 및 복원 완료: ${h.name}`);
      } catch (e) {
        if (e?.name !== 'AbortError') showToast('올바른 보카 트레이너 JSON 파일이 아닙니다');
      }
    },

    async reconnectSaved() {
      if (!this.savedHandle) return;
      try {
        const perm = await this.savedHandle.requestPermission({ mode: 'readwrite' });
        if (perm === 'granted') {
          this.fileHandle = this.savedHandle;
          await this.writeLinkedFile();
          App.UI.closeModal();
          showToast(`이전 파일 다시 연결됨: ${this.fileHandle.name}`);
        }
      } catch {
        showToast('파일을 다시 선택해 연결해 주세요');
      }
    },

    exportJson() {
      App.Timers.flushMemoSave();
      const today = localDateKey();
      const clean = { ...State.store, unsavedChanges: 0, lastBackupAt: today };
      downloadBlob(
        JSON.stringify(clean, null, 2),
        `voca_trainer_backup_${today.replace(/-/g, '')}.json`,
        'application/json'
      );
      State.store.unsavedChanges = 0;
      State.store.lastBackupAt = today;
      this.save(false);
      App.UI.render();
      showToast('백업 파일이 저장되었습니다 (API 키 제외)');
    },

    exportBookCsv(book) {
      if (!book) return;
      App.Timers.flushMemoSave();
      const rows = [['DAY', '영단어', '뜻', '예문', '해석', '내 메모']];
      book.words.forEach(w => {
        rows.push([w.day, w.word, w.meaning, w.example || '', w.translation || '', book.memos[w.id] || '']);
      });
      downloadBlob(toCsvString(rows), `${book.name}.csv`, 'text/csv;charset=utf-8;');
      showToast('CSV 파일이 내보내기 되었습니다');
    },

    downloadSampleCsv() {
      const rows = [
        ['DAY', '영단어', '뜻', '예문', '해석'],
        ['DAY 1', 'submit', '제출하다', 'All applicants must submit their resumes by Friday.', '모든 지원자는 금요일까지 이력서를 제출해야 한다.'],
        ['DAY 1', 'confirm', '확인하다', 'Please call the front desk to confirm your reservation.', '예약을 확인하려면 프런트에 전화해 주세요.'],
        ['DAY 2', 'eligible', '자격이 있는', 'Full-time staff are eligible for the health benefit.', '정규직 직원은 건강 복지 혜택을 받을 자격이 있다.']
      ];
      downloadBlob(toCsvString(rows), 'voca_sample.csv', 'text/csv;charset=utf-8;');
      showToast('샘플 CSV 양식이 다운로드되었습니다');
    },

    importJsonFile(file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(ev.target.result);
          const books = parsed.books || parsed.decks;
          if (!Array.isArray(books) || !books.length) throw new Error();
          App.Timers.clearAll();
          State.store = this.normalizeStore({ ...parsed, books, unsavedChanges: 0, lastBackupAt: parsed.lastBackupAt || localDateKey() });
          this.save(false);
          App.UI.closeModal();
          State.view = 'library';
          State.activeBookId = null;
          App.UI.render();
          showToast('백업 데이터를 복원했습니다');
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
     RFC-4180 CSV PARSER (With Persistent Column Mapping Detection)
     ========================================================================= */
  const CSV = {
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
        try {
          new TextDecoder('utf-8', { fatal: true }).decode(State.csv.buffer);
          this.decode('utf-8');
        } catch {
          this.decode('euc-kr');
        }
      };
      reader.readAsArrayBuffer(file);
    },

    decode(enc) {
      if (!State.csv.buffer) return;
      State.csv.encoding = enc;
      State.csv.rows = this.parseText(new TextDecoder(enc).decode(State.csv.buffer));
      if (State.csv.rows.length < 2) { showToast('유효한 CSV 데이터가 아닙니다'); return; }
      State.csv.cols = detectCsvCols(State.csv.rows);
      App.UI.renderModal();
    }
  };

  App.Storage = Storage;
  App.CSV = CSV;
})();
