(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG, Icons, Utils, State, Timers, Domain, Storage, CSV, Gemini, Engine, Views, Modals } = App;
  const { normDay, normTypingAnswer, getPurposeProfile, showToast, copyText, speak, getAccentLabel } = Utils;
  const { getBook, getSelectedDay, getBookWordCounts } = Domain;

  /* =========================================================================
     UI RENDER & PARTIAL DOM UPDATE CONTROLLER
     ========================================================================= */
  const renderModal = () => {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = Modals.renderModalHtml();
  };

  const closeModal = () => {
    State.modal = null;
    State.wordEditor = null;
    renderModal();
  };

  const updateGrowthSegmentCounts = () => {
    if (State.view !== 'book' || State.activeTab !== 'growth') return;
    const book = getBook();
    if (!book) return;
    const counts = getBookWordCounts(book);
    const dayFilter = (State.growthDayFilter && State.growthDayFilter !== 'ALL' && book.dayOrder.includes(State.growthDayFilter))
      ? State.growthDayFilter
      : 'ALL';
    const segCounts = getBookWordCounts(book, dayFilter);

    const btnWrong = document.querySelector('[data-seg-count="wrong"]');
    const btnStar = document.querySelector('[data-seg-count="bookmark"]');
    const btnMemo = document.querySelector('[data-seg-count="memo"]');
    const btnAll = document.querySelector('[data-seg-count="all"]');
    const summary = document.getElementById('notes-summary-counts');
    const starQuizSlot = document.getElementById('bookmark-quiz-slot');

    if (btnWrong) btnWrong.textContent = `오답 ${segCounts.weak}`;
    if (btnStar) btnStar.textContent = `별표 ${segCounts.bookmark}`;
    if (btnMemo) btnMemo.textContent = `메모 ${segCounts.memo}`;
    if (btnAll) btnAll.textContent = `전체 ${segCounts.total}`;
    if (summary) summary.textContent = `오답 ${counts.weak} · 별표 ${counts.bookmark} · 메모 ${counts.memo}`;
    if (starQuizSlot) {
      starQuizSlot.innerHTML = counts.bookmark
        ? `<button type="button" data-action="launch-bookmark-quiz" class="btn btn-amber-soft btn-xs">${Icons.star(true, 13)}<span>별표 퀴즈 (${counts.bookmark})</span></button>`
        : '';
    }
  };

  const updateGrowthNotesList = () => {
    if (State.view !== 'book' || State.activeTab !== 'growth') return;
    const book = getBook();
    const listEl = document.getElementById('growth-notes-list');
    if (book && listEl) {
      listEl.innerHTML = Views.renderGrowthNotesListHtml(book);
    }
    updateGrowthSegmentCounts();
  };

  const render = () => {
    const app = document.getElementById('app');
    if (!app) return;

    if (State.view === 'library') {
      app.innerHTML = Views.renderVaultView();
    } else if (State.view === 'book') {
      const book = getBook();
      let tabHtml = '';
      if (State.activeTab === 'study') tabHtml = Views.renderStudyTab(book);
      else if (State.activeTab === 'practice') tabHtml = Views.renderPracticeTab(book);
      else tabHtml = Views.renderGrowthTab(book);

      app.innerHTML = `
        ${Views.renderBookHeader(book)}
        <main class="container">${tabHtml}</main>
        <nav class="bottom-nav">
          <div class="bottom-nav-inner">
            <button data-action="switch-tab" data-tab="study" class="mnav-btn ${State.activeTab === 'study' ? 'active' : ''}">${Icons.book(18)}<span>학습</span></button>
            <button data-action="switch-tab" data-tab="practice" class="mnav-btn ${State.activeTab === 'practice' ? 'active' : ''}">${Icons.target(18)}<span>실전 훈련</span></button>
            <button data-action="switch-tab" data-tab="growth" class="mnav-btn ${State.activeTab === 'growth' ? 'active' : ''}">${Icons.chart(18)}<span>리포트</span></button>
          </div>
        </nav>
      `;
    } else if (State.view === 'focus') {
      app.innerHTML = Views.renderFocusView();
    }
    renderModal();

    const pop = document.getElementById('round-popover');
    if (pop) {
      const rect = pop.getBoundingClientRect();
      if (rect.left < 12) pop.style.right = `${rect.left - 12}px`;
    }
  };

  App.UI = { render, renderModal, closeModal, updateGrowthNotesList, updateGrowthSegmentCounts };

  /* =========================================================================
     HELPERS: MEMO LIVE SYNC & GEMINI ERROR FORMATTER
     ========================================================================= */
  const applyMemoValue = (wid, rawVal, immediateSave = false) => {
    const book = getBook();
    if (!book || !wid) return { changed: false, empty: true };
    const v = rawVal.trim();
    const prev = book.memos[wid] || '';
    const changed = prev !== v;

    if (v) book.memos[wid] = v;
    else delete book.memos[wid];

    if (immediateSave) {
      Timers.flushMemoSave();
      if (changed) Storage.save(true);
    } else if (changed) {
      Timers.scheduleMemoSave(() => Storage.save(true), 350);
    }
    return { changed, empty: !v };
  };

  const formatApiError = (err, modelName) => {
    const st = err?.status || 0;
    const det = err?.detail ? ` (${String(err.detail).slice(0, 260)})` : '';
    if (window.location.protocol === 'file:' && st === 0) {
      return '사파리 로컬 파일(file://) 보안 정책으로 외부 API 호출이 차단되었습니다. GitHub Pages(https://)에 올려 접속해 주세요.';
    }
    if (st === 408) return '응답 시간이 초과되었습니다. 네트워크 상태를 확인하거나 경량 모델로 시도해 주세요.';
    if (st === 400) return `잘못된 API 키 형식입니다 (HTTP 400). 공백이나 오타를 확인해 주세요.${det}`;
    if (st === 403) return `API 키 권한 오류입니다 (HTTP 403). Google AI Studio에서 새 키를 발급해 보세요.${det}`;
    if (st === 404) return `선택한 모델(${modelName})을 찾을 수 없습니다 (HTTP 404). '사용 가능 모델 조회'로 내 키에서 지원하는 모델을 선택해 주세요.${det}`;
    if (st === 429) {
      const retrySec = err?.retrySec ?? Gemini.parseRetrySeconds(err?.detail);
      const waitTxt = retrySec ? ` 약 ${retrySec}초 후 재시도할 수 있습니다.` : '';
      return `무료 할당량을 초과했습니다 (HTTP 429).${waitTxt} 잠시 후 다시 시도하거나 경량 모델로 변경해 보세요.`;
    }
    return `연결 실패 (HTTP ${st})${det}`;
  };

  /* =========================================================================
     ACTION HANDLER MAP (Clean SRP Dispatch Table)
     ========================================================================= */
  const STOP_PROP_ACTIONS = new Set([
    'toggle-deck-menu', 'open-rename-book', 'export-book-csv',
    'open-reset-book', 'open-delete-book', 'toggle-bookmark',
    'fetch-ai-tip', 'save-tip-memo', 'speak-text',
    'toggle-brand-menu', 'toggle-round-popover', 'toggle-mobile-menu'
  ]);

  const Actions = {
    /* --- Navigation, Brand Menu & Vault --- */
    'toggle-brand-menu'() {
      State.brandMenuOpen = !State.brandMenuOpen;
      State.mobileMenuOpen = false;
      State.deckMenuId = null;
      render();
    },

    'go-library'() {
      Timers.clearAll();
      State.view = 'library';
      State.activeBookId = null;
      State.brandMenuOpen = false;
      State.roundPopoverOpen = false;
      State.mobileMenuOpen = false;
      State.deckMenuId = null;
      render();
    },

    'open-book'(btn) {
      State.activeBookId = btn.dataset.bookId;
      State.view = 'book';
      State.activeTab = 'study';
      State.growthDayFilter = 'ALL';
      State.growthLimit = CFG.NOTES_PAGE_SIZE;
      State.chartExpanded = false;
      State.brandMenuOpen = false;
      State.roundPopoverOpen = false;
      State.mobileMenuOpen = false;
      State.deckMenuId = null;
      render();
    },

    'toggle-deck-menu'(btn) {
      State.deckMenuId = State.deckMenuId === btn.dataset.bookId ? null : btn.dataset.bookId;
      State.brandMenuOpen = false;
      render();
    },

    'open-rename-book'(btn) {
      const b = State.store.books.find(x => x.id === btn.dataset.bookId);
      if (!b) return;
      State.targetBookId = b.id;
      State.renamePurpose = b.purpose || '기타';
      State.renameDraftName = b.name;
      State.deckMenuId = null;
      State.modal = 'renameBook';
      render();
    },

    'set-rename-purpose'(btn) {
      State.renamePurpose = btn.dataset.val;
      renderModal();
    },

    'confirm-rename-book'() {
      const b = State.store.books.find(x => x.id === State.targetBookId);
      const nm = (document.getElementById('rename-book-input')?.value ?? State.renameDraftName).trim();
      if (!b) return;
      if (nm) b.name = nm;
      b.purpose = State.renamePurpose;
      Storage.save(true);
      closeModal();
      render();
      showToast('단어장 정보가 수정되었습니다');
    },

    'export-book-csv'(btn) {
      const b = State.store.books.find(x => x.id === btn.dataset.bookId);
      State.deckMenuId = null;
      Storage.exportBookCsv(b);
      render();
    },

    'open-reset-book'(btn) {
      State.targetBookId = btn.dataset.bookId;
      State.deckMenuId = null;
      State.modal = 'confirmResetBook';
      render();
    },

    'confirm-reset-book'() {
      const b = State.store.books.find(x => x.id === State.targetBookId);
      if (!b) return;
      b.dayProgress = {};
      b.wordStats = {};
      b.history = [];
      b.lastStudiedDay = null;
      b.currentRound = 1;
      Storage.save(true);
      closeModal();
      render();
      showToast('단어장 진도가 초기화되었습니다');
    },

    'open-delete-book'(btn) {
      if (State.store.books.length <= 1) {
        State.deckMenuId = null;
        render();
        return showToast('최소 1개의 단어장은 유지해야 합니다');
      }
      State.targetBookId = btn.dataset.bookId;
      State.deckMenuId = null;
      State.modal = 'confirmDeleteBook';
      render();
    },

    'confirm-delete-book'() {
      State.store.books = State.store.books.filter(x => x.id !== State.targetBookId);
      if (State.activeBookId === State.targetBookId) State.activeBookId = null;
      Storage.save(true);
      closeModal();
      render();
      showToast('단어장이 삭제되었습니다');
    },

    'confirm-reset-all'() { Storage.resetAll(); },

    /* --- Tabs, Header & Settings --- */
    'switch-tab'(btn) {
      Timers.flushMemoSave();
      State.activeTab = btn.dataset.tab;
      State.brandMenuOpen = false;
      State.roundPopoverOpen = false;
      State.mobileMenuOpen = false;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    'toggle-round-popover'() {
      State.roundPopoverOpen = !State.roundPopoverOpen;
      State.mobileMenuOpen = false;
      render();
    },

    'toggle-mobile-menu'() {
      State.mobileMenuOpen = !State.mobileMenuOpen;
      State.brandMenuOpen = false;
      State.roundPopoverOpen = false;
      State.deckMenuId = null;
      render();
    },

    'set-round'(btn) {
      const r = Number(btn.dataset.round) || 1;
      getBook().currentRound = r;
      State.roundPopoverOpen = false;
      State.mobileMenuOpen = false;
      Storage.save(true);
      render();
      showToast(`${r >= 3 ? '3회독+' : r + '회독'} 모드로 전환했습니다`);
    },

    'set-tts-accent'(btn) {
      const accent = btn.dataset.accent || 'en-US';
      State.store.settings = { ...(State.store.settings || {}), ttsAccent: accent };
      Storage.save(false);
      render();
      showToast(`발음 악센트: ${getAccentLabel(accent)}`);
    },

    'select-day'(btn) {
      const b = getBook();
      State.selectedDayByBook[b.id] = normDay(btn.dataset.day);
      render();
    },

    'set-opt'(btn) {
      const k = btn.dataset.key;
      State[k] = k === 'mockCount' ? Number(btn.dataset.val) : btn.dataset.val;
      render();
    },

    /* --- Study Launchers --- */
    'launch-step'(btn) { Engine.launchDayStep(normDay(btn.dataset.day), btn.dataset.step || 'scan'); },
    'launch-wrong-quiz'() { Engine.launchWrongQuiz(); },
    'launch-bookmark-quiz'() { Engine.launchBookmarkQuiz(); },
    'launch-ai-focus-quiz'() { Engine.launchAiFocusQuiz(); },
    'launch-mock'() { Engine.launchMockExam(); },
    'launch-match'(btn) { Engine.launchWordMatch(btn.dataset.scope || null); },

    /* --- Bookmarks & Word Editor --- */
    'toggle-bookmark'(btn) {
      const wid = btn.dataset.wordId;
      const book = getBook();
      if (!book || !wid) return;
      book.bookmarks = book.bookmarks || {};
      const next = !book.bookmarks[wid];
      if (next) book.bookmarks[wid] = true;
      else delete book.bookmarks[wid];
      Storage.save(true);

      // Sync all matching bookmark buttons currently mounted on screen (e.g. AI report + notes list)
      const allBtns = document.querySelectorAll(`[data-action="toggle-bookmark"][data-word-id="${wid}"]`);
      const targets = allBtns.length ? Array.from(allBtns) : [btn];
      targets.forEach(el => {
        const size = Number(el.dataset.starSize) || 15;
        el.classList.toggle('active-star', next);
        el.setAttribute('aria-pressed', next ? 'true' : 'false');
        el.innerHTML = Icons.star(next, size);
      });

      if (State.view === 'book' && State.activeTab === 'growth') {
        updateGrowthSegmentCounts();
        if (State.growthSub === 'bookmark' && !next) updateGrowthNotesList();
      }
      showToast(next ? '별표 단어에 추가되었습니다' : '별표가 해제되었습니다');
    },

    'open-word-add'(btn) {
      Timers.flushMemoSave();
      const book = getBook();
      State.wordEditor = {
        mode: 'add',
        wordId: null,
        day: normDay(btn.dataset.day || getSelectedDay(book)),
        isCustomDay: false,
        customDay: '',
        word: '',
        meaning: '',
        example: '',
        translation: '',
        memo: '',
        confirmDelete: false
      };
      State.modal = 'wordEditor';
      renderModal();
    },

    'open-word-edit'(btn) {
      Timers.flushMemoSave();
      const book = getBook();
      const w = book?.words.find(x => x.id === btn.dataset.wordId);
      if (!w) return;
      State.wordEditor = {
        mode: 'edit',
        wordId: w.id,
        day: w.day,
        isCustomDay: false,
        customDay: '',
        word: w.word,
        meaning: w.meaning,
        example: w.example || '',
        translation: w.translation || '',
        memo: book.memos[w.id] || '',
        confirmDelete: false
      };
      State.modal = 'wordEditor';
      renderModal();
    },

    'we-save'() { Engine.saveWordEditor(); },
    'we-delete-ask'() { if (State.wordEditor) { State.wordEditor.confirmDelete = true; renderModal(); } },
    'we-delete-cancel'() { if (State.wordEditor) { State.wordEditor.confirmDelete = false; renderModal(); } },
    'we-delete-confirm'() { if (State.wordEditor?.wordId) Engine.deleteWordFromBook(State.wordEditor.wordId); },

    /* --- AI Features & Report --- */
    'fetch-ai-tip'(btn) { Engine.fetchWordAiTip(btn.dataset.wordId, btn.dataset.ctx || 'scan'); },
    'save-tip-memo'(btn) { Engine.saveAiTipToMemo(btn.dataset.wordId); },
    'run-ai-diagnosis'() { Engine.runAiCoachDiagnosis(); },
    'toggle-ai-report'() { State.aiReportCollapsed = !State.aiReportCollapsed; render(); },
    'toggle-chart-expand'() { State.chartExpanded = !State.chartExpanded; render(); },
    'toggle-notes-collapse'() { Timers.flushMemoSave(); State.notesCollapsed = !State.notesCollapsed; render(); },

    'set-growth-sub'(btn) {
      Timers.flushMemoSave();
      State.growthSub = btn.dataset.sub;
      State.growthLimit = CFG.NOTES_PAGE_SIZE;
      render();
    },

    'load-more-notes'() {
      State.growthLimit = (State.growthLimit || CFG.NOTES_PAGE_SIZE) + CFG.NOTES_PAGE_SIZE;
      updateGrowthNotesList();
    },

    'copy-ai-diagnosis'() {
      Timers.flushMemoSave();
      const b = getBook();
      const profile = getPurposeProfile(b.purpose);
      const hist = (b.history || []).slice(-10);
      const avg = hist.length ? Math.round(hist.reduce((s, x) => s + x.score, 0) / hist.length) : 0;
      const topWrong = b.words
        .filter(w => (b.wordStats[w.id]?.wrongCount || 0) > 0)
        .sort((a, z) => (b.wordStats[z.id]?.wrongCount || 0) - (b.wordStats[a.id]?.wrongCount || 0))
        .slice(0, 12)
        .map(w => `- ${w.word} (${w.meaning}) [오답 ${b.wordStats[w.id].wrongCount}회]${b.memos[w.id] ? ` / 메모: ${b.memos[w.id]}` : ''}`)
        .join('\n') || '- 아직 오답 없음';
      copyText(
        `너는 나의 1:1 영어 학습 코치야. ${profile.coachDirective}\n아래는 내 '${b.name}'(${b.purpose}) 단어장 학습 데이터야.\n현재 회독: ${b.currentRound}회독 / 최근 평균 정답률: ${avg}%\n\n[자주 틀리는 단어 & 내 메모]\n${topWrong}\n\n1. 약점 패턴 진단\n2. 다음 7일 맞춤 보완 루틴 제안\n3. 가장 시급한 5단어로 실전 미니 테스트 3문제 출제`,
        '학습 데이터 복사 완료! 구독 중인 AI 채팅창에 붙여넣으세요.'
      );
    },

    /* --- Focus Mode (Scan / Quiz / Sentence / Match) --- */
    'exit-focus'() {
      Timers.clearAll();
      State.reqSeq.tip++;
      State.reqSeq.grade++;
      State.reqSeq.sentences++;
      State.modal = null;
      State.view = 'book';
      render();
    },

    'speak-text'(btn) { speak(btn.dataset.text, Number(btn.dataset.rate) || 1.0); },
    'toggle-scan-reveal'() { State.focus.scanRevealed = !State.focus.scanRevealed; render(); },
    'scan-mark'(btn) { Engine.markScanWord(btn.dataset.known === 'true'); },
    'scan-undo'() { Engine.undoScanWord(); },

    'open-scan-skip'() {
      Timers.flushMemoSave();
      State.modal = State.focus.scanLastDone ? 'confirmScanComplete' : 'confirmScanSkip';
      renderModal();
    },

    'confirm-scan-skip'() { Engine.launchDayStep(State.focus.day, 'quiz'); },
    'confirm-scan-to-quiz'() { Engine.startQuizFromScan(); },

    'set-quiz-mode'(btn) {
      State.focus.quizMode = btn.dataset.mode;
      if (!State.focus.qAnswered) Engine.prepareQuizQuestion(true);
      else render();
    },

    'quiz-choice'(btn) {
      const idx = Number(btn.dataset.idx);
      const item = State.focus.quizSets[State.focus.setIdx]?.items[State.focus.qIdx];
      if (item && !State.focus.qAnswered) Engine.resolveQuizAnswer(!!item.choices[idx]?.ok, idx, false);
    },

    'quiz-typing-submit'() {
      const inp = document.getElementById('quiz-typing-input');
      const item = State.focus.quizSets[State.focus.setIdx]?.items[State.focus.qIdx];
      if (inp && item && !State.focus.qAnswered) {
        State.focus.qTypedValue = inp.value;
        Engine.resolveQuizAnswer(normTypingAnswer(inp.value) === normTypingAnswer(item.wordObj.word), -1, false);
      }
    },

    'quiz-next'() { Engine.advanceQuizNext(); },
    'confirm-quiz-to-sentence'() { Engine.proceedToSentenceFromQuiz(); },
    'confirm-quiz-finish-only'() { Engine.finishSession(); },
    's3-ai-gen'() { Engine.loadStep3Sentences(true); },

    'copy-s3-prompt'() {
      const b = getBook();
      const profile = getPurposeProfile(b.purpose);
      const tw = b.words.filter(w => w.day === State.focus.day).slice(0, 6).map(w => `${w.word}(${w.meaning})`).join(', ');
      copyText(`[${b.purpose || '토익'}] ${profile.sentenceDirective}\n실전 문장 해석 5문제를 한 문장씩 출제하고 내 해석을 직독직해로 채점해 줘.\n오늘 단어: ${tw}`, '문장 훈련 프롬프트가 복사되었습니다');
    },

    's3-submit'() { Engine.submitSentenceAnswer(); },
    'open-s3-complete'() { State.modal = 'confirmSentenceComplete'; renderModal(); },
    'confirm-sentence-complete'() { Engine.finishSession(); },

    's3-next'(btn) {
      const f = State.focus;
      State.reqSeq.grade++;
      f.s3AiGrading = false;
      const selfVal = btn.dataset.self;
      const wid = f.s3Result?.wordId;

      if (wid && (selfVal === 'perfect' || selfVal === 'vague' || selfVal === 'unknown')) {
        const b = getBook();
        const cur = b.wordStats[wid] || { status: 'unseen', wrongCount: 0, streak: 0 };
        if (selfVal === 'unknown') {
          b.wordStats[wid] = { status: 'weak', wrongCount: (cur.wrongCount || 0) + 1, streak: 0 };
        } else if (selfVal === 'vague') {
          const nextStatus = cur.status === 'weak' ? 'weak' : 'learning';
          b.wordStats[wid] = { ...cur, status: nextStatus, streak: 0 };
        } else if (selfVal === 'perfect') {
          const ns = (cur.streak || 0) + 1;
          const nextStatus = ns >= 2 ? 'mastered' : (cur.status === 'weak' ? 'weak' : 'learning');
          b.wordStats[wid] = { ...cur, status: nextStatus, streak: ns };
        }
        Storage.save(true);
      }

      f.s3Idx++;
      f.s3Result = null;
      f.s3UserInput = '';
      if (f.s3Idx < f.s3Items.length) render();
      else Engine.finishSession();
    },

    'match-tap'(btn) { Engine.handleMatchTap(btn.dataset.side, btn.dataset.wordId); },

    /* --- Modals, Storage, API & CSV --- */
    'open-modal'(btn) {
      Timers.flushMemoSave();
      State.modal = btn.dataset.modal;
      State.brandMenuOpen = false;
      State.mobileMenuOpen = false;
      State.roundPopoverOpen = false;
      if (State.modal === 'api') {
        State.apiModal = {
          draftKey: Gemini.getKey(),
          model: Gemini.getModel(),
          showKey: false,
          statusText: '',
          statusType: '',
          availableModels: [],
          loadingModels: false,
          canForceSave: false
        };
      } else if (State.modal === 'csv') {
        State.csv = {
          buffer: null,
          rows: [],
          encoding: 'utf-8',
          filename: '',
          name: '',
          purpose: '토익',
          cols: { day: -1, word: 0, meaning: 1, example: -1, trans: -1 }
        };
      }
      render();
    },

    'close-modal'() { closeModal(); },
    'fs-create'() { Storage.createLinkedFile(); },
    'fs-open'() { Storage.openLinkedFile(); },
    'fs-reconnect'() { Storage.reconnectSaved(); },
    'export-json'() { Storage.exportJson(); },
    'download-sample-csv'() { Storage.downloadSampleCsv(); },
    'toggle-api-vis'() { State.apiModal.showKey = !State.apiModal.showKey; renderModal(); },
    'select-api-model'(btn) { State.apiModal.model = btn.dataset.model; renderModal(); },

    async 'fetch-api-models'() {
      const key = (document.getElementById('api-key-input')?.value ?? State.apiModal.draftKey).trim();
      State.apiModal.draftKey = key;
      if (!key) {
        State.apiModal.statusText = '먼저 API 키를 입력해 주세요.';
        State.apiModal.statusType = 'err';
        return renderModal();
      }
      State.apiModal.loadingModels = true;
      State.apiModal.statusText = '내 API 키에서 사용 가능한 모델 목록을 조회 중...';
      State.apiModal.statusType = 'info';
      renderModal();
      try {
        const models = await Gemini.listModels(key);
        State.apiModal.loadingModels = false;
        if (!models.length) {
          State.apiModal.statusText = '사용 가능한 텍스트 생성 모델을 찾지 못했습니다.';
          State.apiModal.statusType = 'err';
          return renderModal();
        }
        State.apiModal.availableModels = models;
        if (!models.some(m => m.id === State.apiModal.model)) {
          const best = Gemini.pickBestModel(models);
          if (best) State.apiModal.model = best;
        }
        State.apiModal.statusText = `사용 가능한 모델 ${models.length}개를 불러왔습니다. 모델을 선택한 뒤 연결 테스트를 눌러주세요.`;
        State.apiModal.statusType = 'ok';
        renderModal();
      } catch (err) {
        State.apiModal.loadingModels = false;
        State.apiModal.statusText = formatApiError(err, State.apiModal.model);
        State.apiModal.statusType = 'err';
        renderModal();
      }
    },

    async 'test-save-api'() {
      const key = (document.getElementById('api-key-input')?.value ?? State.apiModal.draftKey).trim();
      State.apiModal.draftKey = key;
      State.apiModal.canForceSave = false;
      if (!key) {
        State.apiModal.statusText = 'API 키를 입력해 주세요.';
        State.apiModal.statusType = 'err';
        return renderModal();
      }

      const reqToken = ++State.reqSeq.apiTest;
      const requestedModel = State.apiModal.model || Gemini.DEFAULT_MODEL;
      State.apiModal.statusText = `연결 테스트 중... (${requestedModel})`;
      State.apiModal.statusType = 'info';
      renderModal();

      const pingOpts = { keyOverride: key, modelOverride: requestedModel, fast: true, timeoutMs: 12000 };
      try {
        await Gemini.call('Reply with OK', null, pingOpts);
        if (State.reqSeq.apiTest !== reqToken) return;
        try {
          localStorage.setItem(CFG.API_KEY, key);
          localStorage.setItem(CFG.API_MODEL, requestedModel);
        } catch {}
        State.apiModal.canForceSave = false;
        State.apiModal.statusText = `연결 성공! (${requestedModel}) 내 기기에 안전하게 저장되었습니다.`;
        State.apiModal.statusType = 'ok';
        render();
      } catch (err) {
        if (State.reqSeq.apiTest !== reqToken) return;

        if (err?.status === 404) {
          State.apiModal.statusText = `${requestedModel} 모델이 종료되어 내 키에서 사용 가능한 최신 모델을 찾는 중...`;
          State.apiModal.statusType = 'info';
          renderModal();
          try {
            const models = await Gemini.listModels(key);
            if (State.reqSeq.apiTest !== reqToken) return;
            if (models.length) {
              State.apiModal.availableModels = models;
              const fallback = Gemini.pickBestModel(models, requestedModel);
              if (fallback) {
                await Gemini.call('Reply with OK', null, { ...pingOpts, modelOverride: fallback });
                if (State.reqSeq.apiTest !== reqToken) return;
                State.apiModal.model = fallback;
                try {
                  localStorage.setItem(CFG.API_KEY, key);
                  localStorage.setItem(CFG.API_MODEL, fallback);
                } catch {}
                State.apiModal.statusText = `연결 성공! 기존 모델(${requestedModel})이 종료되어 사용 가능한 최신 모델(${fallback})로 자동 전환 및 저장되었습니다.`;
                State.apiModal.statusType = 'ok';
                return render();
              }
            }
          } catch (fallbackErr) {
            if (State.reqSeq.apiTest !== reqToken) return;
            if (fallbackErr?.status === 429) {
              err = fallbackErr;
            } else {
              State.apiModal.statusText = formatApiError(fallbackErr || err, requestedModel);
              State.apiModal.statusType = 'err';
              return renderModal();
            }
          }
        }

        if (err?.status === 429) {
          State.apiModal.statusText = `${requestedModel} 무료 할당량이 초과되어 여유 있는 경량 모델로 자동 전환 테스트 중...`;
          State.apiModal.statusType = 'info';
          renderModal();

          let extraModels = State.apiModal.availableModels || [];
          if (!extraModels.length) {
            try {
              extraModels = await Gemini.listModels(key);
              if (State.reqSeq.apiTest !== reqToken) return;
              if (extraModels.length) State.apiModal.availableModels = extraModels;
            } catch {}
          }

          const candidates = Gemini.get429FallbackCandidates(requestedModel, extraModels).slice(0, 2);
          let bestRetrySec = err.retrySec ?? Gemini.parseRetrySeconds(err.detail);

          for (const altModel of candidates) {
            try {
              await Gemini.call('Reply with OK', null, { ...pingOpts, modelOverride: altModel });
              if (State.reqSeq.apiTest !== reqToken) return;
              State.apiModal.model = altModel;
              try {
                localStorage.setItem(CFG.API_KEY, key);
                localStorage.setItem(CFG.API_MODEL, altModel);
              } catch {}
              State.apiModal.canForceSave = false;
              State.apiModal.statusText = `연결 성공! (${requestedModel} 할당량 초과 → 경량 모델 ${altModel}로 자동 전환 및 저장되었습니다)`;
              State.apiModal.statusType = 'ok';
              return render();
            } catch (altErr) {
              if (State.reqSeq.apiTest !== reqToken) return;
              if (altErr?.status === 429) {
                const sec = altErr.retrySec ?? Gemini.parseRetrySeconds(altErr.detail);
                if (sec && (!bestRetrySec || sec < bestRetrySec)) bestRetrySec = sec;
              }
            }
          }

          State.apiModal.canForceSave = true;
          const waitTxt = bestRetrySec ? ` (약 ${bestRetrySec}초 후 재시도 가능)` : '';
          State.apiModal.statusText = `무료 할당량이 일시적으로 초과되었습니다${waitTxt}. API 키는 유효하므로 '키만 먼저 저장'을 눌러두면 한도 초기화 후 바로 사용할 수 있습니다.`;
          State.apiModal.statusType = 'err';
          return renderModal();
        }

        State.apiModal.statusText = formatApiError(err, requestedModel);
        State.apiModal.statusType = 'err';
        renderModal();
      }
    },

    'force-save-api'() {
      const key = (document.getElementById('api-key-input')?.value ?? State.apiModal.draftKey).trim();
      if (!key) {
        State.apiModal.statusText = 'API 키를 입력해 주세요.';
        State.apiModal.statusType = 'err';
        return renderModal();
      }
      const model = State.apiModal.model || Gemini.DEFAULT_MODEL;
      try {
        localStorage.setItem(CFG.API_KEY, key);
        localStorage.setItem(CFG.API_MODEL, model);
      } catch {}
      State.apiModal.draftKey = key;
      State.apiModal.canForceSave = false;
      State.apiModal.statusText = `키 저장 완료 (${model}). 무료 할당량이 초기화되면 AI 기능을 바로 사용할 수 있습니다.`;
      State.apiModal.statusType = 'ok';
      render();
      showToast('API 키가 저장되었습니다');
    },

    'clear-api'() {
      try {
        localStorage.removeItem(CFG.API_KEY);
        localStorage.removeItem(CFG.API_MODEL);
      } catch {}
      Gemini.clearCooldowns();
      State.apiModal.draftKey = '';
      State.apiModal.model = Gemini.DEFAULT_MODEL;
      State.apiModal.availableModels = [];
      State.apiModal.canForceSave = false;
      State.apiModal.statusText = '';
      State.apiModal.statusType = '';
      render();
      showToast('API 키가 삭제되었습니다');
    },

    'csv-enc'(btn) { CSV.decode(btn.dataset.enc); },
    'csv-purpose'(btn) { State.csv.purpose = btn.dataset.val; renderModal(); },

    'csv-save'() {
      const cols = State.csv.cols || {};
      const cDay = Number(document.getElementById('col-day')?.value ?? cols.day ?? -1);
      const cWord = Number(document.getElementById('col-word')?.value ?? cols.word ?? 0);
      const cMean = Number(document.getElementById('col-meaning')?.value ?? cols.meaning ?? 1);
      const cEx = Number(document.getElementById('col-example')?.value ?? cols.example ?? -1);
      const cTr = Number(document.getElementById('col-trans')?.value ?? cols.trans ?? -1);
      const name = (document.getElementById('csv-name')?.value ?? State.csv.name).trim() || '새 단어장';

      const words = [];
      const dayOrder = [];
      let idx = 0;
      for (let i = 1; i < State.csv.rows.length; i++) {
        const r = State.csv.rows[i];
        const word = (r[cWord] || '').trim();
        const meaning = (r[cMean] || '').trim();
        if (!word || !meaning) continue;
        let day = cDay !== -1 ? (r[cDay] || '').trim() : `DAY ${Math.floor(idx / 30) + 1}`;
        if (/^\d+$/.test(day)) day = `DAY ${day}`;
        day = normDay(day);
        if (!dayOrder.includes(day)) dayOrder.push(day);
        words.push({
          id: `w_${Date.now()}_${idx}`,
          day,
          word,
          meaning,
          example: cEx !== -1 ? (r[cEx] || '').trim() : '',
          translation: cTr !== -1 ? (r[cTr] || '').trim() : ''
        });
        idx++;
      }
      if (!words.length) return showToast('추출된 단어가 없습니다');
      State.store.books.unshift({
        id: `book_${Date.now()}`,
        name,
        purpose: State.csv.purpose,
        currentRound: 1,
        lastStudiedDay: null,
        words,
        dayOrder,
        dayProgress: {},
        wordStats: {},
        memos: {},
        bookmarks: {},
        aiTips: {},
        daySentences: {},
        lastAiReport: null,
        history: []
      });
      Storage.save(true);
      closeModal();
      render();
      showToast(`${words.length}단어 단어장이 추가되었습니다`);
    }
  };

  /* =========================================================================
     CENTRALIZED EVENT LISTENERS
     ========================================================================= */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) {
      let changed = false;
      if (State.brandMenuOpen && !e.target.closest('.brand-popover-anchor')) { State.brandMenuOpen = false; changed = true; }
      if (State.roundPopoverOpen && !e.target.closest('.popover-anchor')) { State.roundPopoverOpen = false; changed = true; }
      if (State.mobileMenuOpen && !e.target.closest('.header-actions-mobile')) { State.mobileMenuOpen = false; changed = true; }
      if (State.deckMenuId && !e.target.closest('.deck-menu-popover')) { State.deckMenuId = null; changed = true; }
      if (changed) render();
      return;
    }

    const action = btn.dataset.action;
    if (action === 'backdrop-close') { if (e.target === btn) closeModal(); return; }
    if (action === 'toggle-scan-reveal' && e.target.closest('[data-stop-reveal]')) return;
    if (STOP_PROP_ACTIONS.has(action)) e.stopPropagation();

    const handler = Actions[action];
    if (handler) handler(btn, e);
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    const act = t.dataset.action;
    if (act === 'growth-search') {
      State.growthSearch = t.value;
      State.growthLimit = CFG.NOTES_PAGE_SIZE;
      updateGrowthNotesList();
    } else if (act === 'edit-memo') {
      applyMemoValue(t.dataset.wordId, t.value, false);
      if (State.view === 'book' && State.activeTab === 'growth') updateGrowthSegmentCounts();
    } else if (act === 'api-key-draft') {
      State.apiModal.draftKey = t.value;
      State.apiModal.canForceSave = false;
    } else if (act === 'rename-draft') {
      State.renameDraftName = t.value;
    } else if (act === 'csv-name-draft') {
      State.csv.name = t.value;
    } else if (act === 'we-field' && State.wordEditor) {
      State.wordEditor[t.dataset.field] = t.value;
    } else if (t.id === 's3-input') {
      State.focus.s3UserInput = t.value;
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.action === 'edit-memo') {
      const res = applyMemoValue(t.dataset.wordId, t.value, true);
      if (State.view === 'book' && State.activeTab === 'growth') {
        updateGrowthSegmentCounts();
        if (State.growthSub === 'memo' && res.empty) updateGrowthNotesList();
      }
      showToast(res.empty ? '메모 삭제됨' : '메모 저장됨');
    } else if (t.dataset.action === 'set-growth-day') {
      Timers.flushMemoSave();
      State.growthDayFilter = t.value || 'ALL';
      State.growthLimit = CFG.NOTES_PAGE_SIZE;
      updateGrowthNotesList();
    } else if (t.dataset.action === 'csv-col-change') {
      State.csv.cols = { ...(State.csv.cols || {}), [t.dataset.col]: Number(t.value) };
    } else if (t.dataset.action === 'we-day-select' && State.wordEditor) {
      if (t.value === '__custom__') {
        State.wordEditor.isCustomDay = true;
      } else {
        State.wordEditor.isCustomDay = false;
        State.wordEditor.day = t.value;
      }
      renderModal();
    } else if (t.id === 'csv-file-input' && t.files?.[0]) {
      CSV.handleFile(t.files[0]);
    } else if (t.id === 'json-import-input' && t.files?.[0]) {
      Storage.importJsonFile(t.files[0]);
      t.value = '';
    }
  });

  /* Keep feedback-sheet memo input visible above mobile virtual keyboard */
  document.addEventListener('focusin', (e) => {
    const t = e.target;
    if (t?.classList?.contains('fb-memo-input') && typeof t.scrollIntoView === 'function') {
      Timers.setTimeout(() => {
        try { t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch {}
      }, 240);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (State.modal) { closeModal(); return; }
      if (State.brandMenuOpen || State.roundPopoverOpen || State.mobileMenuOpen || State.deckMenuId) {
        State.brandMenuOpen = false;
        State.roundPopoverOpen = false;
        State.mobileMenuOpen = false;
        State.deckMenuId = null;
        render();
        return;
      }
    }

    if (e.key === 'Enter' && e.target?.dataset?.action === 'edit-memo') {
      e.target.blur();
      return;
    }

    if (State.modal) return;
    if (State.view !== 'focus' || e.target.tagName === 'TEXTAREA') return;

    const f = State.focus;
    if (f.step === 'scan' && e.target.tagName !== 'INPUT') {
      if (e.code === 'Space') {
        e.preventDefault();
        f.scanRevealed = !f.scanRevealed;
        render();
      } else if (e.key === '1') {
        document.querySelector('[data-action="scan-mark"][data-known="true"]')?.click();
      } else if (e.key === '2') {
        document.querySelector('[data-action="scan-mark"][data-known="false"]')?.click();
      }
    } else if (f.step === 'quiz') {
      if (f.qAnswered && e.key === 'Enter' && e.target.tagName !== 'INPUT') {
        e.preventDefault();
        document.querySelector('[data-action="quiz-next"]')?.click();
      } else if (!f.qAnswered && e.target.id === 'quiz-typing-input' && e.key === 'Enter') {
        e.preventDefault();
        document.querySelector('[data-action="quiz-typing-submit"]')?.click();
      } else if (!f.qAnswered && e.target.tagName !== 'INPUT' && ['1', '2', '3', '4'].includes(e.key)) {
        document.querySelector(`[data-action="quiz-choice"][data-idx="${Number(e.key) - 1}"]`)?.click();
      }
    }
  });

  window.addEventListener('beforeunload', () => Timers.flushMemoSave());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') Timers.flushMemoSave();
  });

  /* Global Drag & Drop (JSON Backup / CSV Deck) */
  let dragCnt = 0;
  window.addEventListener('dragenter', (e) => {
    if (e.dataTransfer?.types?.includes('Files')) {
      dragCnt++;
      const ov = document.getElementById('global-drop-overlay');
      if (ov && State.modal !== 'csv') {
        ov.innerHTML = `${Icons.folder(56)}<h2 class="t-lg" style="margin:0;">여기에 JSON 백업 또는 CSV 파일을 놓으세요</h2><p class="t-base" style="opacity:0.9; margin:0;">자동으로 인식해 복원하거나 새 단어장을 추가합니다</p>`;
        ov.classList.remove('hidden');
      }
    }
  });
  window.addEventListener('dragleave', () => {
    dragCnt = Math.max(0, dragCnt - 1);
    if (dragCnt === 0) document.getElementById('global-drop-overlay')?.classList.add('hidden');
  });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragCnt = 0;
    document.getElementById('global-drop-overlay')?.classList.add('hidden');
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.json')) Storage.importJsonFile(file);
    else if (file.name.toLowerCase().endsWith('.csv')) {
      Timers.clearAll();
      State.modal = 'csv';
      State.csv = {
        buffer: null,
        rows: [],
        encoding: 'utf-8',
        filename: '',
        name: '',
        purpose: '토익',
        cols: { day: -1, word: 0, meaning: 1, example: -1, trans: -1 }
      };
      renderModal();
      CSV.handleFile(file);
    }
  });

  /* =========================================================================
     SAFE BOOTSTRAP
     ========================================================================= */
  const init = async () => {
    try {
      const iconHref = document.getElementById('apple-icon-link')?.href || '';
      const manifest = {
        name: '보카 트레이너',
        short_name: '보카 트레이너',
        start_url: '.',
        display: 'standalone',
        background_color: '#F8FAFC',
        theme_color: '#4F46E5',
        icons: iconHref ? [{ src: iconHref, sizes: '180x180', type: 'image/svg+xml' }] : []
      };
      const link = document.createElement('link');
      link.rel = 'manifest';
      link.href = URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' }));
      document.head.appendChild(link);
    } catch {}

    try { State.store = await Storage.load(); }
    catch { State.store = Storage.normalizeStore(null); }

    try { render(); }
    catch (err) {
      console.error(err);
      const app = document.getElementById('app');
      if (app) app.innerHTML = `<div class="container"><div class="card">초기화 중 오류가 발생했습니다. 페이지를 새로고침해 주세요.</div></div>`;
    }
  };

  document.addEventListener('DOMContentLoaded', init);
})();
