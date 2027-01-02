(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG, Icons, Utils, State, Domain, Storage, Gemini, MASTERY_META } = App;
  const {
    esc, localDateKey, formatTypingHint, getTimerVisual,
    getSupportedBaseAccents, isJapaneseVoiceSupported, isAccentSupported, getAccentShort,
    getPurposeProfile, isJapaneseBook, renderRubyHtml, normalizeWordStatus
  } = Utils;
  const {
    getBook, getSelectedDay, getDayStatus, getDayExampleStats,
    hasQuizBlankCandidates, hasQuizReadingCandidates, getMatchReadingEligibleWords,
    getMockEligibleWords, isRoundFullyCompleted, getBookWordCounts, filterBookWords,
    getDueReviewDays, getRecent7DaysPace, getBackupStatus
  } = Domain;

  const getWordSpeakText = (book, w) => (
    (isJapaneseBook(book) && w?.reading && w.reading.trim()) ? w.reading.trim() : (w?.word || '')
  );

  /* =========================================================================
     SHARED QUIET HEADER POPOVERS (Brand Menu · Round Mode · Unified Settings)
     ========================================================================= */
  const getSupportedAccentsBadgeText = () => {
    const list = getSupportedBaseAccents().map(getAccentShort);
    return list.length ? list.join(' · ') : '미지원';
  };

  const renderAccentPillsHtml = (curAccent) => CFG.TTS_ACCENTS.map(a => {
    const supported = isAccentSupported(a.id);
    const isActive = supported && curAccent === a.id;
    return `<button type="button" data-action="set-tts-accent" data-accent="${esc(a.id)}" class="accent-pill ${isActive ? 'active' : ''}" ${supported ? '' : 'disabled title="이 기기에서 지원하지 않는 발음입니다"'}>${esc(a.label)}</button>`;
  }).join('');

  const renderThemeSwatchesHtml = () => {
    const curTheme = State.store.settings?.themeAccent || 'indigo';
    const curMeta = CFG.BRAND_THEMES.find(t => t.id === curTheme) || CFG.BRAND_THEMES[0];
    return `
      <div class="pop-section">
        <div class="flex items-center justify-between gap-2">
          <span class="t-xs fw-700 c-2 flex items-center gap-1">${Icons.palette(13)}<span>브랜드 컬러</span></span>
          <span class="mono t-xs c-3">${esc(curMeta.label)}</span>
        </div>
        <div class="theme-swatches">
          ${CFG.BRAND_THEMES.map(t => `
            <button type="button" data-action="set-theme-accent" data-theme="${esc(t.id)}" class="theme-swatch-btn ${curTheme === t.id ? 'active' : ''}" title="${esc(t.label)}" aria-label="${esc(t.label)}" aria-pressed="${curTheme === t.id ? 'true' : 'false'}">
              <span class="theme-swatch-dot" style="background:${t.hex};"></span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  };

  const renderBrandPopover = () => {
    if (!State.brandMenuOpen) return '';
    const latest = App.PATCH_NOTES?.[0];
    const previewItems = latest?.sections
      ? latest.sections.flatMap(s => s.items).slice(0, 3)
      : [];

    return `
      <div class="studio-popover left" id="brand-menu-popover" role="menu">
        <div class="mac-menu-header">
          ${Icons.logo(30)}
          <div style="flex:1; min-width:0;">
            <div class="flex items-center justify-between gap-2">
              <span class="t-sm fw-800 c-1">보카 트레이너</span>
              <span class="badge badge-brand mono" style="height:20px; padding:0 7px; font-size:10.5px;">${esc(CFG.VERSION)}</span>
            </div>
            <div class="t-xs c-3 truncate">Modern Study Studio</div>
          </div>
        </div>
        <div class="pop-sep"></div>
        <button type="button" data-action="open-modal" data-modal="patchNotes" class="pop-item" role="menuitem">
          <span class="pop-item-left">${Icons.history(15)}<span>패치노트 보기</span></span>
          <span class="pop-item-meta mono">${esc(CFG.VERSION)} ${Icons.chevRight(13)}</span>
        </button>
        ${previewItems.length ? `
          <div class="mac-menu-preview">
            <div class="t-xs fw-700 c-2 mb-1">${esc(CFG.VERSION)} 주요 변경사항</div>
            <ul class="mac-menu-preview-list">
              ${previewItems.map(it => `<li>${esc(it)}</li>`).join('')}
            </ul>
          </div>
        ` : ''}
      </div>
    `;
  };

  const renderSettingsPopover = (showAccent = true, book = null) => {
    if (!State.settingsPopoverOpen) return '';
    const bk = getBackupStatus(Storage.fileHandle);
    const aiOn = Gemini.isConnected();
    const curAccent = State.store.settings?.ttsAccent || 'en-US';
    const isJa = isJapaneseBook(book);
    const jaVoiceOk = isJapaneseVoiceSupported();

    return `
      <div class="studio-popover" id="settings-popover" role="menu">
        <div class="sec-label" style="padding:2px 6px 4px;">설정 · 시스템</div>
        ${renderThemeSwatchesHtml()}
        ${showAccent ? `
          <div class="pop-sep"></div>
          ${isJa ? `
            <div class="pop-section">
              <div class="flex items-center justify-between gap-2">
                <span class="t-xs fw-700 c-2 flex items-center gap-1">${Icons.globe(13)}<span>일본어 발음</span></span>
                <span class="mono t-xs ${jaVoiceOk ? 'c-2' : 'c-3'}">${jaVoiceOk ? 'ja-JP 지원' : '미지원'}</span>
              </div>
              <button type="button" data-action="speak-text" data-text="じゅんび" data-lang="ja" class="btn btn-outline btn-xs w-full" ${jaVoiceOk ? '' : 'disabled'}>
                ${Icons.speaker(14)}<span>일본어 발음 테스트</span>
              </button>
            </div>
          ` : `
            <div class="pop-section">
              <div class="flex items-center justify-between gap-2">
                <span class="t-xs fw-700 c-2 flex items-center gap-1">${Icons.globe(13)}<span>발음 억양</span></span>
                <span class="mono t-xs c-3">${esc(getSupportedAccentsBadgeText())}</span>
              </div>
              <div class="accent-pills">${renderAccentPillsHtml(curAccent)}</div>
            </div>
          `}
        ` : ''}
        <div class="pop-sep"></div>
        <button type="button" data-action="open-modal" data-modal="storage" class="pop-item" role="menuitem">
          <span class="pop-item-left">${Icons.cloud(15)}<span>데이터 · 백업</span></span>
          <span class="pop-item-meta"><span class="status-dot ${bk.dotClass}"></span><span>${esc(bk.pillLabel)}</span></span>
        </button>
        <button type="button" data-action="open-modal" data-modal="api" class="pop-item" role="menuitem">
          <span class="pop-item-left">${Icons.sparkle(14)}<span>Gemini API 연동</span></span>
          <span class="pop-item-meta"><span class="status-dot ${aiOn ? 'dot-mint' : 'dot-gray'}"></span><span>${aiOn ? '연동됨' : '미연동'}</span></span>
        </button>
        <button type="button" data-action="open-modal" data-modal="patchNotes" class="pop-item" role="menuitem">
          <span class="pop-item-left">${Icons.history(15)}<span>버전 · 패치노트</span></span>
          <span class="pop-item-meta mono">${esc(CFG.VERSION)}</span>
        </button>
      </div>
    `;
  };

  /* =========================================================================
     VIEW 1: VAULT (LIBRARY)
     ========================================================================= */
  const renderVaultView = () => {
    const bk = getBackupStatus(Storage.fileHandle);
    const reconnect = (CFG.FS_OK && Storage.savedHandle && !Storage.fileHandle) ? `
      <div class="card mb-5 flex items-center justify-between flex-wrap gap-3" style="background:var(--amber-soft); border-color:var(--amber-border); padding:14px 18px;">
        <div class="flex items-center gap-3">
          ${Icons.folder(18)}
          <div>
            <div class="t-base fw-700 c-1">이전에 연동된 데이터 파일이 있습니다</div>
            <div class="t-sm c-2">다시 연결하면 모든 학습 기록이 내 기기 파일에 자동 저장됩니다.</div>
          </div>
        </div>
        <button data-action="fs-reconnect" class="btn btn-primary btn-sm">다시 연결</button>
      </div>
    ` : '';

    const cards = State.store.books.map(b => {
      const rKey = `r${b.currentRound || 1}`;
      const done = b.dayOrder.filter(d => b.dayProgress[d]?.[rKey]?.status === 'done').length;
      const pct = b.dayOrder.length ? Math.round((done / b.dayOrder.length) * 100) : 0;
      const counts = getBookWordCounts(b);
      const menuOpen = State.deckMenuId === b.id;
      const isJa = isJapaneseBook(b);

      return `
        <div data-action="open-book" data-book-id="${esc(b.id)}" class="deck-card">
          <div class="deck-card-top">
            <div class="deck-icon-box">${Icons.purpose(b.purpose, 22)}</div>
            <div class="flex-1" style="min-width:0;">
              <div class="deck-card-title truncate">${esc(b.name)}</div>
              <div class="deck-card-meta">
                <span class="badge ${isJa ? 'badge-brand' : 'badge-muted'}">${esc(b.purpose || '기타')}</span>
                <span class="t-xs fw-600 c-3 mono">${b.dayOrder.length} DAY · ${b.words.length}단어</span>
              </div>
            </div>
            <button data-action="toggle-deck-menu" data-book-id="${esc(b.id)}" class="pill-btn deck-card-more" aria-label="단어장 메뉴">${Icons.more(15)}</button>
          </div>
          ${menuOpen ? `
            <div class="deck-menu-popover">
              <button data-action="open-rename-book" data-book-id="${esc(b.id)}" class="deck-menu-item">이름 · 카테고리 수정</button>
              <button data-action="export-book-csv" data-book-id="${esc(b.id)}" class="deck-menu-item">CSV로 내보내기</button>
              <button data-action="open-reset-book" data-book-id="${esc(b.id)}" class="deck-menu-item">진도 초기화</button>
              <button data-action="open-delete-book" data-book-id="${esc(b.id)}" class="deck-menu-item danger">단어장 삭제</button>
            </div>
          ` : ''}
          <div class="deck-card-bottom">
            <div class="deck-card-progress-row tnum">
              <span class="fw-600">${b.currentRound >= 3 ? '3회독+' : b.currentRound + '회독'} 진도 (${done}/${b.dayOrder.length})</span>
              <span class="fw-700 mono" style="color:var(--brand);">${pct}%</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            <div class="flex justify-between t-xs c-3 mt-1 tnum">
              <span>정복 ${counts.mastered} · 중급 ${counts.proficient}</span>
              <span style="color:${counts.weak > 0 ? 'var(--danger)' : 'var(--text-3)'}; font-weight:${counts.weak > 0 ? '700' : '500'};">취약 ${counts.weak}개</span>
            </div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <header class="top-header">
        <div class="header-inner">
          <div class="brand-popover-anchor">
            <button type="button" data-action="toggle-brand-menu" class="brand-btn ${State.brandMenuOpen ? 'active' : ''}" aria-haspopup="menu" aria-expanded="${State.brandMenuOpen ? 'true' : 'false'}">
              ${Icons.logo(28)}
              <span>보카 트레이너</span>
            </button>
            ${renderBrandPopover()}
          </div>
          <div class="header-actions">
            <button type="button" data-action="toggle-settings-popover" class="icon-btn ${State.settingsPopoverOpen ? 'active' : ''}" aria-label="설정 열기" title="설정 (컬러 · 백업 · AI · 패치노트)">
              ${Icons.gear(18)}
              ${bk.urgent ? `<span class="gear-dot"></span>` : ''}
            </button>
            ${renderSettingsPopover(false, null)}
          </div>
        </div>
      </header>
      <main class="container">
        ${reconnect}
        <div class="home-head">
          <div>
            <h1 class="home-title">내 단어장 보관함</h1>
            <p class="home-sub">CSV · 엑셀(.xlsx) 파일별로 영어·JLPT 단어장을 관리하고, 모든 학습 기록은 내 기기에 안전하게 저장됩니다.</p>
          </div>
          <button data-action="open-modal" data-modal="csv" class="btn btn-primary btn-lg">${Icons.plus(16)}<span>새 단어장 추가</span></button>
        </div>
        <div class="deck-grid">${cards}</div>
      </main>
    `;
  };

  /* =========================================================================
     VIEW 2: BOOK HEADER (Quiet Header · C-Layout Center 3-Tabs · Single Gear)
     ========================================================================= */
  const renderBookHeader = (book) => {
    const r = book.currentRound || 1;
    const bk = getBackupStatus(Storage.fileHandle);
    const skipMastered = State.store.settings?.skipMastered !== false;
    const isJa = isJapaneseBook(book);

    return `
      <header class="top-header">
        <div class="header-inner book-header-inner">
          <div class="header-left-group">
            <button data-action="go-library" class="back-library-btn" aria-label="보관함으로 돌아가기" title="보관함으로 돌아가기">
              ${Icons.chevLeft(17)}
            </button>
            ${Icons.logo(28)}
            <span class="deck-crumb" title="${esc(book.name)}">${esc(book.name)}</span>
            <span class="badge ${isJa ? 'badge-brand' : 'badge-muted'} header-cat-badge">${esc(book.purpose || '기타')}</span>
          </div>

          <nav class="desktop-tabs" aria-label="학습 메뉴">
            <button data-action="switch-tab" data-tab="study" class="dtab-btn ${State.activeTab === 'study' ? 'active' : ''}">학습</button>
            <button data-action="switch-tab" data-tab="practice" class="dtab-btn ${State.activeTab === 'practice' ? 'active' : ''}">실전 훈련</button>
            <button data-action="switch-tab" data-tab="growth" class="dtab-btn ${State.activeTab === 'growth' ? 'active' : ''}">리포트</button>
          </nav>

          <div class="header-actions">
            <div class="popover-anchor">
              <button type="button" data-action="toggle-round-popover" class="round-trigger mono ${State.roundPopoverOpen ? 'active' : ''}">
                <span>${r >= 3 ? '3회독+' : r + '회독'}</span>${Icons.chevDown(12)}
              </button>
              ${State.roundPopoverOpen ? `
                <div class="studio-popover" id="round-popover">
                  <div class="sec-label" style="padding:2px 6px 4px;">전체 회독 모드</div>
                  <button type="button" data-action="set-round" data-round="1" class="round-opt ${r === 1 ? 'active' : ''}">
                    <div class="round-opt-head">
                      <span class="round-opt-title">1회독 · 정밀 이해</span>
                      <span class="badge badge-brand">무제한 · 쉬움</span>
                    </div>
                    <p class="round-opt-desc">${isJa ? '후리가나 표시·오답 재도전·어절 조립(쉬움)으로 한자와 뜻을 체화합니다.' : '타이머 없이 오답 재도전과 어절 조립(쉬움)으로 탄탄히 체화합니다.'}</p>
                  </button>
                  <button type="button" data-action="set-round" data-round="2" class="round-opt ${r === 2 ? 'active' : ''}">
                    <div class="round-opt-head">
                      <span class="round-opt-title">2회독 · 고속 복기</span>
                      <span class="badge badge-amber">15초 · 보통</span>
                    </div>
                    <p class="round-opt-desc">${isJa ? '후리가나 기본 숨김·정답 자동 넘김·완전 정복 스킵으로 빠르게 복기합니다.' : '정답 자동 넘김·완전 정복 스킵·어절 조립(보통)으로 빠르게 복기합니다.'}</p>
                  </button>
                  <button type="button" data-action="set-round" data-round="3" class="round-opt ${r >= 3 ? 'active' : ''}">
                    <div class="round-opt-head">
                      <span class="round-opt-title">3회독+ · 극한 출력</span>
                      <span class="badge badge-rose">10초 · 1.2x · 어려움</span>
                    </div>
                    <p class="round-opt-desc">첫 글자 힌트 숨김·1.2배속 청취·어절 조립(어려움)으로 출력을 완성합니다.</p>
                  </button>
                  ${r >= 2 ? `
                    <label class="round-skip-row">
                      <span class="t-xs fw-700 c-2">완전 정복 단어 스킵</span>
                      <input type="checkbox" data-action="toggle-skip-mastered" ${skipMastered ? 'checked' : ''} />
                    </label>
                  ` : ''}
                </div>
              ` : ''}
            </div>

            <button type="button" data-action="toggle-settings-popover" class="icon-btn ${State.settingsPopoverOpen ? 'active' : ''}" aria-label="설정 열기" title="설정 (컬러 · 발음 · 백업 · AI)">
              ${Icons.gear(18)}
              ${bk.urgent ? `<span class="gear-dot"></span>` : ''}
            </button>
            ${renderSettingsPopover(true, book)}
          </div>
        </div>
      </header>
    `;
  };

  /* =========================================================================
     STUDY TAB — C-LAYOUT (1040px 62:38 Modern Study Studio)
     ========================================================================= */
  const renderStudyTab = (book) => {
    const r = book.currentRound || 1;
    const rKey = `r${r}`;
    const isJa = isJapaneseBook(book);
    const doneDays = book.dayOrder.filter(d => book.dayProgress[d]?.[rKey]?.status === 'done').length;
    const pct = book.dayOrder.length ? Math.round((doneDays / book.dayOrder.length) * 100) : 0;
    const roundFullyDone = isRoundFullyCompleted(book);

    const selDay = getSelectedDay(book);
    const selWords = book.words.filter(w => w.day === selDay);
    const selWrong = selWords.filter(w => normalizeWordStatus(book.wordStats[w.id]?.status) === 'weak').length;
    const selExStats = getDayExampleStats(book, selDay);
    const selStatus = getDayStatus(book, selDay);
    const selAcc = selStatus.bestAcc;
    const missingForSentence = Math.max(0, selExStats.total - selExStats.withBoth);

    const counts = getBookWordCounts(book);
    const dueDays = getDueReviewDays(book);
    const dueDaySet = new Set(dueDays.map(d => d.day));
    const nextRecDay = book.dayOrder.find(d => book.dayProgress[d]?.[rKey]?.status !== 'done') || book.dayOrder[0] || 'DAY 1';
    const pace = getRecent7DaysPace();
    const aiOn = Gemini.isConnected();

    const dayRingOffset = (144.5 * (1 - ((selAcc || 0) / 100))).toFixed(1);
    const roundRingOffset = (144.5 * (1 - (pct / 100))).toFixed(1);

    const dayTiles = book.dayOrder.map(day => {
      const st = getDayStatus(book, day);
      const isSel = day === selDay;
      const isDue = dueDaySet.has(day);
      const dotCls = isDue ? 'dot-amber' : st.dot;
      return `
        <button type="button" data-action="select-day" data-day="${esc(day)}" class="day-tile ${st.code} ${isSel ? 'selected' : ''}" ${isDue ? 'title="오늘의 망각 복습 도래"' : ''}>
          <div class="day-tile-top">
            <span class="day-tile-name">${esc(day)}</span>
            <span class="status-dot ${dotCls}"></span>
          </div>
          <span class="day-tile-meta mono">${st.bestAcc != null ? st.bestAcc + '%' : st.label}</span>
        </button>
      `;
    }).join('');

    const rightReviewCard = dueDays.length ? `
      <section class="review-card">
        <div class="flex items-center justify-between gap-2">
          <span class="t-xs fw-700 flex items-center gap-1" style="color:var(--amber);">${Icons.clock(14)}<span>오늘의 복습</span></span>
          <span class="mono t-xs fw-700" style="color:var(--amber);">D+${dueDays[0].elapsed} 도래</span>
        </div>
        <strong class="t-md c-1">${esc(dueDays[0].day)} 망각 주기 복습</strong>
        ${dueDays.length > 1 ? `
          <div class="review-due-list">
            ${dueDays.slice(0, 4).map(d => `
              <button type="button" data-action="launch-step" data-step="quiz" data-day="${esc(d.day)}" class="review-due-chip">
                <span>${esc(d.day)}</span>
                <span class="mono" style="font-size:11px; color:var(--amber);">D+${d.elapsed}</span>
              </button>
            `).join('')}
          </div>
        ` : `<p class="t-xs c-2" style="margin:0;">DAY 퀴즈 80% 이상 통과 시 다음 복습 주기로 진급합니다.</p>`}
        <button type="button" data-action="launch-step" data-step="quiz" data-day="${esc(dueDays[0].day)}" class="btn btn-outline btn-sm w-full">바로 복습하기</button>
      </section>
    ` : `
      <section class="card-soft flex-col gap-2">
        <div class="flex items-center justify-between gap-2">
          <span class="sec-label">다음 추천 학습</span>
          <span class="badge badge-muted">${esc(getPurposeProfile(book.purpose).tag)}</span>
        </div>
        <strong class="t-md c-1">${esc(nextRecDay)}</strong>
        <p class="t-xs c-3" style="margin:0;">현재 망각 복습 도래 DAY가 없습니다. 추천 진도를 이어가세요.</p>
        <button type="button" data-action="launch-step" data-step="quiz" data-day="${esc(nextRecDay)}" class="btn btn-outline btn-sm w-full mt-1">${esc(nextRecDay)} 바로 학습</button>
      </section>
    `;

    return `
      <div class="c-grid">
        <div class="flex-col gap-4">
          <section class="card flex-col gap-5">
            <div class="flex-col gap-2">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="badge badge-muted"><span class="status-dot ${selStatus.dot}"></span>${esc(selStatus.label)}</span>
                <span class="mono t-xs c-3">${selWords.length}단어 · 취약 ${selWrong}개 · 예문 ${selExStats.withBoth}/${selExStats.total}</span>
              </div>
              <div class="hero-day-row">
                <h2 class="hero-day">${esc(selDay)}</h2>
                <div class="ring-wrap" title="현재 회독 최고 정답률">
                  <svg width="58" height="58" viewBox="0 0 58 58">
                    <circle cx="29" cy="29" r="23" fill="none" stroke="var(--surface-muted)" stroke-width="5"></circle>
                    <circle cx="29" cy="29" r="23" fill="none" stroke="var(--brand)" stroke-width="5" stroke-linecap="round" stroke-dasharray="144.5" stroke-dashoffset="${dayRingOffset}"></circle>
                  </svg>
                  <span class="mono" style="position:absolute; font-size:11.5px; font-weight:700;">${selAcc != null ? selAcc + '%' : '0%'}</span>
                </div>
              </div>
            </div>

            ${missingForSentence > 0 ? `
              <div class="ex-slot">
                <div style="min-width:0; flex:1;">
                  <div class="t-xs fw-700" style="color:var(--brand);">예문·해석 미등록 단어 ${missingForSentence}개</div>
                  <div class="t-xs c-2">문장 빈칸·문장 훈련·모의고사를 위해 ${esc(book.purpose || '맞춤')} 기출 스타일 예문을 채울 수 있습니다.</div>
                </div>
                ${aiOn ? `
                  <button type="button" data-action="open-fill-day-examples" data-day="${esc(selDay)}" class="ex-slot-btn">
                    ${Icons.sparkle(13)}<span>AI 예문 추가 (${missingForSentence})</span>
                  </button>
                ` : `
                  <button type="button" data-action="open-modal" data-modal="api" class="ex-slot-btn">
                    ${Icons.sparkle(13)}<span>API 연동하고 채우기</span>
                  </button>
                `}
              </div>
            ` : ''}

            <div class="flex gap-3 flex-wrap">
              <button type="button" data-action="launch-step" data-step="scan" data-day="${esc(selDay)}" class="btn btn-outline btn-lg flex-1" style="min-width:130px;">
                ${Icons.book(15)}<span>단어 보기</span>
              </button>
              <button type="button" data-action="launch-step" data-step="quiz" data-day="${esc(selDay)}" class="btn btn-primary btn-lg" style="flex:1.65; min-width:165px;">
                ${Icons.target(15)}<span>학습 시작 (퀴즈 → 문장)</span>
              </button>
            </div>

            <div style="padding-top:14px; border-top:1px solid var(--border);" class="flex-col gap-2">
              <span class="sec-label">개별 훈련 바로가기</span>
              <div class="mode-grid">
                <button type="button" data-action="launch-step" data-step="quiz" data-day="${esc(selDay)}" class="mode-tile">
                  <span class="mode-ico">${Icons.quizTile(16)}</span>
                  <span style="flex:1; min-width:0;">
                    <span class="mode-title">DAY 퀴즈</span>
                    <span class="mode-sub">${isJa ? '한자 읽기·표기·빈칸·입력' : '4유형 집중 풀이'}</span>
                  </span>
                  <span class="c-3">${Icons.chevRight(14)}</span>
                </button>
                <button type="button" data-action="launch-step" data-step="sentence" data-day="${esc(selDay)}" class="mode-tile" ${!selExStats.allReadyForSentence ? 'disabled' : ''}>
                  <span class="mode-ico sent">${Icons.sentTile(16)}</span>
                  <span style="flex:1; min-width:0;">
                    <span class="mode-title">문장 훈련</span>
                    <span class="mode-sub">${selExStats.allReadyForSentence ? `어절 조립 (${r >= 3 ? '어려움' : r === 2 ? '보통' : '쉬움'})` : '예문 추가 필요'}</span>
                  </span>
                  <span class="c-3">${Icons.chevRight(14)}</span>
                </button>
              </div>
            </div>
          </section>

          <section class="card flex-col gap-3" style="padding:18px 20px;">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-2">
                <strong class="t-md c-1">DAY 선택</strong>
                <span class="mono t-xs c-3">${doneDays} / ${book.dayOrder.length} COMPLETED</span>
              </div>
              <div class="flex items-center gap-2">
                <button type="button" id="btn-toggle-day-grid" data-action="toggle-day-grid" class="btn btn-outline btn-xs day-collapse-btn notes-toggle-btn ${State.dayGridCollapsed ? '' : 'expanded'}" aria-expanded="${State.dayGridCollapsed ? 'false' : 'true'}">
                  <span>${State.dayGridCollapsed ? '전체 보기' : '접기'}</span>${Icons.chevDown(12)}
                </button>
                <button type="button" data-action="open-word-add" data-day="${esc(selDay)}" class="btn btn-outline btn-xs">
                  ${Icons.plus(13)}<span>단어 추가</span>
                </button>
              </div>
            </div>
            <div id="study-day-grid" class="day-grid ${State.dayGridCollapsed ? 'mobile-collapsed' : ''}">${dayTiles}</div>
          </section>
        </div>

        <aside class="flex-col gap-4">
          ${rightReviewCard}

          <section class="card-soft flex-col gap-3">
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="sec-label">전체 ${r >= 3 ? '3회독+' : r + '회독'} 진도</div>
                <div class="kpi-num mono mt-1" style="color:var(--brand);">${pct}%</div>
                <div class="mono t-xs c-3 mt-1">${doneDays} / ${book.dayOrder.length} DAY · ${pace.streak}일 연속</div>
              </div>
              <div class="ring-wrap">
                <svg width="58" height="58" viewBox="0 0 58 58">
                  <circle cx="29" cy="29" r="23" fill="none" stroke="var(--surface-muted)" stroke-width="5"></circle>
                  <circle cx="29" cy="29" r="23" fill="none" stroke="var(--brand)" stroke-width="5" stroke-linecap="round" stroke-dasharray="144.5" stroke-dashoffset="${roundRingOffset}"></circle>
                </svg>
                <span class="mono" style="position:absolute; font-size:11.5px; font-weight:700;">${pct}%</span>
              </div>
            </div>
            ${roundFullyDone ? `
              <div class="round-done-banner">
                <span class="t-xs fw-700" style="color:var(--success);">${r}회독 전체 완료!</span>
                ${r < 3 ? `<button type="button" data-action="advance-next-round" class="btn btn-mint btn-xs">${r + 1}회독 시작</button>` : ''}
              </div>
            ` : ''}
          </section>

          <section class="card-soft flex items-center justify-between gap-3">
            <div>
              <div class="sec-label">취약 오답</div>
              <strong class="kpi-num mono mt-1" style="color:${counts.weak > 0 ? 'var(--danger)' : 'var(--text-3)'}; display:block;">${counts.weak}개</strong>
            </div>
            <button type="button" data-action="launch-wrong-quiz" class="btn btn-outline btn-sm" ${counts.weak === 0 ? 'disabled' : ''}>집중 복습</button>
          </section>

          <section class="card-soft flex-col gap-2">
            <div class="flex items-center justify-between gap-2">
              <span class="sec-label c-2">최근 7일 학습 페이스</span>
              <span class="mono t-xs fw-700" style="color:var(--success);">오늘 ${pace.todayCount}회</span>
            </div>
            <div class="mini-bars">
              ${pace.bars.map(b => `
                <div class="mini-bar-col" title="${b.key}: ${b.count}회">
                  <div class="mini-bar-fill" style="height:${b.pct}%; opacity:${b.isToday ? 1 : (b.count > 0 ? 0.42 : 0.14)};"></div>
                  <span style="font-size:10.5px; color:${b.isToday ? 'var(--text-1)' : 'var(--text-3)'}; font-weight:${b.isToday ? '700' : '500'};">${b.label}</span>
                </div>
              `).join('')}
            </div>
          </section>
        </aside>
      </div>
    `;
  };

  /* =========================================================================
     PRACTICE TAB (Preserved 2-Col Generous Layout + JP Match Mode Toggle)
     ========================================================================= */
  const renderPracticeTab = (book) => {
    const r = book.currentRound || 1;
    const isJa = isJapaneseBook(book);
    const readingEligibleCount = isJa ? getMatchReadingEligibleWords(book).length : 0;
    const activeMatchMode = (isJa && State.matchMode === 'reading' && readingEligibleCount >= CFG.MATCH_PAIRS_PER_ROUND)
      ? 'reading'
      : 'meaning';

    const learnedDays = book.dayOrder.filter(d => Object.keys(book.dayProgress[d] || {}).length > 0);
    const hasStudied = !!(book.lastStudiedDay || learnedDays.length);
    const recentDay = book.lastStudiedDay || learnedDays[learnedDays.length - 1] || book.dayOrder[0] || 'DAY 1';
    const recentCount = book.words.filter(w => w.day === recentDay).length;
    const counts = getBookWordCounts(book);

    const mockEligible = getMockEligibleWords(book, State.mockScope);
    const mockAvailCount = mockEligible.length;
    let mockTargetHtml = '';
    if (State.mockScope === 'learned') {
      if (!learnedDays.length) {
        mockTargetHtml = `<div class="match-target-box">${Icons.info(15)}<span>아직 학습한 DAY가 없습니다. <strong>전체 단어장</strong>을 선택하거나 먼저 DAY를 학습하세요.</span></div>`;
      } else if (!mockAvailCount) {
        mockTargetHtml = `<div class="match-target-box">${Icons.info(15)}<span>학습한 DAY에 예문·해석이 등록된 단어가 없어 모의고사를 시작할 수 없습니다.</span></div>`;
      } else {
        mockTargetHtml = `<div class="match-target-box">${Icons.book(15)}<span>출제 대상: 학습한 DAY 예문 보유 <strong>${mockAvailCount}단어</strong> 중 최대 ${Math.min(State.mockCount, mockAvailCount)}문항</span></div>`;
      }
    } else if (State.mockScope === 'wrong') {
      mockTargetHtml = mockAvailCount
        ? `<div class="match-target-box">${Icons.target(15)}<span>출제 대상: 취약 오답 중 예문 보유 <strong>${mockAvailCount}단어</strong> (최대 ${Math.min(State.mockCount, mockAvailCount)}문항)</span></div>`
        : `<div class="match-target-box">${Icons.info(15)}<span>예문이 등록된 취약 오답 단어가 없습니다.</span></div>`;
    } else if (State.mockScope === 'bookmark') {
      mockTargetHtml = mockAvailCount
        ? `<div class="match-target-box">${Icons.star(true, 15)}<span>출제 대상: 별표 중 예문 보유 <strong>${mockAvailCount}단어</strong> (최대 ${Math.min(State.mockCount, mockAvailCount)}문항)</span></div>`
        : `<div class="match-target-box">${Icons.info(15)}<span>예문이 등록된 별표 단어가 없습니다.</span></div>`;
    } else {
      mockTargetHtml = mockAvailCount
        ? `<div class="match-target-box">${Icons.target(15)}<span>출제 대상: 전체 중 예문 보유 <strong>${mockAvailCount}단어</strong> (최대 ${Math.min(State.mockCount, mockAvailCount)}문항)</span></div>`
        : `<div class="match-target-box">${Icons.info(15)}<span>예문·해석이 등록된 단어가 없어 모의고사를 이용할 수 없습니다.</span></div>`;
    }

    let matchTargetHtml = '';
    if (activeMatchMode === 'reading') {
      matchTargetHtml = `
        <div class="match-target-box">
          ${Icons.puzzle(15)}
          <span>한자 ↔ 읽기 모드: 한자와 읽기가 등록된 <strong>${readingEligibleCount}단어</strong>에서 출제됩니다.</span>
        </div>
      `;
    } else if (State.matchScope === 'recent') {
      matchTargetHtml = `
        <div class="match-target-box">
          ${Icons.book(15)}
          <span>출제 대상: <strong>${esc(recentDay)}</strong> (${recentCount}단어 · ${recentCount < 15 ? '부족분 타 DAY 자동 보충' : (hasStudied ? '최근 학습' : '첫 DAY 기준')})</span>
        </div>
      `;
    } else if (State.matchScope === 'wrong') {
      matchTargetHtml = `
        <div class="match-target-box">
          ${Icons.target(15)}
          <span>출제 대상: <strong>취약 오답 ${counts.weak}단어</strong>${counts.weak < 15 ? ' (부족분 다른 단어 자동 보충)' : ''}</span>
        </div>
      `;
    } else if (State.matchScope === 'bookmark') {
      matchTargetHtml = `
        <div class="match-target-box">
          ${Icons.star(true, 15)}
          <span>출제 대상: <strong>별표 단어 ${counts.bookmark}단어</strong>${counts.bookmark < 15 ? ' (부족분 다른 단어 자동 보충)' : ''}</span>
        </div>
      `;
    } else {
      matchTargetHtml = `
        <div class="match-target-box">
          ${Icons.puzzle(15)}
          <span>출제 대상: 전체 <strong>${counts.total}단어</strong> 무작위 출제</span>
        </div>
      `;
    }

    const renderPracticeOptionField = (optKey, title, options, activeVal) => {
      const activeOpt = options.find(o => String(o.val) === String(activeVal)) || options[0];
      const isOpen = State.practicePopover === optKey;
      return `
        <div>
          <div class="desktop-only-choices">
            <div class="sec-label mb-2">${esc(title)}</div>
            <div class="choice-group">
              ${options.map(o => `
                <button type="button" data-action="set-opt" data-key="${esc(optKey)}" data-val="${esc(o.val)}" class="choice-pill ${String(o.val) === String(activeVal) ? 'active' : ''}" ${o.disabled ? `disabled title="${esc(o.disabledTitle || '')}"` : ''}>${esc(o.label)}</button>
              `).join('')}
            </div>
          </div>
          <div class="mobile-opt-field">
            <div class="popover-anchor w-full">
              <button type="button" data-action="toggle-practice-popover" data-pop-key="${esc(optKey)}" class="mobile-opt-trigger ${isOpen ? 'active' : ''}" aria-haspopup="menu" aria-expanded="${isOpen ? 'true' : 'false'}">
                <span class="mobile-opt-label">${esc(title)}</span>
                <span class="mobile-opt-value"><span>${esc(activeOpt ? activeOpt.label : '')}</span>${Icons.chevDown(13)}</span>
              </button>
              ${isOpen ? `
                <div class="studio-popover practice-opt-popover" role="menu">
                  <div class="sec-label" style="padding:2px 6px 4px;">${esc(title)} 선택</div>
                  ${options.map(o => {
                    const isActive = String(o.val) === String(activeVal);
                    return `
                      <button type="button" data-action="set-practice-opt" data-key="${esc(optKey)}" data-val="${esc(o.val)}" class="practice-pop-opt ${isActive ? 'active' : ''}" role="menuitemradio" aria-checked="${isActive ? 'true' : 'false'}" ${o.disabled ? `disabled title="${esc(o.disabledTitle || '')}"` : ''}>
                        <span>${esc(o.label)}</span>
                        ${isActive ? `<span class="practice-pop-check">${Icons.check(14)}</span>` : ''}
                      </button>
                    `;
                  }).join('')}
                </div>
              ` : ''}
            </div>
          </div>
        </div>
      `;
    };

    const mockScopeOpts = [
      { val: 'learned', label: '학습한 DAY 전체' },
      { val: 'all', label: '전체 단어장' },
      { val: 'wrong', label: '오답 집중' },
      { val: 'bookmark', label: '별표 단어' }
    ];
    const mockCountOpts = [10, 20, 30].map(n => ({ val: n, label: `${n}문항` }));
    const matchModeOpts = [
      { val: 'meaning', label: '단어 ↔ 뜻' },
      {
        val: 'reading',
        label: '한자 ↔ 읽기',
        disabled: readingEligibleCount < CFG.MATCH_PAIRS_PER_ROUND,
        disabledTitle: '한자와 읽기가 등록된 단어가 5개 이상 필요합니다'
      }
    ];
    const matchScopeOpts = [
      { val: 'recent', label: '최근 학습 DAY' },
      { val: 'wrong', label: '오답 집중' },
      { val: 'bookmark', label: '별표 단어' },
      { val: 'random', label: '전체 랜덤' }
    ];

    return `
      <div class="practice-grid">
        <section class="card practice-card">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2" style="color:var(--brand);">${Icons.target(20)}<h2 class="t-md c-1" style="margin:0;">전 범위 통합 모의고사</h2></div>
          </div>
          <p class="t-sm c-2" style="margin:0;">문장 빈칸(20초) · 어절 조립(35초) · 문장 듣기 조립(45초) 3유형으로 실전 감각을 점검합니다. (어절 난이도: ${r >= 3 ? '어려움' : r === 2 ? '보통' : '쉬움'})</p>
          <div class="practice-opts-stack">
            ${renderPracticeOptionField('mockScope', '출제 범위', mockScopeOpts, State.mockScope)}
            ${renderPracticeOptionField('mockCount', '문항 수', mockCountOpts, State.mockCount)}
          </div>
          ${mockTargetHtml}
          <div class="practice-cta">
            <button data-action="launch-mock" class="btn btn-primary btn-lg w-full" ${mockAvailCount === 0 ? 'disabled' : ''}>모의고사 시작하기</button>
          </div>
        </section>

        <section class="card practice-card">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2" style="color:var(--amber);">${Icons.puzzle(20)}<h2 class="t-md c-1" style="margin:0;">단어 짝맞추기</h2></div>
            <span class="badge badge-amber mono">3라운드 · 60s</span>
          </div>
          <p class="t-sm c-2" style="margin:0;">통합 60초 제한 시간 안에 3라운드(15쌍)를 빠르게 짝지으세요. 실수하거나 시간 내 못 맞춘 단어는 취약 오답에 자동 반영됩니다.</p>
          <div class="practice-opts-stack">
            ${isJa ? renderPracticeOptionField('matchMode', '매칭 방식 (JLPT)', matchModeOpts, activeMatchMode) : ''}
            ${renderPracticeOptionField('matchScope', '출제 범위', matchScopeOpts, State.matchScope)}
          </div>
          ${matchTargetHtml}
          <div class="practice-cta">
            <button data-action="launch-match" class="btn btn-primary btn-lg w-full">짝맞추기 시작하기</button>
          </div>
        </section>
      </div>
    `;
  };

  /* =========================================================================
     REPORT TAB (KPI-First 3-Tier Architecture)
     ========================================================================= */
  const renderGrowthNotesListHtml = (book) => {
    const isJa = isJapaneseBook(book);
    const dayFilter = (State.growthDayFilter && State.growthDayFilter !== 'ALL' && book.dayOrder.includes(State.growthDayFilter))
      ? State.growthDayFilter
      : 'ALL';
    const listWords = filterBookWords(book, State.growthSub, State.growthSearch, dayFilter);

    if (!listWords.length) {
      return `<p class="t-sm c-3 text-center" style="padding:24px 0; margin:0;">해당 조건의 단어가 없습니다.</p>`;
    }

    const limit = Math.max(CFG.NOTES_PAGE_SIZE, State.growthLimit || CFG.NOTES_PAGE_SIZE);
    const visible = listWords.slice(0, limit);
    const remain = listWords.length - visible.length;

    const cardsHtml = visible.map(w => {
      const st = normalizeWordStatus(book.wordStats[w.id]?.status);
      const wc = book.wordStats[w.id]?.wrongCount || 0;
      const isStar = !!book.bookmarks?.[w.id];
      const badgeCls = st === 'weak' ? 'badge-rose' : st === 'mastered' ? 'badge-mint' : st === 'proficient' ? 'badge-brand' : st === 'familiar' ? 'badge-amber' : 'badge-muted';
      const statusTxt = st === 'weak' && wc > 0 ? `취약 ${wc}회` : (MASTERY_META[st]?.label || w.day);
      const speakTxt = getWordSpeakText(book, w);

      return `
        <div class="card-soft note-word-card flex-col gap-2">
          <div class="note-word-header">
            <div class="note-word-main">
              <button type="button" data-action="speak-text" data-text="${esc(speakTxt)}" data-lang="${isJa ? 'ja' : 'en'}" class="pill-btn" style="height:34px; padding:0 10px; flex-shrink:0;" aria-label="발음 듣기">${Icons.speaker(15)}</button>
              <strong class="t-base fw-700 note-word-text ${isJa ? 'jp-text' : ''}" ${isJa ? 'lang="ja"' : ''} title="${esc(w.word)}">${isJa ? renderRubyHtml(w.word, w.reading, true) : esc(w.word)}</strong>
              <span class="t-sm c-2 note-word-meaning" title="${esc(w.meaning)}">${esc(w.meaning)}</span>
            </div>
            <div class="flex items-center gap-1" style="flex-shrink:0;">
              <span class="badge ${badgeCls} note-day-label">${esc(statusTxt)}</span>
              <button type="button" data-action="toggle-bookmark" data-word-id="${esc(w.id)}" data-star-size="16" class="word-icon-btn ${isStar ? 'active-star' : ''}" aria-label="별표 북마크" aria-pressed="${isStar ? 'true' : 'false'}">${Icons.star(isStar, 16)}</button>
              <button type="button" data-action="open-word-edit" data-word-id="${esc(w.id)}" class="word-icon-btn" aria-label="단어 편집">${Icons.edit(15)}</button>
            </div>
          </div>
          <input type="text" class="input input-note-memo" data-action="edit-memo" data-word-id="${esc(w.id)}" placeholder="1줄 메모 추가..." value="${esc(book.memos[w.id] || '')}" />
        </div>
      `;
    }).join('');

    const loadMoreHtml = remain > 0 ? `
      <div class="notes-load-more">
        <button type="button" data-action="load-more-notes" class="btn btn-outline btn-sm tnum">
          <span>더 보기 (${visible.length} / ${listWords.length}개 · +${Math.min(CFG.NOTES_PAGE_SIZE, remain)}개)</span>
        </button>
      </div>
    ` : '';

    return `<div class="two-col">${cardsHtml}</div>${loadMoreHtml}`;
  };

  const formatShortDate = (dateStr) => {
    const parts = String(dateStr || '').split('-');
    return parts.length === 3 ? `${parts[1]}/${parts[2]}` : String(dateStr || '');
  };

  const renderGrowthTab = (book) => {
    const isJa = isJapaneseBook(book);
    const aiOn = Gemini.isConnected();
    const today = new Date();
    let cells = '';
    for (let i = 29; i >= 0; i--) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - i);
      const key = localDateKey(dt);
      const cnt = State.store.activityLog[key] || 0;
      const lv = cnt >= 25 ? 'heat-4' : cnt >= 12 ? 'heat-3' : cnt >= 5 ? 'heat-2' : cnt > 0 ? 'heat-1' : '';
      cells += `<div class="heat-cell ${lv}" title="${key}: ${cnt}회"></div>`;
    }
    const pace = getRecent7DaysPace();
    const totalDays = Object.values(State.store.activityLog).filter(v => v > 0).length;

    const counts = getBookWordCounts(book);
    const dayFilter = (State.growthDayFilter && State.growthDayFilter !== 'ALL' && book.dayOrder.includes(State.growthDayFilter))
      ? State.growthDayFilter
      : 'ALL';
    const segCounts = getBookWordCounts(book, dayFilter);
    const total = counts.total || 1;
    const pM = Math.round((counts.mastered / total) * 100);
    const pP = Math.round((counts.proficient / total) * 100);
    const pF = Math.round((counts.familiar / total) * 100);
    const pW = Math.round((counts.weak / total) * 100);
    const pU = Math.max(0, 100 - pM - pP - pF - pW);

    const topWeakDay = book.dayOrder.map(day => ({
      day,
      errs: book.words.filter(w => w.day === day).reduce((s, w) => s + (book.wordStats[w.id]?.wrongCount || 0), 0)
    })).filter(x => x.errs > 0).sort((a, b) => b.errs - a.errs)[0] || null;

    const chartExpanded = !!State.chartExpanded;
    const hist = (book.history || []).slice(-10);
    let trendSvg = `<p class="t-sm c-3 text-center" style="margin:0;">DAY 퀴즈나 모의고사를 완료하면 추이 그래프가 표시됩니다.</p>`;
    if (hist.length) {
      const w = 520;
      const h = chartExpanded ? 196 : 156;
      const px = 30;
      const pyTop = 24;
      const pyBot = chartExpanded ? 42 : 24;
      const innerH = h - pyTop - pyBot;
      const pts = hist.map((item, i) => ({
        x: hist.length === 1 ? w / 2 : px + (i / (hist.length - 1)) * (w - px * 2),
        y: h - pyBot - (item.score / 100) * innerH,
        score: item.score,
        isMock: item.type === 'mock',
        date: item.date || '',
        label: item.label || (item.type === 'mock' ? '모의고사' : 'DAY 퀴즈')
      }));
      const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
      const circles = pts.map(p => `
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="${p.isMock ? 'var(--amber)' : 'var(--brand)'}" stroke="#FFFFFF" stroke-width="2" />
        <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-2)">${p.score}%</text>
        ${chartExpanded ? `<text x="${p.x.toFixed(1)}" y="${(h - 14).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--text-3)">${esc(formatShortDate(p.date))}</text>` : ''}
      `).join('');

      trendSvg = `
        <svg viewBox="0 0 ${w} ${h}" style="width:100%; height:auto; overflow:visible;">
          ${[0, 50, 100].map(v => {
            const y = h - pyBot - (v / 100) * innerH;
            return `<line x1="${px}" y1="${y}" x2="${w - px}" y2="${y}" stroke="var(--border)" stroke-dasharray="4 4" />`;
          }).join('')}
          ${hist.length > 1 ? `<path d="${pathD}" fill="none" stroke="var(--brand)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />` : ''}
          ${circles}
        </svg>
      `;
    }

    const chartHistoryHtml = (chartExpanded && hist.length) ? `
      <div class="flex items-center justify-between gap-2 t-xs c-3" style="padding-top:2px;">
        <div class="flex items-center gap-3">
          <span class="flex items-center gap-1"><span class="status-dot dot-brand"></span>DAY 퀴즈</span>
          <span class="flex items-center gap-1"><span class="status-dot dot-amber"></span>모의고사</span>
        </div>
        <span class="mono">최근 ${hist.length}회</span>
      </div>
      <div class="chart-history-list">
        ${[...hist].reverse().map(item => `
          <div class="chart-history-row">
            <div class="flex items-center gap-2" style="min-width:0;">
              <span class="badge ${item.type === 'mock' ? 'badge-amber' : 'badge-brand'}" style="height:20px; font-size:10.5px; padding:0 7px;">${item.type === 'mock' ? '모의고사' : 'DAY 퀴즈'}</span>
              <span class="t-sm fw-700 c-1 truncate">${esc(item.label || (item.type === 'mock' ? '모의고사' : '학습'))}</span>
            </div>
            <div class="flex items-center gap-2 mono" style="flex-shrink:0;">
              <span class="t-xs c-3">${esc(item.date || '')}</span>
              <strong class="t-sm" style="color:${item.score >= 80 ? 'var(--success)' : item.score >= 60 ? 'var(--brand)' : 'var(--danger)'};">${item.score}%</strong>
            </div>
          </div>
        `).join('')}
      </div>
    ` : '';

    const aiRep = book.lastAiReport;
    const aiExpanded = !!(aiRep && !State.aiReportCollapsed);
    const focusWordSet = new Set((aiRep?.focusWords || []).map(x => String(x.word || '').trim().toLowerCase()));
    const matchedFocusCount = aiRep?.focusWords?.length
      ? book.words.filter(w => focusWordSet.has(w.word.trim().toLowerCase())).length
      : 0;

    const aiReportPanelHtml = aiRep ? `
      <div class="ai-report-divider">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="badge badge-mint">최근 7일 분석 · ${esc(aiRep.date)}</span>
            ${aiRep.wrongChangeRate ? `<span class="t-xs fw-700 c-2 tnum">오답 ${esc(aiRep.wrongChangeRate)}</span>` : ''}
          </div>
          <button type="button" data-action="toggle-ai-report" class="btn btn-outline btn-xs notes-toggle-btn ${aiExpanded ? 'expanded' : ''}">
            <span>${aiExpanded ? '접기' : '진단 펼치기'}</span>${Icons.chevDown(12)}
          </button>
        </div>
        ${aiExpanded ? `
          <div class="ai-report-body">
            <div class="ai-report-section">
              <div class="t-xs fw-700" style="color:var(--brand);">최근 활성 7일 정량 요약</div>
              <p class="t-sm c-1" style="margin:0; line-height:1.55;">${esc(aiRep.summary)}</p>
            </div>
            ${aiRep.routine?.length ? `
              <div class="ai-report-section">
                <div class="t-xs fw-700 c-2">맞춤 복습 루틴</div>
                <ul class="ai-report-list">
                  ${aiRep.routine.map(rItem => `<li>${esc(rItem)}</li>`).join('')}
                </ul>
              </div>
            ` : ''}
            ${aiRep.focusWords?.length ? `
              <div class="ai-report-section">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="t-xs fw-700" style="color:var(--danger);">최우선 집중 단어</div>
                  ${matchedFocusCount > 0 ? `
                    <button type="button" data-action="launch-ai-focus-quiz" class="btn btn-rose-soft btn-xs">
                      ${Icons.target(13)}<span>집중 단어 ${matchedFocusCount}개 바로 복습</span>
                    </button>
                  ` : ''}
                </div>
                <div class="flex-col gap-2 mt-1">
                  ${aiRep.focusWords.map(fw => {
                    const matched = book.words.find(w => w.word.toLowerCase() === fw.word.toLowerCase());
                    const spk = matched ? getWordSpeakText(book, matched) : fw.word;
                    return `
                      <div class="ai-report-focus-item">
                        <div class="flex items-center justify-between gap-2">
                          <strong class="t-sm c-1 ${isJa ? 'jp-text' : ''}" ${isJa ? 'lang="ja"' : ''}>${matched && isJa ? renderRubyHtml(matched.word, matched.reading, true) : esc(fw.word)}${matched ? ` <span class="c-3 fw-600">(${esc(matched.meaning)})</span>` : ''}</strong>
                          <button type="button" data-action="speak-text" data-text="${esc(spk)}" data-lang="${isJa ? 'ja' : 'en'}" class="pill-btn" style="height:32px; padding:0 10px;" aria-label="발음 듣기">${Icons.speaker(14)}</button>
                        </div>
                        <span class="t-xs c-2">${esc(fw.tip)}</span>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>
    ` : '';

    const dayFilterOpts = `
      <option value="ALL" ${dayFilter === 'ALL' ? 'selected' : ''}>전체 DAY</option>
      ${book.dayOrder.map(d => `<option value="${esc(d)}" ${dayFilter === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}
    `;

    return `
      <div class="report-stack">
        <div class="report-row equal-stretch">
          <section class="card report-card">
            <div class="flex items-center justify-between gap-2">
              <h2 class="t-md c-1" style="margin:0;">5단계 어휘 숙련도</h2>
              <span class="mono t-xs c-3">${counts.total} WORDS</span>
            </div>
            <div class="pipeline-bar">
              <div style="width:${pM}%; background:var(--success);"></div>
              <div style="width:${pP}%; background:var(--brand);"></div>
              <div style="width:${pF}%; background:#F59E0B;"></div>
              <div style="width:${pW}%; background:var(--danger);"></div>
              <div style="width:${pU}%; background:var(--surface-muted);"></div>
            </div>
            <div class="mastery-legend tnum">
              <span><strong style="color:var(--success);">완전 정복</strong> ${counts.mastered} (${pM}%)</span>
              <span><strong style="color:var(--brand);">중급 암기</strong> ${counts.proficient} (${pP}%)</span>
              <span><strong style="color:var(--amber);">초급 암기</strong> ${counts.familiar} (${pF}%)</span>
              <span><strong style="color:var(--danger);">취약</strong> ${counts.weak} (${pW}%)</span>
              <span><strong class="c-3">미학습</strong> ${counts.unseen} (${pU}%)</span>
            </div>
            <div style="margin-top:auto; padding-top:12px; border-top:1px solid var(--border);">
              <div class="sec-label mb-2">가장 취약한 DAY</div>
              ${topWeakDay ? `
                <div class="card-soft flex items-center justify-between gap-2" style="padding:10px 14px;">
                  <div style="min-width:0;"><strong class="t-sm fw-700">${esc(topWeakDay.day)}</strong> <span class="mono t-xs c-3" style="margin-left:6px; color:var(--danger);">오답 ${topWeakDay.errs}회</span></div>
                  <button data-action="launch-step" data-step="quiz" data-day="${esc(topWeakDay.day)}" class="btn btn-outline btn-xs" style="flex-shrink:0;">바로 복습</button>
                </div>
              ` : `<p class="t-sm c-3" style="margin:0;">아직 오답이 누적된 DAY가 없습니다.</p>`}
            </div>
          </section>

          <section class="card report-card justify-between">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h2 class="t-md c-1" style="margin:0;">30일 학습 잔디</h2>
                <p class="t-xs c-3" style="margin:2px 0 0;">총 ${totalDays}일 학습</p>
              </div>
              <span class="badge badge-amber">${Icons.flame(13)}<span>${pace.streak}일 연속</span></span>
            </div>
            <div class="heatmap-grid">${cells}</div>
          </section>
        </div>

        <div class="report-row">
          <section class="card report-card">
            <div class="flex items-center justify-between gap-2">
              <h2 class="t-md c-1" style="margin:0;">정답률 · 모의고사 추이</h2>
              ${hist.length ? `
                <button type="button" data-action="toggle-chart-expand" class="btn btn-outline btn-xs notes-toggle-btn ${chartExpanded ? 'expanded' : ''}">
                  <span>${chartExpanded ? '접기' : '상세 보기'}</span>${Icons.chevDown(12)}
                </button>
              ` : ''}
            </div>
            <div class="report-chart-body">${trendSvg}</div>
            ${chartHistoryHtml}
          </section>

          <section class="card report-card" style="border-color:var(--brand-border); background:var(--surface);">
            <div class="flex items-center justify-between gap-2">
              <h2 class="t-md c-1" style="margin:0;">AI 최근 7일 정밀 진단</h2>
              <span class="badge badge-brand">활성 7일 정량 분석</span>
            </div>
            <p class="t-sm c-2" style="margin:0;">${aiOn ? '최근 잔디가 칠해진 7일 기준으로 DAY 진도율 · 5단계 숙련도 · 모의고사 추이 · 오답 변화율을 정밀 분석합니다.' : '우측 상단 설정 메뉴에서 Gemini API를 연동하면 최근 잔디 7일 기준 진도율 · 오답 변화율 · 모의고사 추이를 정밀 진단할 수 있습니다.'}</p>
            ${aiReportPanelHtml}
            <div style="padding-top:4px;">
              ${aiOn ? `
                <button type="button" data-action="run-ai-diagnosis" class="btn btn-primary w-full" ${State.aiReportLoading ? 'disabled' : ''}>
                  ${Icons.sparkle(14)}<span>${State.aiReportLoading ? '최근 7일 데이터 분석 중...' : (aiRep ? 'AI 다시 진단받기' : 'AI 바로 진단받기')}</span>
                </button>
              ` : `
                <button type="button" data-action="open-modal" data-modal="api" class="btn btn-outline w-full">
                  ${Icons.sparkle(14)}<span>Gemini API 연동 설정</span>
                </button>
              `}
            </div>
          </section>
        </div>

        <section class="card report-card">
          <div class="flex items-center justify-between flex-wrap gap-3">
            <div class="flex items-center gap-2 flex-wrap">
              <h2 class="t-md c-1" style="margin:0;">단어 관리 · 오답노트</h2>
              <span id="notes-summary-counts" class="t-xs fw-600 c-3 mono">취약 ${counts.weak} · 별표 ${counts.bookmark} · 메모 ${counts.memo}</span>
            </div>
            <div class="flex items-center gap-2 flex-wrap">
              <span id="bookmark-quiz-slot">
                ${counts.bookmark ? `<button type="button" data-action="launch-bookmark-quiz" class="btn btn-amber-soft btn-xs">${Icons.star(true, 13)}<span>별표 퀴즈 (${counts.bookmark})</span></button>` : ''}
              </span>
              <button type="button" data-action="open-word-add" class="btn btn-outline btn-xs">${Icons.plus(13)}<span>단어 추가</span></button>
              <button type="button" data-action="toggle-notes-collapse" class="btn btn-outline btn-sm notes-toggle-btn ${State.notesCollapsed ? '' : 'expanded'}" aria-expanded="${State.notesCollapsed ? 'false' : 'true'}">
                <span>${State.notesCollapsed ? '펼치기' : '접기'}</span>${Icons.chevDown(13)}
              </button>
            </div>
          </div>

          ${State.notesCollapsed ? '' : `
            <div class="notes-controls-row">
              <div class="notes-seg-wrap">
                <div class="segmented">
                  <button data-action="set-growth-sub" data-sub="wrong" data-seg-count="wrong" class="seg-btn ${State.growthSub === 'wrong' ? 'active' : ''}">취약 ${segCounts.weak}</button>
                  <button data-action="set-growth-sub" data-sub="bookmark" data-seg-count="bookmark" class="seg-btn ${State.growthSub === 'bookmark' ? 'active' : ''}">별표 ${segCounts.bookmark}</button>
                  <button data-action="set-growth-sub" data-sub="memo" data-seg-count="memo" class="seg-btn ${State.growthSub === 'memo' ? 'active' : ''}">메모 ${segCounts.memo}</button>
                  <button data-action="set-growth-sub" data-sub="all" data-seg-count="all" class="seg-btn ${State.growthSub === 'all' ? 'active' : ''}">전체 ${segCounts.total}</button>
                </div>
              </div>
              <div class="notes-filter-group">
                <select id="growth-day-filter" class="custom-select input-compact notes-day-select" aria-label="DAY 필터">
                  ${dayFilterOpts}
                </select>
                <input id="growth-search" type="text" class="input input-compact notes-search-input" placeholder="${isJa ? '단어 · 읽기 · 뜻 · 메모 검색...' : '영단어 · 뜻 · 메모 검색...'}" value="${esc(State.growthSearch)}" />
              </div>
            </div>
            <div id="growth-notes-list">${renderGrowthNotesListHtml(book)}</div>
          `}
        </section>
      </div>
    `;
  };

  /* =========================================================================
     SHARED WORD BANK RENDERER
     ========================================================================= */
  const renderWordBankHtml = (bank, answered, isOk, actionPrefix) => {
    if (!bank) return '';
    const byId = new Map(bank.pool.map(p => [p.id, p]));
    const selectedChips = bank.selectedIds.map(id => byId.get(id)).filter(Boolean);
    const zoneCls = answered ? (isOk ? 'ok' : 'no') : (selectedChips.length ? 'filled' : '');

    const hintTxt = !answered && selectedChips.length >= 2
      ? '올려둔 조각을 끌어 순서를 바꿀 수 있습니다'
      : '어절 조각을 순서대로 눌러 문장을 완성하세요';

    return `
      <div class="flex-col gap-3">
        <div class="flex items-center justify-between gap-2">
          <span class="t-xs fw-700 c-2">${hintTxt}</span>
          <div class="flex items-center gap-2">
            <span class="badge badge-muted">${esc(bank.difficultyLabel)}</span>
            ${!answered && selectedChips.length ? `<button type="button" data-action="clear-${actionPrefix}-bank" class="btn btn-outline btn-xs">초기화</button>` : ''}
          </div>
        </div>
        <div class="wb-answer-zone ${zoneCls}" data-bank-zone="${esc(actionPrefix)}">
          ${selectedChips.length
            ? selectedChips.map((ch, idx) => `
                <button type="button" data-action="remove-${actionPrefix}-bank" data-chip-id="${esc(ch.id)}" data-bank-prefix="${esc(actionPrefix)}" data-answer-idx="${idx}" class="wb-chip in-answer" ${answered ? 'disabled' : ''}>${esc(ch.text)}</button>
              `).join('')
            : `<span class="wb-placeholder">아래 어절 조각을 탭해 해석을 조립하세요</span>`}
        </div>
        <div class="wb-pool">
          ${bank.pool.map(ch => {
            const used = bank.selectedIds.includes(ch.id);
            return `<button type="button" data-action="tap-${actionPrefix}-bank" data-chip-id="${esc(ch.id)}" class="wb-chip ${used ? 'used' : ''}" ${answered || used ? 'disabled' : ''}>${esc(ch.text)}</button>`;
          }).join('')}
        </div>
        ${!answered ? `
          <button type="button" data-action="submit-${actionPrefix}-bank" class="btn btn-primary btn-lg w-full mt-1" ${selectedChips.length === 0 ? 'disabled' : ''}>정답 확인</button>
        ` : ''}
      </div>
    `;
  };

  /* =========================================================================
     VIEW 3: FOCUS LEARNING MODE (620px Focused Framing + Full JLPT UX)
     ========================================================================= */
  const getMatchRightLabelMap = (items, matchMode = 'meaning') => {
    const freq = {};
    items.forEach(w => {
      const k = matchMode === 'reading' ? String(w.reading || '').trim() : String(w.meaning || '').trim();
      freq[k] = (freq[k] || 0) + 1;
    });
    const map = new Map();
    items.forEach(w => {
      if (matchMode === 'reading') {
        const rd = String(w.reading || '').trim();
        const shortMean = Utils.stripPosTag(w.meaning || '').split(/[,;/]/)[0]?.trim() || '';
        map.set(w.id, freq[rd] > 1 && shortMean ? `${rd} (${shortMean})` : rd);
      } else {
        const m = String(w.meaning || '').trim();
        map.set(w.id, freq[m] > 1 ? `${m} (${(w.word || '')[0] || ''}…)` : m);
      }
    });
    return map;
  };

  const renderFocusView = () => {
    const book = getBook();
    const isJa = isJapaneseBook(book);
    const langAttr = isJa ? 'lang="ja"' : '';
    const langCode = isJa ? 'ja' : 'en';
    const f = State.focus;
    const r = book.currentRound || 1;
    const rate = r >= 3 ? 1.2 : 1.0;

    let pct = 0;
    let label = '';
    if (f.step === 'scan') {
      pct = f.scanItems.length ? Math.round(((f.scanIdx + 1) / f.scanItems.length) * 100) : 0;
      label = `${f.day} · 단어 보기 (${f.scanIdx + 1}/${f.scanItems.length})`;
    } else if (f.step === 'quiz') {
      const cs = f.quizSets[f.setIdx];
      pct = cs ? Math.round(((f.qIdx + 1) / cs.items.length) * 100) : 100;
      label = f.mode === 'mock' ? `전 범위 모의고사 (${f.qIdx + 1}/${cs?.items.length || 0})` : `${f.day} · DAY 퀴즈 (${cs?.title || ''})`;
    } else if (f.step === 'sentence') {
      pct = f.s3Items.length ? Math.round(((f.s3Idx + 1) / f.s3Items.length) * 100) : 100;
      label = `${f.day} · 문장 훈련 (${f.s3Idx + 1}/${f.s3Items.length})`;
    } else if (f.step === 'match') {
      pct = f.matchTotalPairs ? Math.round((f.matchCompletedPairs / f.matchTotalPairs) * 100) : 0;
      label = `${f.matchMode === 'reading' ? '한자 · 읽기 짝맞추기' : '단어 짝맞추기'} · 라운드 ${f.matchRound + 1}/${f.matchMaxRounds}`;
    } else {
      pct = 100;
      label = '학습 리포트';
    }

    const hasQuizTimer = f.step === 'quiz' && f.quizTotalMs > 0;
    const hasMatchTimer = f.step === 'match' && f.matchDurationMs > 0;
    let timerVis = null;
    if (hasQuizTimer) {
      const remain = f.qAnswered ? f.quizFrozenRemainMs : Math.max(0, f.quizEndTs - Date.now());
      timerVis = getTimerVisual(remain, f.quizTotalMs, 4);
    } else if (hasMatchTimer) {
      const remain = Math.max(0, f.matchEndTs - Date.now());
      timerVis = getTimerVisual(remain, f.matchDurationMs, 10);
    }

    let body = '';

    if (f.step === 'scan') {
      const w = f.scanItems[f.scanIdx];
      const canUndo = f.scanHistory.length > 0;
      const isStar = w ? !!book.bookmarks?.[w.id] : false;
      const spkTxt = getWordSpeakText(book, w);

      body = w ? `
        <div class="card scan-card-wrap flex-col items-center text-center gap-4" style="padding:36px 24px;">
          ${isJa ? `
            <button type="button" data-action="toggle-furigana" class="card-corner-left-btn ${f.showFurigana ? 'active' : ''}" aria-pressed="${f.showFurigana ? 'true' : 'false'}">
              ${Icons.eye(f.showFurigana, 14)}<span>후리가나</span>
            </button>
          ` : ''}
          <button type="button" data-action="toggle-bookmark" data-word-id="${esc(w.id)}" data-star-size="18" class="card-corner-btn ${isStar ? 'active-star' : ''}" aria-label="별표 북마크" aria-pressed="${isStar ? 'true' : 'false'}">${Icons.star(isStar, 18)}</button>
          <span class="badge badge-brand">${esc(w.day)}</span>
          <div class="t-hero c-1 ${isJa ? 'jp-text' : ''}" ${langAttr}>${isJa ? renderRubyHtml(w.word, w.reading, f.showFurigana) : esc(w.word)}</div>
          <button data-action="speak-text" data-text="${esc(spkTxt)}" data-rate="${rate}" data-lang="${langCode}" class="pill-btn">${Icons.speaker(14)}<span>발음 듣기</span></button>
          ${f.scanRevealed ? `
            <div class="w-full flex-col gap-3 mt-2" style="padding-top:20px; border-top:1px solid var(--border);">
              ${isJa && w.reading && !f.showFurigana ? `<div class="t-sm fw-700 jp-text" style="color:var(--brand);" lang="ja">${esc(w.reading)}</div>` : ''}
              <div class="t-lg c-1">${esc(w.meaning)}</div>
              ${w.example ? `<div class="card-soft" style="text-align:left;"><div class="t-sm fw-600 c-1 ${isJa ? 'jp-text' : ''}" ${langAttr}>${esc(w.example)}</div>${w.translation ? `<div class="t-xs c-3 mt-1">${esc(w.translation)}</div>` : ''}</div>` : ''}
            </div>
          ` : `
            <button data-action="scan-reveal" class="btn btn-outline w-full mt-2" style="border-style:dashed;">뜻 보기 (Space)</button>
          `}
          <div class="card-soft w-full flex items-center gap-2 mt-2" style="padding:8px 12px;">
            ${Icons.pencil(15)}
            <input type="text" class="input input-scan-memo" data-action="edit-memo" data-word-id="${esc(w.id)}" placeholder="나만의 1줄 암기 메모..." value="${esc(book.memos[w.id] || '')}" />
          </div>
          <div class="flex gap-3 w-full mt-2">
            <button type="button" data-action="scan-undo" class="btn btn-outline btn-lg" ${canUndo ? '' : 'disabled'}>${Icons.undo(15)}<span>되돌리기</span></button>
            <button type="button" data-action="scan-next" class="btn btn-primary btn-lg flex-1">${f.scanIdx < f.scanItems.length - 1 ? '다음 단어' : '단어 보기 완료'}</button>
          </div>
          <button type="button" data-action="open-scan-skip" class="btn btn-outline btn-sm w-full mt-1">바로 DAY 퀴즈로 넘어가기</button>
        </div>
      ` : '';
    } else if (f.step === 'quiz') {
      const curSet = f.quizSets[f.setIdx];
      const item = curSet?.items[f.qIdx];
      if (item) {
        const w = item.wordObj;
        const type = item.activeType || item.type;
        const spkTxt = getWordSpeakText(book, w);
        const labels = {
          meaning: '뜻 고르기',
          lc: isJa ? '청해 듣기' : 'LC 듣기',
          jp_reading: '한자 읽기',
          jp_kanji: '한자 표기',
          blank: '문장 빈칸',
          typing_en: '스펠링 직접 입력',
          typing_ja: '읽기 직접 입력',
          typing_ko: '뜻 직접 입력',
          sentence_bank: '문장 훈련 (어절 조립)',
          sentence_lc_bank: '문장 듣기 (어절 조립)'
        };
        const hasBlank = hasQuizBlankCandidates(f);
        const hasReading = isJa && hasQuizReadingCandidates(f);
        // Never allow furigana toggle on reading/kanji-test items to prevent spoiling the answer
        const allowFuriganaToggle = isJa && ['meaning', 'typing_ko', 'blank'].includes(type);

        let promptHtml = '';
        let optionsHtml = '';

        if (type === 'meaning') {
          promptHtml = `
            <div class="text-center flex-col items-center gap-3">
              <div class="t-hero c-1 ${isJa ? 'jp-text' : ''}" ${langAttr}>${isJa ? renderRubyHtml(w.word, w.reading, f.showFurigana) : esc(w.word)}</div>
              <button data-action="speak-text" data-text="${esc(spkTxt)}" data-rate="${rate}" data-lang="${langCode}" class="pill-btn">${Icons.speaker(14)}<span>발음 듣기</span></button>
            </div>
          `;
        } else if (type === 'jp_reading') {
          promptHtml = `
            <div class="text-center flex-col items-center gap-2">
              <div class="t-hero c-1 jp-text" lang="ja">${esc(w.word)}</div>
              <p class="t-xs c-3" style="margin:0;">이 단어의 올바른 읽기(히라가나)를 고르세요</p>
            </div>
          `;
        } else if (type === 'jp_kanji') {
          promptHtml = `
            <div class="text-center flex-col items-center gap-2">
              <div class="t-hero c-1 jp-text" lang="ja" style="font-size:32px;">${esc(w.reading)}</div>
              <span class="badge badge-brand">${esc(w.meaning)}</span>
              <p class="t-xs c-3" style="margin:2px 0 0;">읽기와 뜻에 맞는 한자 표기를 고르세요</p>
            </div>
          `;
        } else if (type === 'lc') {
          promptHtml = `
            <div class="text-center flex-col items-center gap-3">
              <button data-action="speak-text" data-text="${esc(spkTxt)}" data-rate="${rate}" data-lang="${langCode}" class="btn btn-brand-soft" style="height:58px; padding:0 26px; font-size:15.5px;">${Icons.speaker(18)}<span>발음 다시 듣기${r >= 3 ? ' (1.2x)' : ''}</span></button>
              <p class="t-xs c-3" style="margin:0;">들리는 ${isJa ? '일본어 단어' : '영단어'}의 알맞은 뜻을 고르세요</p>
            </div>
          `;
        } else if (type === 'blank') {
          promptHtml = `
            <div class="card-soft text-center" style="padding:20px;">
              <p class="${isJa ? 'jp-text' : ''}" ${langAttr} style="font-family:${isJa ? 'var(--font-jp)' : 'var(--font-hero)'}; font-size:19px; font-weight:700; color:var(--text-1); margin:0; line-height:1.65;">${esc(item.blankSentence || '').replace('______', `<span style="display:inline-block; min-width:84px; padding:0 6px; border-bottom:2.5px solid var(--brand); color:var(--brand); margin:0 4px; vertical-align:baseline;">${f.qAnswered ? esc(w.word) : '&nbsp;'}</span>`)}</p>
              ${w.translation ? `<p class="t-sm c-3 mt-2" style="margin:8px 0 0;">${esc(w.translation)}</p>` : ''}
            </div>
          `;
        } else if (type === 'typing_en') {
          promptHtml = `
            <div class="text-center flex-col items-center gap-2">
              <div class="t-lg c-1" style="font-size:24px;">${esc(w.meaning)}</div>
              <span class="badge badge-brand mono">힌트: ${esc(formatTypingHint(w.word, r >= 3, false))}</span>
            </div>
          `;
        } else if (type === 'typing_ja') {
          promptHtml = `
            <div class="text-center flex-col items-center gap-2">
              <div class="t-hero c-1 jp-text" lang="ja">${esc(w.word)}</div>
              <div class="flex items-center justify-center gap-2 flex-wrap">
                <span class="badge badge-muted">${esc(w.meaning)}</span>
                <span class="badge badge-brand jp-text" lang="ja">힌트: ${esc(formatTypingHint(w.reading || w.word, r >= 3, true))}</span>
              </div>
              <p class="t-xs c-3" style="margin:2px 0 0;">히라가나 또는 로마자(예: junbi)로 입력하면 자동 변환됩니다</p>
            </div>
          `;
        } else if (type === 'typing_ko') {
          promptHtml = `
            <div class="text-center flex-col items-center gap-3">
              <div class="t-hero c-1 ${isJa ? 'jp-text' : ''}" ${langAttr}>${isJa ? renderRubyHtml(w.word, w.reading, f.showFurigana) : esc(w.word)}</div>
              <button data-action="speak-text" data-text="${esc(spkTxt)}" data-rate="${rate}" data-lang="${langCode}" class="pill-btn">${Icons.speaker(14)}<span>발음 듣기</span></button>
              <p class="t-xs c-3" style="margin:0;">알맞은 한국어 뜻을 직접 입력하세요</p>
            </div>
          `;
        } else if (type === 'sentence_bank') {
          promptHtml = `
            <div class="card-soft" style="padding:18px;">
              <p class="${isJa ? 'jp-text' : ''}" ${langAttr} style="font-family:${isJa ? 'var(--font-jp)' : 'var(--font-hero)'}; font-size:17.5px; font-weight:700; color:var(--text-1); margin:0; line-height:1.6;">${esc(w.example)}</p>
              <button data-action="speak-text" data-text="${esc(w.example)}" data-rate="${rate}" data-lang="${langCode}" class="pill-btn mt-3">${Icons.speaker(14)}<span>문장 듣기</span></button>
            </div>
          `;
        } else if (type === 'sentence_lc_bank') {
          promptHtml = `
            <div class="card-soft text-center flex-col items-center gap-3" style="padding:20px;">
              <button data-action="speak-text" data-text="${esc(w.example)}" data-rate="${rate}" data-lang="${langCode}" class="btn btn-brand-soft" style="height:56px; padding:0 24px; font-size:15px;">${Icons.speaker(18)}<span>문장 다시 듣기${r >= 3 ? ' (1.2x)' : ''}</span></button>
              ${f.qAnswered
                ? `<p class="t-sm fw-700 c-1 ${isJa ? 'jp-text' : ''}" ${langAttr} style="margin:0; font-family:${isJa ? 'var(--font-jp)' : 'var(--font-hero)'};">${esc(w.example)}</p>`
                : `<p class="t-xs c-3" style="margin:0;">문장을 보지 않고 들은 뒤 아래 어절 조각으로 해석을 조립하세요</p>`}
            </div>
          `;
        }

        if (type === 'typing_en' || type === 'typing_ko' || type === 'typing_ja') {
          const ph = type === 'typing_ko'
            ? '한국어 뜻 입력...'
            : type === 'typing_ja'
              ? '히라가나 또는 로마자 입력 (예: junbi)...'
              : '영단어 스펠링 입력...';
          optionsHtml = `
            <form id="quiz-typing-form" class="flex-col gap-3">
              <input id="quiz-typing-input" type="text" data-typing-kind="${esc(type)}" class="input ${type === 'typing_ja' ? 'jp-text' : ''}" style="font-size:17px; font-weight:700; text-align:center; padding:14px;" placeholder="${ph}" value="${esc(f.qTypedValue)}" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" ${f.qAnswered ? 'disabled' : ''} />
              ${!f.qAnswered ? `<button type="submit" class="btn btn-primary btn-lg w-full">정답 확인</button>` : ''}
            </form>
          `;
        } else if (type === 'sentence_bank' || type === 'sentence_lc_bank') {
          optionsHtml = renderWordBankHtml(item.bank, f.qAnswered, !!f.qFeedback?.ok, 'quiz');
        } else {
          const showChoiceDetails = (type === 'blank' || type === 'jp_kanji' || type === 'jp_reading') && f.qAnswered;
          const isJpChoice = isJa && (type === 'blank' || type === 'jp_kanji' || type === 'jp_reading');
          optionsHtml = `
            <div class="flex-col gap-3">
              ${(item.choices || []).map((c, idx) => {
                let cls = '';
                if (f.qAnswered) {
                  if (c.ok) cls = 'correct';
                  else if (item.chosenIdx === idx) cls = 'wrong';
                }
                return `
                  <button data-action="quiz-choice" data-idx="${idx}" class="opt-btn ${cls}" ${f.qAnswered ? 'disabled' : ''}>
                    <span class="opt-num">${idx + 1}</span>
                    <span class="opt-label ${isJpChoice ? 'jp-text' : ''}" ${isJpChoice ? 'lang="ja"' : ''}>${esc(c.label)}</span>
                    ${showChoiceDetails && c.meaning ? `<span class="opt-meaning">${esc(c.meaning)}</span>` : ''}
                  </button>
                `;
              }).join('')}
            </div>
          `;
        }

        const modePills = isJa
          ? [['auto', '회독 맞춤'], ['jp_reading', '한자 읽기'], ['blank', '문장 빈칸'], ['lc', '청해 듣기'], ['typing', '직접 입력']]
          : [['auto', '회독 맞춤'], ['blank', '문장 빈칸'], ['lc', 'LC 듣기'], ['typing', '직접 입력']];

        body = `
          <div class="flex-col gap-4">
            ${f.mode !== 'mock' ? `
              <div class="choice-group justify-center">
                ${modePills.map(([k, lbl]) => {
                  const isDisabled = (k === 'blank' && !hasBlank) || (k === 'jp_reading' && !hasReading);
                  const disTitle = k === 'blank' ? '예문이 등록된 단어가 없습니다' : '한자와 읽기가 등록된 단어가 없습니다';
                  return `<button data-action="set-quiz-mode" data-mode="${k}" class="choice-pill ${f.quizMode === k ? 'active' : ''}" ${isDisabled ? `disabled title="${disTitle}"` : ''}>${lbl}</button>`;
                }).join('')}
              </div>
            ` : ''}
            <div class="card">
              ${hasQuizTimer && timerVis ? `
                <div class="timer-bar-track">
                  <div id="quiz-timer-bar-fill" class="timer-bar-fill ${timerVis.urgent && !f.qAnswered ? 'timer-urgent' : ''}" style="width:${timerVis.barPct}%; background-color:${timerVis.color};"></div>
                </div>
              ` : ''}
              <div class="flex items-center justify-between gap-2 mb-5">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="badge badge-muted">${labels[type] || '퀴즈'}</span>
                  ${item.isRetry ? `<span class="badge badge-amber">오답 재도전</span>` : ''}
                  ${item.blankFallbackNotice ? `<span class="t-xs c-3">이 단어는 예문 없음 · 뜻 고르기 전환</span>` : ''}
                  ${item.readingFallbackNotice ? `<span class="t-xs c-3">순수 가나 단어 · 뜻 고르기 전환</span>` : ''}
                </div>
                <div class="flex items-center gap-2">
                  ${allowFuriganaToggle ? `
                    <button type="button" data-action="toggle-furigana" class="furigana-mini-btn ${f.showFurigana ? 'active' : ''}" aria-pressed="${f.showFurigana ? 'true' : 'false'}">
                      ${Icons.eye(f.showFurigana, 13)}<span>후리가나</span>
                    </button>
                  ` : ''}
                  <span class="t-xs fw-700 c-3 mono">${f.qIdx + 1} / ${curSet.items.length}</span>
                </div>
              </div>
              <div class="mb-5">${promptHtml}</div>
              ${optionsHtml}
            </div>
          </div>
        `;
      }
    } else if (f.step === 'sentence') {
      const cur = f.s3Items[f.s3Idx];
      const bank = cur?.bank;
      body = cur && bank ? `
        <div class="card flex-col gap-4">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <span class="badge badge-brand mono">실전 문장 ${f.s3Idx + 1} / ${f.s3Items.length}</span>
            <span class="t-xs fw-600 c-3">핵심 단어: <strong class="c-1 ${isJa ? 'jp-text' : ''}" ${langAttr}>${isJa ? renderRubyHtml(cur.targetWord, cur.targetReading, true) : esc(cur.targetWord)}</strong></span>
          </div>
          <div class="card-soft">
            <p class="${isJa ? 'jp-text' : ''}" ${langAttr} style="font-family:${isJa ? 'var(--font-jp)' : 'var(--font-hero)'}; font-size:17.5px; font-weight:700; color:var(--text-1); margin:0; line-height:1.6;">${esc(cur.sentence)}</p>
            <button data-action="speak-text" data-text="${esc(cur.sentence)}" data-rate="${rate}" data-lang="${langCode}" class="pill-btn mt-3">${Icons.speaker(14)}<span>문장 듣기</span></button>
          </div>
          ${renderWordBankHtml(bank, f.s3Answered, f.s3Ok, 's3')}
          ${!f.s3Answered ? `
            <button data-action="open-s3-complete" class="btn btn-outline btn-sm w-full">학습 완료 처리</button>
          ` : `
            <div class="flex-col gap-3">
              <div class="card-soft" style="background:${f.s3Ok ? 'var(--success-soft)' : 'var(--danger-soft)'}; border-color:${f.s3Ok ? 'var(--success-border)' : 'var(--danger-border)'};">
                <div class="flex items-center justify-between gap-2 mb-1 flex-wrap">
                  <span class="t-sm fw-800" style="color:${f.s3Ok ? 'var(--success)' : 'var(--danger)'};">${f.s3Ok ? (f.s3OverrideUsed ? '정답으로 인정됨' : (f.s3FlexibleOk ? '정답입니다! (자연스러운 다른 어순 인정)' : '정확하게 조립했습니다!')) : '아쉽습니다 · 모범 해석을 확인하세요'}</span>
                  <span class="badge ${f.s3Ok ? 'badge-mint' : 'badge-rose'}">${esc(cur.targetWord)}${cur.targetReading ? ` (${esc(cur.targetReading)})` : ''} · ${esc(cur.targetMeaning)}</span>
                </div>
                <p class="t-base fw-700 c-1" style="margin:4px 0 0;">${esc(bank.answerText)}</p>
              </div>
              ${f.s3CanOverride ? `
                <div class="flex items-center justify-between gap-2 card-soft" style="background:var(--surface); padding:9px 12px;">
                  <span class="t-xs c-2">자연스러운 다른 어순이라면 직접 정답 처리할 수 있습니다.</span>
                  <button type="button" data-action="override-s3-ok" class="btn btn-mint btn-xs">내 답 정답 인정</button>
                </div>
              ` : ''}
              <button data-action="s3-next" class="btn ${f.s3Ok ? 'btn-mint' : 'btn-primary'} btn-lg w-full">${f.s3Idx + 1 < f.s3Items.length ? '다음 문장' : '문장 훈련 완료'}</button>
            </div>
          `}
        </div>
      ` : '';
    } else if (f.step === 'match') {
      const rightLabelMap = getMatchRightLabelMap(f.matchRight, f.matchMode);
      body = `
        <div class="card match-card flex-col gap-4">
          ${timerVis ? `
            <div class="timer-bar-track" style="margin-bottom:2px;">
              <div id="match-timer-bar-fill" class="timer-bar-fill ${timerVis.urgent ? 'timer-urgent' : ''}" style="width:${timerVis.barPct}%; background-color:${timerVis.color};"></div>
            </div>
          ` : ''}
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="badge badge-brand mono">라운드 ${f.matchRound + 1} / ${f.matchMaxRounds}</span>
              <span class="t-xs fw-700 c-3 mono">${f.matchCompletedPairs} / ${f.matchTotalPairs}쌍</span>
              ${f.matchMode === 'reading' ? `<span class="badge badge-muted">한자 ↔ 읽기</span>` : ''}
            </div>
            ${f.matchCombo >= 2 ? `<span class="badge badge-amber">${Icons.flame(13)}<span>${f.matchCombo} 콤보</span></span>` : ''}
          </div>
          <div class="match-grid">
            <div class="match-col">
              ${f.matchLeft.map(w => {
                const cls = f.matchMatchedIds.includes(w.id)
                  ? 'matched'
                  : f.matchShakeIds.includes('L_' + w.id)
                    ? 'shake'
                    : f.matchSelLeft === w.id ? 'selected' : '';
                return `<button data-action="match-tap" data-side="left" data-word-id="${esc(w.id)}" class="match-tile ${cls} ${isJa ? 'jp-text' : ''}" ${langAttr} style="font-family:${isJa ? 'var(--font-jp)' : 'var(--font-hero)'};">${esc(w.word)}</button>`;
              }).join('')}
            </div>
            <div class="match-col">
              ${f.matchRight.map(w => {
                const cls = f.matchMatchedIds.includes(w.id)
                  ? 'matched'
                  : f.matchShakeIds.includes('R_' + w.id)
                    ? 'shake'
                    : f.matchSelRight === w.id ? 'selected' : '';
                const isReadingTile = f.matchMode === 'reading';
                return `<button data-action="match-tap" data-side="right" data-word-id="${esc(w.id)}" class="match-tile ${cls} ${isReadingTile ? 'jp-text' : ''}" ${isReadingTile ? 'lang="ja"' : ''}>${esc(rightLabelMap.get(w.id) || (isReadingTile ? w.reading : w.meaning))}</button>`;
              }).join('')}
            </div>
          </div>
        </div>
      `;
    } else if (f.step === 'complete') {
      const isMatch = f.mode === 'match';
      const isMatchTimeout = isMatch && f.matchTimeout;
      const sec = isMatch
        ? (f.matchElapsedSec || Math.max(1, Math.floor((Date.now() - f.matchStart) / 1000)))
        : (f.sessionElapsedSec || Math.max(1, Math.floor((Date.now() - f.startTime) / 1000)));
      const hasQuiz = f.totalAnswered > 0;
      const accDisplay = hasQuiz ? `${Math.round((f.totalCorrect / f.totalAnswered) * 100)}%` : '-';
      const canReviewWrong = f.wrongItems.length > 0 && book.words.some(w => normalizeWordStatus(book.wordStats[w.id]?.status) === 'weak');

      const modeBadgeText = isMatch
        ? '짝맞추기 완료'
        : f.mode === 'mock'
          ? '모의고사 리포트'
          : f.mode === 'bookmark'
            ? '별표 복습 완료'
            : f.mode === 'aiFocus'
              ? 'AI 집중 복습 완료'
              : `${r}회독 완료`;

      const badgeHtml = isMatchTimeout
        ? `<span class="badge badge-rose">시간 초과</span>`
        : `<span class="badge badge-mint">${modeBadgeText}</span>`;

      const titleText = isMatchTimeout
        ? `${f.matchCompletedPairs} / ${f.matchTotalPairs}쌍 완료 (시간 초과)`
        : `${f.day} 완료!`;

      body = `
        <div class="card flex-col items-center text-center gap-5" style="padding:36px 24px;">
          ${isMatchTimeout ? Icons.timeoutBadge(50) : Icons.trophy(50)}
          <div>
            ${badgeHtml}
            <h2 class="t-lg c-1 mt-2" style="margin:8px 0 0;">${esc(titleText)}</h2>
            ${isMatchTimeout ? `<p class="t-sm c-2 mt-1" style="margin:4px 0 0;">시간 내 못 맞춘 단어들은 취약 오답에 자동 등록되었습니다.</p>` : ''}
          </div>
          <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:10px; width:100%;">
            <div class="card-soft">
              <div class="t-xs c-3">소요 시간</div>
              <div class="t-md c-1 mono mt-1">${Math.floor(sec / 60)}분 ${sec % 60}초</div>
            </div>
            <div class="card-soft">
              <div class="t-xs c-3">${isMatch ? '완료 쌍 / 콤보' : '정답률'}</div>
              <div class="t-md mono mt-1" style="color:${isMatchTimeout ? 'var(--danger)' : 'var(--brand)'};">${isMatch ? `${f.matchCompletedPairs}/${f.matchTotalPairs} · ${f.matchMaxCombo}C` : accDisplay}</div>
            </div>
            <div class="card-soft">
              <div class="t-xs c-3">${isMatch ? '오답 / 미완료' : '취약 복구'}</div>
              <div class="t-md mono mt-1" style="color:${isMatch ? 'var(--danger)' : 'var(--success)'};">${isMatch ? `${f.matchMistakes} / ${Math.max(0, f.matchTotalPairs - f.matchCompletedPairs)}` : `${f.graduatedCount}개`}</div>
            </div>
          </div>
          ${f.wrongItems.length ? `
            <div class="w-full" style="text-align:left;">
              <div class="t-sm fw-700 c-2 mb-2">${isMatchTimeout ? '실수 및 시간 초과 취약 단어' : '이번에 틀린 단어'} (${f.wrongItems.length}개)</div>
              <div class="flex-col gap-2" style="max-height:220px; overflow-y:auto;">
                ${f.wrongItems.map(w => `<div class="card-soft flex justify-between items-center gap-2" style="padding:10px 14px;"><strong class="t-base c-1 ${isJa ? 'jp-text' : ''}" ${langAttr} style="font-family:${isJa ? 'var(--font-jp)' : 'var(--font-hero)'};">${isJa ? renderRubyHtml(w.word, w.reading, true) : esc(w.word)}</strong><span class="t-sm c-2">${esc(w.meaning)}</span></div>`).join('')}
              </div>
            </div>
          ` : ''}
          <div class="flex gap-3 w-full mt-2 flex-wrap">
            ${canReviewWrong ? `<button data-action="launch-wrong-quiz" class="btn btn-rose-soft btn-lg flex-1">취약 오답 바로 복습</button>` : ''}
            ${isMatch ? `<button data-action="launch-match" data-scope="${esc(State.matchScope)}" class="btn btn-outline btn-lg flex-1">다시 도전</button>` : ''}
            <button data-action="exit-focus" class="btn btn-primary btn-lg flex-1">대시보드로 돌아가기</button>
          </div>
        </div>
      `;
    }

    let fbHtml = '';
    if (f.step === 'quiz' && f.qAnswered && f.qFeedback) {
      const fb = f.qFeedback;
      const w = fb.wordObj;
      const isStar = !!book.bookmarks?.[w.id];
      const nextStMeta = MASTERY_META[fb.nextStatus] || null;
      const spkTxt = getWordSpeakText(book, w);

      fbHtml = `
        <div class="feedback-sheet ${fb.ok ? 'ok' : 'no'}">
          <div class="feedback-sheet-inner">
            <div class="feedback-sheet-body">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center gap-3" style="min-width:0;">
                  ${fb.ok ? Icons.fbOk(26) : (fb.isTimeout ? Icons.fbTime(26) : Icons.fbNo(26))}
                  <div style="min-width:0;">
                    <div class="flex items-center gap-2 flex-wrap">
                      <h3 class="fb-title" style="color:${fb.ok ? 'var(--success)' : 'var(--danger)'};">${fb.ok ? (fb.overridden ? '정답으로 인정됨' : (fb.flexibleOk ? '정답! (자연스러운 다른 어순 인정)' : (fb.graduated ? '정답! 취약에서 복구' : '정답입니다!'))) : (fb.isTimeout ? '시간 초과' : '아쉽습니다')}</h3>
                      ${nextStMeta ? `<span class="badge badge-muted" style="height:20px; font-size:10.5px;">${esc(nextStMeta.label)}</span>` : ''}
                    </div>
                    <p class="t-base fw-700 c-1" style="margin:2px 0 0;">
                      <span class="${isJa ? 'jp-text' : ''}" ${langAttr} style="font-family:${isJa ? 'var(--font-jp)' : 'var(--font-hero)'};">${esc(w.word)}</span>${isJa && w.reading && w.reading !== w.word ? ` <span class="jp-text" lang="ja" style="color:var(--brand); font-size:13px;">[${esc(w.reading)}]</span>` : ''} <span class="c-2 fw-600">· ${esc(w.meaning)}</span>
                    </p>
                  </div>
                </div>
                <div class="flex items-center gap-2" style="flex-shrink:0;">
                  <button type="button" data-action="toggle-bookmark" data-word-id="${esc(w.id)}" data-star-size="17" class="word-icon-btn ${isStar ? 'active-star' : ''}" style="width:36px; height:36px;" aria-label="별표 북마크" aria-pressed="${isStar ? 'true' : 'false'}">${Icons.star(isStar, 17)}</button>
                  <button data-action="speak-text" data-text="${esc(spkTxt)}" data-rate="${rate}" data-lang="${langCode}" class="pill-btn">${Icons.speaker(15)}<span>듣기</span></button>
                </div>
              </div>
              ${fb.canOverride ? `
                <div class="flex items-center justify-between gap-2 card-soft" style="background:var(--surface); padding:9px 12px;">
                  <span class="t-xs c-2">${fb.overrideKind === 'bank' ? '자연스러운 다른 어순이라면 직접 정답 처리할 수 있습니다.' : '동의어 표현이 맞는 뜻이라면 직접 정답 처리할 수 있습니다.'}</span>
                  <button type="button" data-action="override-typing-ok" class="btn btn-mint btn-xs">내 답 정답 인정</button>
                </div>
              ` : ''}
              ${w.example ? `<div class="t-sm c-2 fb-example-text"><span class="${isJa ? 'jp-text' : ''}" ${langAttr}>${esc(w.example)}</span>${w.translation ? ` <span class="c-3">(${esc(w.translation)})</span>` : ''}</div>` : ''}
              <input type="text" class="input fb-memo-input" data-action="edit-memo" data-word-id="${esc(w.id)}" placeholder="이 단어에 1줄 메모 남기기..." value="${esc(book.memos[w.id] || '')}" />
            </div>
            <div class="feedback-sheet-footer">
              <button id="fb-next-btn" data-action="quiz-next" class="btn ${fb.ok ? 'btn-mint' : 'btn-rose'} w-full fb-next-btn">${f.qAutoAdvancing ? `다음 문제 (${f.qAutoSec || 10}초 후 자동 이동)` : '다음 문제'}</button>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="focus-container ${fbHtml ? 'has-feedback' : ''}">
        <div class="flex items-center gap-3 mb-5">
          <button data-action="exit-focus" class="icon-btn" aria-label="나가기">${Icons.close(17)}</button>
          <div class="flex-1" style="min-width:0;">
            <div class="t-sm fw-700 c-2 truncate mb-2">${esc(label)}</div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          </div>
          ${timerVis ? `
            <div id="radial-timer-wrap" class="radial-timer-wrap ${timerVis.urgent && !f.qAnswered ? 'timer-urgent' : ''}">
              <svg class="radial-timer-svg" viewBox="0 0 44 44">
                <circle class="radial-timer-bg" cx="22" cy="22" r="18"></circle>
                <circle id="radial-timer-ring" class="radial-timer-ring" cx="22" cy="22" r="18" stroke-dasharray="${CFG.RADIAL_CIRC}" stroke-dashoffset="${timerVis.dashOffset}" style="stroke:${timerVis.color};"></circle>
              </svg>
              <span id="radial-timer-text" class="radial-timer-text" style="color:${timerVis.urgent ? 'var(--danger)' : 'var(--text-1)'};">${timerVis.sec}s</span>
            </div>
          ` : ''}
        </div>
        ${body}
      </div>
      ${fbHtml}
    `;
  };

  App.Views = {
    renderVaultView,
    renderBookHeader,
    renderStudyTab,
    renderPracticeTab,
    renderGrowthTab,
    renderGrowthNotesListHtml,
    renderFocusView
  };
})();
