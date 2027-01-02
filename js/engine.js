(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG, Utils, State, Timers, Domain, Storage, Gemini } = App;
  const {
    normDay, localDateKey, shuffle, makeBlank, extractPosTag,
    normTypingAnswer, checkKoreanMeaningInput, checkJapaneseReadingInput,
    toHiragana, hasKanji, isJapaneseBook, generateJlptReadingTraps,
    normalizeWordStatus, applyWordOutcome, getRoundBankDifficulty,
    evaluateWordBankAssembly, buildWordBankQuestion, getTimerVisual, getPurposeProfile,
    showToast, speak
  } = Utils;
  const {
    createInitialFocusState, getBook, hasValidExample, hasValidSentencePair,
    hasKanjiReadingPair, getDayExampleStats, getDayExampleWords,
    hasQuizBlankCandidates, hasQuizReadingCandidates, getMockEligibleWords,
    getBookWordCounts, recordDailySnapshot, getRecentActive7DaysSummary, logActivity
  } = Domain;

  /* =========================================================================
     INTERNAL HELPERS
     ========================================================================= */
  const resetFocus = (overrides = {}) => {
    Object.assign(State.focus, createInitialFocusState(), overrides);
  };

  const speakWord = (book, w, rate = 1.0) => {
    if (!w) return;
    const isJa = isJapaneseBook(book);
    // For single Japanese words, reading ensures 100% accurate kanji pronunciation in ja-JP TTS
    const txt = (isJa && w.reading && w.reading.trim()) ? w.reading.trim() : w.word;
    speak(txt, rate, null, isJa ? 'ja' : 'en');
  };

  const speakSentence = (book, text, rate = 1.0) => {
    if (!text) return;
    speak(text, rate, null, isJapaneseBook(book) ? 'ja' : 'en');
  };

  const markDayInProgress = (book, day) => {
    if (!book || !day) return;
    const rKey = `r${book.currentRound || 1}`;
    if (!book.dayProgress[day]) book.dayProgress[day] = {};
    if (!book.dayProgress[day][rKey]) {
      book.dayProgress[day][rKey] = { status: 'inprogress', bestAcc: 0 };
    }
    book.lastStudiedDay = day;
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
      txt.style.color = vis.urgent ? 'var(--danger)' : 'var(--text-1)';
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

  const pickDistractors = (book, targetWord, keyFn, count = 3, filterFn = null) => {
    const targetKey = keyFn(targetWord);
    const targetPos = extractPosTag(targetWord.meaning);
    const used = new Set([targetKey]);
    const picked = [];

    const tryAddFrom = (candidates) => {
      for (const c of shuffle(candidates)) {
        if (picked.length >= count) break;
        if (c.id === targetWord.id) continue;
        if (filterFn && !filterFn(c)) continue;
        const k = keyFn(c);
        if (!k || used.has(k)) continue;
        used.add(k);
        picked.push(c);
      }
    };

    const others = book.words.filter(x => x.id !== targetWord.id);
    if (targetPos) {
      tryAddFrom(others.filter(x => x.day === targetWord.day && extractPosTag(x.meaning) === targetPos));
      if (picked.length < count) {
        tryAddFrom(others.filter(x => x.day !== targetWord.day && extractPosTag(x.meaning) === targetPos));
      }
    }
    if (picked.length < count) tryAddFrom(others.filter(x => x.day === targetWord.day));
    if (picked.length < count) tryAddFrom(others.filter(x => x.day !== targetWord.day));
    return picked;
  };

  const buildJpReadingChoices = (book, w) => {
    const targetHira = toHiragana(w.reading || '');
    const forbidden = new Set([targetHira]);
    book.words.forEach(x => {
      if (x.reading) forbidden.add(toHiragana(x.reading));
    });

    // 1. JLPT Problem-1 style traps (long vowel / dakuten / sokuon), zero collision with real deck readings
    const trapCount = book.words.length >= 6 ? 2 : 3;
    const traps = generateJlptReadingTraps(w.reading, forbidden, trapCount);
    const trapChoices = traps.map(t => ({ label: t, meaning: '유사 읽기 함정', ok: false }));

    // 2. Fill remaining distractors with real readings from same/other DAY
    const needReal = Math.max(0, 3 - trapChoices.length);
    const usedReadings = new Set([targetHira, ...traps]);
    const realOthers = needReal > 0
      ? pickDistractors(
        book,
        w,
        x => toHiragana(x.reading || ''),
        needReal,
        x => !!(x.reading && !usedReadings.has(toHiragana(x.reading)))
      )
      : [];
    const realChoices = realOthers.map(o => ({
      label: o.reading,
      meaning: `${o.word} · ${o.meaning}`,
      ok: false
    }));

    // 3. If deck still has fewer than 3 distractors, try extra trap variants
    const combined = [...trapChoices, ...realChoices];
    if (combined.length < 3) {
      const extraForbidden = new Set([targetHira, ...combined.map(c => toHiragana(c.label))]);
      const extraTraps = generateJlptReadingTraps(w.reading, extraForbidden, 3 - combined.length);
      extraTraps.forEach(t => combined.push({ label: t, meaning: '유사 읽기 함정', ok: false }));
    }

    return shuffle([
      { label: w.reading, meaning: `${w.word} · ${w.meaning}`, ok: true },
      ...combined.slice(0, 3)
    ]);
  };

  const pickAdaptiveQuizType = (book, wordObj, baseType, round) => {
    const isJa = isJapaneseBook(book);
    const stat = book.wordStats[wordObj.id];
    const st = normalizeWordStatus(stat?.status);
    const streak = Number(stat?.streak || 0);
    const canBlank = !!makeBlank(wordObj.example, wordObj.word, wordObj.reading);
    const canKanjiRead = hasKanjiReadingPair(wordObj);

    // Level 1: Unseen or weak words ALWAYS start with the easiest type (meaning choice)
    if (st === 'unseen' || st === 'weak') {
      return 'meaning';
    }

    if (isJa) {
      // Level 2 -> 3: meaning -> jp_reading (or lc for pure kana) -> jp_kanji / blank
      if (st === 'familiar') {
        if (streak <= 1 && round < 3) {
          return canKanjiRead ? 'jp_reading' : 'lc';
        }
        if (baseType === 'blank' && canBlank) return 'blank';
        if (canKanjiRead) return 'jp_kanji';
        return canBlank ? 'blank' : 'typing_ko';
      }
      // Level 3 -> 4: proficient -> blank / jp_kanji / typing_ko / typing_ja
      if (st === 'proficient') {
        if (streak <= 3 && round < 3) {
          if (baseType === 'blank' && canBlank) return 'blank';
          if (baseType === 'jp_kanji' && canKanjiRead) return 'jp_kanji';
          return (canKanjiRead && baseType === 'typing_ja') ? 'typing_ja' : 'typing_ko';
        }
        return canKanjiRead
          ? (baseType === 'typing_ko' ? 'typing_ko' : 'typing_ja')
          : 'typing_ko';
      }
      // Level 4: mastered -> highest recall output
      if (baseType === 'blank' && canBlank) return 'blank';
      return canKanjiRead ? 'typing_ja' : 'typing_ko';
    }

    // English progressive ladder: meaning -> lc -> blank -> typing_ko / typing_en
    if (st === 'familiar') {
      if (streak <= 1 && round < 3) {
        return 'lc';
      }
      return canBlank ? 'blank' : 'typing_ko';
    }

    if (st === 'proficient') {
      if (streak <= 3 && round < 3) {
        if (baseType === 'blank' && canBlank) return 'blank';
        return baseType === 'typing_en' ? 'typing_en' : 'typing_ko';
      }
      return baseType === 'typing_ko' ? 'typing_ko' : 'typing_en';
    }

    if (baseType === 'blank' && canBlank) return 'blank';
    return baseType === 'typing_ko' ? 'typing_ko' : 'typing_en';
  };

  const buildQuizSets = (book, words, round, includeZeroSet) => {
    const profile = getPurposeProfile(book.purpose);
    const rKey = round >= 3 ? 3 : round === 2 ? 2 : 1;
    const pattern = profile.quizPatterns[rKey] || ['meaning', 'lc', 'blank', 'typing_ko'];
    const sets = [];

    let targetWords = [...words];
    if (round >= 2 && State.store.settings?.skipMastered !== false) {
      const nonMastered = targetWords.filter(w => normalizeWordStatus(book.wordStats[w.id]?.status) !== 'mastered');
      if (nonMastered.length > 0) targetWords = nonMastered;
    }

    if (includeZeroSet) {
      const prevWeak = book.words.filter(w =>
        normalizeWordStatus(book.wordStats[w.id]?.status) === 'weak'
        && !targetWords.some(x => x.id === w.id)
      );
      if (prevWeak.length) {
        sets.push({
          title: '0세트 (취약 오답)',
          isZeroSet: true,
          items: shuffle(prevWeak).slice(0, 8).map((w, idx) => ({
            wordObj: w,
            type: pickAdaptiveQuizType(book, w, round >= 2 ? pattern[idx % pattern.length] : 'meaning', round)
          }))
        });
      }
    }

    for (let i = 0; i < targetWords.length; i += 10) {
      const chunk = targetWords.slice(i, i + 10).map((w, idx) => ({
        wordObj: w,
        type: pickAdaptiveQuizType(book, w, pattern[idx % pattern.length], round)
      }));
      sets.push({ title: `세트 ${sets.length + 1}`, items: chunk });
    }
    return sets;
  };

  /* =========================================================================
     DAY SELECTION & AUTO-PROMPT FOR MISSING EXAMPLES (API CONNECTED ONLY)
     ========================================================================= */
  const selectDayWithExampleCheck = (dayStr) => {
    const book = getBook();
    if (!book) return;
    const day = normDay(dayStr);
    State.selectedDayByBook[book.id] = day;

    const dismissKey = `${book.id}::${day}`;
    const stats = getDayExampleStats(book, day);
    if (
      Gemini.isConnected()
      && stats.missingExample > 0
      && !State.dismissedExampleDays[dismissKey]
    ) {
      State.exampleGenModal = {
        day,
        missingCount: stats.missingExample,
        loading: false,
        progressText: '',
        errorText: ''
      };
      State.modal = 'confirmFillDayExamples';
    }
    App.UI.render();
  };

  const openFillDayExamplesModal = (dayStr) => {
    if (!Gemini.isConnected()) return showToast('먼저 우측 상단 설정에서 Gemini API를 연동해 주세요');
    const book = getBook();
    if (!book) return;
    const day = normDay(dayStr);
    const missing = book.words.filter(w => w.day === day && !hasValidSentencePair(w)).length;
    if (!missing) return showToast('이 DAY의 모든 단어에 이미 예문이 등록되어 있습니다');
    State.exampleGenModal = {
      day,
      missingCount: missing,
      loading: false,
      progressText: '',
      errorText: ''
    };
    State.modal = 'confirmFillDayExamples';
    App.UI.renderModal();
  };

  const dismissExampleGenModal = () => {
    const book = getBook();
    const eg = State.exampleGenModal;
    if (book && eg?.day) {
      State.dismissedExampleDays[`${book.id}::${eg.day}`] = true;
    }
    State.exampleGenModal = null;
    State.modal = null;
    App.UI.render();
  };

  const fillDayExamplesWithAi = async () => {
    if (!Gemini.isConnected()) return showToast('먼저 우측 상단 설정에서 Gemini API를 연동해 주세요');
    const book = getBook();
    const eg = State.exampleGenModal;
    if (!book || !eg?.day || eg.loading) return;

    const day = eg.day;
    const targets = book.words.filter(w => w.day === day && !hasValidSentencePair(w));
    if (!targets.length) {
      State.exampleGenModal = null;
      State.modal = null;
      App.UI.render();
      return showToast('이 DAY의 모든 단어에 이미 예문이 등록되어 있습니다');
    }

    const reqToken = ++State.reqSeq.exampleGen;
    eg.loading = true;
    eg.errorText = '';
    const isJa = isJapaneseBook(book);
    const profile = getPurposeProfile(book.purpose);
    const BATCH_SIZE = 15;
    let filledCount = 0;

    try {
      for (let i = 0; i < targets.length; i += BATCH_SIZE) {
        if (State.reqSeq.exampleGen !== reqToken) return;
        const batch = targets.slice(i, i + BATCH_SIZE);
        eg.progressText = `예문 생성 중... (${Math.min(i + batch.length, targets.length)} / ${targets.length}단어)`;
        App.UI.renderModal();

        const wordLines = batch.map(w => isJa
          ? `- ${w.word}${w.reading ? ` [${w.reading}]` : ''} (${w.meaning})`
          : `- ${w.word} (${w.meaning})`
        ).join('\n');

        const prompt = isJa
          ? [
            `너는 [${book.purpose || 'JLPT'}] 일본어 공식 시험 전문 출제위원이야.`,
            `문체 기준: ${profile.exampleStyle}`,
            `아래 일본어 단어 목록에 대해 각 단어당 자연스러운 일본어 예문 1개, 자연스러운 한국어 해석 1개, 그리고 히라가나 읽기(reading)를 JSON으로 생성해 줘.`,
            `규칙:`,
            `1. word 필드는 입력된 일본어 단어 표기를 정확히 그대로 적을 것.`,
            `2. reading 필드는 해당 단어의 정확한 히라가나(외래어는 가타카나) 읽기를 적을 것.`,
            `3. example에는 반드시 해당 단어(또는 자연스러운 활용형)가 포함되며, 괄호 후리가나는 넣지 말 것.`,
            `4. translation은 5~8어절 내외의 자연스러운 한국어 문장으로 작성할 것 (이모지 금지).`,
            ``,
            `단어 목록:`,
            wordLines
          ].join('\n')
          : [
            `너는 [${book.purpose || '영어'}] 공식 시험 전문 출제위원이야.`,
            `문체 기준: ${profile.exampleStyle}`,
            `아래 단어 목록에 대해 각 단어당 자연스러운 영어 예문 1개와 자연스러운 한국어 직역 해석 1개를 JSON으로 생성해 줘.`,
            `규칙:`,
            `1. word 필드는 입력된 영단어 원형을 정확히 그대로 적을 것.`,
            `2. example에는 반드시 해당 영단어(또는 자연스러운 굴절형)가 포함될 것.`,
            `3. translation은 5~8어절 내외의 깔끔한 자연 한국어 문장으로 작성할 것 (이모지 금지).`,
            ``,
            `단어 목록:`,
            wordLines
          ].join('\n');

        const itemProps = {
          word: { type: 'STRING' },
          example: { type: 'STRING' },
          translation: { type: 'STRING' }
        };
        if (isJa) itemProps.reading = { type: 'STRING' };

        const schema = {
          type: 'OBJECT',
          properties: {
            items: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: itemProps,
                required: isJa ? ['word', 'reading', 'example', 'translation'] : ['word', 'example', 'translation']
              }
            }
          },
          required: ['items']
        };

        const res = await Gemini.call(prompt, schema, { fast: true, timeoutMs: 28000 });
        if (State.reqSeq.exampleGen !== reqToken) return;

        const list = Array.isArray(res?.items) ? res.items : [];
        const mapByWord = new Map();
        list.forEach(item => {
          const k = String(item?.word || '').trim().toLowerCase();
          if (k && item.example && item.translation) {
            mapByWord.set(k, {
              reading: String(item.reading || '').trim(),
              example: String(item.example).trim(),
              translation: String(item.translation).trim()
            });
          }
        });

        let batchSaved = 0;
        batch.forEach((w, idx) => {
          if (hasValidSentencePair(w)) return;
          const hit = mapByWord.get(w.word.trim().toLowerCase()) || list[idx];
          if (hit?.example && hit?.translation) {
            if (!hasValidExample(w)) w.example = String(hit.example).trim();
            if (!w.translation || !w.translation.trim()) w.translation = String(hit.translation).trim();
            if (isJa && (!w.reading || !w.reading.trim()) && hit.reading) {
              w.reading = String(hit.reading).trim();
            }
            filledCount++;
            batchSaved++;
          }
        });
        if (batchSaved > 0) Storage.save(true);
      }

      State.exampleGenModal = null;
      State.modal = null;
      App.UI.render();
      showToast(`${day} 예문 ${filledCount}개를 생성해 단어장에 저장했습니다`);
    } catch (err) {
      if (State.reqSeq.exampleGen !== reqToken) return;
      eg.loading = false;
      eg.progressText = '';
      eg.missingCount = book.words.filter(w => w.day === day && !hasValidSentencePair(w)).length;
      const baseErr = formatQuotaToast(err, '예문 생성에 실패했습니다. 잠시 후 다시 시도해 주세요.');
      eg.errorText = filledCount > 0 ? `${filledCount}개 예문은 저장되었습니다. ${baseErr}` : baseErr;
      App.UI.render();
    }
  };

  /* =========================================================================
     LAUNCHERS (DAY / WRONG / BOOKMARK / AI FOCUS / MOCK)
     ========================================================================= */
  const defaultFuriganaForRound = (round) => (
    round >= 2 ? false : (State.store.settings?.showFurigana !== false)
  );

  const launchDayStep = (dayStr, step) => {
    Timers.clearAll();
    const book = getBook();
    const day = normDay(dayStr);
    const words = book.words.filter(w => w.day === day);
    if (!words.length) return showToast('이 DAY에 단어가 없습니다');

    const exStats = getDayExampleStats(book, day);
    if (step === 'sentence' && !exStats.allReadyForSentence) {
      return showToast('예문이 없는 단어가 포함된 DAY는 문장 훈련을 이용할 수 없습니다');
    }

    State.selectedDayByBook[book.id] = day;
    const round = book.currentRound || 1;
    const sets = buildQuizSets(book, shuffle(words), round, true);

    resetFocus({
      mode: 'day',
      day,
      step,
      showFurigana: defaultFuriganaForRound(round),
      scanItems: [...words],
      quizSets: sets,
      startTime: Date.now()
    });

    State.view = 'focus';
    State.modal = null;
    State.brandMenuOpen = false;
    State.roundPopoverOpen = false;
    State.settingsPopoverOpen = false;

    if (step === 'scan') {
      App.UI.render();
      const w = State.focus.scanItems[0];
      if (w) speakWord(book, w, round >= 3 ? 1.2 : 1.0);
    } else if (step === 'quiz') {
      prepareQuizQuestion(false);
    } else if (step === 'sentence') {
      loadStep3Sentences();
    }
  };

  const launchQuizPool = (mode, title, words, emptyMsg) => {
    Timers.clearAll();
    const book = getBook();
    if (!words.length) return showToast(emptyMsg);
    const round = book.currentRound || 1;

    resetFocus({
      mode,
      day: title,
      step: 'quiz',
      showFurigana: defaultFuriganaForRound(round),
      quizSets: buildQuizSets(book, shuffle(words), round, false),
      startTime: Date.now()
    });
    State.view = 'focus';
    State.modal = null;
    State.roundPopoverOpen = false;
    State.settingsPopoverOpen = false;
    prepareQuizQuestion(false);
  };

  const launchWrongQuiz = () => {
    const book = getBook();
    const weak = book.words.filter(w => normalizeWordStatus(book.wordStats[w.id]?.status) === 'weak');
    launchQuizPool('wrong', '취약 오답 집중 복습', weak, '현재 취약 오답이 없습니다');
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
    const eligible = getMockEligibleWords(book, State.mockScope);
    if (!eligible.length) {
      return showToast('예문이 등록된 출제 가능 단어가 없어 모의고사를 시작할 수 없습니다');
    }

    const weak = eligible.filter(w => normalizeWordStatus(book.wordStats[w.id]?.status) === 'weak');
    const rest = shuffle(eligible.filter(w => normalizeWordStatus(book.wordStats[w.id]?.status) !== 'weak'));
    const selected = [...shuffle(weak), ...rest].slice(0, Math.min(State.mockCount, eligible.length));
    const mockPattern = ['blank', 'sentence_bank', 'sentence_lc_bank'];

    resetFocus({
      mode: 'mock',
      day: '전 범위 통합 모의고사',
      step: 'quiz',
      showFurigana: false,
      quizSets: [{
        title: '모의고사',
        items: selected.map((w, i) => ({ wordObj: w, type: mockPattern[i % mockPattern.length] }))
      }],
      startTime: Date.now()
    });
    State.view = 'focus';
    State.modal = null;
    State.roundPopoverOpen = false;
    State.settingsPopoverOpen = false;
    prepareQuizQuestion(false);
  };

  /* =========================================================================
     STEP 1: WORD BROWSE (단어 보기) + PURE UNDO STACK
     ========================================================================= */
  const advanceScanWord = () => {
    Timers.flushMemoSave();
    const f = State.focus;
    const book = getBook();
    const w = f.scanItems[f.scanIdx];
    if (!w) return;

    if (f.scanLastDone && f.scanHistory.length) {
      const top = f.scanHistory[f.scanHistory.length - 1];
      if (top.idx === f.scanIdx && top.wordId === w.id) f.scanHistory.pop();
      f.scanLastDone = false;
    }

    f.scanHistory.push({ idx: f.scanIdx, wordId: w.id });

    if (f.scanIdx < f.scanItems.length - 1) {
      f.scanIdx++;
      f.scanRevealed = false;
      f.scanLastDone = false;
      App.UI.render();
      speakWord(book, f.scanItems[f.scanIdx], (book.currentRound || 1) >= 3 ? 1.2 : 1.0);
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
      if (top && top.idx === f.scanIdx) f.scanHistory.pop();
      f.scanLastDone = false;
      if (f.scanHistory.length) {
        const prev = f.scanHistory.pop();
        f.scanIdx = prev.idx;
      }
      f.scanRevealed = false;
    } else {
      const last = f.scanHistory.pop();
      f.scanIdx = last.idx;
      f.scanRevealed = false;
    }

    App.UI.render();
    const curWord = f.scanItems[f.scanIdx];
    if (curWord) speakWord(book, curWord, (book.currentRound || 1) >= 3 ? 1.2 : 1.0);
    showToast('직전 단어로 되돌렸습니다');
  };

  const startQuizFromScan = () => {
    Timers.flushMemoSave();
    const f = State.focus;
    const book = getBook();
    f.quizSets = buildQuizSets(book, shuffle(f.scanItems), book.currentRound || 1, true);
    f.setIdx = 0;
    f.qIdx = 0;
    f.step = 'quiz';
    f.scanLastDone = false;
    State.modal = null;
    prepareQuizQuestion(false);
  };

  /* =========================================================================
     STEP 2: DAY QUIZ (ENGLISH + JLPT) & 3-TYPE MOCK EXAM ENGINE
     ========================================================================= */
  const switchQuizMode = (mode) => {
    const f = State.focus;
    if (f.step !== 'quiz' || f.mode === 'mock') return;

    if (mode === 'blank') {
      if (!hasQuizBlankCandidates(f)) {
        return showToast('이 세트에 예문이 등록된 단어가 없습니다');
      }
      const curSet = f.quizSets[f.setIdx];
      if (curSet && !f.qAnswered) {
        const curItem = curSet.items[f.qIdx];
        if (curItem && !makeBlank(curItem.wordObj?.example, curItem.wordObj?.word, curItem.wordObj?.reading)) {
          let swapIdx = -1;
          for (let i = f.qIdx + 1; i < curSet.items.length; i++) {
            const cand = curSet.items[i];
            if (makeBlank(cand.wordObj?.example, cand.wordObj?.word, cand.wordObj?.reading)) {
              swapIdx = i;
              break;
            }
          }
          if (swapIdx !== -1) {
            const tmp = curSet.items[f.qIdx];
            curSet.items[f.qIdx] = curSet.items[swapIdx];
            curSet.items[swapIdx] = tmp;
          } else {
            return showToast('남은 문항 중 예문이 있는 단어가 없습니다');
          }
        }
      }
    } else if (mode === 'jp_reading') {
      if (!hasQuizReadingCandidates(f)) {
        return showToast('이 세트에 한자와 읽기가 등록된 단어가 없습니다');
      }
      const curSet = f.quizSets[f.setIdx];
      if (curSet && !f.qAnswered) {
        const curItem = curSet.items[f.qIdx];
        if (curItem && !hasKanjiReadingPair(curItem.wordObj)) {
          let swapIdx = -1;
          for (let i = f.qIdx + 1; i < curSet.items.length; i++) {
            if (hasKanjiReadingPair(curSet.items[i].wordObj)) { swapIdx = i; break; }
          }
          if (swapIdx !== -1) {
            const tmp = curSet.items[f.qIdx];
            curSet.items[f.qIdx] = curSet.items[swapIdx];
            curSet.items[swapIdx] = tmp;
          }
        }
      }
    }

    f.quizMode = mode;
    if (!f.qAnswered) prepareQuizQuestion(true);
    else App.UI.render();
  };

  const getQuizTimerSec = (mode, activeType, round) => {
    if (mode === 'mock') {
      if (activeType === 'sentence_lc_bank') return 45;
      if (activeType === 'sentence_bank') return 35;
      return 20;
    }
    if (round >= 3) return 10;
    if (round === 2) return 15;
    return 0;
  };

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
    f.qOverrideUsed = false;
    f.qPrevStatSnapshot = null;
    f.qAutoAdvancing = false;
    f.qAutoSec = 0;
    f.qAutoPaused = false;
    f.quizFrozenRemainMs = 0;

    const book = getBook();
    const isJa = isJapaneseBook(book);
    const round = book.currentRound || 1;
    const item = curSet.items[f.qIdx];
    const w = item.wordObj;
    const canKanjiRead = hasKanjiReadingPair(w);

    let type = (f.mode !== 'mock' && f.quizMode !== 'auto') ? f.quizMode : item.type;
    if (type === 'typing') {
      if (isJa) {
        type = (canKanjiRead && f.qIdx % 2 === 0) ? 'typing_ja' : 'typing_ko';
      } else {
        type = (f.qIdx % 2 === 0) ? 'typing_en' : 'typing_ko';
      }
    }

    let blankSentence = null;
    let blankFallbackNotice = false;
    let readingFallbackNotice = false;
    let bank = null;

    if (isJa) {
      if ((type === 'jp_reading' || type === 'jp_kanji') && !canKanjiRead) {
        type = 'meaning';
        readingFallbackNotice = (f.quizMode === 'jp_reading');
      } else if (type === 'typing_ja' && !canKanjiRead) {
        type = 'typing_ko';
      } else if (type === 'typing_en') {
        type = canKanjiRead ? 'typing_ja' : 'typing_ko';
      }
    }

    if (type === 'blank') {
      blankSentence = makeBlank(w.example, w.word, w.reading);
      if (!blankSentence) {
        if (f.mode === 'mock' && hasValidSentencePair(w)) {
          type = 'sentence_bank';
        } else {
          type = 'meaning';
          blankFallbackNotice = (f.quizMode === 'blank');
        }
      }
    }

    if (type === 'sentence_bank' || type === 'sentence_lc_bank') {
      const diff = getRoundBankDifficulty(round);
      bank = buildWordBankQuestion(w, book.words, diff);
      if (!bank) type = 'meaning';
    }

    if (type === 'jp_reading') {
      item.choices = buildJpReadingChoices(book, w);
    } else if (type === 'jp_kanji') {
      const kanjiOthers = pickDistractors(book, w, x => String(x.word || '').trim(), 3, x => hasKanji(x.word));
      const filledOthers = kanjiOthers.length < 3
        ? [...kanjiOthers, ...pickDistractors(book, w, x => String(x.word || '').trim(), 3 - kanjiOthers.length, x => !kanjiOthers.some(k => k.id === x.id))]
        : kanjiOthers;
      item.choices = shuffle([
        { label: w.word, meaning: `${w.reading ? w.reading + ' · ' : ''}${w.meaning}`, ok: true },
        ...filledOthers.map(o => ({ label: o.word, meaning: `${o.reading ? o.reading + ' · ' : ''}${o.meaning}`, ok: false }))
      ]);
    } else if (type === 'blank') {
      const others = pickDistractors(book, w, x => String(x.word || '').trim().toLowerCase(), 3);
      item.choices = shuffle([
        { label: w.word, meaning: `${isJa && w.reading ? w.reading + ' · ' : ''}${w.meaning}`, ok: true },
        ...others.map(o => ({ label: o.word, meaning: `${isJa && o.reading ? o.reading + ' · ' : ''}${o.meaning}`, ok: false }))
      ]);
    } else if (type === 'meaning' || type === 'lc') {
      const others = pickDistractors(book, w, x => String(x.meaning || '').trim(), 3);
      item.choices = shuffle([
        { label: w.meaning, meaning: String(w.word || ''), ok: true },
        ...others.map(o => ({ label: o.meaning, meaning: String(o.word || ''), ok: false }))
      ]);
    } else {
      item.choices = [];
    }

    item.activeType = type;
    item.blankSentence = blankSentence;
    item.blankFallbackNotice = blankFallbackNotice;
    item.readingFallbackNotice = readingFallbackNotice;
    item.bank = bank;

    const totalSec = getQuizTimerSec(f.mode, type, round);
    if (keepTimer && totalSec > 0) {
      f.quizTotalMs = savedTotalMs;
      f.quizEndTs = savedEndTs;
    } else {
      f.quizTotalMs = totalSec * 1000;
      f.quizEndTs = totalSec > 0 ? Date.now() + f.quizTotalMs : 0;
    }

    App.UI.render();

    const rate = round >= 3 ? 1.2 : 1.0;
    if (type === 'lc' || type === 'meaning') speakWord(book, w, rate);
    else if (type === 'sentence_lc_bank') speakSentence(book, w.example, rate);

    if (type === 'typing_en' || type === 'typing_ko' || type === 'typing_ja') {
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

  const submitTypingAnswer = (rawVal) => {
    const f = State.focus;
    if (f.qAnswered) return;
    const item = f.quizSets[f.setIdx]?.items?.[f.qIdx];
    if (!item) return;

    const val = String(rawVal || '').trim();
    f.qTypedValue = val;
    const w = item.wordObj;
    let ok = false;
    if (item.activeType === 'typing_ko') {
      ok = checkKoreanMeaningInput(val, w.meaning);
    } else if (item.activeType === 'typing_ja') {
      ok = checkJapaneseReadingInput(val, w.reading || w.word);
    } else {
      ok = (normTypingAnswer(val) === normTypingAnswer(w.word));
    }

    resolveQuizAnswer(ok, -1, false);
  };

  const tapQuizBankChip = (chipId) => {
    const f = State.focus;
    if (f.qAnswered) return;
    const bank = f.quizSets[f.setIdx]?.items?.[f.qIdx]?.bank;
    if (!bank || bank.selectedIds.includes(chipId)) return;
    bank.selectedIds.push(chipId);
    App.UI.render();
  };

  const removeQuizBankChip = (chipId) => {
    const f = State.focus;
    if (f.qAnswered) return;
    const bank = f.quizSets[f.setIdx]?.items?.[f.qIdx]?.bank;
    if (!bank) return;
    bank.selectedIds = bank.selectedIds.filter(id => id !== chipId);
    App.UI.render();
  };

  const clearQuizBank = () => {
    const f = State.focus;
    if (f.qAnswered) return;
    const bank = f.quizSets[f.setIdx]?.items?.[f.qIdx]?.bank;
    if (!bank) return;
    bank.selectedIds = [];
    App.UI.render();
  };

  const reorderQuizBankChip = (fromIdx, toIdx) => {
    const f = State.focus;
    if (f.qAnswered) return;
    const bank = f.quizSets[f.setIdx]?.items?.[f.qIdx]?.bank;
    if (!bank || !Array.isArray(bank.selectedIds)) return;
    const len = bank.selectedIds.length;
    if (fromIdx < 0 || fromIdx >= len || toIdx < 0 || toIdx >= len || fromIdx === toIdx) return;
    const [moved] = bank.selectedIds.splice(fromIdx, 1);
    bank.selectedIds.splice(toIdx, 0, moved);
    App.UI.render();
  };

  const submitQuizBankAnswer = () => {
    const f = State.focus;
    if (f.qAnswered) return;
    const item = f.quizSets[f.setIdx]?.items?.[f.qIdx];
    const bank = item?.bank;
    if (!bank) return;
    const byId = new Map(bank.pool.map(p => [p.id, p.text]));
    const selectedTexts = bank.selectedIds.map(id => byId.get(id) || '').filter(Boolean);
    const evalRes = evaluateWordBankAssembly(selectedTexts, bank.correctOrder);
    resolveQuizAnswer(evalRes.ok, -1, false, {
      flexibleOk: evalRes.flexible,
      canBankOverride: evalRes.canOverride
    });
  };

  const pauseQuizAutoAdvance = () => {
    const f = State.focus;
    if (!f.qAutoAdvancing) return;
    if (Timers.autoAdvanceInterval) {
      clearInterval(Timers.autoAdvanceInterval);
      Timers.autoAdvanceInterval = null;
    }
    f.qAutoAdvancing = false;
    f.qAutoPaused = true;
    f.qAutoSec = 0;
    const btn = document.getElementById('fb-next-btn');
    if (btn) btn.textContent = '다음 문제';
  };

  const resolveQuizAnswer = (ok, chosenIdx = -1, isTimeout = false, extra = {}) => {
    const f = State.focus;
    if (f.qAnswered) return;
    if (f.quizEndTs > 0) {
      f.quizFrozenRemainMs = Math.max(0, f.quizEndTs - Date.now());
    }
    Timers.clearAll();
    try { document.activeElement?.blur?.(); } catch {}
    f.qAnswered = true;
    f.totalAnswered++;

    const book = getBook();
    const round = book.currentRound || 1;
    const curSet = f.quizSets[f.setIdx];
    const isZeroSet = !!curSet?.isZeroSet;
    const item = curSet.items[f.qIdx];
    item.chosenIdx = chosenIdx;
    const w = item.wordObj;
    const activeType = item.activeType || item.type || 'meaning';

    if (!isZeroSet) f.dayTotalAnswered++;
    if (f.mode === 'day') markDayInProgress(book, f.day);

    f.qPrevStatSnapshot = book.wordStats[w.id] ? { ...book.wordStats[w.id] } : null;
    f.qOverrideUsed = false;

    const today = localDateKey();
    const outcome = applyWordOutcome(book.wordStats[w.id], ok, activeType, today);
    book.wordStats[w.id] = {
      status: outcome.status,
      wrongCount: outcome.wrongCount,
      streak: outcome.streak,
      firstLearnedAt: outcome.firstLearnedAt,
      lastReviewedAt: outcome.lastReviewedAt
    };

    if (ok) {
      f.totalCorrect++;
      if (!isZeroSet) f.dayTotalCorrect++;
      if (outcome.graduated) f.graduatedCount++;
    } else {
      f.wrongItems.push(w);
      if (f.mode === 'day' && round === 1 && !f.requeue.includes(w.id)) {
        f.requeue.push(w.id);
        f.quizSets[f.setIdx].items.push({ wordObj: w, type: 'meaning', isRetry: true });
      }
    }

    logActivity(1, today);
    recordDailySnapshot(book, { solvedDelta: 1, wrongDelta: ok ? 0 : 1 }, today);

    const canTypingOverride = !ok && !isTimeout && activeType === 'typing_ko' && !!(f.qTypedValue && f.qTypedValue.trim());
    const canBankOverride = !ok && !isTimeout && (activeType === 'sentence_bank' || activeType === 'sentence_lc_bank') && !!extra.canBankOverride;
    const canOverride = canTypingOverride || canBankOverride;
    f.qFeedback = {
      ok,
      isTimeout,
      flexibleOk: !!extra.flexibleOk,
      graduated: outcome.graduated,
      nextStatus: outcome.status,
      canOverride,
      overrideKind: canBankOverride ? 'bank' : (canTypingOverride ? 'typing' : ''),
      wordObj: w
    };
    Storage.save(true);

    const shouldAutoAdvance = ok && round >= 2;
    f.qAutoAdvancing = shouldAutoAdvance;
    f.qAutoSec = shouldAutoAdvance ? 10 : 0;
    f.qAutoPaused = false;
    App.UI.render();

    if (shouldAutoAdvance) {
      Timers.autoAdvanceInterval = setInterval(() => {
        if (State.view !== 'focus' || State.focus.step !== 'quiz' || !State.focus.qAnswered || !State.focus.qAutoAdvancing) {
          if (Timers.autoAdvanceInterval) {
            clearInterval(Timers.autoAdvanceInterval);
            Timers.autoAdvanceInterval = null;
          }
          return;
        }
        State.focus.qAutoSec = Math.max(0, (State.focus.qAutoSec || 0) - 1);
        if (State.focus.qAutoSec <= 0) {
          clearInterval(Timers.autoAdvanceInterval);
          Timers.autoAdvanceInterval = null;
          advanceQuizNext();
          return;
        }
        const nextBtn = document.getElementById('fb-next-btn');
        if (nextBtn) {
          nextBtn.textContent = `다음 문제 (${State.focus.qAutoSec}초 후 자동 이동)`;
        }
      }, 1000);
    }
  };

  const overrideTypingAsCorrect = () => {
    const f = State.focus;
    if (!f.qAnswered || !f.qFeedback?.canOverride || f.qOverrideUsed) return;
    const book = getBook();
    const item = f.quizSets[f.setIdx]?.items?.[f.qIdx];
    if (!item) return;
    const w = item.wordObj;
    const activeType = item.activeType || item.type || 'typing_ko';
    const today = localDateKey();

    const outcome = applyWordOutcome(f.qPrevStatSnapshot, true, activeType, today);
    book.wordStats[w.id] = {
      status: outcome.status,
      wrongCount: outcome.wrongCount,
      streak: outcome.streak,
      firstLearnedAt: outcome.firstLearnedAt,
      lastReviewedAt: outcome.lastReviewedAt
    };

    f.totalCorrect++;
    if (!f.quizSets[f.setIdx]?.isZeroSet) f.dayTotalCorrect++;
    if (outcome.graduated) f.graduatedCount++;
    const wIdx = f.wrongItems.findIndex(x => x.id === w.id);
    if (wIdx !== -1) f.wrongItems.splice(wIdx, 1);

    const curItems = f.quizSets[f.setIdx].items;
    const lastIt = curItems[curItems.length - 1];
    if (lastIt && lastIt.isRetry && lastIt.wordObj.id === w.id) {
      curItems.pop();
      f.requeue = f.requeue.filter(id => id !== w.id);
    }

    recordDailySnapshot(book, { solvedDelta: 0, wrongDelta: -1 }, today);
    f.qOverrideUsed = true;
    f.qFeedback = {
      ok: true,
      isTimeout: false,
      graduated: outcome.graduated,
      nextStatus: outcome.status,
      canOverride: false,
      overridden: true,
      wordObj: w
    };
    Storage.save(true);
    App.UI.render();
    showToast('정답으로 인정되었습니다');
  };

  const advanceQuizNext = () => {
    Timers.clearAll();
    const f = State.focus;
    f.qAutoAdvancing = false;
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
    const book = getBook();
    const f = State.focus;
    if (f.mode === 'day' && getDayExampleStats(book, f.day).allReadyForSentence) {
      State.modal = 'confirmQuizToSentence';
      App.UI.renderModal();
    } else {
      finishSession();
    }
  };

  const proceedToSentenceFromQuiz = () => {
    const book = getBook();
    if (!getDayExampleStats(book, State.focus.day).allReadyForSentence) {
      return finishSession();
    }
    State.modal = null;
    State.focus.step = 'sentence';
    loadStep3Sentences();
  };

  /* =========================================================================
     STEP 3: SENTENCE TRAINING — DUOLINGO-STYLE WORD BANK
     ========================================================================= */
  const loadStep3Sentences = () => {
    const book = getBook();
    const f = State.focus;
    const stats = getDayExampleStats(book, f.day);

    if (!stats.allReadyForSentence) {
      showToast('예문이 없는 단어가 포함된 DAY는 문장 훈련을 이용할 수 없습니다');
      return finishSession();
    }

    const withEx = shuffle(getDayExampleWords(book, f.day));
    const diff = getRoundBankDifficulty(book.currentRound || 1);

    f.s3Items = withEx.slice(0, 5).map(w => ({
      wordObj: w,
      sentence: w.example.trim(),
      translation: w.translation.trim(),
      targetWord: w.word,
      targetReading: w.reading || '',
      targetMeaning: w.meaning,
      wordId: w.id,
      bank: buildWordBankQuestion(w, book.words, diff)
    })).filter(x => !!x.bank);

    if (!f.s3Items.length) return finishSession();

    f.s3Idx = 0;
    f.s3Answered = false;
    f.s3Ok = false;
    f.s3FlexibleOk = false;
    f.s3CanOverride = false;
    f.s3OverrideUsed = false;
    f.s3PrevStatSnapshot = null;
    App.UI.render();
  };

  const tapS3BankChip = (chipId) => {
    const f = State.focus;
    if (f.s3Answered) return;
    const bank = f.s3Items[f.s3Idx]?.bank;
    if (!bank || bank.selectedIds.includes(chipId)) return;
    bank.selectedIds.push(chipId);
    App.UI.render();
  };

  const removeS3BankChip = (chipId) => {
    const f = State.focus;
    if (f.s3Answered) return;
    const bank = f.s3Items[f.s3Idx]?.bank;
    if (!bank) return;
    bank.selectedIds = bank.selectedIds.filter(id => id !== chipId);
    App.UI.render();
  };

  const clearS3Bank = () => {
    const f = State.focus;
    if (f.s3Answered) return;
    const bank = f.s3Items[f.s3Idx]?.bank;
    if (!bank) return;
    bank.selectedIds = [];
    App.UI.render();
  };

  const reorderS3BankChip = (fromIdx, toIdx) => {
    const f = State.focus;
    if (f.s3Answered) return;
    const bank = f.s3Items[f.s3Idx]?.bank;
    if (!bank || !Array.isArray(bank.selectedIds)) return;
    const len = bank.selectedIds.length;
    if (fromIdx < 0 || fromIdx >= len || toIdx < 0 || toIdx >= len || fromIdx === toIdx) return;
    const [moved] = bank.selectedIds.splice(fromIdx, 1);
    bank.selectedIds.splice(toIdx, 0, moved);
    App.UI.render();
  };

  const submitSentenceBankAnswer = () => {
    const f = State.focus;
    const cur = f.s3Items[f.s3Idx];
    if (!cur || !cur.bank || f.s3Answered) return;

    const book = getBook();
    const byId = new Map(cur.bank.pool.map(p => [p.id, p.text]));
    const selectedTexts = cur.bank.selectedIds.map(id => byId.get(id) || '').filter(Boolean);
    const evalRes = evaluateWordBankAssembly(selectedTexts, cur.bank.correctOrder);
    const ok = evalRes.ok;

    f.s3PrevStatSnapshot = book.wordStats[cur.wordId] ? { ...book.wordStats[cur.wordId] } : null;
    f.s3Answered = true;
    f.s3Ok = ok;
    f.s3FlexibleOk = evalRes.flexible;
    f.s3CanOverride = evalRes.canOverride;
    f.s3OverrideUsed = false;

    if (f.mode === 'day') markDayInProgress(book, f.day);

    const today = localDateKey();
    const outcome = applyWordOutcome(book.wordStats[cur.wordId], ok, 'sentence_bank', today);
    book.wordStats[cur.wordId] = {
      status: outcome.status,
      wrongCount: outcome.wrongCount,
      streak: outcome.streak,
      firstLearnedAt: outcome.firstLearnedAt,
      lastReviewedAt: outcome.lastReviewedAt
    };

    if (!ok && !f.wrongItems.some(x => x.id === cur.wordId)) {
      f.wrongItems.push(cur.wordObj);
    }

    logActivity(2, today);
    recordDailySnapshot(book, { solvedDelta: 1, wrongDelta: ok ? 0 : 1 }, today);
    Storage.save(true);
    App.UI.render();
  };

  const overrideS3AsCorrect = () => {
    const f = State.focus;
    const cur = f.s3Items[f.s3Idx];
    if (!cur || !f.s3Answered || !f.s3CanOverride || f.s3OverrideUsed) return;

    const book = getBook();
    const today = localDateKey();
    const outcome = applyWordOutcome(f.s3PrevStatSnapshot, true, 'sentence_bank', today);
    book.wordStats[cur.wordId] = {
      status: outcome.status,
      wrongCount: outcome.wrongCount,
      streak: outcome.streak,
      firstLearnedAt: outcome.firstLearnedAt,
      lastReviewedAt: outcome.lastReviewedAt
    };

    const wIdx = f.wrongItems.findIndex(x => x.id === cur.wordId);
    if (wIdx !== -1) f.wrongItems.splice(wIdx, 1);

    recordDailySnapshot(book, { solvedDelta: 0, wrongDelta: -1 }, today);
    f.s3Ok = true;
    f.s3CanOverride = false;
    f.s3OverrideUsed = true;
    Storage.save(true);
    App.UI.render();
    showToast('정답으로 인정되었습니다');
  };

  const advanceSentenceNext = () => {
    const f = State.focus;
    f.s3Idx++;
    f.s3Answered = false;
    f.s3Ok = false;
    f.s3FlexibleOk = false;
    f.s3CanOverride = false;
    f.s3OverrideUsed = false;
    f.s3PrevStatSnapshot = null;
    if (f.s3Idx < f.s3Items.length) App.UI.render();
    else finishSession();
  };

  /* =========================================================================
     AI RECENT 7-ACTIVE-DAY QUANTITATIVE COACH DIAGNOSIS
     ========================================================================= */
  const runAiCoachDiagnosis = async () => {
    if (!Gemini.isConnected()) return showToast('먼저 우측 상단 설정에서 Gemini API를 연동해 주세요');
    if (State.aiReportLoading) return;

    Timers.flushMemoSave();
    const book = getBook();
    if (!book) return;

    const reqToken = ++State.reqSeq.diagnosis;
    State.aiReportLoading = true;
    App.UI.render();

    const isJa = isJapaneseBook(book);
    const profile = getPurposeProfile(book.purpose);
    const counts = getBookWordCounts(book);
    const recent7 = getRecentActive7DaysSummary(book);

    const dailyLines = recent7.snaps.length
      ? recent7.snaps.map(s => `${s.date}: 활동${s.activity}, 풀이${s.solved}, 오답${s.wrong}, 누적취약${s.weakCount ?? '-'}, 완료DAY ${s.doneDays ?? '-'}/${s.totalDays}`).join(' | ')
      : '최근 활동 기록 없음';

    const mockLines = recent7.recentMocks.length
      ? recent7.recentMocks.map(m => `${m.date}:${m.score}%`).join(', ')
      : '최근 7일 모의고사 기록 없음';

    const topWeak = book.words
      .filter(w => normalizeWordStatus(book.wordStats[w.id]?.status) === 'weak')
      .sort((a, z) => (book.wordStats[z.id]?.wrongCount || 0) - (book.wordStats[a.id]?.wrongCount || 0))
      .slice(0, 10)
      .map(w => `${w.word}${w.reading ? `[${w.reading}]` : ''}(${w.meaning}, 오답${book.wordStats[w.id].wrongCount}회)`)
      .join(', ') || '없음';

    const prompt = [
      `${isJa ? 'JLPT 일본어' : '영어'} 어휘 데이터 분석 코치로서 이모지 없이 간결한 한국어 JSON 진단.`,
      `코칭 방향: ${profile.coachDirective}`,
      `분석 범위: 최근 잔디가 칠해진 최대 7일 기준 정량 지표`,
      `- 단어장: ${book.name} (${book.purpose || '기타'}, ${book.currentRound}회독)`,
      `- DAY 진도 진행률: ${recent7.doneDays}/${recent7.totalDays} DAY (${recent7.progressPct}%)`,
      `- 단어 숙련도(wordStats): 미학습 ${counts.unseen}, 취약 ${counts.weak}, 초급 ${counts.familiar}, 중급 ${counts.proficient}, 완전정복 ${counts.mastered}`,
      `- 최근 활성 7일 오답 수 변화율: ${recent7.wrongChangeRate}`,
      `- 최근 활성 7일 일자별 추이: ${dailyLines}`,
      `- 최근 활성 7일 모의고사 추이: ${mockLines}`,
      `- 현재 최다 취약 단어: ${topWeak}`,
      `반환 JSON 항목: summary(최근 7일 수치 변화 중심 2문장), routine(구체적 실행 루틴 3~4개), focusWords(최대 5개 {word,tip}, word는 단어장 표제어 원형만 표기).`
    ].join('\n');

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
          activeDayCount: recent7.activeDates.length,
          wrongChangeRate: recent7.wrongChangeRate,
          summary: String(res.summary).trim(),
          routine: Array.isArray(res.routine) ? res.routine.slice(0, 5).map(String) : [],
          focusWords: Array.isArray(res.focusWords) ? res.focusWords.slice(0, 5).map(x => ({
            word: String(x.word || '').trim(),
            tip: String(x.tip || '').trim()
          })).filter(x => x.word) : []
        };
        State.aiReportCollapsed = false;
        Storage.save(true);
        showToast('최근 7일 기준 AI 정밀 진단이 완료되었습니다');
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
     INDIVIDUAL WORD ADD / EDIT / DELETE (ENGLISH + JAPANESE READING)
     ========================================================================= */
  const saveWordEditor = () => {
    const ed = State.wordEditor;
    const book = getBook();
    if (!ed || !book) return;

    const word = (ed.word || '').trim();
    const reading = (ed.reading || '').trim();
    const meaning = (ed.meaning || '').trim();
    if (!word || !meaning) return showToast('단어와 뜻은 필수 입력입니다');

    let targetDay = ed.isCustomDay ? (ed.customDay || '').trim() : (ed.day || '').trim();
    if (/^\d+$/.test(targetDay)) targetDay = `DAY ${targetDay}`;
    targetDay = normDay(targetDay);

    if (!book.dayOrder.includes(targetDay)) book.dayOrder.push(targetDay);

    const example = (ed.example || '').trim();
    const translation = (ed.translation || '').trim();
    const memo = (ed.memo || '').trim();

    if (ed.mode === 'add') {
      const newId = `w_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      book.words.push({ id: newId, day: targetDay, word, reading, meaning, example, translation });
      if (memo) book.memos[newId] = memo;
      State.selectedDayByBook[book.id] = targetDay;
      Storage.save(true);
      App.UI.closeModal();
      App.UI.render();
      showToast(`'${word}' 단어를 ${targetDay}에 추가했습니다`);
      return;
    }

    const existing = book.words.find(w => w.id === ed.wordId);
    if (!existing) return;
    existing.day = targetDay;
    existing.word = word;
    existing.reading = reading;
    existing.meaning = meaning;
    existing.example = example;
    existing.translation = translation;

    if (memo) book.memos[existing.id] = memo;
    else delete book.memos[existing.id];

    book.dayOrder = book.dayOrder.filter(d => book.words.some(w => w.day === d));
    if (!book.dayOrder.includes(targetDay)) book.dayOrder.push(targetDay);

    Storage.save(true);
    App.UI.closeModal();
    App.UI.render();
    showToast(`'${word}' 단어를 수정했습니다`);
  };

  const deleteWordFromBook = (wordId) => {
    const book = getBook();
    if (!book || !wordId) return;
    if (book.words.length <= 1) {
      return showToast('단어장에 최소 1개의 단어는 남아 있어야 합니다');
    }
    const target = book.words.find(w => w.id === wordId);
    if (!target) return;

    book.words = book.words.filter(w => w.id !== wordId);
    delete book.wordStats[wordId];
    delete book.memos[wordId];
    if (book.bookmarks) delete book.bookmarks[wordId];

    book.dayOrder = book.dayOrder.filter(d => book.words.some(w => w.day === d));
    if (!book.dayOrder.includes(State.selectedDayByBook[book.id])) {
      State.selectedDayByBook[book.id] = book.dayOrder[0] || 'DAY 1';
    }
    if (State.growthDayFilter !== 'ALL' && !book.dayOrder.includes(State.growthDayFilter)) {
      State.growthDayFilter = 'ALL';
    }

    Storage.save(true);
    App.UI.closeModal();
    App.UI.render();
    showToast(`'${target.word}' 단어를 삭제했습니다`);
  };

  /* =========================================================================
     WORD MATCH (60s INTEGRATED COUNTDOWN + JP KANJI <-> READING MODE TOGGLE)
     ========================================================================= */
  const launchWordMatch = (scopeOverride) => {
    Timers.clearAll();
    const book = getBook();
    const isJa = isJapaneseBook(book);
    const matchMode = (isJa && State.matchMode === 'reading') ? 'reading' : 'meaning';
    const scope = scopeOverride || State.matchScope;
    const needed = CFG.MATCH_MAX_ROUNDS * CFG.MATCH_PAIRS_PER_ROUND;

    const baseWords = matchMode === 'reading'
      ? book.words.filter(hasKanjiReadingPair)
      : book.words;

    if (baseWords.length < CFG.MATCH_PAIRS_PER_ROUND) {
      return showToast(
        matchMode === 'reading'
          ? '한자 ↔ 읽기 짝맞추기는 한자와 읽기가 등록된 단어가 최소 5개 필요합니다'
          : '짝맞추기는 최소 5단어 이상 필요합니다'
      );
    }

    let pool = [];
    if (scope === 'wrong') {
      const weak = baseWords.filter(w => normalizeWordStatus(book.wordStats[w.id]?.status) === 'weak');
      if (!weak.length) return showToast('취약 오답이 없습니다');
      pool = weak.length >= needed
        ? shuffle(weak)
        : [...shuffle(weak), ...shuffle(baseWords.filter(w => !weak.some(x => x.id === w.id)))];
    } else if (scope === 'bookmark') {
      const starred = baseWords.filter(w => !!book.bookmarks?.[w.id]);
      if (!starred.length) return showToast('별표로 저장된 단어가 없습니다');
      pool = starred.length >= needed
        ? shuffle(starred)
        : [...shuffle(starred), ...shuffle(baseWords.filter(w => !starred.some(x => x.id === w.id)))];
    } else if (scope === 'recent') {
      const learned = book.dayOrder.filter(d => Object.keys(book.dayProgress[d] || {}).length > 0);
      const targetDay = book.lastStudiedDay || learned[learned.length - 1] || book.dayOrder[0];
      const dayWords = baseWords.filter(w => w.day === targetDay);
      if (dayWords.length >= needed) {
        pool = shuffle(dayWords);
      } else {
        const otherLearned = baseWords.filter(w => w.day !== targetDay && learned.includes(w.day));
        const otherRest = baseWords.filter(w => w.day !== targetDay && !learned.includes(w.day));
        pool = [...shuffle(dayWords), ...shuffle(otherLearned), ...shuffle(otherRest)];
      }
    } else {
      pool = shuffle(baseWords);
    }

    const maxRounds = CFG.MATCH_MAX_ROUNDS;
    const perRound = CFG.MATCH_PAIRS_PER_ROUND;
    const roundPools = [];
    let cursor = 0;

    for (let r = 0; r < maxRounds; r++) {
      let chunk = pool.slice(cursor, cursor + perRound);
      cursor += perRound;
      if (chunk.length < perRound) {
        const usedIds = new Set(chunk.map(w => w.id));
        const refill = shuffle(pool).filter(w => !usedIds.has(w.id));
        chunk = [...chunk, ...refill.slice(0, perRound - chunk.length)];
      }
      roundPools.push(chunk.slice(0, perRound));
    }

    const now = Date.now();
    resetFocus({
      mode: 'match',
      day: matchMode === 'reading' ? '한자 · 읽기 짝맞추기' : '단어 짝맞추기',
      step: 'match',
      matchMode,
      matchPool: pool,
      matchRoundPools: roundPools,
      matchRound: 0,
      matchMaxRounds: maxRounds,
      matchStart: now,
      matchEndTs: now + CFG.MATCH_DURATION_MS,
      matchDurationMs: CFG.MATCH_DURATION_MS,
      matchTotalPairs: maxRounds * perRound,
      matchEverMatchedIds: []
    });

    State.view = 'focus';
    State.modal = null;
    State.roundPopoverOpen = false;
    State.settingsPopoverOpen = false;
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
    const today = localDateKey();
    const everMatched = new Set(f.matchEverMatchedIds || []);
    const missedMap = new Map();

    (f.matchRoundPools[f.matchRound] || []).forEach(w => {
      if (!f.matchMatchedIds.includes(w.id) && !everMatched.has(w.id)) missedMap.set(w.id, w);
    });
    for (let r = f.matchRound + 1; r < f.matchMaxRounds; r++) {
      (f.matchRoundPools[r] || []).forEach(w => {
        if (!everMatched.has(w.id)) missedMap.set(w.id, w);
      });
    }

    missedMap.forEach((w, wid) => {
      const outcome = applyWordOutcome(book.wordStats[wid], false, 'meaning', today);
      book.wordStats[wid] = {
        status: outcome.status,
        wrongCount: outcome.wrongCount,
        streak: outcome.streak,
        firstLearnedAt: outcome.firstLearnedAt,
        lastReviewedAt: outcome.lastReviewedAt
      };
      if (!f.wrongItems.some(x => x.id === wid)) f.wrongItems.push(w);
    });

    if (missedMap.size > 0) {
      recordDailySnapshot(book, { solvedDelta: missedMap.size, wrongDelta: missedMap.size }, today);
    }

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
      const book = getBook();
      const today = localDateKey();

      if (L === R) {
        f.matchMatchedIds.push(L);
        if (!f.matchEverMatchedIds.includes(L)) f.matchEverMatchedIds.push(L);
        f.matchCompletedPairs++;
        f.matchCombo++;
        if (f.matchCombo > f.matchMaxCombo) f.matchMaxCombo = f.matchCombo;
        logActivity(1, today);
        recordDailySnapshot(book, { solvedDelta: 1, wrongDelta: 0 }, today);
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
        const wordObj = f.matchLeft.find(x => x.id === L);
        const outcome = applyWordOutcome(book.wordStats[L], false, 'meaning', today);
        book.wordStats[L] = {
          status: outcome.status,
          wrongCount: outcome.wrongCount,
          streak: outcome.streak,
          firstLearnedAt: outcome.firstLearnedAt,
          lastReviewedAt: outcome.lastReviewedAt
        };
        if (wordObj && !f.wrongItems.some(x => x.id === L)) f.wrongItems.push(wordObj);
        recordDailySnapshot(book, { solvedDelta: 1, wrongDelta: 1 }, today);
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
     SESSION COMPLETION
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

    const today = localDateKey();
    if (f.mode === 'day') {
      const hasDayQuiz = f.dayTotalAnswered > 0;
      const hasQuiz = hasDayQuiz || f.totalAnswered > 0;
      const acc = hasDayQuiz
        ? Math.round((f.dayTotalCorrect / f.dayTotalAnswered) * 100)
        : (f.totalAnswered > 0 ? Math.round((f.totalCorrect / f.totalAnswered) * 100) : null);
      const rKey = `r${book.currentRound || 1}`;
      if (!book.dayProgress[f.day]) book.dayProgress[f.day] = {};
      const prevRec = book.dayProgress[f.day][rKey] || {};
      const prevAcc = prevRec.bestAcc || 0;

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

      if (hasQuiz || f.s3Items.length > 0) {
        book.dayProgress[f.day][rKey] = {
          status: 'done',
          bestAcc: hasQuiz ? Math.max(prevAcc, acc) : prevAcc,
          lastCompletedAt: today,
          reviewStage: nextStage
        };
      }
      if (hasQuiz) {
        book.history.push({ date: today, type: 'study', score: acc, label: f.day });
      }
      recordDailySnapshot(book, { solvedDelta: 0, wrongDelta: 0 }, today);
      Storage.save(true);
    } else if (f.mode === 'mock') {
      if (f.totalAnswered > 0) {
        const acc = Math.round((f.totalCorrect / f.totalAnswered) * 100);
        book.history.push({ date: today, type: 'mock', score: acc, label: '모의고사' });
        recordDailySnapshot(book, { solvedDelta: 0, wrongDelta: 0 }, today);
        Storage.save(true);
      }
    }
    App.UI.render();
  };

  App.Engine = {
    buildQuizSets,
    pickDistractors,
    buildJpReadingChoices,
    selectDayWithExampleCheck,
    openFillDayExamplesModal,
    dismissExampleGenModal,
    fillDayExamplesWithAi,
    launchDayStep,
    launchWrongQuiz,
    launchBookmarkQuiz,
    launchAiFocusQuiz,
    launchMockExam,
    launchWordMatch,
    advanceScanWord,
    undoScanWord,
    startQuizFromScan,
    switchQuizMode,
    prepareQuizQuestion,
    submitTypingAnswer,
    overrideTypingAsCorrect,
    tapQuizBankChip,
    removeQuizBankChip,
    clearQuizBank,
    reorderQuizBankChip,
    submitQuizBankAnswer,
    pauseQuizAutoAdvance,
    resolveQuizAnswer,
    advanceQuizNext,
    finishQuizStep,
    proceedToSentenceFromQuiz,
    loadStep3Sentences,
    tapS3BankChip,
    removeS3BankChip,
    clearS3Bank,
    reorderS3BankChip,
    submitSentenceBankAnswer,
    overrideS3AsCorrect,
    advanceSentenceNext,
    runAiCoachDiagnosis,
    saveWordEditor,
    deleteWordFromBook,
    handleMatchTap,
    handleMatchTimeout,
    finishSession
  };
})();
