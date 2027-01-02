(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG, Utils } = App;

  const createInitialCsvState = () => ({
    buffer: null,
    isExcel: false,
    sheetNames: [],
    selectedSheet: '',
    sheetAsDay: false,
    rawSheetMap: null,
    rawRows: [],
    rows: [],
    encoding: 'utf-8',
    filename: '',
    name: '',
    purpose: '토익',
    hasHeader: true,
    fillDownDay: false,
    hasFillDownCandidate: false,
    splitKanaParen: false,
    hasKanaParenCandidate: false,
    cols: { day: -1, word: 0, reading: -1, meaning: 1, example: -1, trans: -1 },
    skippedOpen: false
  });

  const createInitialFocusState = () => ({
    mode: null, // 'day' | 'wrong' | 'bookmark' | 'aiFocus' | 'mock' | 'match'
    day: 'DAY 1',
    step: 'scan', // 'scan' | 'quiz' | 'sentence' | 'match' | 'complete'
    showFurigana: true,
    // Step 1: Word Browse (단어 보기) + Full Undo Stack
    scanItems: [],
    scanIdx: 0,
    scanRevealed: false,
    scanHistory: [],
    scanLastDone: false,
    // Step 2: DAY Quiz & 3-Type Mock Exam
    quizSets: [],
    setIdx: 0,
    qIdx: 0,
    qAnswered: false,
    qTypedValue: '',
    quizMode: 'auto', // 'auto' | 'jp_reading' | 'blank' | 'lc' | 'typing'
    quizEndTs: 0,
    quizTotalMs: 0,
    quizFrozenRemainMs: 0,
    qFeedback: null,
    qOverrideUsed: false,
    qPrevStatSnapshot: null,
    qAutoAdvancing: false,
    qAutoSec: 0,
    qAutoPaused: false,
    totalAnswered: 0,
    totalCorrect: 0,
    dayTotalAnswered: 0,
    dayTotalCorrect: 0,
    wrongItems: [],
    graduatedCount: 0,
    requeue: [],
    startTime: 0,
    sessionElapsedSec: 0,
    // Step 3: Sentence Training (Duolingo-style Word Bank)
    s3Items: [],
    s3Idx: 0,
    s3Answered: false,
    s3Ok: false,
    s3FlexibleOk: false,
    s3CanOverride: false,
    s3OverrideUsed: false,
    s3PrevStatSnapshot: null,
    // Word Match (60s integrated countdown)
    matchMode: 'meaning', // 'meaning' | 'reading' (JP only)
    matchPool: [],
    matchRoundPools: [],
    matchRound: 0,
    matchMaxRounds: CFG.MATCH_MAX_ROUNDS,
    matchLeft: [],
    matchRight: [],
    matchSelLeft: null,
    matchSelRight: null,
    matchMatchedIds: [],
    matchEverMatchedIds: [],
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
    store: {
      books: [],
      activityLog: {},
      unsavedChanges: 0,
      lastBackupAt: null,
      settings: { ttsAccent: 'en-US', skipMastered: true, themeAccent: 'indigo', showFurigana: true }
    },
    view: 'library', // 'library' | 'book' | 'focus'
    activeBookId: null,
    activeTab: 'study', // 'study' | 'practice' | 'growth'
    selectedDayByBook: {},
    brandMenuOpen: false,
    roundPopoverOpen: false,
    settingsPopoverOpen: false,
    practicePopover: null, // 'mockScope' | 'mockCount' | 'matchScope' | 'matchMode' | null
    deckMenuId: null,

    modal: null,
    targetBookId: null,
    renamePurpose: '토익',
    renameDraftName: '',

    mockScope: 'learned', // 'learned' | 'all' | 'wrong' | 'bookmark'
    mockCount: 10,
    matchScope: 'recent', // 'recent' | 'wrong' | 'bookmark' | 'random'
    matchMode: 'meaning', // 'meaning' | 'reading'

    growthSub: 'wrong', // 'wrong' | 'bookmark' | 'memo' | 'all'
    growthDayFilter: 'ALL',
    growthSearch: '',
    growthLimit: CFG.NOTES_PAGE_SIZE,
    dayGridCollapsed: true,
    notesCollapsed: true,
    aiReportCollapsed: true,
    aiReportLoading: false,
    chartExpanded: false,

    wordEditor: null,
    exampleGenModal: null, // { day, missingCount, loading, progressText, errorText }
    dismissedExampleDays: {},

    backupSnapshots: [],
    snapshotsExpanded: false,
    importPending: null, // { filename, parsed, bookCount, wordCount }

    csv: createInitialCsvState(),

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

    reqSeq: { diagnosis: 0, apiTest: 0, exampleGen: 0 },

    focus: createInitialFocusState()
  };

  /** Unified Timer & Debounce Controller */
  const Timers = {
    quiz: null,
    match: null,
    autoAdvanceInterval: null,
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
      if (this.autoAdvanceInterval) { clearInterval(this.autoAdvanceInterval); this.autoAdvanceInterval = null; }
      for (const id of this.timeouts) window.clearTimeout(id);
      this.timeouts.clear();
      this.flushMemoSave();
      try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch {}
    }
  };

  /* =========================================================================
     DOMAIN SELECTORS, JLPT HELPERS, EXAMPLE ELIGIBILITY & SNAPSHOT METRICS
     ========================================================================= */
  const getBook = () => State.store.books.find(b => b.id === State.activeBookId) || State.store.books[0];

  const isJapaneseBook = (book) => Utils.isJapaneseBook(book);

  const getSelectedDay = (book) => {
    if (!book || !book.dayOrder.length) return 'DAY 1';
    const saved = State.selectedDayByBook[book.id];
    if (saved && book.dayOrder.includes(saved)) return saved;
    const rKey = `r${book.currentRound || 1}`;
    const rec = book.dayOrder.find(d => book.dayProgress[d]?.[rKey]?.status !== 'done') || book.dayOrder[0];
    State.selectedDayByBook[book.id] = rec;
    return rec;
  };

  const hasValidExample = (w) => !!(w && w.example && w.example.trim().length > 0);
  const hasValidSentencePair = (w) => !!(hasValidExample(w) && w.translation && w.translation.trim().length > 0);
  const hasKanjiReadingPair = (w) => !!(w && Utils.hasKanji(w.word) && w.reading && w.reading.trim().length > 0);

  const getDayExampleStats = (book, day) => {
    if (!book) return { total: 0, withExample: 0, withBoth: 0, missingExample: 0, allHaveExample: false, allReadyForSentence: false };
    const words = book.words.filter(w => w.day === day);
    const total = words.length;
    const withExample = words.filter(hasValidExample).length;
    const withBoth = words.filter(hasValidSentencePair).length;
    const missingExample = total - withExample;
    return {
      total,
      withExample,
      withBoth,
      missingExample,
      allHaveExample: total > 0 && missingExample === 0,
      allReadyForSentence: total > 0 && withBoth === total
    };
  };

  const getDayExampleWords = (book, day) => {
    if (!book) return [];
    return book.words.filter(w => w.day === day && hasValidSentencePair(w));
  };

  const hasQuizBlankCandidates = (focus = State.focus) => {
    const curSet = focus?.quizSets?.[focus.setIdx];
    if (!curSet || !Array.isArray(curSet.items)) return false;
    return curSet.items.some(it => !!Utils.makeBlank(it.wordObj?.example, it.wordObj?.word, it.wordObj?.reading));
  };

  const hasQuizReadingCandidates = (focus = State.focus) => {
    const curSet = focus?.quizSets?.[focus.setIdx];
    if (!curSet || !Array.isArray(curSet.items)) return false;
    return curSet.items.some(it => hasKanjiReadingPair(it.wordObj));
  };

  const getMatchReadingEligibleWords = (book) => {
    if (!book) return [];
    return book.words.filter(hasKanjiReadingPair);
  };

  const getMockEligibleWords = (book, scope = State.mockScope) => {
    if (!book) return [];
    let pool = book.words;
    if (scope === 'wrong') {
      pool = book.words.filter(w => Utils.normalizeWordStatus(book.wordStats[w.id]?.status) === 'weak');
    } else if (scope === 'bookmark') {
      pool = book.words.filter(w => !!book.bookmarks?.[w.id]);
    } else if (scope === 'learned') {
      const learned = book.dayOrder.filter(d => Object.keys(book.dayProgress[d] || {}).length > 0);
      pool = learned.length ? book.words.filter(w => learned.includes(w.day)) : [];
    }
    return pool.filter(hasValidSentencePair);
  };

  const getDayStatus = (book, day) => {
    const rKey = `r${book.currentRound || 1}`;
    const rec = book.dayProgress[day]?.[rKey];
    if (!rec) return { code: 'unstarted', label: '미학습', badge: 'badge-muted', dot: 'dot-gray', bestAcc: null };
    if (rec.status === 'done') {
      const words = book.words.filter(w => w.day === day);
      const hasWeak = words.some(w => Utils.normalizeWordStatus(book.wordStats[w.id]?.status) === 'weak');
      const hasUnseen = words.some(w => Utils.normalizeWordStatus(book.wordStats[w.id]?.status) === 'unseen');
      const allMastered = words.length > 0 && words.every(w => Utils.normalizeWordStatus(book.wordStats[w.id]?.status) === 'mastered');
      if (allMastered || (words.length > 0 && (rec.bestAcc || 0) >= 90 && !hasWeak && !hasUnseen)) {
        return { code: 'mastered', label: '완전 정복', badge: 'badge-amber', dot: 'dot-amber', bestAcc: rec.bestAcc ?? 100 };
      }
      return { code: 'done', label: '완료', badge: 'badge-mint', dot: 'dot-mint', bestAcc: rec.bestAcc ?? null };
    }
    return { code: 'inprogress', label: '진행 중', badge: 'badge-brand', dot: 'dot-brand', bestAcc: rec.bestAcc || null };
  };

  const isRoundFullyCompleted = (book) => {
    if (!book || !book.dayOrder.length) return false;
    const rKey = `r${book.currentRound || 1}`;
    return book.dayOrder.every(d => book.dayProgress[d]?.[rKey]?.status === 'done');
  };

  const getBookWordCounts = (book, dayFilter = 'ALL') => {
    let total = 0;
    let weak = 0;
    let familiar = 0;
    let proficient = 0;
    let mastered = 0;
    let unseen = 0;
    let bookmark = 0;
    let memo = 0;

    for (const w of book.words) {
      if (dayFilter && dayFilter !== 'ALL' && w.day !== dayFilter) continue;
      total++;
      const st = Utils.normalizeWordStatus(book.wordStats[w.id]?.status);
      if (st === 'mastered') mastered++;
      else if (st === 'proficient') proficient++;
      else if (st === 'familiar') familiar++;
      else if (st === 'weak') weak++;
      else unseen++;
      if (book.bookmarks?.[w.id]) bookmark++;
      if (book.memos[w.id] && book.memos[w.id].trim()) memo++;
    }

    return { total, weak, familiar, proficient, mastered, unseen, bookmark, memo };
  };

  const filterBookWords = (book, sub, query, dayFilter = 'ALL') => {
    const q = (query || '').trim().toLowerCase();
    const qHira = q ? Utils.toHiragana(Utils.romajiToHiragana(q, true)) : '';
    return book.words.filter(w => {
      if (dayFilter && dayFilter !== 'ALL' && w.day !== dayFilter) return false;
      if (sub === 'wrong' && Utils.normalizeWordStatus(book.wordStats[w.id]?.status) !== 'weak') return false;
      if (sub === 'bookmark' && !book.bookmarks?.[w.id]) return false;
      if (sub === 'memo' && !(book.memos[w.id] && book.memos[w.id].trim())) return false;
      if (!q) return true;
      return w.word.toLowerCase().includes(q)
        || (w.reading || '').toLowerCase().includes(q)
        || (qHira && Utils.toHiragana(w.reading || '').includes(qHira))
        || w.meaning.toLowerCase().includes(q)
        || (book.memos[w.id] || '').toLowerCase().includes(q);
    });
  };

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

  const getRecent7DaysPace = () => {
    const dayLabels = ['일', '월', '화', '수', '목', '금', '토'];
    const today = new Date();
    const bars = [];
    let maxVal = 1;
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - i);
      const key = Utils.localDateKey(dt);
      const cnt = Number(State.store.activityLog?.[key] || 0);
      if (cnt > maxVal) maxVal = cnt;
      bars.push({
        key,
        label: dayLabels[dt.getDay()],
        count: cnt,
        isToday: i === 0
      });
    }
    bars.forEach(b => {
      b.pct = b.count > 0 ? Math.max(14, Math.round((b.count / maxVal) * 100)) : 8;
    });

    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - i);
      const key = Utils.localDateKey(dt);
      if ((State.store.activityLog?.[key] || 0) > 0) streak++;
      else if (i > 0) break;
    }

    return {
      bars,
      todayCount: bars[bars.length - 1]?.count || 0,
      streak
    };
  };

  const recordDailySnapshot = (book, { solvedDelta = 0, wrongDelta = 0 } = {}, dateKey = Utils.localDateKey()) => {
    if (!book) return;
    book.dailySnapshots = book.dailySnapshots || {};
    const prev = book.dailySnapshots[dateKey] || {
      solved: 0,
      wrong: 0,
      weakCount: 0,
      familiarCount: 0,
      proficientCount: 0,
      masteredCount: 0,
      doneDays: 0,
      totalDays: book.dayOrder.length
    };
    const counts = getBookWordCounts(book);
    const rKey = `r${book.currentRound || 1}`;
    const doneDays = book.dayOrder.filter(d => book.dayProgress[d]?.[rKey]?.status === 'done').length;

    const solved = Math.max(0, (prev.solved || 0) + solvedDelta);
    const wrong = Math.max(0, (prev.wrong || 0) + wrongDelta);
    book.dailySnapshots[dateKey] = {
      solved,
      wrong,
      acc: solved > 0 ? Math.round(((solved - wrong) / solved) * 100) : null,
      weakCount: counts.weak,
      familiarCount: counts.familiar,
      proficientCount: counts.proficient,
      masteredCount: counts.mastered,
      doneDays,
      totalDays: book.dayOrder.length
    };

    const keys = Object.keys(book.dailySnapshots).sort();
    if (keys.length > 60) {
      keys.slice(0, keys.length - 60).forEach(k => delete book.dailySnapshots[k]);
    }
  };

  const getRecentActive7DaysSummary = (book) => {
    const activeDates = Object.keys(State.store.activityLog || {})
      .filter(d => (State.store.activityLog[d] || 0) > 0)
      .sort()
      .slice(-7);

    const snaps = activeDates.map(date => {
      const s = book.dailySnapshots?.[date];
      return {
        date,
        activity: State.store.activityLog[date] || 0,
        solved: s?.solved ?? 0,
        wrong: s?.wrong ?? 0,
        weakCount: s?.weakCount ?? null,
        doneDays: s?.doneDays ?? null,
        totalDays: s?.totalDays ?? book.dayOrder.length
      };
    });

    const recentMocks = (book.history || [])
      .filter(h => h.type === 'mock' && (!activeDates.length || activeDates.includes(h.date)))
      .slice(-7);

    const withWeak = snaps.filter(x => x.weakCount != null);
    let wrongChangeRate = '데이터 부족';
    if (withWeak.length >= 2) {
      const firstW = withWeak[0].weakCount;
      const lastW = withWeak[withWeak.length - 1].weakCount;
      const diff = lastW - firstW;
      const pct = firstW > 0 ? Math.round((diff / firstW) * 100) : (lastW > 0 ? 100 : 0);
      wrongChangeRate = `${firstW}개 → ${lastW}개 (${diff >= 0 ? '+' : ''}${diff}개, ${diff >= 0 ? '+' : ''}${pct}%)`;
    } else if (withWeak.length === 1) {
      wrongChangeRate = `${withWeak[0].weakCount}개 (1일 기록)`;
    }

    const rKey = `r${book.currentRound || 1}`;
    const doneDays = book.dayOrder.filter(d => book.dayProgress[d]?.[rKey]?.status === 'done').length;
    const progressPct = book.dayOrder.length ? Math.round((doneDays / book.dayOrder.length) * 100) : 0;

    return { activeDates, snaps, recentMocks, wrongChangeRate, doneDays, totalDays: book.dayOrder.length, progressPct };
  };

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
      return { pillLabel: '백업 없음', pillClass: 'amber', dotClass: 'dot-amber', urgent: true, detail: '브라우저 자동 저장 중 · JSON 백업을 권장합니다' };
    }
    const elapsed = Math.max(0, Utils.daysBetween(last));
    if (dirty === 0) {
      return {
        pillLabel: elapsed === 0 ? '오늘 백업됨' : `${elapsed}일 전`,
        pillClass: 'mint',
        dotClass: 'dot-mint',
        urgent: false,
        detail: `마지막 백업: ${last}`
      };
    }
    if (elapsed >= 7) {
      return {
        pillLabel: `${elapsed}일 전`,
        pillClass: 'amber',
        dotClass: 'dot-amber',
        urgent: true,
        detail: `마지막 백업: ${last} (${elapsed}일 경과)`
      };
    }
    return {
      pillLabel: elapsed === 0 ? '오늘' : `${elapsed}일 전`,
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
    createInitialCsvState,
    createInitialFocusState,
    getBook,
    isJapaneseBook,
    getSelectedDay,
    hasValidExample,
    hasValidSentencePair,
    hasKanjiReadingPair,
    getDayExampleStats,
    getDayExampleWords,
    hasQuizBlankCandidates,
    hasQuizReadingCandidates,
    getMatchReadingEligibleWords,
    getMockEligibleWords,
    getDayStatus,
    isRoundFullyCompleted,
    getBookWordCounts,
    filterBookWords,
    getDueReviewDays,
    getRecent7DaysPace,
    recordDailySnapshot,
    getRecentActive7DaysSummary,
    getBackupStatus,
    logActivity
  };
})();
