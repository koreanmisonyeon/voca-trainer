(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG, Icons, Utils, State, Domain, Storage, Gemini, MASTERY_META } = App;
  const {
    esc, localDateKey, formatTypingHint, getTimerVisual,
    getSupportedBaseAccents, isAccentSupported, getAccentShort, getPurposeProfile, normalizeWordStatus
  } = Utils;
  const {
    getBook, getSelectedDay, getDayStatus, getDayExampleStats, hasQuizBlankCandidates,
    getMockEligibleWords, isRoundFullyCompleted, getBookWordCounts, filterBookWords,
    getDueReviewDays, getBackupStatus
  } = Domain;

  /* =========================================================================
     SHARED HEADER, MAC-STYLE BRAND MENU, DEVICE-AWARE ACCENT & MOBILE MENU
     ========================================================================= */
  const renderStoragePill = () => {
    const st = getBackupStatus(Storage.fileHandle);
    const icon = (CFG.FS_OK && Storage.fileHandle) ? Icons.folder(15) : Icons.cloud(15);
    return `<button data-action="open-modal" data-modal="storage" class="pill-btn ${st.pillClass}" title="${esc(st.detail)}"><span class="status-dot ${st.dotClass}"></span><span>${esc(st.pillLabel)}</span>${icon}</button>`;
  };

  const getSupportedAccentsBadgeText = () => {
    const list = getSupportedBaseAccents().map(getAccentShort);
    return list.length ? list.join(' · ') : '미지원';
  };

  const renderAccentPillsHtml = (curAccent) => CFG.TTS_ACCENTS.map(a => {
    const supported = isAccentSupported(a.id);
    const isActive = supported && curAccent === a.id;
    return `<button type="button" data-action="set-tts-accent" data-accent="${esc(a.id)}" class="accent-pill ${isActive ? 'active' : ''}" ${supported ? '' : 'disabled title="이 기기에서 지원하지 않는 발음입니다"'}>${esc(a.label)}</button>`;
  }).join('');

  const renderBrandPopover = () => {
    if (!State.brandMenuOpen) return '';
    const latest = App.PATCH_NOTES?.[0];
    const aiOn = Gemini.isConnected();
    const previewItems = latest?.sections
      ? latest.sections.flatMap(s => s.items).slice(0, 3)
      : [];

    return `
      <div class="mac-menu-popover" id="brand-menu-popover" role="menu">
        <div class="mac-menu-header">
          ${Icons.logo(30)}
          <div style="flex:1; min-width:0;">
            <div class="flex items-center justify-between gap-2">
              <span class="t-sm fw-800 c-1">보카 트레이너</span>
              <span class="badge badge-brand tnum" style="padding:2px 8px; font-size:11px;">${esc(CFG.VERSION)}</span>
            </div>
            <div class="t-xs c-3 truncate">오프라인 · AI 맞춤 어휘 트레이너</div>
          </div>
        </div>
        <div class="mac-menu-sep"></div>
        <button type="button" data-action="open-modal" data-modal="patchNotes" class="mac-menu-item" role="menuitem">
          <span class="mac-menu-item-left">${Icons.history(15)}<span>패치노트 보기</span></span>
          <span class="mac-menu-shortcut">${esc(CFG.VERSION)} ${Icons.chevRight(13)}</span>
        </button>
        ${previewItems.length ? `
          <div class="mac-menu-preview">
            <div class="t-xs fw-700 c-2" style="margin-bottom:4px;">${esc(CFG.VERSION)} 주요 변경사항</div>
            <ul class="mac-menu-preview-list">
              ${previewItems.map(it => `<li>${esc(it)}</li>`).join('')}
            </ul>
          </div>
        ` : ''}
        <div class="mac-menu-sep"></div>
        <button type="button" data-action="open-modal" data-modal="storage" class="mac-menu-item" role="menuitem">
          <span class="mac-menu-item-left">${Icons.cloud(15)}<span>데이터 저장 · 백업...</span></span>
          <span class="mac-menu-shortcut">${Icons.chevRight(13)}</span>
        </button>
        <button type="button" data-action="open-modal" data-modal="api" class="mac-menu-item" role="menuitem">
          <span class="mac-menu-item-left">${Icons.sparkle(15)}<span>Gemini API 연동...</span></span>
          <span class="mac-menu-shortcut">${aiOn ? '연동됨' : '미연동'}</span>
        </button>
      </div>
    `;
  };

  const renderMobileMenu = (mode, book = null) => {
    const bk = getBackupStatus(Storage.fileHandle);
    const aiOn = Gemini.isConnected();
    const aiModel = Gemini.getModel();
    const curAccent = State.store.settings?.ttsAccent || 'en-US';
    const skipMastered = State.store.settings?.skipMastered !== false;

    let menuBody = '';
    if (mode === 'library') {
      menuBody = `
        <button type="button" data-action="open-modal" data-modal="storage" class="mmenu-item">
          <div class="flex items-center gap-2">
            <span class="status-dot ${bk.dotClass}"></span>
            <div>
              <div class="t-sm fw-700 c-1">${esc(bk.pillLabel)}</div>
              <div class="t-xs c-3">${esc(bk.detail)}</div>
            </div>
          </div>
          <span class="c-3">${Icons.chevRight(15)}</span>
        </button>
        <button type="button" data-action="open-modal" data-modal="api" class="mmenu-item">
          <div class="flex items-center gap-2">
            <span class="status-dot ${aiOn ? 'dot-mint' : 'dot-gray'}"></span>
            <div>
              <div class="t-sm fw-700 c-1">AI 연동</div>
              <div class="t-xs c-3">${aiOn ? `연동됨 · ${esc(aiModel)}` : '미연동 (선택 사항)'}</div>
            </div>
          </div>
          <span class="c-3">${Icons.chevRight(15)}</span>
        </button>
        <button type="button" data-action="open-modal" data-modal="patchNotes" class="mmenu-item">
          <div class="flex items-center gap-2">
            <span style="color:var(--brand); display:inline-flex;">${Icons.history(16)}</span>
            <div>
              <div class="t-sm fw-700 c-1">버전 · 패치노트</div>
              <div class="t-xs c-3">현재 버전 ${esc(CFG.VERSION)}</div>
            </div>
          </div>
          <span class="c-3">${Icons.chevRight(15)}</span>
        </button>
      `;
    } else if (book) {
      const r = book.currentRound || 1;
      const roundDesc = r === 1
        ? '시간 무제한 · 오답 재도전 · 문장 어절 쉬움'
        : r === 2
          ? '15초 타이머 · 정답 자동 넘김 · 문장 어절 보통'
          : '10초 · 1.2x · 첫 글자 숨김 · 문장 어절 어려움';
      menuBody = `
        <div class="mmenu-round-box">
          <div class="flex items-center justify-between">
            <span class="t-xs fw-700 c-2">전체 회독 모드</span>
            <span class="badge badge-brand">${r >= 3 ? '3회독+' : r + '회독'}</span>
          </div>
          <div class="mmenu-round-pills">
            <button type="button" data-action="set-round" data-round="1" class="mmenu-round-pill ${r === 1 ? 'active' : ''}">1회독</button>
            <button type="button" data-action="set-round" data-round="2" class="mmenu-round-pill ${r === 2 ? 'active' : ''}">2회독</button>
            <button type="button" data-action="set-round" data-round="3" class="mmenu-round-pill ${r >= 3 ? 'active' : ''}">3회독+</button>
          </div>
          <p class="t-xs c-3" style="margin:0; line-height:1.45;">${roundDesc}</p>
          ${r >= 2 ? `
            <label class="round-skip-row" style="margin-top:2px;">
              <span class="t-xs fw-700 c-2">완전 정복 단어 스킵</span>
              <input type="checkbox" data-action="toggle-skip-mastered" ${skipMastered ? 'checked' : ''} />
            </label>
          ` : ''}
        </div>
        <div class="mmenu-round-box">
          <div class="flex items-center justify-between gap-2">
            <span class="t-xs fw-700 c-2 flex items-center gap-1">${Icons.globe(13)}<span>발음 억양</span></span>
            <span class="badge badge-muted">${esc(getSupportedAccentsBadgeText())}</span>
          </div>
          <div class="accent-pills">${renderAccentPillsHtml(curAccent)}</div>
        </div>
        <button type="button" data-action="open-modal" data-modal="storage" class="mmenu-item">
          <div class="flex items-center gap-2">
            <span class="status-dot ${bk.dotClass}"></span>
            <div>
              <div class="t-sm fw-700 c-1">${esc(bk.pillLabel)}</div>
              <div class="t-xs c-3">${esc(bk.detail)}</div>
            </div>
          </div>
          <span class="c-3">${Icons.chevRight(15)}</span>
        </button>
        <button type="button" data-action="open-modal" data-modal="api" class="mmenu-item">
          <div class="flex items-center gap-2">
            <span class="status-dot ${aiOn ? 'dot-mint' : 'dot-gray'}"></span>
            <div>
              <div class="t-sm fw-700 c-1">AI 연동</div>
              <div class="t-xs c-3">${aiOn ? `연동됨 · ${esc(aiModel)}` : '미연동 (선택 사항)'}</div>
            </div>
          </div>
          <span class="c-3">${Icons.chevRight(15)}</span>
        </button>
      `;
    }

    return `
      <div class="header-actions-mobile">
        <button type="button" data-action="toggle-mobile-menu" class="mobile-menu-trigger ${State.mobileMenuOpen ? 'active' : ''}" aria-label="메뉴 열기">
          ${Icons.more(18)}
          ${bk.urgent ? `<span class="mobile-menu-dot"></span>` : ''}
        </button>
        ${State.mobileMenuOpen ? `<div class="mobile-menu-popover" id="mobile-menu-popover">${menuBody}</div>` : ''}
      </div>
    `;
  };

  /* =========================================================================
     VIEW 1: VAULT (LIBRARY)
     ========================================================================= */
  const renderVaultView = () => {
    const aiOn = Gemini.isConnected();
    const reconnect = (CFG.FS_OK && Storage.savedHandle && !Storage.fileHandle) ? `
      <div class="card mb-5 flex items-center justify-between flex-wrap gap-3" style="background:var(--amber-soft); border-color:var(--amber-border); padding:16px 20px;">
        <div class="flex items-center gap-3">
          ${Icons.folder(20)}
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

      return `
        <div data-action="open-book" data-book-id="${esc(b.id)}" class="deck-card">
          <div class="deck-card-top">
            <div class="deck-icon-box">${Icons.purpose(b.purpose, 24)}</div>
            <div class="flex-1" style="min-width:0;">
              <div class="deck-card-title truncate">${esc(b.name)}</div>
              <div class="deck-card-meta">
                <span class="badge badge-brand">${esc(b.purpose || '기타')}</span>
                <span class="t-xs fw-600 c-3 tnum">${b.dayOrder.length} DAY · ${b.words.length}단어</span>
              </div>
            </div>
            <button data-action="toggle-deck-menu" data-book-id="${esc(b.id)}" class="pill-btn deck-card-more" aria-label="단어장 메뉴">${Icons.more(16)}</button>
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
              <span class="fw-700" style="color:var(--brand);">${pct}%</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            <div class="flex justify-between t-xs c-3 mt-1 tnum">
              <span>완전 정복 ${counts.mastered}개 · 중급 ${counts.proficient}개</span>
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
              ${Icons.logo(34)}
              <span>보카 트레이너</span>
            </button>
            ${renderBrandPopover()}
          </div>
          <div class="header-actions-desktop">
            <button data-action="open-modal" data-modal="api" class="pill-btn">
              <span class="status-dot ${aiOn ? 'dot-mint' : 'dot-gray'}"></span><span>AI 연동</span>
            </button>
            <button data-action="open-modal" data-modal="storage" class="pill-btn">${Icons.cloud(15)}<span>데이터 · 백업</span></button>
          </div>
          ${renderMobileMenu('library')}
        </div>
      </header>
      <main class="container">
        ${reconnect}
        <div class="home-head">
          <div>
            <h1 class="home-title">내 단어장 보관함</h1>
            <p class="home-sub">CSV 파일별로 단어장을 관리하고, 모든 학습 기록은 내 기기에만 안전하게 저장됩니다.</p>
          </div>
          <button data-action="open-modal" data-modal="csv" class="btn btn-primary">${Icons.plus(16)}<span>새 단어장 추가</span></button>
        </div>
        <div class="deck-grid">${cards}</div>
      </main>
    `;
  };

  /* =========================================================================
     VIEW 2: BOOK HEADER & TABS
     ========================================================================= */
  const renderBookHeader = (book) => {
    const r = book.currentRound || 1;
    const aiOn = Gemini.isConnected();
    const curAccent = State.store.settings?.ttsAccent || 'en-US';
    const skipMastered = State.store.settings?.skipMastered !== false;

    return `
      <header class="top-header">
        <div class="header-inner book-header-inner">
          <div class="header-left-group">
            <button data-action="go-library" class="pill-btn back-library-btn" aria-label="보관함으로 돌아가기">
              ${Icons.chevLeft(15)}<span class="back-library-label">보관함</span>
            </button>
            <span class="deck-crumb" title="${esc(book.name)}">${esc(book.name)}</span>
            <span class="badge badge-brand header-cat-badge">${esc(book.purpose || '기타')}</span>
          </div>
          <nav class="desktop-tabs">
            <button data-action="switch-tab" data-tab="study" class="dtab-btn ${State.activeTab === 'study' ? 'active' : ''}">${Icons.book(16)}<span>학습</span></button>
            <button data-action="switch-tab" data-tab="practice" class="dtab-btn ${State.activeTab === 'practice' ? 'active' : ''}">${Icons.target(16)}<span>실전 훈련</span></button>
            <button data-action="switch-tab" data-tab="growth" class="dtab-btn ${State.activeTab === 'growth' ? 'active' : ''}">${Icons.chart(16)}<span>리포트</span></button>
          </nav>
          <div class="header-actions-desktop">
            <div class="popover-anchor">
              <button data-action="toggle-round-popover" class="pill-btn active">
                ${Icons.repeat(14)}<span>${r >= 3 ? '3회독+' : r + '회독'}</span>${Icons.chevDown(13)}
              </button>
              ${State.roundPopoverOpen ? `
                <div class="round-popover" id="round-popover">
                  <div class="t-xs fw-700 c-3" style="padding:2px 6px 4px;">전체 회독 모드</div>
                  <button type="button" data-action="set-round" data-round="1" class="round-opt ${r === 1 ? 'active' : ''}">
                    <div class="round-opt-head">
                      <span class="round-opt-title">1회독 · 정밀 이해</span>
                      <span class="badge badge-brand">무제한 · 쉬움</span>
                    </div>
                    <p class="round-opt-desc">타이머 없이 오답 재도전과 어절 조립(쉬움)으로 탄탄히 체화합니다.</p>
                  </button>
                  <button type="button" data-action="set-round" data-round="2" class="round-opt ${r === 2 ? 'active' : ''}">
                    <div class="round-opt-head">
                      <span class="round-opt-title">2회독 · 고속 복기</span>
                      <span class="badge badge-amber">15초 · 보통</span>
                    </div>
                    <p class="round-opt-desc">정답 자동 넘김·완전 정복 스킵·어절 조립(보통)으로 빠르게 복기합니다.</p>
                  </button>
                  <button type="button" data-action="set-round" data-round="3" class="round-opt ${r >= 3 ? 'active' : ''}">
                    <div class="round-opt-head">
                      <span class="round-opt-title">3회독+ · 극한 출력</span>
                      <span class="badge badge-rose">10초 · 1.2x · 어려움</span>
                    </div>
                    <p class="round-opt-desc">첫 글자 힌트 숨김·1.2배속 청취·어절 조립(어려움)으로 출력을 완성합니다.</p>
                  </button>
                  ${r >= 2 ? `
                    <label class="round-skip-row" style="margin:2px 4px 0;">
                      <span class="t-xs fw-700 c-2">완전 정복 단어 스킵</span>
                      <input type="checkbox" data-action="toggle-skip-mastered" ${skipMastered ? 'checked' : ''} />
                    </label>
                  ` : ''}
                  <div class="round-accent-section">
                    <div class="flex items-center justify-between gap-2">
                      <span class="t-xs fw-700 c-2 flex items-center gap-1">${Icons.globe(13)}<span>발음 억양</span></span>
                      <span class="badge badge-muted">${esc(getSupportedAccentsBadgeText())}</span>
                    </div>
                    <div class="accent-pills">${renderAccentPillsHtml(curAccent)}</div>
                  </div>
                </div>
              ` : ''}
            </div>
            ${renderStoragePill()}
            <button data-action="open-modal" data-modal="api" class="pill-btn">
              <span class="status-dot ${aiOn ? 'dot-mint' : 'dot-gray'}"></span><span>AI 연동</span>
            </button>
          </div>
          ${renderMobileMenu('book', book)}
        </div>
      </header>
    `;
  };

  const renderStudyTab = (book) => {
    const r = book.currentRound || 1;
    const rKey = `r${r}`;
    const roundLabel = r === 1 ? '1회독 정밀 이해' : r === 2 ? '2회독 고속 복기' : '3회독+ 극한 출력';
    const profile = getPurposeProfile(book.purpose);
    const doneDays = book.dayOrder.filter(d => book.dayProgress[d]?.[rKey]?.status === 'done').length;
    const pct = book.dayOrder.length ? Math.round((doneDays / book.dayOrder.length) * 100) : 0;
    const roundFullyDone = isRoundFullyCompleted(book);

    const recDay = book.dayOrder.find(d => book.dayProgress[d]?.[rKey]?.status !== 'done') || book.dayOrder[0] || 'DAY 1';
    const recWordsCount = book.words.filter(w => w.day === recDay).length;
    const recExStats = getDayExampleStats(book, recDay);

    const selDay = getSelectedDay(book);
    const selWords = book.words.filter(w => w.day === selDay);
    const selWrong = selWords.filter(w => normalizeWordStatus(book.wordStats[w.id]?.status) === 'weak').length;
    const selExStats = getDayExampleStats(book, selDay);
    const selStatus = getDayStatus(book, selDay);
    const counts = getBookWordCounts(book);

    const dueDays = getDueReviewDays(book);
    const dueDaySet = new Set(dueDays.map(d => d.day));

    const dueBannerHtml = dueDays.length ? `
      <div class="card review-due-card flex-col gap-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2">
            ${Icons.clock(18)}
            <span class="t-base fw-700 c-1">오늘의 복습</span>
          </div>
          <span class="badge badge-amber tnum">망각 주기 도래 ${dueDays.length}개 DAY</span>
        </div>
        <p class="t-sm c-2" style="margin:0;">각 DAY의 망각 주기가 도래했습니다. DAY 퀴즈 80% 이상 통과 시 다음 복습 주기로 진급합니다.</p>
        <div class="review-due-list">
          ${dueDays.slice(0, 4).map(d => `
            <button type="button" data-action="launch-step" data-step="quiz" data-day="${esc(d.day)}" class="review-due-chip">
              <span>${esc(d.day)}</span>
              <span class="badge badge-amber tnum" style="padding:2px 7px; font-size:11px;">D+${d.elapsed}</span>
            </button>
          `).join('')}
        </div>
      </div>
    ` : '';

    const roundCompleteBanner = roundFullyDone ? `
      <div class="round-done-banner">
        <div>
          <div class="t-sm fw-800" style="color:var(--success);">${r}회독 전체 DAY 완료!</div>
          <div class="t-xs c-2">모든 DAY를 1회 이상 학습했습니다. ${r < 3 ? `${r + 1}회독 모드로 더 빠르게 복기해 보세요.` : '전 범위 고난도 회독을 이어가 보세요.'}</div>
        </div>
        ${r < 3 ? `<button type="button" data-action="advance-next-round" class="btn btn-mint btn-sm">${r + 1}회독 시작</button>` : ''}
      </div>
    ` : '';

    const dayTiles = book.dayOrder.map(day => {
      const st = getDayStatus(book, day);
      const isSel = day === selDay;
      const isDue = dueDaySet.has(day);
      return `
        <button type="button" data-action="select-day" data-day="${esc(day)}" class="day-tile ${st.code} ${isSel ? 'selected' : ''}" ${isDue ? 'title="오늘의 복습 권장"' : ''}>
          ${isDue ? `<span class="day-due-dot" aria-label="복습 권장"></span>` : ''}
          <span class="day-tile-name">${esc(day)}</span>
          <span class="badge ${st.badge} day-tile-status">${st.label}</span>
        </button>
      `;
    }).join('');

    return `
      <div class="study-layout">
        <div class="flex-col gap-6">
          ${dueBannerHtml}
          <div class="card flex-col gap-4">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="t-sm fw-600 c-3">오늘의 추천 학습</span>
              <div class="flex items-center gap-2 flex-wrap">
                <span class="badge badge-muted">${esc(profile.tag)}</span>
                <span class="badge badge-brand">${roundLabel}</span>
              </div>
            </div>
            <div>
              <h2 class="t-lg c-1" style="font-size:24px; margin:0;">${esc(recDay)}</h2>
              <p class="t-sm c-2" style="margin:4px 0 0;">${recWordsCount}단어 · ${recExStats.allReadyForSentence ? 'DAY 퀴즈 → 어절 조립 문장 훈련' : 'DAY 퀴즈 (예문 누락 단어 포함 · 문장 훈련 비활성)'}</p>
            </div>
            <div>
              <div class="flex items-center justify-between t-sm mb-2 tnum">
                <span class="fw-600 c-1">전체 ${r}회독 진도 ${doneDays}/${book.dayOrder.length} DAY</span>
                <span class="fw-700" style="color:var(--brand);">${pct}%</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            </div>
            ${roundCompleteBanner}
            <div class="flex items-center gap-2 flex-wrap">
              <button type="button" data-action="launch-step" data-step="scan" data-day="${esc(recDay)}" class="btn btn-outline btn-lg flex-1">
                ${Icons.book(16)}<span>단어 보기</span>
              </button>
              <button type="button" data-action="launch-step" data-step="quiz" data-day="${esc(recDay)}" class="btn btn-primary btn-lg flex-1">
                ${Icons.target(16)}<span>학습</span>
              </button>
              <button type="button" data-action="launch-wrong-quiz" class="btn btn-lg ${counts.weak > 0 ? 'btn-rose-soft' : 'btn-outline'}" ${counts.weak === 0 ? 'disabled' : ''}>
                취약 ${counts.weak}개 복습
              </button>
            </div>
          </div>

          <div class="card">
            <div class="flex items-center justify-between flex-wrap gap-2 mb-4">
              <h2 class="t-md c-1" style="margin:0;">DAY 선택</h2>
              <div class="flex items-center gap-3 t-xs c-3">
                <span>미학습</span>
                <span style="color:var(--brand); font-weight:700;">진행 중</span>
                <span style="color:var(--success); font-weight:700;">완료</span>
                <span style="color:var(--amber); font-weight:700;">완전 정복</span>
              </div>
            </div>
            <div class="day-grid">${dayTiles}</div>
          </div>
        </div>

        <aside class="flex-col gap-6">
          <div class="card flex-col gap-3">
            <div>
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="t-xs fw-600 c-3">선택한 DAY 바로가기</span>
                <div class="flex items-center gap-1">
                  ${Gemini.isConnected() && !selExStats.allReadyForSentence ? `<button type="button" data-action="open-fill-day-examples" data-day="${esc(selDay)}" class="btn btn-brand-soft btn-xs">${Icons.sparkle(12)}<span>예문 추가</span></button>` : ''}
                  <button type="button" data-action="open-word-add" data-day="${esc(selDay)}" class="btn btn-outline btn-xs">${Icons.plus(13)}<span>단어 추가</span></button>
                </div>
              </div>
              <div class="flex items-center gap-2 mt-1 flex-wrap">
                <h3 class="t-lg c-1" style="font-size:20px; margin:0;">${esc(selDay)}</h3>
                <span class="badge badge-brand">${r >= 3 ? '3회독+' : r + '회독'}</span>
                <span class="badge ${selStatus.badge}">${selStatus.label}</span>
              </div>
              <p class="t-sm c-2 tnum" style="margin:4px 0 0;">${selWords.length}단어 · 취약 ${selWrong}개 · 예문 ${selExStats.withBoth}/${selExStats.total}</p>
            </div>

            <div class="flex-col gap-2 mt-1">
              <button type="button" data-action="launch-step" data-step="scan" data-day="${esc(selDay)}" class="quick-action-btn">
                <span class="quick-action-icon">${Icons.book(17)}</span>
                <div class="flex-1" style="min-width:0;">
                  <div class="t-base fw-600 c-1">단어 보기</div>
                  <div class="t-xs c-3">표제어 · 발음 · 1줄 메모 빠르게 훑어보기</div>
                </div>
                <span class="c-3">${Icons.chevRight(15)}</span>
              </button>
              <button type="button" data-action="launch-step" data-step="quiz" data-day="${esc(selDay)}" class="quick-action-btn">
                <span class="quick-action-icon">${Icons.target(17)}</span>
                <div class="flex-1" style="min-width:0;">
                  <div class="t-base fw-600 c-1">DAY 퀴즈</div>
                  <div class="t-xs c-3">뜻 고르기 · LC · 빈칸 · 직접 입력</div>
                </div>
                <span class="c-3">${Icons.chevRight(15)}</span>
              </button>
              <button type="button" data-action="launch-step" data-step="sentence" data-day="${esc(selDay)}" class="quick-action-btn" ${!selExStats.allReadyForSentence ? 'disabled' : ''}>
                <span class="quick-action-icon">${Icons.sentence(17)}</span>
                <div class="flex-1" style="min-width:0;">
                  <div class="t-base fw-600 c-1">문장 훈련</div>
                  <div class="t-xs c-3">${selExStats.allReadyForSentence ? `어절 조각 조립 (${r >= 3 ? '어려움' : r === 2 ? '보통' : '쉬움'})` : `예문 없는 단어 ${selExStats.missingExample || (selExStats.total - selExStats.withBoth)}개 포함 · 이용 불가`}</div>
                </div>
                <span class="c-3">${Icons.chevRight(15)}</span>
              </button>
            </div>

            <div class="flex gap-2 mt-2">
              <button type="button" data-action="launch-step" data-step="scan" data-day="${esc(selDay)}" class="btn btn-outline flex-1">단어 보기</button>
              <button type="button" data-action="launch-step" data-step="quiz" data-day="${esc(selDay)}" class="btn btn-primary flex-1">학습 시작</button>
            </div>
          </div>

          <div class="card flex-col gap-3">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">${Icons.puzzle(20)}<h3 class="t-md c-1" style="margin:0;">단어 짝맞추기</h3></div>
              <span class="badge badge-amber">60초 · 15쌍</span>
            </div>
            <p class="t-sm c-2" style="margin:0;">제한 시간 60초 안에 영단어와 뜻을 빠르게 연결하세요. 실수하거나 시간 내 못 맞춘 단어는 취약 오답에 반영됩니다.</p>
            <button type="button" data-action="launch-match" data-scope="recent" class="btn btn-brand-soft w-full">바로 짝맞추기 시작</button>
          </div>
        </aside>
      </div>
    `;
  };

  const renderPracticeTab = (book) => {
    const r = book.currentRound || 1;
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
    if (State.matchScope === 'recent') {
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

    return `
      <div class="practice-grid">
        <div class="card practice-card">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">${Icons.target(22)}<h2 class="t-md c-1" style="margin:0;">전 범위 통합 모의고사</h2></div>
            <span class="badge badge-brand">문장 빈칸 · 조립 · 듣기</span>
          </div>
          <p class="t-sm c-2" style="margin:0;">문장 빈칸(20초) · 어절 조립(35초) · 문장 듣기 조립(45초) 3유형으로 실전 감각을 점검합니다. (현재 어절 난이도: ${r >= 3 ? '어려움' : r === 2 ? '보통' : '쉬움'})</p>
          <div>
            <div class="t-sm fw-700 c-2 mb-2">출제 범위</div>
            <div class="choice-group">
              <button data-action="set-opt" data-key="mockScope" data-val="learned" class="choice-pill ${State.mockScope === 'learned' ? 'active' : ''}">학습한 DAY 전체</button>
              <button data-action="set-opt" data-key="mockScope" data-val="all" class="choice-pill ${State.mockScope === 'all' ? 'active' : ''}">전체 단어장</button>
              <button data-action="set-opt" data-key="mockScope" data-val="wrong" class="choice-pill ${State.mockScope === 'wrong' ? 'active' : ''}">오답 집중</button>
              <button data-action="set-opt" data-key="mockScope" data-val="bookmark" class="choice-pill ${State.mockScope === 'bookmark' ? 'active' : ''}">별표 단어</button>
            </div>
          </div>
          <div>
            <div class="t-sm fw-700 c-2 mb-2">문항 수</div>
            <div class="choice-group">
              ${[10, 20, 30].map(n => `<button data-action="set-opt" data-key="mockCount" data-val="${n}" class="choice-pill ${State.mockCount === n ? 'active' : ''}">${n}문항</button>`).join('')}
            </div>
            ${mockTargetHtml}
          </div>
          <div class="practice-cta">
            <button data-action="launch-mock" class="btn btn-primary btn-lg w-full" ${mockAvailCount === 0 ? 'disabled' : ''}>모의고사 시작하기</button>
          </div>
        </div>

        <div class="card practice-card">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">${Icons.puzzle(22)}<h2 class="t-md c-1" style="margin:0;">단어 짝맞추기</h2></div>
            <span class="badge badge-amber">3라운드 · 60초</span>
          </div>
          <p class="t-sm c-2" style="margin:0;">통합 60초 제한 시간 안에 3라운드(15쌍)를 빠르게 짝지으세요. 실수하거나 시간 내 못 맞춘 단어는 취약 오답에 자동 반영됩니다.</p>
          <div>
            <div class="t-sm fw-700 c-2 mb-2">출제 범위</div>
            <div class="choice-group">
              <button data-action="set-opt" data-key="matchScope" data-val="recent" class="choice-pill ${State.matchScope === 'recent' ? 'active' : ''}">최근 학습 DAY</button>
              <button data-action="set-opt" data-key="matchScope" data-val="wrong" class="choice-pill ${State.matchScope === 'wrong' ? 'active' : ''}">오답 집중</button>
              <button data-action="set-opt" data-key="matchScope" data-val="bookmark" class="choice-pill ${State.matchScope === 'bookmark' ? 'active' : ''}">별표 단어</button>
              <button data-action="set-opt" data-key="matchScope" data-val="random" class="choice-pill ${State.matchScope === 'random' ? 'active' : ''}">전체 랜덤</button>
            </div>
            ${matchTargetHtml}
          </div>
          <div class="practice-cta">
            <button data-action="launch-match" class="btn btn-amber-soft btn-lg w-full">짝맞추기 시작하기</button>
          </div>
        </div>
      </div>
    `;
  };

  /* Paginated + DAY-filtered partial renderer for Report notes list */
  const renderGrowthNotesListHtml = (book) => {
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

      return `
        <div class="card-soft note-word-card flex-col gap-2">
          <div class="note-word-header">
            <div class="note-word-main">
              <button type="button" data-action="speak-text" data-text="${esc(w.word)}" class="pill-btn" style="height:28px; padding:0 8px; flex-shrink:0;" aria-label="발음 듣기">${Icons.speaker(14)}</button>
              <strong class="t-base fw-700 note-word-text" title="${esc(w.word)}">${esc(w.word)}</strong>
              <span class="t-sm c-2 note-word-meaning" title="${esc(w.meaning)}">${esc(w.meaning)}</span>
            </div>
            <div class="flex items-center gap-1" style="flex-shrink:0;">
              <span class="badge ${badgeCls} note-day-label">${esc(statusTxt)}</span>
              <button type="button" data-action="toggle-bookmark" data-word-id="${esc(w.id)}" data-star-size="14" class="word-icon-btn ${isStar ? 'active-star' : ''}" aria-label="별표 북마크" aria-pressed="${isStar ? 'true' : 'false'}">${Icons.star(isStar, 14)}</button>
              <button type="button" data-action="open-word-edit" data-word-id="${esc(w.id)}" class="word-icon-btn" aria-label="단어 편집">${Icons.edit(13)}</button>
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
    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - i);
      const key = localDateKey(dt);
      if ((State.store.activityLog[key] || 0) > 0) streak++;
      else if (i > 0) break;
    }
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
      const h = chartExpanded ? 196 : 160;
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
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="${p.isMock ? '#D97706' : '#4F46E5'}" stroke="#FFFFFF" stroke-width="2" />
        <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#475569">${p.score}%</text>
        ${chartExpanded ? `<text x="${p.x.toFixed(1)}" y="${(h - 14).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#64748B">${esc(formatShortDate(p.date))}</text>` : ''}
      `).join('');

      trendSvg = `
        <svg viewBox="0 0 ${w} ${h}" style="width:100%; height:auto; overflow:visible;">
          ${[0, 50, 100].map(v => {
            const y = h - pyBot - (v / 100) * innerH;
            return `<line x1="${px}" y1="${y}" x2="${w - px}" y2="${y}" stroke="#E2E8F0" stroke-dasharray="4 4" />`;
          }).join('')}
          ${hist.length > 1 ? `<path d="${pathD}" fill="none" stroke="#4F46E5" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />` : ''}
          ${circles}
        </svg>
      `;
    }

    const chartHistoryHtml = (chartExpanded && hist.length) ? `
      <div class="flex items-center justify-between gap-2 t-xs c-3" style="padding-top:2px;">
        <div class="flex items-center gap-3">
          <span class="flex items-center gap-1"><span class="status-dot" style="background:var(--brand);"></span>DAY 퀴즈</span>
          <span class="flex items-center gap-1"><span class="status-dot" style="background:var(--amber);"></span>모의고사</span>
        </div>
        <span class="tnum">최근 ${hist.length}회 기록</span>
      </div>
      <div class="chart-history-list">
        ${[...hist].reverse().map(item => `
          <div class="chart-history-row">
            <div class="flex items-center gap-2" style="min-width:0;">
              <span class="badge ${item.type === 'mock' ? 'badge-amber' : 'badge-brand'}" style="font-size:11px; padding:2px 8px;">${item.type === 'mock' ? '모의고사' : 'DAY 퀴즈'}</span>
              <span class="t-sm fw-700 c-1 truncate">${esc(item.label || (item.type === 'mock' ? '모의고사' : '학습'))}</span>
            </div>
            <div class="flex items-center gap-2 tnum" style="flex-shrink:0;">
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
            ${aiRep.wrongChangeRate ? `<span class="t-xs fw-700 c-2 tnum">오답 변화 ${esc(aiRep.wrongChangeRate)}</span>` : ''}
          </div>
          <button type="button" data-action="toggle-ai-report" class="btn btn-outline btn-xs notes-toggle-btn ${aiExpanded ? 'expanded' : ''}">
            <span>${aiExpanded ? '접기' : '진단 펼치기'}</span>${Icons.chevDown(13)}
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
                    return `
                      <div class="ai-report-focus-item">
                        <div class="flex items-center justify-between gap-2">
                          <strong class="t-sm c-1">${esc(fw.word)}${matched ? ` <span class="c-3 fw-600">(${esc(matched.meaning)})</span>` : ''}</strong>
                          <button type="button" data-action="speak-text" data-text="${esc(fw.word)}" class="pill-btn" style="height:26px; padding:0 8px;" aria-label="발음 듣기">${Icons.speaker(13)}</button>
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
      <div class="report-grid ${aiExpanded ? 'ai-expanded' : ''} ${chartExpanded ? 'chart-expanded' : ''}">
        <div class="card report-card report-ai" style="background:linear-gradient(135deg,#EEF2FF 0%,#FFFFFF 100%); border-color:var(--brand-border);">
          <div class="flex items-start justify-between gap-3">
            <div class="flex-col gap-2" style="min-width:0;">
              <span class="badge badge-brand" style="align-self:flex-start;">최근 7일 정량 분석</span>
              <h2 class="t-md c-1" style="margin:0;">AI 연동 정밀 학습 진단</h2>
              <p class="t-sm c-2" style="margin:0;">${aiOn ? '최근 잔디가 칠해진 7일 기준으로 DAY 진도율 · 5단계 숙련도 · 모의고사 추이 · 오답 변화율을 정밀 분석합니다.' : 'Gemini API를 연동하면 최근 잔디 7일 기준 진도율 · 오답 변화율 · 모의고사 추이를 정밀 진단할 수 있습니다.'}</p>
            </div>
            <div style="flex-shrink:0;">${Icons.aiIllus(56)}</div>
          </div>
          ${aiReportPanelHtml}
          <div style="margin-top:auto; padding-top:8px;">
            ${aiOn ? `
              <button type="button" data-action="run-ai-diagnosis" class="btn btn-primary btn-lg w-full" ${State.aiReportLoading ? 'disabled' : ''}>
                ${Icons.sparkle(16)}<span>${State.aiReportLoading ? '최근 7일 데이터 분석 중...' : (aiRep ? 'AI 다시 진단받기' : 'AI 바로 진단받기')}</span>
              </button>
            ` : `
              <button type="button" data-action="open-modal" data-modal="api" class="btn btn-outline btn-lg w-full">
                ${Icons.sparkle(16)}<span>Gemini API 연동 설정</span>
              </button>
            `}
          </div>
        </div>

        <div class="card report-card report-grass justify-between">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="t-md c-1" style="margin:0;">30일 학습 잔디</h3>
              <p class="t-sm c-3" style="margin:2px 0 0;">총 ${totalDays}일 학습</p>
            </div>
            <span class="badge badge-amber">${Icons.flame(14)}<span>${streak}일 연속</span></span>
          </div>
          <div class="heatmap-grid">${cells}</div>
        </div>

        <div class="card report-card report-mastery">
          <h3 class="t-md c-1" style="margin:0;">5단계 어휘 숙련도</h3>
          <div class="pipeline-bar">
            <div style="width:${pM}%; background:var(--success);"></div>
            <div style="width:${pP}%; background:var(--brand);"></div>
            <div style="width:${pF}%; background:var(--amber);"></div>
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
          <div class="mt-2">
            <div class="t-sm fw-700 c-2 mb-2">가장 취약한 DAY</div>
            ${topWeakDay ? `
              <div class="card-soft flex items-center justify-between gap-2" style="padding:10px 14px;">
                <div style="min-width:0;"><strong class="t-sm fw-700">${esc(topWeakDay.day)}</strong> <span class="t-xs c-3 tnum" style="margin-left:6px;">누적 오답 ${topWeakDay.errs}회</span></div>
                <button data-action="launch-step" data-step="quiz" data-day="${esc(topWeakDay.day)}" class="btn btn-outline btn-xs" style="flex-shrink:0;">바로 복습</button>
              </div>
            ` : `<p class="t-sm c-3" style="margin:0;">아직 오답이 누적된 DAY가 없습니다.</p>`}
          </div>
        </div>

        <div class="card report-card report-chart">
          <div class="flex items-center justify-between gap-2">
            <h3 class="t-md c-1" style="margin:0;">정답률 · 모의고사 추이</h3>
            ${hist.length ? `
              <button type="button" data-action="toggle-chart-expand" class="btn btn-outline btn-xs notes-toggle-btn ${chartExpanded ? 'expanded' : ''}">
                <span>${chartExpanded ? '접기' : '상세 보기'}</span>${Icons.chevDown(13)}
              </button>
            ` : ''}
          </div>
          <div class="report-chart-body">${trendSvg}</div>
          ${chartHistoryHtml}
        </div>

        <div class="card report-card report-notes">
          <div class="flex items-center justify-between flex-wrap gap-3">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="t-md c-1" style="margin:0;">단어 관리 · 오답노트</h3>
              <span id="notes-summary-counts" class="t-xs fw-600 c-3 tnum">취약 ${counts.weak} · 별표 ${counts.bookmark} · 메모 ${counts.memo}</span>
            </div>
            <div class="flex items-center gap-2 flex-wrap">
              <span id="bookmark-quiz-slot">
                ${counts.bookmark ? `<button type="button" data-action="launch-bookmark-quiz" class="btn btn-amber-soft btn-xs">${Icons.star(true, 13)}<span>별표 퀴즈 (${counts.bookmark})</span></button>` : ''}
              </span>
              <button type="button" data-action="open-word-add" class="btn btn-outline btn-xs">${Icons.plus(13)}<span>단어 추가</span></button>
              <button type="button" data-action="toggle-notes-collapse" class="btn btn-outline btn-sm notes-toggle-btn ${State.notesCollapsed ? '' : 'expanded'}" aria-expanded="${State.notesCollapsed ? 'false' : 'true'}">
                <span>${State.notesCollapsed ? '펼치기' : '접기'}</span>${Icons.chevDown(14)}
              </button>
            </div>
          </div>

          ${State.notesCollapsed ? '' : `
            <div class="notes-controls-row">
              <div class="notes-seg-wrap">
                <div class="segmented segmented-4">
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
                <input id="growth-search" type="text" class="input input-compact notes-search-input" placeholder="영단어 · 뜻 · 메모 검색..." value="${esc(State.growthSearch)}" />
              </div>
            </div>
            <div id="growth-notes-list">${renderGrowthNotesListHtml(book)}</div>
          `}
        </div>
      </div>
    `;
  };

  /* =========================================================================
     SHARED WORD BANK RENDERER (Used in both Sentence Training & Mock Exam)
     ========================================================================= */
  const renderWordBankHtml = (bank, answered, isOk, actionPrefix) => {
    if (!bank) return '';
    const byId = new Map(bank.pool.map(p => [p.id, p]));
    const selectedChips = bank.selectedIds.map(id => byId.get(id)).filter(Boolean);
    const zoneCls = answered ? (isOk ? 'ok' : 'no') : (selectedChips.length ? 'filled' : '');

    return `
      <div class="flex-col gap-3">
        <div class="flex items-center justify-between gap-2">
          <span class="t-xs fw-700 c-2">어절 조각을 순서대로 눌러 문장을 완성하세요</span>
          <div class="flex items-center gap-2">
            <span class="badge badge-muted">${esc(bank.difficultyLabel)}</span>
            ${!answered && selectedChips.length ? `<button type="button" data-action="clear-${actionPrefix}-bank" class="btn btn-outline btn-xs">초기화</button>` : ''}
          </div>
        </div>
        <div class="wb-answer-zone ${zoneCls}">
          ${selectedChips.length
            ? selectedChips.map(ch => `
                <button type="button" data-action="remove-${actionPrefix}-bank" data-chip-id="${esc(ch.id)}" class="wb-chip in-answer" ${answered ? 'disabled' : ''}>${esc(ch.text)}</button>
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
     VIEW 3: FOCUS LEARNING MODE (BROWSE / DAY QUIZ / MOCK / SENTENCE / MATCH)
     ========================================================================= */
  const getMatchRightLabelMap = (items) => {
    const meaningFreq = {};
    items.forEach(w => {
      const m = String(w.meaning || '').trim();
      meaningFreq[m] = (meaningFreq[m] || 0) + 1;
    });
    const map = new Map();
    items.forEach(w => {
      const m = String(w.meaning || '').trim();
      map.set(w.id, meaningFreq[m] > 1 ? `${m} (${(w.word || '')[0] || ''}…)` : m);
    });
    return map;
  };

  const renderFocusView = () => {
    const book = getBook();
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
      label = `단어 짝맞추기 · 라운드 ${f.matchRound + 1}/${f.matchMaxRounds}`;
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

      body = w ? `
        <div class="card scan-card-wrap flex-col items-center text-center gap-4" style="padding:36px 24px;">
          <button type="button" data-action="toggle-bookmark" data-word-id="${esc(w.id)}" data-star-size="18" class="card-corner-btn ${isStar ? 'active-star' : ''}" aria-label="별표 북마크" aria-pressed="${isStar ? 'true' : 'false'}">${Icons.star(isStar, 18)}</button>
          <span class="badge badge-brand">${esc(w.day)}</span>
          <div class="t-hero c-1">${esc(w.word)}</div>
          <button data-action="speak-text" data-text="${esc(w.word)}" data-rate="${rate}" class="pill-btn">${Icons.speaker(15)}<span>발음 듣기</span></button>
          ${f.scanRevealed ? `
            <div class="w-full flex-col gap-3 mt-2" style="padding-top:20px; border-top:1px solid var(--border);">
              <div class="t-lg c-1">${esc(w.meaning)}</div>
              ${w.example ? `<div class="card-soft" style="text-align:left;"><div class="t-sm fw-600 c-1">${esc(w.example)}</div>${w.translation ? `<div class="t-xs c-3 mt-1">${esc(w.translation)}</div>` : ''}</div>` : ''}
            </div>
          ` : `
            <button data-action="scan-reveal" class="btn btn-outline w-full mt-2" style="border-style:dashed;">뜻 보기 (Space)</button>
          `}
          <div class="card-soft w-full flex items-center gap-2 mt-2" style="padding:8px 12px;">
            ${Icons.pencil(15)}
            <input type="text" class="input input-scan-memo" data-action="edit-memo" data-word-id="${esc(w.id)}" placeholder="나만의 1줄 암기 메모..." value="${esc(book.memos[w.id] || '')}" />
          </div>
          <div class="flex gap-3 w-full mt-2">
            <button type="button" data-action="scan-undo" class="btn btn-outline btn-lg" ${canUndo ? '' : 'disabled'}>${Icons.undo(16)}<span>되돌리기</span></button>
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
        const labels = {
          meaning: '뜻 고르기',
          lc: 'LC 듣기',
          blank: '문장 빈칸',
          typing_en: '스펠링 직접 입력',
          typing_ko: '뜻 직접 입력',
          sentence_bank: '문장 훈련 (어절 조립)',
          sentence_lc_bank: '문장 듣기 (어절 조립)'
        };
        const hasBlank = hasQuizBlankCandidates(f);

        let promptHtml = '';
        let optionsHtml = '';

        if (type === 'meaning') {
          promptHtml = `
            <div class="text-center flex-col items-center gap-3">
              <div class="t-hero c-1">${esc(w.word)}</div>
              <button data-action="speak-text" data-text="${esc(w.word)}" data-rate="${rate}" class="pill-btn">${Icons.speaker(15)}<span>발음 듣기</span></button>
            </div>
          `;
        } else if (type === 'lc') {
          promptHtml = `
            <div class="text-center flex-col items-center gap-3">
              <button data-action="speak-text" data-text="${esc(w.word)}" data-rate="${rate}" class="btn btn-brand-soft" style="height:64px; padding:0 28px; border-radius:16px; font-size:16px;">${Icons.speaker(20)}<span>발음 다시 듣기${r >= 3 ? ' (1.2x)' : ''}</span></button>
              <p class="t-xs c-3" style="margin:0;">들리는 영단어의 알맞은 뜻을 고르세요</p>
            </div>
          `;
        } else if (type === 'blank') {
          promptHtml = `
            <div class="card-soft text-center" style="padding:20px;">
              <p style="font-size:18px; font-weight:700; color:var(--text-1); margin:0; line-height:1.6;">${esc(item.blankSentence || '').replace('______', `<span style="display:inline-block; min-width:84px; padding:0 6px; border-bottom:2.5px solid var(--brand); color:var(--brand); margin:0 4px; vertical-align:baseline;">${f.qAnswered ? esc(w.word) : '&nbsp;'}</span>`)}</p>
              ${w.translation ? `<p class="t-sm c-3 mt-2" style="margin:8px 0 0;">${esc(w.translation)}</p>` : ''}
            </div>
          `;
        } else if (type === 'typing_en') {
          promptHtml = `
            <div class="text-center flex-col items-center gap-2">
              <div class="t-lg c-1" style="font-size:24px;">${esc(w.meaning)}</div>
              <span class="badge badge-brand">힌트: ${esc(formatTypingHint(w.word, r >= 3))}</span>
            </div>
          `;
        } else if (type === 'typing_ko') {
          promptHtml = `
            <div class="text-center flex-col items-center gap-3">
              <div class="t-hero c-1">${esc(w.word)}</div>
              <button data-action="speak-text" data-text="${esc(w.word)}" data-rate="${rate}" class="pill-btn">${Icons.speaker(15)}<span>발음 듣기</span></button>
              <p class="t-xs c-3" style="margin:0;">알맞은 한국어 뜻을 직접 입력하세요</p>
            </div>
          `;
        } else if (type === 'sentence_bank') {
          promptHtml = `
            <div class="card-soft" style="padding:18px;">
              <p style="font-size:17px; font-weight:700; color:var(--text-1); margin:0; line-height:1.55;">${esc(w.example)}</p>
              <button data-action="speak-text" data-text="${esc(w.example)}" data-rate="${rate}" class="pill-btn mt-3" style="background:var(--surface);">${Icons.speaker(15)}<span>문장 듣기</span></button>
            </div>
          `;
        } else if (type === 'sentence_lc_bank') {
          promptHtml = `
            <div class="card-soft text-center flex-col items-center gap-3" style="padding:20px;">
              <button data-action="speak-text" data-text="${esc(w.example)}" data-rate="${rate}" class="btn btn-brand-soft" style="height:60px; padding:0 26px; border-radius:16px; font-size:15.5px;">${Icons.speaker(20)}<span>문장 다시 듣기${r >= 3 ? ' (1.2x)' : ''}</span></button>
              ${f.qAnswered
                ? `<p class="t-sm fw-700 c-1" style="margin:0;">${esc(w.example)}</p>`
                : `<p class="t-xs c-3" style="margin:0;">문장을 보지 않고 들은 뒤 아래 어절 조각으로 해석을 조립하세요</p>`}
            </div>
          `;
        }

        if (type === 'typing_en' || type === 'typing_ko') {
          optionsHtml = `
            <form id="quiz-typing-form" class="flex-col gap-3">
              <input id="quiz-typing-input" type="text" class="input" style="font-size:17px; font-weight:700; text-align:center; padding:14px;" placeholder="${type === 'typing_ko' ? '한국어 뜻 입력...' : '영단어 스펠링 입력...'}" value="${esc(f.qTypedValue)}" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" ${f.qAnswered ? 'disabled' : ''} />
              ${!f.qAnswered ? `<button type="submit" class="btn btn-primary btn-lg w-full">정답 확인</button>` : ''}
            </form>
          `;
        } else if (type === 'sentence_bank' || type === 'sentence_lc_bank') {
          optionsHtml = renderWordBankHtml(item.bank, f.qAnswered, !!f.qFeedback?.ok, 'quiz');
        } else {
          const showBlankMeanings = type === 'blank' && f.qAnswered;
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
                    <span class="opt-label">${esc(c.label)}</span>
                    ${showBlankMeanings && c.meaning ? `<span class="opt-meaning">${esc(c.meaning)}</span>` : ''}
                  </button>
                `;
              }).join('')}
            </div>
          `;
        }

        body = `
          <div class="flex-col gap-4">
            ${f.mode !== 'mock' ? `
              <div class="choice-group justify-center">
                ${[['auto', '회독 맞춤'], ['blank', '문장 빈칸'], ['lc', 'LC 듣기'], ['typing', '직접 입력']].map(([k, lbl]) => {
                  const isBlankDisabled = k === 'blank' && !hasBlank;
                  return `<button data-action="set-quiz-mode" data-mode="${k}" class="choice-pill ${f.quizMode === k ? 'active' : ''}" ${isBlankDisabled ? 'disabled title="예문이 등록된 단어가 없습니다"' : ''}>${lbl}</button>`;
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
                </div>
                <span class="t-xs fw-700 c-3 tnum">${f.qIdx + 1} / ${curSet.items.length}</span>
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
            <span class="badge badge-brand">실전 문장 ${f.s3Idx + 1} / ${f.s3Items.length}</span>
            <span class="t-xs fw-600 c-3">핵심 단어: <strong class="c-1">${esc(cur.targetWord)}</strong></span>
          </div>
          <div class="card-soft">
            <p style="font-size:17px; font-weight:700; color:var(--text-1); margin:0; line-height:1.55;">${esc(cur.sentence)}</p>
            <button data-action="speak-text" data-text="${esc(cur.sentence)}" data-rate="${rate}" class="pill-btn mt-3" style="background:var(--surface);">${Icons.speaker(15)}<span>문장 듣기</span></button>
          </div>
          ${renderWordBankHtml(bank, f.s3Answered, f.s3Ok, 's3')}
          ${!f.s3Answered ? `
            <button data-action="open-s3-complete" class="btn btn-outline btn-sm w-full">학습 완료 처리</button>
          ` : `
            <div class="flex-col gap-3">
              <div class="card-soft" style="background:${f.s3Ok ? 'var(--success-soft)' : 'var(--danger-soft)'}; border-color:${f.s3Ok ? 'var(--success-border)' : 'var(--danger-border)'};">
                <div class="flex items-center justify-between gap-2 mb-1">
                  <span class="t-sm fw-800" style="color:${f.s3Ok ? 'var(--success)' : 'var(--danger)'};">${f.s3Ok ? '정확하게 조립했습니다!' : '아쉽습니다 · 모범 해석을 확인하세요'}</span>
                  <span class="badge ${f.s3Ok ? 'badge-mint' : 'badge-rose'}">${esc(cur.targetWord)} · ${esc(cur.targetMeaning)}</span>
                </div>
                <p class="t-base fw-700 c-1" style="margin:4px 0 0;">${esc(bank.answerText)}</p>
              </div>
              <button data-action="s3-next" class="btn ${f.s3Ok ? 'btn-mint' : 'btn-primary'} btn-lg w-full">${f.s3Idx + 1 < f.s3Items.length ? '다음 문장' : '문장 훈련 완료'}</button>
            </div>
          `}
        </div>
      ` : '';
    } else if (f.step === 'match') {
      const rightLabelMap = getMatchRightLabelMap(f.matchRight);
      body = `
        <div class="card match-card flex-col gap-4">
          ${timerVis ? `
            <div class="timer-bar-track" style="margin-bottom:2px;">
              <div id="match-timer-bar-fill" class="timer-bar-fill ${timerVis.urgent ? 'timer-urgent' : ''}" style="width:${timerVis.barPct}%; background-color:${timerVis.color};"></div>
            </div>
          ` : ''}
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="badge badge-brand">라운드 ${f.matchRound + 1} / ${f.matchMaxRounds}</span>
              <span class="t-xs fw-700 c-3 tnum">${f.matchCompletedPairs} / ${f.matchTotalPairs}쌍</span>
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
                return `<button data-action="match-tap" data-side="left" data-word-id="${esc(w.id)}" class="match-tile ${cls}">${esc(w.word)}</button>`;
              }).join('')}
            </div>
            <div class="match-col">
              ${f.matchRight.map(w => {
                const cls = f.matchMatchedIds.includes(w.id)
                  ? 'matched'
                  : f.matchShakeIds.includes('R_' + w.id)
                    ? 'shake'
                    : f.matchSelRight === w.id ? 'selected' : '';
                return `<button data-action="match-tap" data-side="right" data-word-id="${esc(w.id)}" class="match-tile ${cls}">${esc(rightLabelMap.get(w.id) || w.meaning)}</button>`;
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
          ${isMatchTimeout ? Icons.timeoutBadge(52) : Icons.trophy(52)}
          <div>
            ${badgeHtml}
            <h2 class="t-lg c-1 mt-2" style="margin:8px 0 0;">${esc(titleText)}</h2>
            ${isMatchTimeout ? `<p class="t-sm c-2 mt-1" style="margin:4px 0 0;">시간 내 못 맞춘 단어들은 취약 오답에 자동 등록되었습니다.</p>` : ''}
          </div>
          <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:12px; width:100%;">
            <div class="card-soft">
              <div class="t-xs c-3">소요 시간</div>
              <div class="t-lg c-1 tnum mt-1">${Math.floor(sec / 60)}분 ${sec % 60}초</div>
            </div>
            <div class="card-soft">
              <div class="t-xs c-3">${isMatch ? '완료 쌍 / 콤보' : '정답률'}</div>
              <div class="t-lg tnum mt-1" style="color:${isMatchTimeout ? 'var(--danger)' : 'var(--brand)'};">${isMatch ? `${f.matchCompletedPairs}/${f.matchTotalPairs} · ${f.matchMaxCombo}C` : accDisplay}</div>
            </div>
            <div class="card-soft">
              <div class="t-xs c-3">${isMatch ? '오답 / 미완료' : '취약 복구'}</div>
              <div class="t-lg tnum mt-1" style="color:${isMatch ? 'var(--danger)' : 'var(--success)'};">${isMatch ? `${f.matchMistakes} / ${Math.max(0, f.matchTotalPairs - f.matchCompletedPairs)}` : `${f.graduatedCount}개`}</div>
            </div>
          </div>
          ${f.wrongItems.length ? `
            <div class="w-full" style="text-align:left;">
              <div class="t-sm fw-700 c-2 mb-2">${isMatchTimeout ? '실수 및 시간 초과 취약 단어' : '이번에 틀린 단어'} (${f.wrongItems.length}개)</div>
              <div class="flex-col gap-2" style="max-height:220px; overflow-y:auto;">
                ${f.wrongItems.map(w => `<div class="card-soft flex justify-between items-center gap-2" style="padding:10px 14px;"><strong class="t-base c-1">${esc(w.word)}</strong><span class="t-sm c-2">${esc(w.meaning)}</span></div>`).join('')}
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

      fbHtml = `
        <div class="feedback-sheet ${fb.ok ? 'ok' : 'no'}">
          <div class="feedback-sheet-inner">
            <div class="feedback-sheet-body">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center gap-3" style="min-width:0;">
                  ${fb.ok ? Icons.fbOk(28) : (fb.isTimeout ? Icons.fbTime(28) : Icons.fbNo(28))}
                  <div style="min-width:0;">
                    <div class="flex items-center gap-2 flex-wrap">
                      <h3 class="fb-title" style="color:${fb.ok ? 'var(--success)' : 'var(--danger)'};">${fb.ok ? (fb.overridden ? '정답으로 인정됨' : (fb.graduated ? '정답! 취약에서 복구' : '정답입니다!')) : (fb.isTimeout ? '시간 초과' : '아쉽습니다')}</h3>
                      ${nextStMeta ? `<span class="badge badge-muted" style="font-size:11px;">${esc(nextStMeta.label)}</span>` : ''}
                    </div>
                    <p class="t-base fw-700 c-1" style="margin:2px 0 0;">${esc(w.word)} <span class="c-2 fw-600">· ${esc(w.meaning)}</span></p>
                  </div>
                </div>
                <div class="flex items-center gap-2" style="flex-shrink:0;">
                  <button type="button" data-action="toggle-bookmark" data-word-id="${esc(w.id)}" data-star-size="16" class="word-icon-btn ${isStar ? 'active-star' : ''}" style="width:34px; height:34px;" aria-label="별표 북마크" aria-pressed="${isStar ? 'true' : 'false'}">${Icons.star(isStar, 16)}</button>
                  <button data-action="speak-text" data-text="${esc(w.word)}" data-rate="${rate}" class="pill-btn" style="background:var(--surface);">${Icons.speaker(15)}<span>듣기</span></button>
                </div>
              </div>
              ${fb.canOverride ? `
                <div class="flex items-center justify-between gap-2 card-soft" style="background:var(--surface); padding:9px 12px;">
                  <span class="t-xs c-2">동의어 표현이 맞는 뜻이라면 직접 정답 처리할 수 있습니다.</span>
                  <button type="button" data-action="override-typing-ok" class="btn btn-mint btn-xs">내 답 정답 인정</button>
                </div>
              ` : ''}
              ${w.example ? `<div class="t-sm c-2">${esc(w.example)}${w.translation ? ` <span class="c-3">(${esc(w.translation)})</span>` : ''}</div>` : ''}
              <input type="text" class="input fb-memo-input" data-action="edit-memo" data-word-id="${esc(w.id)}" placeholder="이 단어에 1줄 메모 남기기..." value="${esc(book.memos[w.id] || '')}" />
            </div>
            <div class="feedback-sheet-footer">
              <button data-action="quiz-next" class="btn ${fb.ok ? 'btn-mint' : 'btn-rose'} w-full fb-next-btn">${f.qAutoAdvancing ? '자동으로 다음 문제 이동 중... (바로 넘어가기)' : '다음 문제'}</button>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="focus-container ${fbHtml ? 'has-feedback' : ''}">
        <div class="flex items-center gap-3 mb-5">
          <button data-action="exit-focus" class="pill-btn" style="width:38px; height:38px; padding:0; justify-content:center;" aria-label="나가기">${Icons.close(16)}</button>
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
              <span id="radial-timer-text" class="radial-timer-text" style="color:${timerVis.urgent ? '#DC2626' : 'var(--text-1)'};">${timerVis.sec}s</span>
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
