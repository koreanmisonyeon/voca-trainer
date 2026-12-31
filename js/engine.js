(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG, Utils, State, Timers, Domain, Storage, Gemini } = App;
  const { normDay, localDateKey, shuffle, makeBlank, getTimerVisual, getPurposeProfile, showToast, speak } = Utils;
  const { createInitialFocusState, getBook, logActivity } = Domain;

  /* =========================================================================
     INTERNAL HELPERS
     ========================================================================= */
  const resetFocus = (overrides = {}) => {
    Object.assign(State.focus, createInitialFocusState(), overrides);
  };

  const applyTimerVisualToDom = (vis, barId) => {
    const ring = document.getElementById('radial-timer-ring');
    const txt = document.getElementById('radial-timer-text');
    const wrap = document.getElementById('radial-timer-wrap');
    const bar = document.getElementById(barId);

    if (ring) {
      ring.style.strokeDashoffset = vis.dashOffset;
      ring.style.stroke = vis.color;
    }
    if (txt) {
      txt.textContent = `${vis.sec}s`;
      txt.style.color = vis.urgent ? '#DC2626' : 'var(--text-1)';
    }
    if (wrap) wrap.classList.toggle('timer-urgent', vis.urgent);
    if (bar) {
      bar.style.width = `${vis.barPct}%`;
      bar.style.backgroundColor = vis.color;
      bar.classList.toggle('timer-urgent', vis.urgent);
    }
  };

  const formatQuotaToast = (err, fallbackMsg) => {
    if (err?.status === 429) {
      const sec = err.retrySec ?? Gemini.parseRetrySeconds(err.detail);
      return sec
        ? `무료 AI 할당량 초과 (약 ${sec}초 후 재시도 가능)`
        : '무료 AI 할당량이 초과되었습니다. 잠시 후 다시 시도해 주세요.';
    }
    return fallbackMsg;
  };

  /**
   * Pick up to `count` distractors prioritizing same-DAY words (higher semantic discrimination)
   * while strictly deduplicating keys against the correct answer and among distractors.
   */
  const pickDistractors = (book, targetWord, keyFn, count = 3) => {
    const targetKey = keyFn(targetWord);
    const used = new Set([targetKey]);
    const picked = [];

    const tryAddFrom = (candidates) => {
      for (const c of shuffle(candidates)) {
        if (picked.length >= count) break;
        if (c.id === targetWord.id) continue;
        const k = keyFn(c);
        if (!k || used.has(k)) continue;
        used.add(k);
        picked.push(c);
      }
    };

    const sameDay = book.words.filter(x => x.id !== targetWord.id && x.day === targetWord.day);
    tryAddFrom(sameDay);

    if (picked.length < count) {
      const otherDays = book.words.filter(x => x.id !== targetWord.id && x.day !== targetWord.day);
      tryAddFrom(otherDays);
    }
    return picked;
  };

  const buildQuizSets = (book, words, round, includeZeroSet) => {
    const profile = getPurposeProfile(book.purpose);
    const rKey = round >= 3 ? 3 : round === 2 ? 2 : 1;
    const pattern = profile.quizPatterns[rKey] || ['meaning', 'blank', 'lc'];
    const sets = [];

    if (includeZeroSet) {
      const prevWeak = book.words.filter(w => book.wordStats[w.id]?.status === 'weak' && !words.some(x => x.id === w.id));
      if (prevWeak.length) {
        sets.push({
          title: '0세트 (누적 오답)',
          items: shuffle(prevWeak).slice(0, 8).map((w, idx) => ({
            wordObj: w,
            type: round >= 2 ? pattern[idx % pattern.length] : 'meaning'
          }))
        });
      }
    }

    for (let i = 0; i < words.length; i += 10) {
      const chunk = words.slice(i, i + 10).map((w, idx) => ({
        wordObj: w,
        type: pattern[idx % pattern.length]
      }));
      sets.push({ title: `세트 ${sets.length + 1}`, items: chunk });
    }
    return sets;
  };

  /* =========================================================================
     LAUNCHERS (DAY / WRONG / BOOKMARK / AI FOCUS / MOCK)
     ========================================================================= */
  const launchDayStep = (dayStr, step) => {
    Timers.clearAll();
    const book = getBook();
    const day = normDay(dayStr);
    const words = book.words.filter(w => w.day === day);
    if (!words.length) return showToast('이 DAY에 단어가 없습니다');

    State.selectedDayByBook[book.id] = day;
    book.lastStudiedDay = day;
    const rKey = `r${book.currentRound || 1}`;
    if (!book.dayProgress[day]) book.dayProgress[day] = {};
    if (!book.dayProgress[day][rKey]) book.dayProgress[day][rKey] = { status: 'inprogress', bestAcc: 0 };
    Storage.save(false);

    resetFocus({
      mode: 'day',
      day,
      step,
      scanItems: [...words],
      quizSets: buildQuizSets(book, shuffle(words), book.currentRound || 1, true),
      startTime: Date.now()
    });

    State.view = 'focus';
    State.modal = null;
    State.brandMenuOpen = false;
    State.roundPopoverOpen = false;
    State.mobileMenuOpen = false;
    App.UI.render();

    if (step === 'scan') {
      const w = State.focus.scanItems[0];
      if (w) speak(w.word, (book.currentRound || 1) >= 3 ? 1.2 : 1.0);
    } else if (step === 'quiz') {
      prepareQuizQuestion(false);
    } else if (step === 'sentence') {
      loadStep3Sentences(false);
    }
  };

  const launchQuizPool = (mode, title, words, emptyMsg) => {
    Timers.clearAll();
    const book = getBook();
    if (!words.length) return showToast(emptyMsg);

    resetFocus({
      mode,
      day: title,
      step: 'quiz',
      quizSets: buildQuizSets(book, shuffle(words), book.currentRound || 1, false),
      startTime: Date.now()
    });
    State.view = 'focus';
    State.modal = null;
    App.UI.render();
    prepareQuizQuestion(false);
  };

  const launchWrongQuiz = () => {
    const book = getBook();
    const weak = book.words.filter(w => book.wordStats[w.id]?.status === 'weak');
    launchQuizPool('wrong', '오답 집중 복습', weak, '현재 누적 오답이 없습니다');
  };

  const launchBookmarkQuiz = () => {
    const book = getBook();
    const starred = book.words.filter(w => !!book.bookmarks?.[w.id]);
    launchQuizPool('bookmark', '별표 단어 집중 복습', starred, '별표로 저장된 단어가 없습니다');
  };

  const launchAiFocusQuiz = () => {
    const book = getBook();
    const focusList = book?.lastAiReport?.focusWords || [];
    if (!focusList.length) return showToast('AI 진단에서 추출된 집중 단어가 없습니다');

    const wanted = new Set(focusList.map(x => String(x.word || '').trim().toLowerCase()).filter(Boolean));
    const matched = book.words.filter(w => wanted.has(w.word.trim().toLowerCase()));
    if (!matched.length) {
      return showToast('현재 단어장에서 일치하는 집중 단어를 찾지 못했습니다');
    }
    launchQuizPool('aiFocus', 'AI 집중 단어 복습', matched, '복습할 집중 단어가 없습니다');
  };

  const launchMockExam = () => {
    Timers.clearAll();
    const book = getBook();
    let pool = book.words;
    if (State.mockScope === 'wrong') {
      pool = book.words.filter(w => book.wordStats[w.id]?.status === 'weak');
    } else if (State.mockScope === 'bookmark') {
      pool = book.words.filter(w => !!book.bookmarks?.[w.id]);
    } else if (State.mockScope === 'learned') {
      const learned = book.dayOrder.filter(d => Object.keys(book.dayProgress[d] || {}).length > 0);
      if (!learned.length) {
        return showToast('아직 학습한 DAY가 없습니다. 전체 단어장을 선택하거나 먼저 DAY를 학습해 주세요');
      }
      pool = book.words.filter(w => learned.includes(w.day));
    }
    if (!pool.length) return showToast('출제할 단어가 없습니다');

    const weak = pool.filter(w => book.wordStats[w.id]?.status === 'weak');
    const rest = shuffle(pool.filter(w => book.wordStats[w.id]?.status !== 'weak'));
    const selected = [...shuffle(weak), ...rest].slice(0, Math.min(State.mockCount, pool.length));
    const profile = getPurposeProfile(book.purpose);
    const mockPattern = profile.mockPattern || ['blank', 'meaning', 'lc'];

    resetFocus({
      mode: 'mock',
      day: '전 범위 통합 모의고사',
      step: 'quiz',
      quizSets: [{
        title: '모의고사',
        items: selected.map((w, i) => ({ wordObj: w, type: mockPattern[i % mockPattern.length] }))
      }],
      startTime: Date.now()
    });
    State.view = 'focus';
    State.modal = null;
    App.UI.render();
    prepareQuizQuestion(false);
  };

  /* =========================================================================
     STEP 1: SCAN + FULL UNDO STACK
     ========================================================================= */
  const rollbackScanEntry = (entry, book, f) => {
    if (!entry) return;
    if (entry.prevStat) book.wordStats[entry.wordId] = { ...entry.prevStat };
    else delete book.wordStats[entry.wordId];

    if (!entry.known) {
      const idx = f.scanUnknownIds.lastIndexOf(entry.wordId);
      if (idx !== -1) f.scanUnknownIds.splice(idx, 1);
    }
    logActivity(-1, entry.dateKey);
  };

  const markScanWord = (known) => {
    Timers.flushMemoSave();
    const f = State.focus;
    const book = getBook();
    const w = f.scanItems[f.scanIdx];
    if (!w) return;

    if (f.scanLastDone && f.scanHistory.length) {
      const top = f.scanHistory[f.scanHistory.length - 1];
      if (top.idx === f.scanIdx && top.wordId === w.id) {
        rollbackScanEntry(f.scanHistory.pop(), book, f);
      }
      f.scanLastDone = false;
    }

    const prevStat = book.wordStats[w.id] ? { ...book.wordStats[w.id] } : null;
    const dateKey = localDateKey();

    f.scanHistory.push({ idx: f.scanIdx, wordId: w.id, known, prevStat, dateKey });

    if (!known) {
      f.scanUnknownIds.push(w.id);
      const cur = book.wordStats[w.id] || { status: 'unseen', wrongCount: 0, streak: 0 };
      book.wordStats[w.id] = { status: 'weak', wrongCount: (cur.wrongCount || 0) + 1, streak: 0 };
    } else if (!book.wordStats[w.id] || book.wordStats[w.id].status === 'unseen') {
      book.wordStats[w.id] = { status: 'learning', wrongCount: 0, streak: 0 };
    }
    logActivity(1, dateKey);
    Storage.save(true);

    if (f.scanIdx < f.scanItems.length - 1) {
      f.scanIdx++;
      f.scanRevealed = false;
      f.scanLastDone = false;
      f.scanAiLoading = false;
      State.reqSeq.tip++;
      App.UI.render();
      speak(f.scanItems[f.scanIdx].word, (book.currentRound || 1) >= 3 ? 1.2 : 1.0);
    } else {
      f.scanLastDone = true;
      State.modal = 'confirmScanComplete';
      App.UI.render();
    }
  };

  const undoScanWord = () => {
    Timers.flushMemoSave();
    const f = State.focus;
    const book = getBook();
    if (!f.scanHistory.length) return;

    if (f.scanLastDone) {
      const top = f.scanHistory[f.scanHistory.length - 1];
      if (top && top.idx === f.scanIdx) {
        rollbackScanEntry(f.scanHistory.pop(), book, f);
      }
      f.scanLastDone = false;
      if (f.scanHistory.length) {
        const prev = f.scanHistory.pop();
        rollbackScanEntry(prev, book, f);
        f.scanIdx = prev.idx;
      }
      f.scanRevealed = false;
    } else {
      const last = f.scanHistory.pop();
      rollbackScanEntry(last, book, f);
      f.scanIdx = last.idx;
      f.scanRevealed = false;
    }

    f.scanAiLoading = false;
    State.reqSeq.tip++;
    Storage.save(true);
    App.UI.render();
    const curWord = f.scanItems[f.scanIdx];
    if (curWord) speak(curWord.word, (book.currentRound || 1) >= 3 ? 1.2 : 1.0);
    showToast('직전 단어로 되돌렸습니다');
  };

  const startQuizFromScan = () => {
    Timers.flushMemoSave();
    const f = State.focus;
    const book = getBook();
    const marked = f.scanItems.filter(x => f.scanUnknownIds.includes(x.id));
    const rest = shuffle(f.scanItems.filter(x => !f.scanUnknownIds.includes(x.id)));
    f.quizSets = buildQuizSets(book, [...marked, ...rest], book.currentRound || 1, true);
    f.setIdx = 0;
    f.qIdx = 0;
    f.step = 'quiz';
    f.scanLastDone = false;
    State.modal = null;
    prepareQuizQuestion(false);
  };

  /* =========================================================================
     STEP 2: QUIZ ENGINE (Preserves Timer on Mode Switch + Dedup Distractors)
     ========================================================================= */
  const prepareQuizQuestion = (preserveTimer = false) => {
    const f = State.focus;
    const keepTimer = preserveTimer && f.quizEndTs > Date.now() && f.quizTotalMs > 0;
    const savedEndTs = f.quizEndTs;
    const savedTotalMs = f.quizTotalMs;

    Timers.clearAll();
    const curSet = f.quizSets[f.setIdx];
    if (!curSet || !curSet.items[f.qIdx]) return finishQuizStep();

    f.qAnswered = false;
    f.qTypedValue = '';
    f.qFeedback = null;
    f.qAiLoading = false;
    f.quizFrozenRemainMs = 0;
    State.reqSeq.tip++;

    const book = getBook();
    const item = curSet.items[f.qIdx];
    const w = item.wordObj;
    let type = (f.mode !== 'mock' && f.quizMode !== 'auto') ? f.quizMode : item.type;
    let blankSentence = null;
    let blankFallbackNotice = false;

    if (type === 'blank') {
      blankSentence = makeBlank(w.example, w.word);
      if (!blankSentence) {
        type = 'meaning';
        blankFallbackNotice = true;
      }
    }

    if (type === 'blank') {
      const others = pickDistractors(book, w, x => String(x.word || '').trim().toLowerCase(), 3);
      item.choices = shuffle([{ label: w.word, ok: true }, ...others.map(o => ({ label: o.word, ok: false }))]);
    } else if (type === 'meaning' || type === 'lc') {
      const others = pickDistractors(book, w, x => String(x.meaning || '').trim(), 3);
      item.choices = shuffle([{ label: w.meaning, ok: true }, ...others.map(o => ({ label: o.meaning, ok: false }))]);
    } else {
      item.choices = [];
    }

    item.activeType = type;
    item.blankSentence = blankSentence;
    item.blankFallbackNotice = blankFallbackNotice;

    const totalSec = f.mode === 'mock' ? 15 : (book.currentRound === 2 ? 20 : book.currentRound >= 3 ? 15 : 0);
    if (keepTimer && totalSec > 0) {
      f.quizTotalMs = savedTotalMs;
      f.quizEndTs = savedEndTs;
    } else {
      f.quizTotalMs = totalSec * 1000;
      f.quizEndTs = totalSec > 0 ? Date.now() + f.quizTotalMs : 0;
    }

    App.UI.render();

    const rate = (book.currentRound || 1) >= 3 ? 1.2 : 1.0;
    if (type === 'lc' || type === 'meaning') speak(w.word, rate);
    if (type === 'typing') {
      Timers.setTimeout(() => document.getElementById('quiz-typing-input')?.focus(), 40);
    }

    if (totalSec > 0) {
      const tick = () => {
        const remain = Math.max(0, f.quizEndTs - Date.now());
        const vis = getTimerVisual(remain, f.quizTotalMs, 4);
        applyTimerVisualToDom(vis, 'quiz-timer-bar-fill');

        if (remain <= 0) {
          Timers.clearAll();
          if (!State.focus.qAnswered) resolveQuizAnswer(false, -1, true);
        }
      };
      tick();
      Timers.quiz = setInterval(tick, 100);
    }
  };

  const resolveQuizAnswer = (ok, chosenIdx = -1, isTimeout = false) => {
    const f = State.focus;
    if (f.qAnswered) return;
    if (f.quizEndTs > 0) {
      f.quizFrozenRemainMs = Math.max(0, f.quizEndTs - Date.now());
    }
    Timers.clearAll();
    try { document.activeElement?.blur?.(); } catch {}
    f.qAnswered = true;
    f.totalAnswered++;
    logActivity(1);

    const book = getBook();
    const item = f.quizSets[f.setIdx].items[f.qIdx];
    item.chosenIdx = chosenIdx;
    const w = item.wordObj;
    const cur = book.wordStats[w.id] || { status: 'unseen', wrongCount: 0, streak: 0 };
    let graduated = false;

    if (ok) {
      f.totalCorrect++;
      const ns = (cur.streak || 0) + 1;
      if (cur.status === 'weak' && ns >= 2) {
        graduated = true;
        f.graduatedCount++;
        book.wordStats[w.id] = { ...cur, status: 'mastered', streak: ns };
      } else if (ns >= 2) {
        book.wordStats[w.id] = { ...cur, status: 'mastered', streak: ns };
      } else {
        book.wordStats[w.id] = { ...cur, status: cur.status === 'weak' ? 'weak' : 'learning', streak: ns };
      }
    } else {
      f.wrongItems.push(w);
      book.wordStats[w.id] = { status: 'weak', wrongCount: (cur.wrongCount || 0) + 1, streak: 0 };
      if (f.mode === 'day' && (book.currentRound || 1) === 1 && !f.requeue.includes(w.id)) {
        f.requeue.push(w.id);
        f.quizSets[f.setIdx].items.push({ wordObj: w, type: 'meaning' });
      }
    }

    f.qFeedback = { ok, isTimeout, graduated, wordObj: w };
    Storage.save(true);
    App.UI.render();
  };

  const advanceQuizNext = () => {
    Timers.flushMemoSave();
    const f = State.focus;
    const curSet = f.quizSets[f.setIdx];
    if (curSet && f.qIdx + 1 < curSet.items.length) {
      f.qIdx++;
      prepareQuizQuestion(false);
    } else if (f.setIdx + 1 < f.quizSets.length) {
      f.setIdx++;
      f.qIdx = 0;
      prepareQuizQuestion(false);
    } else {
      finishQuizStep();
    }
  };

  const finishQuizStep = () => {
    Timers.clearAll();
    if (State.focus.mode === 'day') {
      State.modal = 'confirmQuizToSentence';
      App.UI.renderModal();
    } else {
      finishSession();
    }
  };

  const proceedToSentenceFromQuiz = () => {
    State.modal = null;
    State.focus.step = 'sentence';
    loadStep3Sentences(false);
  };

  /* =========================================================================
     STEP 3: SENTENCE TRAINING (DAY AI CACHE + AUTO-WEAK / MASTERY SYNC)
     ========================================================================= */
  const loadStep3Sentences = async (useAi = false) => {
    const reqToken = ++State.reqSeq.sentences;
    const book = getBook();
    const f = State.focus;
    const profile = getPurposeProfile(book.purpose);
    book.daySentences = book.daySentences || {};

    f.s3Loading = true;
    f.s3AiGrading = false;
    f.s3Result = null;
    f.s3UserInput = '';
    App.UI.render();

    const todayW = book.words.filter(w => w.day === f.day);
    let items = [];

    if (!useAi && Array.isArray(book.daySentences[f.day]) && book.daySentences[f.day].length) {
      items = book.daySentences[f.day].map(it => ({ ...it }));
    } else if (useAi && Gemini.isConnected()) {
      try {
        const wordList = todayW.slice(0, 6).map(w => `${w.word}(${w.meaning})`).join(', ');
        const prompt = `[${book.purpose || '토익'}] ${profile.sentenceDirective}\n실전 영어 문장 5개를 간결하게 만들어 줘(이모지 금지). 목표 단어: ${wordList}`;
        const res = await Gemini.call(
          prompt,
          {
            type: 'OBJECT',
            properties: {
              items: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    sentence: { type: 'STRING' },
                    chunked: { type: 'STRING' },
                    tip: { type: 'STRING' },
                    targetWord: { type: 'STRING' }
                  },
                  required: ['sentence', 'chunked', 'tip', 'targetWord']
                }
              }
            },
            required: ['items']
          },
          { fast: true, timeoutMs: 18000 }
        );
        if (res?.items?.length) {
          items = res.items.slice(0, 5).map(it => {
            const matched = todayW.find(w => w.word.toLowerCase() === String(it.targetWord || '').trim().toLowerCase());
            return {
              sentence: String(it.sentence || '').trim(),
              chunked: String(it.chunked || '').trim(),
              tip: String(it.tip || '').trim(),
              targetWord: String(it.targetWord || '').trim(),
              wordId: matched?.id || null
            };
          }).filter(it => it.sentence);
          if (items.length) {
            book.daySentences[f.day] = items.map(it => ({ ...it }));
            Storage.save(false);
          }
        }
      } catch (err) {
        if (State.reqSeq.sentences === reqToken) {
          showToast(formatQuotaToast(err, 'AI 예문 생성에 실패해 기본 예문으로 전환합니다'));
        }
      }
    }

    if (State.reqSeq.sentences !== reqToken || State.view !== 'focus' || State.focus.step !== 'sentence') return;

    if (!items.length) {
      const withEx = shuffle(todayW.filter(w => w.example && w.example.trim()));
      const withoutEx = shuffle(todayW.filter(w => !w.example || !w.example.trim()));
      const pool = [...withEx, ...withoutEx];
      for (const w of pool.slice(0, 5)) {
        items.push({
          sentence: (w.example && w.example.trim()) || `${w.word} — ${w.meaning}`,
          chunked: (w.translation && w.translation.trim()) || `${w.word}: ${w.meaning}`,
          tip: `${w.word} = ${w.meaning}`,
          targetWord: w.word,
          wordId: w.id
        });
      }
    }

    f.s3Items = items;
    f.s3Idx = 0;
    f.s3Loading = false;
    App.UI.render();
  };

  const submitSentenceAnswer = async () => {
    const f = State.focus;
    const cur = f.s3Items[f.s3Idx];
    if (!cur) return;

    const inp = document.getElementById('s3-input');
    const ans = inp ? inp.value.trim() : (f.s3UserInput || '').trim();
    f.s3UserInput = ans;

    const book = getBook();
    const willAi = Gemini.isConnected() && !!ans;
    const wordId = cur.wordId || book.words.find(w => w.word.toLowerCase() === (cur.targetWord || '').toLowerCase())?.id || null;

    f.s3Result = {
      score: null,
      scoreText: willAi ? 'AI 채점 중...' : '자가 확인',
      chunked: cur.chunked,
      feedback: willAi
        ? '기본 직독직해를 먼저 확인하세요. AI 점수와 피드백을 불러오는 중입니다.'
        : '핵심 단어의 의미를 잘 잡으셨어요. 아래 해석과 비교해 스스로 체크해 보세요.',
      usedApi: false,
      autoWeak: false,
      autoBoost: false,
      wordId
    };
    f.s3AiGrading = willAi;

    logActivity(2);
    Storage.save(true);
    App.UI.render();

    if (!willAi) return;

    const reqToken = ++State.reqSeq.grade;
    const targetIdx = f.s3Idx;
    try {
      const res = await Gemini.call(
        `[${book.purpose || '토익'}] 문장: "${cur.sentence}"\n핵심단어: "${cur.targetWord || ''}"\n학습자 해석: "${ans}"\n0~100점 점수, 짧은 직독직해, 1줄 피드백을 이모지 없이 JSON으로 줘.`,
        {
          type: 'OBJECT',
          properties: {
            score: { type: 'INTEGER' },
            chunked: { type: 'STRING' },
            feedback: { type: 'STRING' }
          },
          required: ['score', 'chunked', 'feedback']
        },
        { fast: true, timeoutMs: 15000 }
      );

      if (State.reqSeq.grade !== reqToken || State.view !== 'focus' || f.step !== 'sentence' || f.s3Idx !== targetIdx || !f.s3Result) return;

      f.s3AiGrading = false;
      if (res) {
        const score = typeof res.score === 'number' ? Math.max(0, Math.min(100, Math.round(res.score))) : null;
        f.s3Result.score = score;
        f.s3Result.scoreText = score != null ? `${score}점` : '채점 완료';
        f.s3Result.chunked = res.chunked || f.s3Result.chunked;
        f.s3Result.feedback = res.feedback || f.s3Result.feedback;
        f.s3Result.usedApi = true;

        if (score != null && wordId) {
          const curStat = book.wordStats[wordId] || { status: 'unseen', wrongCount: 0, streak: 0 };
          if (score < 60) {
            book.wordStats[wordId] = {
              status: 'weak',
              wrongCount: (curStat.wrongCount || 0) + 1,
              streak: 0
            };
            const wordObj = book.words.find(w => w.id === wordId);
            if (wordObj && !f.wrongItems.some(x => x.id === wordId)) f.wrongItems.push(wordObj);
            f.s3Result.autoWeak = true;
            Storage.save(true);
          } else if (score >= 85) {
            const ns = (curStat.streak || 0) + 1;
            const nextStatus = ns >= 2 ? 'mastered' : (curStat.status === 'weak' ? 'weak' : 'learning');
            book.wordStats[wordId] = { ...curStat, status: nextStatus, streak: ns };
            f.s3Result.autoBoost = true;
            Storage.save(true);
          }
        }
      }
      App.UI.render();
    } catch (err) {
      if (State.reqSeq.grade !== reqToken || State.view !== 'focus' || f.step !== 'sentence' || f.s3Idx !== targetIdx || !f.s3Result) return;
      f.s3AiGrading = false;
      f.s3Result.scoreText = '자가 확인';
      if (err?.status === 429) {
        const sec = err.retrySec ?? Gemini.parseRetrySeconds(err.detail);
        f.s3Result.feedback = sec
          ? `무료 AI 할당량 초과(약 ${sec}초 후 재시도 가능)로 자가 확인으로 전환했습니다.`
          : '무료 AI 할당량이 초과되어 자가 확인으로 전환했습니다. 아래 해석과 비교해 체크해 보세요.';
      } else {
        f.s3Result.feedback = 'AI 채점 응답이 지연되어 자가 확인으로 전환했습니다. 아래 해석과 비교해 체크해 보세요.';
      }
      App.UI.render();
    }
  };

  /* =========================================================================
     AI 1-LINE MNEMONIC TIP & IN-APP COACH DIAGNOSIS
     ========================================================================= */
  const fetchWordAiTip = async (wordId, ctx = 'scan') => {
    if (!Gemini.isConnected()) return showToast('먼저 상단에서 Gemini API를 연동해 주세요');
    const book = getBook();
    const f = State.focus;
    const w = book?.words.find(x => x.id === wordId);
    if (!w) return;

    book.aiTips = book.aiTips || {};
    if (book.aiTips[wordId]) {
      App.UI.render();
      return;
    }

    const reqToken = ++State.reqSeq.tip;
    if (ctx === 'scan') f.scanAiLoading = true;
    else f.qAiLoading = true;
    App.UI.render();

    const profile = getPurposeProfile(book.purpose);
    try {
      const prompt = `[${book.purpose || '토익'}] ${profile.tipDirective}\n단어 "${w.word}"(${w.meaning}) 암기 팁 JSON(이모지 금지): mnemonic(어원·연상법 45자 이내), collocation(시험 핵심 짝꿍·다의어·혼동어 60자 이내).`;
      const res = await Gemini.call(
        prompt,
        {
          type: 'OBJECT',
          properties: {
            mnemonic: { type: 'STRING' },
            collocation: { type: 'STRING' }
          },
          required: ['mnemonic', 'collocation']
        },
        { fast: true, timeoutMs: 12000 }
      );
      if (res?.mnemonic) {
        book.aiTips[wordId] = {
          mnemonic: String(res.mnemonic).trim(),
          collocation: String(res.collocation || '').trim()
        };
        Storage.save(false);
      }
    } catch (err) {
      if (State.reqSeq.tip === reqToken) {
        showToast(formatQuotaToast(err, 'AI 암기 팁 생성에 실패했습니다'));
      }
    } finally {
      if (State.reqSeq.tip === reqToken) {
        if (ctx === 'scan') f.scanAiLoading = false;
        else f.qAiLoading = false;
        if (State.view === 'focus') App.UI.render();
      }
    }
  };

  const saveAiTipToMemo = (wordId) => {
    const book = getBook();
    const tip = book?.aiTips?.[wordId];
    if (!book || !tip) return;
    const snippet = tip.collocation ? `${tip.mnemonic} · ${tip.collocation}` : tip.mnemonic;
    const prev = (book.memos[wordId] || '').trim();
    if (!prev) book.memos[wordId] = snippet;
    else if (!prev.includes(tip.mnemonic)) book.memos[wordId] = `${prev} / ${snippet}`;
    Storage.save(true);
    App.UI.render();
    showToast('AI 암기 팁을 메모에 저장했습니다');
  };

  const runAiCoachDiagnosis = async () => {
    if (!Gemini.isConnected()) return showToast('먼저 상단에서 Gemini API를 연동해 주세요');
    if (State.aiReportLoading) return;

    Timers.flushMemoSave();
    const book = getBook();
    if (!book) return;

    const reqToken = ++State.reqSeq.diagnosis;
    State.aiReportLoading = true;
    App.UI.render();

    const profile = getPurposeProfile(book.purpose);
    const hist = (book.history || []).slice(-10);
    const avg = hist.length ? Math.round(hist.reduce((s, x) => s + x.score, 0) / hist.length) : 0;
    const weakDays = book.dayOrder.map(day => ({
      day,
      errs: book.words.filter(w => w.day === day).reduce((s, w) => s + (book.wordStats[w.id]?.wrongCount || 0), 0)
    })).filter(x => x.errs > 0).sort((a, b) => b.errs - a.errs).slice(0, 3);

    const topWrong = book.words
      .filter(w => (book.wordStats[w.id]?.wrongCount || 0) > 0)
      .sort((a, z) => (book.wordStats[z.id]?.wrongCount || 0) - (book.wordStats[a.id]?.wrongCount || 0))
      .slice(0, 12)
      .map(w => `${w.word}(${w.meaning}, 오답 ${book.wordStats[w.id].wrongCount}회${book.memos[w.id] ? `, 메모:${book.memos[w.id]}` : ''})`)
      .join('; ') || '아직 오답 없음';

    const weakDayTxt = weakDays.map(x => `${x.day}(${x.errs}회)`).join(', ') || '없음';
    const prompt = `영어 어휘 코치로서 이모지 없이 간결한 한국어 JSON 진단.\n코칭 방향: ${profile.coachDirective}\n데이터: 단어장 ${book.name}(${book.purpose || '토익'}), ${book.currentRound}회독, 평균정답률 ${avg}%, 취약DAY: ${weakDayTxt}, 오답: ${topWrong}.\n항목: summary(2문장), routine(3~4개 문자열), focusWords(최대 5개 {word,tip}, word는 반드시 단어장 영단어 원형만 표기).`;

    try {
      const res = await Gemini.call(
        prompt,
        {
          type: 'OBJECT',
          properties: {
            summary: { type: 'STRING' },
            routine: { type: 'ARRAY', items: { type: 'STRING' } },
            focusWords: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  word: { type: 'STRING' },
                  tip: { type: 'STRING' }
                },
                required: ['word', 'tip']
              }
            }
          },
          required: ['summary', 'routine', 'focusWords']
        },
        { fast: true, timeoutMs: 22000 }
      );
      if (State.reqSeq.diagnosis !== reqToken) return;
      if (res?.summary) {
        book.lastAiReport = {
          date: localDateKey(),
          summary: String(res.summary).trim(),
          routine: Array.isArray(res.routine) ? res.routine.slice(0, 5).map(String) : [],
          focusWords: Array.isArray(res.focusWords) ? res.focusWords.slice(0, 5).map(x => ({
            word: String(x.word || '').trim(),
            tip: String(x.tip || '').trim()
          })).filter(x => x.word) : []
        };
        State.aiReportCollapsed = false;
        Storage.save(true);
        showToast('AI 정밀 학습 진단이 완료되었습니다');
      }
    } catch (err) {
      if (State.reqSeq.diagnosis === reqToken) {
        showToast(formatQuotaToast(err, 'AI 진단에 실패했습니다. 잠시 후 다시 시도해 주세요.'));
      }
    } finally {
      if (State.reqSeq.diagnosis === reqToken) {
        State.aiReportLoading = false;
        App.UI.render();
      }
    }
  };

  /* =========================================================================
     INDIVIDUAL WORD ADD / EDIT / DELETE
     ========================================================================= */
  const saveWordEditor = () => {
    const ed = State.wordEditor;
    const book = getBook();
    if (!ed || !book) return;

    const word = (ed.word || '').trim();
    const meaning = (ed.meaning || '').trim();
    if (!word || !meaning) return showToast('영단어와 뜻은 필수 입력입니다');

    let targetDay = ed.isCustomDay ? (ed.customDay || '').trim() : (ed.day || '').trim();
    if (/^\d+$/.test(targetDay)) targetDay = `DAY ${targetDay}`;
    targetDay = normDay(targetDay);

    if (!book.dayOrder.includes(targetDay)) {
      book.dayOrder.push(targetDay);
    }

    const example = (ed.example || '').trim();
    const translation = (ed.translation || '').trim();
    const memo = (ed.memo || '').trim();

    if (ed.mode === 'add') {
      const newId = `w_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      book.words.push({ id: newId, day: targetDay, word, meaning, example, translation });
      if (memo) book.memos[newId] = memo;
      State.selectedDayByBook[book.id] = targetDay;
      Storage.save(true);
      State.wordEditor = null;
      App.UI.closeModal();
      App.UI.render();
      showToast(`'${word}' 단어가 추가되었습니다`);
    } else {
      const item = book.words.find(x => x.id === ed.wordId);
      if (!item) return;
      const oldDay = item.day;
      const wordChanged = item.word !== word || item.meaning !== meaning;
      item.day = targetDay;
      item.word = word;
      item.meaning = meaning;
      item.example = example;
      item.translation = translation;
      if (memo) book.memos[item.id] = memo;
      else delete book.memos[item.id];
      if (wordChanged && book.aiTips) delete book.aiTips[item.id];

      if (oldDay !== targetDay && !book.words.some(w => w.day === oldDay)) {
        book.dayOrder = book.dayOrder.filter(d => d !== oldDay);
        if (State.selectedDayByBook[book.id] === oldDay) State.selectedDayByBook[book.id] = targetDay;
        if (book.lastStudiedDay === oldDay) book.lastStudiedDay = targetDay;
      }

      Storage.save(true);
      State.wordEditor = null;
      App.UI.closeModal();
      App.UI.render();
      showToast(`'${word}' 단어가 수정되었습니다`);
    }
  };

  const deleteWordFromBook = (wordId) => {
    const book = getBook();
    if (!book || !wordId) return;
    if (book.words.length <= 1) return showToast('단어장에 최소 1개의 단어는 유지해야 합니다');

    const target = book.words.find(w => w.id === wordId);
    if (!target) return;
    const oldDay = target.day;

    book.words = book.words.filter(w => w.id !== wordId);
    delete book.wordStats[wordId];
    delete book.memos[wordId];
    if (book.bookmarks) delete book.bookmarks[wordId];
    if (book.aiTips) delete book.aiTips[wordId];

    if (!book.words.some(w => w.day === oldDay)) {
      book.dayOrder = book.dayOrder.filter(d => d !== oldDay);
      const fallbackDay = book.dayOrder[0] || 'DAY 1';
      if (State.selectedDayByBook[book.id] === oldDay) State.selectedDayByBook[book.id] = fallbackDay;
      if (book.lastStudiedDay === oldDay) book.lastStudiedDay = book.dayOrder[0] || null;
      if (State.growthDayFilter === oldDay) State.growthDayFilter = 'ALL';
    }

    Storage.save(true);
    State.wordEditor = null;
    App.UI.closeModal();
    App.UI.render();
    showToast(`'${target.word}' 단어가 삭제되었습니다`);
  };

  /* =========================================================================
     WORD MATCH (INTEGRATED 60s COUNTDOWN ACROSS 3 ROUNDS)
     ========================================================================= */
  const launchWordMatch = (scopeOverride = null) => {
    Timers.clearAll();
    const book = getBook();
    const scope = scopeOverride || State.matchScope;
    let pool = book.words;

    if (scope === 'wrong') {
      const weak = book.words.filter(w => book.wordStats[w.id]?.status === 'weak');
      pool = weak.length >= CFG.MATCH_PAIRS_PER_ROUND
        ? weak
        : [...weak, ...shuffle(book.words.filter(w => !weak.some(x => x.id === w.id)))].slice(0, Math.min(15, book.words.length));
    } else if (scope === 'bookmark') {
      const starred = book.words.filter(w => !!book.bookmarks?.[w.id]);
      pool = starred.length >= CFG.MATCH_PAIRS_PER_ROUND
        ? starred
        : [...starred, ...shuffle(book.words.filter(w => !starred.some(x => x.id === w.id)))].slice(0, Math.min(15, book.words.length));
    } else if (scope === 'recent') {
      const learnedDays = book.dayOrder.filter(d => Object.keys(book.dayProgress[d] || {}).length > 0);
      const targetDay = book.lastStudiedDay || learnedDays[learnedDays.length - 1] || book.dayOrder[0];
      pool = book.words.filter(w => w.day === targetDay);
    }
    if (pool.length < CFG.MATCH_PAIRS_PER_ROUND) pool = book.words;
    if (pool.length < CFG.MATCH_PAIRS_PER_ROUND) return showToast('짝맞추기는 최소 5단어 이상 필요합니다');

    const shuffledPool = shuffle(pool);
    const maxRounds = CFG.MATCH_MAX_ROUNDS;
    const perRound = CFG.MATCH_PAIRS_PER_ROUND;
    const roundPools = [];
    for (let r = 0; r < maxRounds; r++) {
      const start = (r * perRound) % shuffledPool.length;
      const pairs = [];
      for (let i = 0; i < perRound; i++) {
        pairs.push(shuffledPool[(start + i) % shuffledPool.length]);
      }
      roundPools.push(pairs);
    }

    const now = Date.now();
    resetFocus({
      mode: 'match',
      day: '단어 짝맞추기',
      step: 'match',
      matchPool: shuffledPool,
      matchRoundPools: roundPools,
      matchRound: 0,
      matchMaxRounds: maxRounds,
      matchStart: now,
      matchEndTs: now + CFG.MATCH_DURATION_MS,
      matchDurationMs: CFG.MATCH_DURATION_MS,
      matchTotalPairs: maxRounds * perRound
    });

    State.view = 'focus';
    State.modal = null;
    loadMatchRound();
    startMatchTimer();
  };

  const loadMatchRound = () => {
    const f = State.focus;
    const pairs = f.matchRoundPools[f.matchRound] || [];
    f.matchLeft = shuffle(pairs);
    f.matchRight = shuffle(pairs);
    f.matchSelLeft = null;
    f.matchSelRight = null;
    f.matchMatchedIds = [];
    f.matchShakeIds = [];
    App.UI.render();
  };

  const startMatchTimer = () => {
    if (Timers.match) { clearInterval(Timers.match); Timers.match = null; }
    const tick = () => {
      const f = State.focus;
      if (State.view !== 'focus' || f.step !== 'match') {
        clearInterval(Timers.match);
        Timers.match = null;
        return;
      }
      const remain = Math.max(0, f.matchEndTs - Date.now());
      const vis = getTimerVisual(remain, f.matchDurationMs, 10);
      applyTimerVisualToDom(vis, 'match-timer-bar-fill');

      if (remain <= 0) handleMatchTimeout();
    };
    tick();
    Timers.match = setInterval(tick, 100);
  };

  const handleMatchTimeout = () => {
    Timers.clearAll();
    const f = State.focus;
    if (f.step !== 'match') return;

    const book = getBook();
    const missedMap = new Map();

    (f.matchRoundPools[f.matchRound] || []).forEach(w => {
      if (!f.matchMatchedIds.includes(w.id)) missedMap.set(w.id, w);
    });
    for (let r = f.matchRound + 1; r < f.matchMaxRounds; r++) {
      (f.matchRoundPools[r] || []).forEach(w => missedMap.set(w.id, w));
    }

    missedMap.forEach((w, wid) => {
      const cur = book.wordStats[wid] || { status: 'unseen', wrongCount: 0, streak: 0 };
      book.wordStats[wid] = { status: 'weak', wrongCount: (cur.wrongCount || 0) + 1, streak: 0 };
      if (!f.wrongItems.some(x => x.id === wid)) f.wrongItems.push(w);
    });

    f.matchTimeout = true;
    f.matchElapsedSec = Math.round(f.matchDurationMs / 1000);
    Storage.save(true);
    finishSession();
  };

  const handleMatchTap = (side, wid) => {
    const f = State.focus;
    if (f.step !== 'match') return;
    if (f.matchMatchedIds.includes(wid)) return;
    if (f.matchCompletedPairs >= f.matchTotalPairs) return;
    if (Date.now() >= f.matchEndTs) { handleMatchTimeout(); return; }

    if (side === 'left') f.matchSelLeft = wid;
    else f.matchSelRight = wid;

    if (f.matchSelLeft && f.matchSelRight) {
      const L = f.matchSelLeft;
      const R = f.matchSelRight;
      f.matchSelLeft = null;
      f.matchSelRight = null;

      if (L === R) {
        f.matchMatchedIds.push(L);
        f.matchCompletedPairs++;
        f.matchCombo++;
        if (f.matchCombo > f.matchMaxCombo) f.matchMaxCombo = f.matchCombo;
        logActivity(1);
        Storage.save(true);

        const isFinalClear = f.matchCompletedPairs >= f.matchTotalPairs
          || (f.matchMatchedIds.length >= CFG.MATCH_PAIRS_PER_ROUND && f.matchRound + 1 >= f.matchMaxRounds);

        if (isFinalClear) {
          if (Timers.match) { clearInterval(Timers.match); Timers.match = null; }
          f.matchElapsedSec = Math.min(
            Math.round(f.matchDurationMs / 1000),
            Math.max(1, Math.floor((Date.now() - f.matchStart) / 1000))
          );
        }

        App.UI.render();

        if (f.matchMatchedIds.length >= CFG.MATCH_PAIRS_PER_ROUND) {
          Timers.setTimeout(() => {
            if (State.view !== 'focus' || State.focus.step !== 'match') return;
            f.matchRound++;
            if (f.matchRound < f.matchMaxRounds) loadMatchRound();
            else finishSession();
          }, 320);
        }
      } else {
        f.matchCombo = 0;
        f.matchMistakes++;
        f.matchShakeIds = ['L_' + L, 'R_' + R];
        const book = getBook();
        const wordObj = f.matchLeft.find(x => x.id === L);
        const cur = book.wordStats[L] || { status: 'unseen', wrongCount: 0, streak: 0 };
        book.wordStats[L] = { status: 'weak', wrongCount: (cur.wrongCount || 0) + 1, streak: 0 };
        if (wordObj && !f.wrongItems.some(x => x.id === L)) f.wrongItems.push(wordObj);
        Storage.save(true);
        App.UI.render();
        Timers.setTimeout(() => {
          if (State.view !== 'focus' || State.focus.step !== 'match') return;
          f.matchShakeIds = [];
          App.UI.render();
        }, 340);
      }
    } else {
      App.UI.render();
    }
  };

  /* =========================================================================
     SESSION COMPLETION (WITH HISTORY LABELS & 80% EBBINGHAUS PROMOTION)
     ========================================================================= */
  const finishSession = () => {
    Timers.clearAll();
    const book = getBook();
    const f = State.focus;
    f.step = 'complete';
    State.modal = null;

    if (f.mode !== 'match') {
      f.sessionElapsedSec = Math.max(1, Math.floor((Date.now() - f.startTime) / 1000));
    }

    if (f.mode === 'day') {
      const hasQuiz = f.totalAnswered > 0;
      const acc = hasQuiz ? Math.round((f.totalCorrect / f.totalAnswered) * 100) : null;
      const rKey = `r${book.currentRound || 1}`;
      if (!book.dayProgress[f.day]) book.dayProgress[f.day] = {};
      const prevRec = book.dayProgress[f.day][rKey] || {};
      const prevAcc = prevRec.bestAcc || 0;
      const today = localDateKey();

      let nextStage = Number(prevRec.reviewStage || 0);
      if (
        prevRec.status === 'done'
        && prevRec.lastCompletedAt
        && prevRec.lastCompletedAt !== today
        && hasQuiz
        && acc >= CFG.REVIEW_PASS_ACC
      ) {
        nextStage = Math.min(CFG.REVIEW_INTERVALS.length, nextStage + 1);
      }

      book.dayProgress[f.day][rKey] = {
        status: 'done',
        bestAcc: hasQuiz ? Math.max(prevAcc, acc) : prevAcc,
        lastCompletedAt: today,
        reviewStage: nextStage
      };
      if (hasQuiz) {
        book.history.push({ date: today, type: 'study', score: acc, label: f.day });
      }
      Storage.save(true);
    } else if (f.mode === 'mock') {
      if (f.totalAnswered > 0) {
        const acc = Math.round((f.totalCorrect / f.totalAnswered) * 100);
        book.history.push({ date: localDateKey(), type: 'mock', score: acc, label: '모의고사' });
        Storage.save(true);
      }
    }
    App.UI.render();
  };

  App.Engine = {
    buildQuizSets,
    pickDistractors,
    launchDayStep,
    launchWrongQuiz,
    launchBookmarkQuiz,
    launchAiFocusQuiz,
    launchMockExam,
    launchWordMatch,
    markScanWord,
    undoScanWord,
    startQuizFromScan,
    prepareQuizQuestion,
    resolveQuizAnswer,
    advanceQuizNext,
    finishQuizStep,
    proceedToSentenceFromQuiz,
    loadStep3Sentences,
    submitSentenceAnswer,
    fetchWordAiTip,
    saveAiTipToMemo,
    runAiCoachDiagnosis,
    saveWordEditor,
    deleteWordFromBook,
    handleMatchTap,
    finishSession
  };
})();
