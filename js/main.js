(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG, Icons, Utils, State, Timers, Domain, Storage, CSV, Gemini, Engine, Views, Modals } = App;
  const {
    showToast, speak, isAccentSupported, getAccentLabel,
    isJapanesePurpose, romajiToHiragana
  } = Utils;
  const { getBook, getSelectedDay, getBookWordCounts, createInitialCsvState } = Domain;

  /* =========================================================================
     BRAND THEME CONTROLLER (5 Selectable Accents)
     ========================================================================= */
  const applyThemeAccent = (accentId) => {
    const found = (CFG.BRAND_THEMES || []).find(t => t.id === accentId) || CFG.BRAND_THEMES[0];
    if (!found) return;
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.accent = found.id;
    }
    try {
      const encodedHex = encodeURIComponent(found.hex);
      const fav = document.querySelector('link[rel="icon"]');
      if (fav) {
        fav.href = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128'%3E%3Crect width='128' height='128' rx='28' fill='${encodedHex}'/%3E%3Cpath d='M24 30L57.6 102H70.4L104 30H86.4L64 79.5L41.6 30H24Z' fill='%23FFFFFF'/%3E%3Ccircle cx='64' cy='30' r='10' fill='%23FFFFFF' opacity='0.6'/%3E%3C/svg%3E`;
      }
    } catch {}
  };

  /* =========================================================================
     UI RENDER & PARTIAL DOM UPDATE CONTROLLER
     ========================================================================= */
  const renderModal = () => {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = Modals.renderModalHtml();
  };

  const closeModal = () => {
    if (State.modal === 'confirmFillDayExamples' && State.exampleGenModal?.loading) return;
    State.modal = null;
    State.wordEditor = null;
    State.exampleGenModal = null;
    State.importPending = null;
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

    if (btnWrong) btnWrong.textContent = `취약 ${segCounts.weak}`;
    if (btnStar) btnStar.textContent = `별표 ${segCounts.bookmark}`;
    if (btnMemo) btnMemo.textContent = `메모 ${segCounts.memo}`;
    if (btnAll) btnAll.textContent = `전체 ${segCounts.total}`;
    if (summary) summary.textContent = `취약 ${counts.weak} · 별표 ${counts.bookmark} · 메모 ${counts.memo}`;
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

  const syncMobileDayGridRow = () => {
    const grid = document.getElementById('study-day-grid');
    const toggleBtn = document.getElementById('btn-toggle-day-grid');
    if (!grid) return;

    const tiles = Array.from(grid.querySelectorAll('.day-tile'));
    if (!tiles.length) return;

    grid.classList.remove('mobile-collapsed');
    tiles.forEach(t => t.classList.remove('day-row-active'));

    const selected = grid.querySelector('.day-tile.selected') || tiles[0];
    const selTop = selected.offsetTop;
    const rowTops = [];

    tiles.forEach(t => {
      const top = t.offsetTop;
      if (!rowTops.some(rt => Math.abs(rt - top) <= 4)) rowTops.push(top);
      if (Math.abs(top - selTop) <= 4) t.classList.add('day-row-active');
    });

    const hasMultipleRows = rowTops.length > 1;
    if (toggleBtn) {
      toggleBtn.classList.toggle('hidden', !hasMultipleRows);
    }
    if (hasMultipleRows && State.dayGridCollapsed) {
      grid.classList.add('mobile-collapsed');
    }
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
            <button data-action="switch-tab" data-tab="study" class="mnav-btn ${State.activeTab === 'study' ? 'active' : ''}">${Icons.book(17)}<span>학습</span></button>
            <button data-action="switch-tab" data-tab="practice" class="mnav-btn ${State.activeTab === 'practice' ? 'active' : ''}">${Icons.target(17)}<span>실전 훈련</span></button>
            <button data-action="switch-tab" data-tab="growth" class="mnav-btn ${State.activeTab === 'growth' ? 'active' : ''}">${Icons.chart(17)}<span>리포트</span></button>
          </div>
        </nav>
      `;
    } else if (State.view === 'focus') {
      app.innerHTML = Views.renderFocusView();
    }
    renderModal();

    ['round-popover', 'settings-popover'].forEach(id => {
      const pop = document.getElementById(id);
      if (pop) {
        const rect = pop.getBoundingClientRect();
        if (rect.left < 12) pop.style.right = `${rect.left - 12}px`;
      }
    });

    syncMobileDayGridRow();
  };

  App.UI = { render, renderModal, closeModal, updateGrowthNotesList, updateGrowthSegmentCounts, applyThemeAccent };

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
     ACTION HANDLER MAP
     ========================================================================= */
  const STOP_PROP_ACTIONS = new Set([
    'toggle-deck-menu', 'open-rename-book', 'export-book-csv',
    'open-reset-book', 'open-delete-book', 'toggle-bookmark',
    'speak-text', 'toggle-brand-menu', 'toggle-round-popover',
    'toggle-settings-popover', 'toggle-practice-popover', 'set-practice-opt',
    'set-theme-accent', 'toggle-furigana'
  ]);

  let suppressBankClickUntil = 0;

  const Actions = {
    'toggle-brand-menu'() {
      State.brandMenuOpen = !State.brandMenuOpen;
      State.settingsPopoverOpen = false;
      State.roundPopoverOpen = false;
      State.practicePopover = null;
      State.deckMenuId = null;
      render();
    },

    'toggle-settings-popover'() {
      State.settingsPopoverOpen = !State.settingsPopoverOpen;
      State.brandMenuOpen = false;
      State.roundPopoverOpen = false;
      State.practicePopover = null;
      State.deckMenuId = null;
      render();
    },

    'toggle-practice-popover'(btn) {
      const key = btn.dataset.popKey;
      State.practicePopover = State.practicePopover === key ? null : key;
      State.brandMenuOpen = false;
      State.roundPopoverOpen = false;
      State.settingsPopoverOpen = false;
      State.deckMenuId = null;
      render();
    },

    'set-practice-opt'(btn) {
      const k = btn.dataset.key;
      const v = btn.dataset.val;
      State[k] = k === 'mockCount' ? Number(v) : v;
      State.practicePopover = null;
      render();
    },

    'set-theme-accent'(btn) {
      const themeId = btn.dataset.theme;
      const found = (CFG.BRAND_THEMES || []).find(t => t.id === themeId);
      if (!found) return;
      State.store.settings = State.store.settings || {};
      State.store.settings.themeAccent = found.id;
      applyThemeAccent(found.id);
      Storage.save(false);
      render();
      showToast(`브랜드 컬러: ${found.label}`);
    },

    'go-library'() {
      Timers.clearAll();
      try { document.activeElement?.blur?.(); } catch {}
      State.view = 'library';
      State.activeBookId = null;
      State.brandMenuOpen = false;
      State.roundPopoverOpen = false;
      State.settingsPopoverOpen = false;
      State.practicePopover = null;
      State.deckMenuId = null;
      render();
    },

    'open-book'(btn) {
      try { document.activeElement?.blur?.(); } catch {}
      State.activeBookId = btn.dataset.bookId;
      State.view = 'book';
      State.activeTab = 'study';
      State.growthDayFilter = 'ALL';
      State.growthLimit = CFG.NOTES_PAGE_SIZE;
      State.chartExpanded = false;
      State.matchMode = 'meaning';
      State.brandMenuOpen = false;
      State.roundPopoverOpen = false;
      State.settingsPopoverOpen = false;
      State.practicePopover = null;
      State.deckMenuId = null;
      render();
    },

    'toggle-deck-menu'(btn) {
      State.deckMenuId = State.deckMenuId === btn.dataset.bookId ? null : btn.dataset.bookId;
      State.brandMenuOpen = false;
      State.settingsPopoverOpen = false;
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
      b.lang = isJapanesePurpose(b.purpose) ? 'ja' : 'en';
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

    async 'confirm-reset-book'() {
      const b = State.store.books.find(x => x.id === State.targetBookId);
      if (!b) return;
      await Storage.createSnapshot(`'${b.name}' 초기화 전`, false);
      b.dayProgress = {};
      b.wordStats = {};
      b.dailySnapshots = {};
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

    async 'confirm-delete-book'() {
      const target = State.store.books.find(x => x.id === State.targetBookId);
      await Storage.createSnapshot(`'${target?.name || '단어장'}' 삭제 전`, false);
      State.store.books = State.store.books.filter(x => x.id !== State.targetBookId);
      Storage.save(true);
      closeModal();
      render();
      showToast('단어장이 삭제되었습니다');
    },

    'confirm-reset-all'() { Storage.resetAll(); },

    'switch-tab'(btn) {
      Timers.flushMemoSave();
      try { document.activeElement?.blur?.(); } catch {}
      State.activeTab = btn.dataset.tab;
      State.roundPopoverOpen = false;
      State.settingsPopoverOpen = false;
      State.practicePopover = null;
      render();
    },

    'toggle-round-popover'() {
      State.roundPopoverOpen = !State.roundPopoverOpen;
      State.settingsPopoverOpen = false;
      State.brandMenuOpen = false;
      State.practicePopover = null;
      render();
    },

    'set-round'(btn) {
      const b = getBook();
      b.currentRound = Number(btn.dataset.round);
      State.roundPopoverOpen = false;
      State.settingsPopoverOpen = false;
      Storage.save(false);
      render();
      showToast(`${b.currentRound >= 3 ? '3회독+' : b.currentRound + '회독'} 모드로 전환했습니다`);
    },

    'advance-next-round'() {
      const b = getBook();
      if (!b) return;
      b.currentRound = Math.min(3, (b.currentRound || 1) + 1);
      Storage.save(false);
      render();
      showToast(`${b.currentRound >= 3 ? '3회독+' : b.currentRound + '회독'} 모드로 진입했습니다`);
    },

    'set-tts-accent'(btn) {
      const accent = btn.dataset.accent;
      if (!isAccentSupported(accent)) {
        return showToast('이 기기에서 지원하지 않는 발음 억양입니다');
      }
      State.store.settings = State.store.settings || {};
      State.store.settings.ttsAccent = accent;
      Storage.save(false);
      render();
      showToast(`발음 억양: ${getAccentLabel(accent)}`);
      speak('confirm', 1.0, accent, 'en');
    },

    'toggle-furigana'() {
      State.focus.showFurigana = !State.focus.showFurigana;
      State.store.settings = State.store.settings || {};
      State.store.settings.showFurigana = State.focus.showFurigana;
      Storage.save(false);
      render();
    },

    'select-day'(btn) { Engine.selectDayWithExampleCheck(btn.dataset.day); },
    'open-fill-day-examples'(btn) { Engine.openFillDayExamplesModal(btn.dataset.day); },
    'confirm-fill-day-examples'() { Engine.fillDayExamplesWithAi(); },
    'dismiss-fill-day-examples'() { Engine.dismissExampleGenModal(); },

    'launch-step'(btn) { Engine.launchDayStep(btn.dataset.day, btn.dataset.step); },
    'launch-wrong-quiz'() { Engine.launchWrongQuiz(); },
    'launch-bookmark-quiz'() { Engine.launchBookmarkQuiz(); },
    'launch-ai-focus-quiz'() { Engine.launchAiFocusQuiz(); },
    'launch-mock'() { State.practicePopover = null; Engine.launchMockExam(); },
    'launch-match'(btn) { State.practicePopover = null; Engine.launchWordMatch(btn.dataset.scope); },

    'set-opt'(btn) {
      const k = btn.dataset.key;
      const v = btn.dataset.val;
      State[k] = k === 'mockCount' ? Number(v) : v;
      render();
    },

    'set-growth-sub'(btn) {
      State.growthSub = btn.dataset.sub;
      State.growthLimit = CFG.NOTES_PAGE_SIZE;
      render();
    },

    'load-more-notes'() {
      State.growthLimit = (State.growthLimit || CFG.NOTES_PAGE_SIZE) + CFG.NOTES_PAGE_SIZE;
      updateGrowthNotesList();
    },

    'toggle-notes-collapse'() {
      State.notesCollapsed = !State.notesCollapsed;
      if (!State.notesCollapsed) State.growthLimit = CFG.NOTES_PAGE_SIZE;
      render();
    },

    'toggle-day-grid'() {
      State.dayGridCollapsed = !State.dayGridCollapsed;
      render();
    },

    'toggle-chart-expand'() {
      State.chartExpanded = !State.chartExpanded;
      render();
    },

    'toggle-ai-report'() {
      State.aiReportCollapsed = !State.aiReportCollapsed;
      render();
    },

    'run-ai-diagnosis'() { Engine.runAiCoachDiagnosis(); },

    'toggle-bookmark'(btn) {
      const book = getBook();
      const wid = btn.dataset.wordId;
      if (!book || !wid) return;
      book.bookmarks = book.bookmarks || {};
      const next = !book.bookmarks[wid];
      if (next) book.bookmarks[wid] = true;
      else delete book.bookmarks[wid];
      Storage.save(true);

      if (State.view === 'book' && State.activeTab === 'growth') {
        if (State.growthSub === 'bookmark' && !next) {
          updateGrowthNotesList();
        } else {
          btn.classList.toggle('active-star', next);
          btn.setAttribute('aria-pressed', next ? 'true' : 'false');
          btn.innerHTML = Icons.star(next, Number(btn.dataset.starSize || 14));
          updateGrowthSegmentCounts();
        }
      } else {
        btn.classList.toggle('active-star', next);
        btn.setAttribute('aria-pressed', next ? 'true' : 'false');
        btn.innerHTML = Icons.star(next, Number(btn.dataset.starSize || 16));
      }
      showToast(next ? '별표 단어에 저장했습니다' : '별표를 해제했습니다');
    },

    'open-word-add'(btn) {
      const book = getBook();
      if (!book) return;
      const defaultDay = btn.dataset.day || getSelectedDay(book);
      State.wordEditor = {
        mode: 'add',
        wordId: null,
        day: defaultDay,
        customDay: '',
        isCustomDay: false,
        word: '',
        reading: '',
        meaning: '',
        example: '',
        translation: '',
        memo: '',
        confirmDelete: false
      };
      State.modal = 'wordEditor';
      renderModal();
      Timers.setTimeout(() => document.getElementById('we-word')?.focus(), 40);
    },

    'open-word-edit'(btn) {
      const book = getBook();
      const w = book?.words.find(x => x.id === btn.dataset.wordId);
      if (!book || !w) return;
      State.wordEditor = {
        mode: 'edit',
        wordId: w.id,
        day: w.day,
        customDay: '',
        isCustomDay: false,
        word: w.word,
        reading: w.reading || '',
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

    'speak-text'(btn) {
      speak(btn.dataset.text, Number(btn.dataset.rate || 1), null, btn.dataset.lang || null);
    },

    /* --- Focus View Actions --- */
    'exit-focus'() {
      Timers.clearAll();
      try { document.activeElement?.blur?.(); } catch {}
      State.modal = null;
      State.practicePopover = null;
      State.view = 'book';
      render();
    },

    'scan-reveal'() { State.focus.scanRevealed = true; render(); },
    'scan-next'() { Engine.advanceScanWord(); },
    'scan-undo'() { Engine.undoScanWord(); },
    'open-scan-skip'() { State.modal = 'confirmScanSkip'; renderModal(); },
    'confirm-scan-to-quiz'() { Engine.startQuizFromScan(); },
    'confirm-scan-skip'() { Engine.startQuizFromScan(); },

    'set-quiz-mode'(btn) { Engine.switchQuizMode(btn.dataset.mode); },

    'quiz-choice'(btn) {
      const idx = Number(btn.dataset.idx);
      const item = State.focus.quizSets[State.focus.setIdx]?.items[State.focus.qIdx];
      if (!item || State.focus.qAnswered) return;
      Engine.resolveQuizAnswer(!!item.choices[idx]?.ok, idx, false);
    },

    'override-typing-ok'() { Engine.overrideTypingAsCorrect(); },
    'tap-quiz-bank'(btn) { Engine.tapQuizBankChip(btn.dataset.chipId); },
    'remove-quiz-bank'(btn) { Engine.removeQuizBankChip(btn.dataset.chipId); },
    'clear-quiz-bank'() { Engine.clearQuizBank(); },
    'submit-quiz-bank'() { Engine.submitQuizBankAnswer(); },

    'quiz-next'() { Engine.advanceQuizNext(); },
    'confirm-quiz-to-sentence'() { Engine.proceedToSentenceFromQuiz(); },
    'confirm-quiz-finish-only'() { Engine.finishSession(); },

    'tap-s3-bank'(btn) { Engine.tapS3BankChip(btn.dataset.chipId); },
    'remove-s3-bank'(btn) { Engine.removeS3BankChip(btn.dataset.chipId); },
    'clear-s3-bank'() { Engine.clearS3Bank(); },
    'submit-s3-bank'() { Engine.submitSentenceBankAnswer(); },
    'override-s3-ok'() { Engine.overrideS3AsCorrect(); },
    's3-next'() { Engine.advanceSentenceNext(); },
    'open-s3-complete'() { State.modal = 'confirmSentenceComplete'; renderModal(); },
    'confirm-sentence-complete'() { Engine.finishSession(); },

    'match-tap'(btn) { Engine.handleMatchTap(btn.dataset.side, btn.dataset.wordId); },

    /* --- Modals, Storage, Time Machine, API & CSV/Excel --- */
    async 'open-modal'(btn) {
      Timers.flushMemoSave();
      State.modal = btn.dataset.modal;
      State.brandMenuOpen = false;
      State.settingsPopoverOpen = false;
      State.roundPopoverOpen = false;
      State.practicePopover = null;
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
        State.csv = createInitialCsvState();
      } else if (State.modal === 'storage') {
        await Storage.refreshSnapshotList();
      }
      render();
    },

    'close-modal'() { closeModal(); },
    'fs-create'() { Storage.createLinkedFile(); },
    'fs-open'() { Storage.openLinkedFile(); },
    'fs-reconnect'() { Storage.reconnectSaved(); },
    'export-json'() { Storage.exportJson(); },
    'share-json'() { Storage.shareJsonBackup(); },
    'apply-import-merge'() { Storage.applyPendingImport('merge'); },
    'apply-import-overwrite'() { Storage.applyPendingImport('overwrite'); },
    'toggle-snapshots'() { State.snapshotsExpanded = !State.snapshotsExpanded; renderModal(); },
    async 'create-snapshot-now'() {
      const ok = await Storage.createSnapshot('수동 스냅샷', true);
      State.snapshotsExpanded = true;
      renderModal();
      showToast(ok ? '현재 시점 타임머신 스냅샷을 저장했습니다' : '스냅샷 저장을 지원하지 않는 환경입니다');
    },
    'restore-snapshot'(btn) { Storage.restoreSnapshot(btn.dataset.snapId); },
    'delete-snapshot'(btn) { Storage.deleteSnapshot(btn.dataset.snapId); },

    'download-sample-template'(btn) { Storage.downloadSampleTemplate(btn.dataset.lang || 'en'); },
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
          State.apiModal.model = Gemini.pickBestModel(models) || models[0].id;
        }
        State.apiModal.statusText = `사용 가능한 모델 ${models.length}개를 불러왔습니다. 아래에서 선택 후 연결 테스트를 진행하세요.`;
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
      if (!key) {
        State.apiModal.statusText = 'API 키를 입력해 주세요.';
        State.apiModal.statusType = 'err';
        return renderModal();
      }
      const reqToken = ++State.reqSeq.apiTest;
      const requestedModel = State.apiModal.model;
      State.apiModal.canForceSave = false;
      State.apiModal.statusText = `${requestedModel} 연결 테스트 중...`;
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
                State.apiModal.statusText = `연결 성공! 사용 가능한 최신 모델(${fallback})로 자동 전환 및 저장되었습니다.`;
                State.apiModal.statusType = 'ok';
                return render();
              }
            }
          } catch (fallbackErr) {
            if (State.reqSeq.apiTest !== reqToken) return;
            if (fallbackErr?.status === 429) err = fallbackErr;
            else {
              State.apiModal.statusText = formatApiError(fallbackErr || err, requestedModel);
              State.apiModal.statusType = 'err';
              return renderModal();
            }
          }
        }

        if (err?.status === 429) {
          State.apiModal.statusText = `${requestedModel} 무료 할당량 초과 → 경량 모델로 자동 전환 테스트 중...`;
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
              State.apiModal.statusText = `연결 성공! (경량 모델 ${altModel}로 자동 전환 및 저장되었습니다)`;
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
          State.apiModal.statusText = `무료 할당량이 일시적으로 초과되었습니다${waitTxt}. '키만 먼저 저장'을 눌러두면 한도 초기화 후 바로 사용할 수 있습니다.`;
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
      const chosen = State.apiModal.model || Gemini.DEFAULT_MODEL;
      try {
        localStorage.setItem(CFG.API_KEY, key);
        localStorage.setItem(CFG.API_MODEL, chosen);
      } catch {}
      State.apiModal.canForceSave = false;
      State.apiModal.statusText = `API 키와 모델(${chosen})이 저장되었습니다. 할당량 초기화 후 자동으로 작동합니다.`;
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
    'csv-toggle-skipped'() { State.csv.skippedOpen = !State.csv.skippedOpen; renderModal(); },

    'csv-save'() {
      const name = (document.getElementById('csv-name')?.value ?? State.csv.name).trim() || '새 단어장';
      const report = CSV.extractWordsWithReport(State.csv);
      if (!report.words.length) return showToast('추출된 단어가 없습니다');

      const purpose = State.csv.purpose || '기타';
      State.store.books.unshift({
        id: `book_${Date.now()}`,
        name,
        purpose,
        lang: isJapanesePurpose(purpose) ? 'ja' : 'en',
        currentRound: 1,
        lastStudiedDay: null,
        dayOrder: report.dayOrder,
        dayProgress: {},
        wordStats: {},
        memos: {},
        bookmarks: {},
        dailySnapshots: {},
        lastAiReport: null,
        history: [],
        words: report.words
      });
      Storage.save(true);
      closeModal();
      render();
      showToast(`'${name}' 단어장이 추가되었습니다 (${report.words.length}단어)`);
    }
  };

  /* =========================================================================
     WORD BANK DRAG-AND-DROP REORDER CONTROLLER (TOUCH + MOUSE POINTER EVENTS)
     ========================================================================= */
  const setupWordBankDrag = () => {
    let drag = null;

    const cleanupVisuals = () => {
      if (!drag) return;
      if (drag.ghostEl && drag.ghostEl.parentNode) drag.ghostEl.parentNode.removeChild(drag.ghostEl);
      if (drag.chipEl) drag.chipEl.classList.remove('dragging-src');
      if (drag.zoneEl) {
        drag.zoneEl.querySelectorAll('.wb-chip.in-answer').forEach(el => {
          el.classList.remove('drop-before', 'drop-after');
        });
      }
      drag = null;
    };

    const computeDropTarget = (zoneEl, fromIdx, clientX, clientY) => {
      const chips = Array.from(zoneEl.querySelectorAll('.wb-chip.in-answer'));
      if (chips.length < 2) return { toIdx: fromIdx, indicatorEl: null, indicatorCls: '' };

      // Find the chip whose vertical center is closest to pointer Y, then horizontal proximity
      let bestChip = chips[fromIdx];
      let bestScore = Infinity;
      for (const el of chips) {
        const r = el.getBoundingClientRect();
        const cy = r.top + r.height / 2;
        const cx = r.left + r.width / 2;
        const dy = Math.abs(clientY - cy);
        const dx = Math.abs(clientX - cx);
        // Strongly prioritize same wrapped row
        const rowPenalty = dy > r.height * 0.65 ? dy * 6 : dy;
        const score = rowPenalty + dx;
        if (score < bestScore) {
          bestScore = score;
          bestChip = el;
        }
      }

      const bestIdx = Number(bestChip.dataset.answerIdx);
      const r = bestChip.getBoundingClientRect();
      const placeAfter = clientX >= (r.left + r.width / 2);
      const visualSlot = placeAfter ? bestIdx + 1 : bestIdx;

      let toIdx = visualSlot > fromIdx ? visualSlot - 1 : visualSlot;
      toIdx = Math.max(0, Math.min(chips.length - 1, toIdx));

      return {
        toIdx,
        indicatorEl: bestChip,
        indicatorCls: placeAfter ? 'drop-after' : 'drop-before'
      };
    };

    document.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      const chip = e.target.closest('.wb-chip.in-answer');
      if (!chip || chip.disabled) return;
      const zone = chip.closest('[data-bank-zone]');
      if (!zone) return;
      const chips = zone.querySelectorAll('.wb-chip.in-answer');
      if (chips.length < 2) return;

      const rect = chip.getBoundingClientRect();
      drag = {
        pointerId: e.pointerId,
        chipEl: chip,
        zoneEl: zone,
        prefix: chip.dataset.bankPrefix || zone.dataset.bankZone || '',
        fromIdx: Number(chip.dataset.answerIdx),
        targetIdx: Number(chip.dataset.answerIdx),
        startX: e.clientX,
        startY: e.clientY,
        offsetX: e.clientX - rect.left,
        offsetY: e.clientY - rect.top,
        width: rect.width,
        height: rect.height,
        dragging: false,
        ghostEl: null
      };
    });

    document.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (!drag.dragging) {
        if (dist < 8) return;
        drag.dragging = true;
        try { drag.chipEl.setPointerCapture?.(e.pointerId); } catch {}
        drag.chipEl.classList.add('dragging-src');

        const ghost = document.createElement('div');
        ghost.className = 'wb-drag-ghost';
        ghost.textContent = drag.chipEl.textContent;
        ghost.style.width = `${Math.ceil(drag.width)}px`;
        ghost.style.height = `${Math.ceil(drag.height)}px`;
        ghost.style.transform = `translate3d(${e.clientX - drag.offsetX}px, ${e.clientY - drag.offsetY}px, 0)`;
        document.body.appendChild(ghost);
        drag.ghostEl = ghost;
      }

      e.preventDefault();
      if (drag.ghostEl) {
        drag.ghostEl.style.transform = `translate3d(${e.clientX - drag.offsetX}px, ${e.clientY - drag.offsetY}px, 0)`;
      }

      drag.zoneEl.querySelectorAll('.wb-chip.in-answer').forEach(el => {
        el.classList.remove('drop-before', 'drop-after');
      });

      const res = computeDropTarget(drag.zoneEl, drag.fromIdx, e.clientX, e.clientY);
      drag.targetIdx = res.toIdx;
      if (res.indicatorEl && res.toIdx !== drag.fromIdx) {
        res.indicatorEl.classList.add(res.indicatorCls);
      }
    }, { passive: false });

    const finishDrag = (e, commit) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      const wasDragging = drag.dragging;
      const prefix = drag.prefix;
      const fromIdx = drag.fromIdx;
      const toIdx = drag.targetIdx;
      cleanupVisuals();

      if (wasDragging) {
        suppressBankClickUntil = Date.now() + 260;
        if (commit && toIdx !== fromIdx) {
          if (prefix === 'quiz') Engine.reorderQuizBankChip(fromIdx, toIdx);
          else if (prefix === 's3') Engine.reorderS3BankChip(fromIdx, toIdx);
        }
      }
    };

    document.addEventListener('pointerup', (e) => finishDrag(e, true));
    document.addEventListener('pointercancel', (e) => finishDrag(e, false));
  };

  /* =========================================================================
     GLOBAL EVENT DELEGATION
     ========================================================================= */
  const bindEvents = () => {
    setupWordBankDrag();

    document.addEventListener('focusin', (e) => {
      if (e.target && e.target.classList?.contains('fb-memo-input')) {
        Engine.pauseQuizAutoAdvance();
      }
    });

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) {
        if (e.target.id === 'modal-backdrop') {
          if (State.modal === 'confirmFillDayExamples' && !State.exampleGenModal?.loading) {
            Engine.dismissExampleGenModal();
          } else {
            closeModal();
          }
          return;
        }
        let changed = false;
        if (State.brandMenuOpen && !e.target.closest('#brand-menu-popover') && !e.target.closest('.brand-btn')) {
          State.brandMenuOpen = false;
          changed = true;
        }
        if (State.roundPopoverOpen && !e.target.closest('#round-popover')) {
          State.roundPopoverOpen = false;
          changed = true;
        }
        if (State.settingsPopoverOpen && !e.target.closest('#settings-popover')) {
          State.settingsPopoverOpen = false;
          changed = true;
        }
        if (State.practicePopover && !e.target.closest('.practice-opt-popover') && !e.target.closest('.mobile-opt-trigger')) {
          State.practicePopover = null;
          changed = true;
        }
        if (State.deckMenuId && !e.target.closest('.deck-menu-popover')) {
          State.deckMenuId = null;
          changed = true;
        }
        if (changed) render();
        return;
      }

      if (btn.disabled) return;
      const action = btn.dataset.action;
      if ((action === 'remove-quiz-bank' || action === 'remove-s3-bank') && Date.now() < suppressBankClickUntil) {
        return;
      }
      if ((action === 'speak-text' || action === 'toggle-bookmark') && btn.closest('.feedback-sheet')) {
        Engine.pauseQuizAutoAdvance();
      }
      if (STOP_PROP_ACTIONS.has(action)) e.stopPropagation();

      if (action === 'edit-memo' || action === 'we-field' || action === 'we-day-select' || action === 'csv-toggle-header' || action === 'toggle-skip-mastered') {
        return;
      }

      const handler = Actions[action];
      if (handler) handler(btn, e);
    });

    document.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'csv-file-input') {
        CSV.handleFile(t.files?.[0]);
        t.value = '';
      } else if (t.id === 'json-import-input') {
        if (t.files?.[0]) Storage.importJsonFile(t.files[0]);
        t.value = '';
      } else if (t.id === 'csv-has-header' || t.dataset.action === 'csv-toggle-header') {
        State.csv.hasHeader = !!t.checked;
        State.csv.cols = CSV.detectCols(State.csv.rows, State.csv.hasHeader);
        if (State.csv.isExcel && State.csv.sheetAsDay) State.csv.cols.day = 0;
        CSV.refreshAssistFlags(false);
        renderModal();
      } else if (t.id === 'csv-sheet-select') {
        State.csv.selectedSheet = t.value;
        CSV.rebuildRows(true);
        renderModal();
      } else if (t.id === 'csv-sheet-as-day') {
        State.csv.sheetAsDay = !!t.checked;
        CSV.rebuildRows(true);
        renderModal();
      } else if (t.id === 'csv-fill-down') {
        State.csv.fillDownDay = !!t.checked;
        renderModal();
      } else if (t.id === 'csv-split-kana') {
        State.csv.splitKanaParen = !!t.checked;
        renderModal();
      } else if (t.dataset.action === 'toggle-skip-mastered') {
        State.store.settings = State.store.settings || {};
        State.store.settings.skipMastered = !!t.checked;
        Storage.save(false);
        showToast(t.checked ? '완전 정복 단어 스킵 ON' : '완전 정복 단어 스킵 OFF');
      } else if (t.dataset.csvCol) {
        State.csv.cols = State.csv.cols || { day: -1, word: 0, reading: -1, meaning: 1, example: -1, trans: -1 };
        State.csv.cols[t.dataset.csvCol] = Number(t.value);
        CSV.refreshAssistFlags(false);
        renderModal();
      } else if (t.id === 'growth-day-filter') {
        State.growthDayFilter = t.value;
        State.growthLimit = CFG.NOTES_PAGE_SIZE;
        updateGrowthNotesList();
      } else if (t.id === 'we-day-select' && State.wordEditor) {
        if (t.value === '__custom__') {
          State.wordEditor.isCustomDay = true;
        } else {
          State.wordEditor.isCustomDay = false;
          State.wordEditor.day = t.value;
        }
        renderModal();
      } else if (t.dataset.action === 'edit-memo') {
        const res = applyMemoValue(t.dataset.wordId, t.value, true);
        if (State.view === 'book' && State.activeTab === 'growth') {
          if (State.growthSub === 'memo' && res.empty) updateGrowthNotesList();
          else updateGrowthSegmentCounts();
        }
      }
    });

    document.addEventListener('input', (e) => {
      const t = e.target;
      if (t.id === 'growth-search') {
        State.growthSearch = t.value;
        State.growthLimit = CFG.NOTES_PAGE_SIZE;
        updateGrowthNotesList();
      } else if (t.id === 'quiz-typing-input') {
        if (t.dataset.typingKind === 'typing_ja' && !e.isComposing) {
          const converted = romajiToHiragana(t.value, false);
          if (converted !== t.value) {
            const pos = converted.length;
            t.value = converted;
            try { t.setSelectionRange(pos, pos); } catch {}
          }
        }
        State.focus.qTypedValue = t.value;
      } else if (t.id === 'api-key-input') {
        State.apiModal.draftKey = t.value;
      } else if (t.id === 'csv-name') {
        State.csv.name = t.value;
      } else if (t.id === 'rename-book-input') {
        State.renameDraftName = t.value;
      } else if (t.dataset.action === 'we-field' && State.wordEditor) {
        State.wordEditor[t.dataset.field] = t.value;
      } else if (t.dataset.action === 'edit-memo') {
        if (t.classList?.contains('fb-memo-input')) Engine.pauseQuizAutoAdvance();
        const res = applyMemoValue(t.dataset.wordId, t.value, false);
        if (res.changed && State.view === 'book' && State.activeTab === 'growth') {
          updateGrowthSegmentCounts();
        }
      }
    });

    document.addEventListener('submit', (e) => {
      if (e.target.id === 'quiz-typing-form') {
        e.preventDefault();
        if (State.focus.qAnswered) return;
        const val = document.getElementById('quiz-typing-input')?.value || '';
        Engine.submitTypingAnswer(val);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && State.modal) {
        if (State.modal === 'confirmFillDayExamples' && !State.exampleGenModal?.loading) {
          return Engine.dismissExampleGenModal();
        }
        return closeModal();
      }
      if (e.key === 'Escape' && (State.brandMenuOpen || State.roundPopoverOpen || State.settingsPopoverOpen || State.practicePopover || State.deckMenuId)) {
        State.brandMenuOpen = false;
        State.roundPopoverOpen = false;
        State.settingsPopoverOpen = false;
        State.practicePopover = null;
        State.deckMenuId = null;
        return render();
      }
      if (State.view !== 'focus' || State.modal) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const f = State.focus;
      if (f.step === 'scan') {
        if (e.code === 'Space') {
          e.preventDefault();
          f.scanRevealed = !f.scanRevealed;
          render();
        } else if (e.key === '1' || e.key === 'Enter' || e.key === 'ArrowRight') {
          e.preventDefault();
          Engine.advanceScanWord();
        } else if (e.key === 'Backspace' || e.key === 'ArrowLeft') {
          if (f.scanHistory.length) {
            e.preventDefault();
            Engine.undoScanWord();
          }
        }
      } else if (f.step === 'quiz') {
        if (f.qAnswered && (e.key === 'Enter' || e.code === 'Space')) {
          e.preventDefault();
          Engine.advanceQuizNext();
        } else if (!f.qAnswered && ['1', '2', '3', '4'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          const item = f.quizSets[f.setIdx]?.items[f.qIdx];
          if (item && item.choices && item.choices[idx]) {
            Engine.resolveQuizAnswer(!!item.choices[idx].ok, idx, false);
          }
        }
      }
    });

    /* Global Excel / CSV / JSON Drag & Drop */
    let dragCnt = 0;
    const overlay = document.getElementById('global-drop-overlay');
    if (overlay) {
      overlay.innerHTML = `${Icons.upload(48)}<div style="font-size:20px; font-weight:800;">여기에 엑셀(.xlsx) · CSV · JSON 파일을 놓으세요</div><div style="font-size:13.5px; opacity:0.85;">자동 서식 분석 후 가져오기 창이 열립니다</div>`;
    }

    window.addEventListener('dragenter', (e) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        dragCnt++;
        overlay?.classList.remove('hidden');
      }
    });
    window.addEventListener('dragover', (e) => { e.preventDefault(); });
    window.addEventListener('dragleave', () => {
      dragCnt = Math.max(0, dragCnt - 1);
      if (dragCnt === 0) overlay?.classList.add('hidden');
    });
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      dragCnt = 0;
      overlay?.classList.add('hidden');
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      if (CSV.isSupportedImportFile(file.name)) {
        State.csv = createInitialCsvState();
        State.modal = 'csv';
        renderModal();
        CSV.handleFile(file);
      } else if (file.name.toLowerCase().endsWith('.json')) {
        Storage.importJsonFile(file);
      } else {
        showToast('엑셀(.xlsx/.xls), CSV 단어장 또는 JSON 백업 파일만 지원합니다');
      }
    });

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (State.view === 'book' && State.activeTab === 'study') syncMobileDayGridRow();
      }, 100);
    });

    window.addEventListener('beforeunload', () => { Timers.flushMemoSave(); });
  };

  /* =========================================================================
     BOOTSTRAP
     ========================================================================= */
  const init = async () => {
    bindEvents();
    State.store = await Storage.load();
    applyThemeAccent(State.store.settings?.themeAccent || 'indigo');
    render();
  };

  init();
})();
