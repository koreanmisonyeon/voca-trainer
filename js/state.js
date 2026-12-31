(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG, Utils } = App;

  const createInitialFocusState = () => ({
    mode: null,
    day: 'DAY 1',
    step: 'scan',
    // Step 1: Scan
    scanItems: [],
    scanIdx: 0,
    scanRevealed: false,
    scanUnknownIds: [],
    scanHistory: [],
    scanLastDone: false,
    scanAiLoading: false,
    // Step 2: Quiz / Mock / Wrong / Bookmark / AI Focus
    quizSets: [],
    setIdx: 0,
    qIdx: 0,
    qAnswered: false,
    qTypedValue: '',
    quizMode: 'auto',
    quizEndTs: 0,
    quizTotalMs: 0,
    quizFrozenRemainMs: 0,
    qFeedback: null,
    qAiLoading: false,
    totalAnswered: 0,
    totalCorrect: 0,
    wrongItems: [],
    graduatedCount: 0,
    requeue: [],
    startTime: 0,
    sessionElapsedSec: 0,
    // Step 3: Sentence
    s3Items: [],
    s3Idx: 0,
    s3Loading: false,
    s3AiGrading: false,
    s3Result: null,
    s3UserInput: '',
    // Word Match (60s integrated countdown)
    matchPool: [],
    matchRoundPools: [],
    matchRound: 0,
    matchMaxRounds: CFG.MATCH_MAX_ROUNDS,
    matchLeft: [],
    matchRight: [],
    matchSelLeft: null,
    matchSelRight: null,
    matchMatchedIds: [],
    matchShakeIds: [],
    matchCombo: 0,
    matchMaxCombo: 0,
    matchMistakes: 0,
    matchStart: 0,
    matchEndTs: 0,
    matchDurationMs: CFG.MATCH_DURATION_MS,
    matchTotalPairs: CFG.MATCH_MAX_ROUNDS * CFG.MATCH_PAIRS_PER_ROUND,
    matchCompletedPairs: 0,
    matchTimeout: false,
    matchElapsedSec: 0
  });

  const State = {
    store: { books: [], activityLog: {}, unsavedChanges: 0, lastBackupAt: null, settings: { ttsAccent: 'en-US' } },
    view: 'library', // 'library' | 'book' | 'focus'
    activeBookId: null,
    activeTab: 'study', // 'study' | 'practice' | 'growth'
    selectedDayByBook: {},
    brandMenuOpen: false,
    roundPopoverOpen: false,
    mobileMenuOpen: false,
    deckMenuId: null,

    modal: null,
    targetBookId: null,
    renamePurpose: '토익',
    renameDraftName: '',

    mockScope: 'learned', // 'learned' | 'all' | 'wrong' | 'bookmark'
    mockCount: 10,
    matchScope: 'recent', // 'recent' | 'wrong' | 'bookmark' | 'random'

    growthSub: 'wrong', // 'wrong' | 'bookmark' | 'memo' | 'all'
    growthDayFilter: 'ALL',
    growthSearch: '',
    growthLimit: CFG.NOTES_PAGE_SIZE,
    notesCollapsed: true,
    aiReportCollapsed: true,
    aiReportLoading: false,
    chartExpanded: false,

    wordEditor: null,

    csv: {
      buffer: null,
      rows: [],
      encoding: 'utf-8',
      filename: '',
      name: '',
      purpose: '토익',
      cols: { day: -1, word: 0, meaning: 1, example: -1, trans: -1 }
    },
    apiModal: {
      draftKey: '',
      model: 'gemini-flash-latest',
      showKey: false,
      statusText: '',
      statusType: '',
      availableModels: [],
      loadingModels: false,
      canForceSave: false
    },

    /** Monotonic request tokens to discard stale async AI responses */
    reqSeq: { tip: 0, grade: 0, sentences: 0, diagnosis: 0, apiTest: 0 },

    focus: createInitialFocusState()
  };

  /** Unified Timer & Debounce Controller (prevents orphaned timers on exit) */
  const Timers = {
    quiz: null,
    match: null,
    timeouts: new Set(),
    memoTimer: null,
    memoFlushFn: null,

    setTimeout(fn, ms) {
      const id = window.setTimeout(() => {
        this.timeouts.delete(id);
        fn();
      }, ms);
      this.timeouts.add(id);
      return id;
    },

    clearTimeout(id) {
      if (id == null) return;
      window.clearTimeout(id);
      this.timeouts.delete(id);
    },

    scheduleMemoSave(fn, ms = 350) {
      if (this.memoTimer) window.clearTimeout(this.memoTimer);
      this.memoFlushFn = fn;
      this.memoTimer = window.setTimeout(() => {
        this.memoTimer = null;
        const cb = this.memoFlushFn;
        this.memoFlushFn = null;
        if (cb) cb();
      }, ms);
    },

    flushMemoSave() {
      if (this.memoTimer) {
        window.clearTimeout(this.memoTimer);
        this.memoTimer = null;
      }
      if (this.memoFlushFn) {
        const cb = this.memoFlushFn;
        this.memoFlushFn = null;
        cb();
      }
    },

    clearAll() {
      if (this.quiz) { clearInterval(this.quiz); this.quiz = null; }
      if (this.match) { clearInterval(this.match); this.match = null; }
      for (const id of this.timeouts) window.clearTimeout(id);
      this.timeouts.clear();
      this.flushMemoSave();
      try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch {}
    }
  };

  /* =========================================================================
     DOMAIN SELECTORS & METRICS (Pure helpers shared by Engine & Views)
     ========================================================================= */
  const getBook = () => State.store.books.find(b => b.id === State.activeBookId) || State.store.books[0];

  const getSelectedDay = (book) => {
    if (!book || !book.dayOrder.length) return 'DAY 1';
    const saved = State.selectedDayByBook[book.id];
    if (saved && book.dayOrder.includes(saved)) return saved;
    const rKey = `r${book.currentRound || 1}`;
    const rec = book.dayOrder.find(d => book.dayProgress[d]?.[rKey]?.status !== 'done') || book.dayOrder[0];
    State.selectedDayByBook[book.id] = rec;
    return rec;
  };

  const getDayStatus = (book, day) => {
    const rKey = `r${book.currentRound || 1}`;
    const rec = book.dayProgress[day]?.[rKey];
    if (!rec) return { code: 'unstarted', label: '미학습', badge: 'badge-muted' };
    if (rec.status === 'done') {
      const words = book.words.filter(w => w.day === day);
      const hasWeak = words.some(w => book.wordStats[w.id]?.status === 'weak');
      const hasUnseen = words.some(w => !book.wordStats[w.id] || book.wordStats[w.id].status === 'unseen');
      if (words.length > 0 && (rec.bestAcc || 0) >= 90 && !hasWeak && !hasUnseen) {
        return { code: 'mastered', label: '완전 정복', badge: 'badge-amber' };
      }
      return { code: 'done', label: '1차 완료', badge: 'badge-mint' };
    }
    return { code: 'inprogress', label: '진행 중', badge: 'badge-brand' };
  };

  /** Single-pass word metrics for a book (avoids redundant O(N) filters) */
  const getBookWordCounts = (book, dayFilter = 'ALL') => {
    let total = 0;
    let weak = 0;
    let bookmark = 0;
    let memo = 0;
    let mastered = 0;
    let learning = 0;
    let unseen = 0;

    for (const w of book.words) {
      if (dayFilter && dayFilter !== 'ALL' && w.day !== dayFilter) continue;
      total++;
      const st = book.wordStats[w.id]?.status || 'unseen';
      if (st === 'mastered') mastered++;
      else if (st === 'learning') learning++;
      else if (st === 'weak') weak++;
      else unseen++;
      if (book.bookmarks?.[w.id]) bookmark++;
      if (book.memos[w.id] && book.memos[w.id].trim()) memo++;
    }

    return { total, weak, bookmark, memo, mastered, learning, unseen };
  };

  const filterBookWords = (book, sub, query, dayFilter = 'ALL') => {
    const q = (query || '').trim().toLowerCase();
    return book.words.filter(w => {
      if (dayFilter && dayFilter !== 'ALL' && w.day !== dayFilter) return false;
      if (sub === 'wrong' && book.wordStats[w.id]?.status !== 'weak') return false;
      if (sub === 'bookmark' && !book.bookmarks?.[w.id]) return false;
      if (sub === 'memo' && !(book.memos[w.id] && book.memos[w.id].trim())) return false;
      if (!q) return true;
      return w.word.toLowerCase().includes(q)
        || w.meaning.toLowerCase().includes(q)
        || (book.memos[w.id] || '').toLowerCase().includes(q);
    });
  };

  /** Ebbinghaus spaced-repetition due DAYs (D+1, D+3, D+7, D+14) */
  const getDueReviewDays = (book, todayKey = Utils.localDateKey()) => {
    if (!book || !Array.isArray(book.dayOrder)) return [];
    const rKey = `r${book.currentRound || 1}`;
    const intervals = CFG.REVIEW_INTERVALS;
    const due = [];

    for (const day of book.dayOrder) {
      const rec = book.dayProgress[day]?.[rKey];
      if (!rec || rec.status !== 'done' || !rec.lastCompletedAt) continue;
      const stage = Number(rec.reviewStage || 0);
      if (stage >= intervals.length) continue;
      const targetInterval = intervals[stage];
      const elapsed = Utils.daysBetween(rec.lastCompletedAt, todayKey);
      if (elapsed >= targetInterval) {
        due.push({ day, elapsed, stage, targetInterval });
      }
    }

    due.sort((a, b) => b.elapsed - a.elapsed);
    return due;
  };

  /** Calm backup status descriptor based on lastBackupAt rather than raw change count */
  const getBackupStatus = (fileHandle) => {
    if (CFG.FS_OK && fileHandle) {
      return { pillLabel: '파일 연동 중', pillClass: 'mint', dotClass: 'dot-mint', urgent: false, detail: '로컬 파일에 실시간 자동 저장 중' };
    }
    const dirty = Number(State.store.unsavedChanges || 0);
    const last = State.store.lastBackupAt || null;
    if (!last) {
      if (dirty === 0) {
        return { pillLabel: '자동 저장됨', pillClass: 'mint', dotClass: 'dot-mint', urgent: false, detail: '브라우저 자동 저장 활성화 (아직 JSON 백업 없음)' };
      }
      return { pillLabel: '마지막 백업 없음', pillClass: 'amber', dotClass: 'dot-amber', urgent: true, detail: '브라우저 자동 저장 중 · JSON 백업을 권장합니다' };
    }
    const elapsed = Math.max(0, Utils.daysBetween(last));
    if (dirty === 0) {
      return {
        pillLabel: elapsed === 0 ? '오늘 백업됨' : `백업 · ${elapsed}일 전`,
        pillClass: 'mint',
        dotClass: 'dot-mint',
        urgent: false,
        detail: `마지막 백업: ${last}`
      };
    }
    if (elapsed >= 7) {
      return {
        pillLabel: `백업 · ${elapsed}일 전`,
        pillClass: 'amber',
        dotClass: 'dot-amber',
        urgent: true,
        detail: `마지막 백업: ${last} (${elapsed}일 경과)`
      };
    }
    return {
      pillLabel: elapsed === 0 ? '백업 · 오늘' : `백업 · ${elapsed}일 전`,
      pillClass: '',
      dotClass: 'dot-mint',
      urgent: false,
      detail: `마지막 백업: ${last} · 브라우저 자동 저장 중`
    };
  };

  const logActivity = (n = 1, dateKey = Utils.localDateKey()) => {
    const next = (State.store.activityLog[dateKey] || 0) + n;
    if (next <= 0) delete State.store.activityLog[dateKey];
    else State.store.activityLog[dateKey] = next;
    return dateKey;
  };

  App.State = State;
  App.Timers = Timers;
  App.Domain = {
    createInitialFocusState,
    getBook,
    getSelectedDay,
    getDayStatus,
    getBookWordCounts,
    filterBookWords,
    getDueReviewDays,
    getBackupStatus,
    logActivity
  };
})();
