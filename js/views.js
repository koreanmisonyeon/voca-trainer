(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG, Icons, Utils, State, Domain, Storage, Gemini } = App;
  const { esc, localDateKey, makeBlank, formatTypingHint, getTimerVisual, getAccentShort, getPurposeProfile } = Utils;
  const { getBook, getSelectedDay, getDayStatus, getBookWordCounts, filterBookWords, getDueReviewDays, getBackupStatus } = Domain;

  /* =========================================================================
     SHARED HEADER, MAC-STYLE BRAND MENU, ACCENT SELECTOR & MOBILE MENU
     ========================================================================= */
  const renderStoragePill = () => {
    const st = getBackupStatus(Storage.fileHandle);
    const icon = (CFG.FS_OK && Storage.fileHandle) ? Icons.folder(15) : Icons.cloud(15);
    return `<button data-action="open-modal" data-modal="storage" class="pill-btn ${st.pillClass}" title="${esc(st.detail)}"><span class="status-dot ${st.dotClass}"></span><span>${esc(st.pillLabel)}</span>${icon}</button>`;
  };

  const renderAccentPillsHtml = (curAccent) => CFG.TTS_ACCENTS.map(a => `
    <button type="button" data-action="set-tts-accent" data-accent="${esc(a.id)}" class="accent-pill ${curAccent === a.id ? 'active' : ''}">${esc(a.label)}</button>
  `).join('');

  const getAccentRecommendHint = (purpose) => {
    if (purpose === '토익') return '토익 LC 실전 추천: 랜덤 (미국·영국·호주)';
    if (purpose === '토플/아이엘츠') return 'IELTS·TOEFL 추천: 영국·호주·랜덤';
    return '';
  };

  /** macOS Apple-menu inspired brand popover on the Library home screen */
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
        ? '뜻 + 발음 + 문장 빈칸 + 문장 해석까지 꼼꼼하게 체화합니다.'
        : r === 2
          ? '20초 타이머와 헷갈리는 선지·빈칸 비중 강화로 실전 속도를 높입니다.'
          : '15초 타이머·직접 입력 능동 회상과 1.2배속 LC 듣기로 완성합니다.';
      const accentHint = getAccentRecommendHint(book.purpose);
      menuBody = `
        <div class="mmenu-round-box">
          <div class="flex items-center justify-between gap-2">
            <span class="t-xs fw-700 c-2">회독 모드</span>
            <span class="badge badge-brand">${r >= 3 ? '3회독+' : r + '회독'}</span>
          </div>
          <div class="mmenu-round-pills">
            <button type="button" data-action="set-round" data-round="1" class="mmenu-round-pill ${r === 1 ? 'active' : ''}">1회독</button>
            <button type="button" data-action="set-round" data-round="2" class="mmenu-round-pill ${r === 2 ? 'active' : ''}">2회독</button>
            <button type="button" data-action="set-round" data-round="3" class="mmenu-round-pill ${r >= 3 ? 'active' : ''}">3회독+</button>
          </div>
          <p class="t-xs c-3" style="margin:0; line-height:1.45;">${roundDesc}</p>
        </div>
        <div class="mmenu-round-box">
          <div class="flex items-center justify-between gap-2">
            <span class="t-xs fw-700 c-2 flex items-center gap-1">${Icons.globe(13)}<span>발음 악센트 (LC)</span></span>
            <span class="badge badge-muted">${esc(getAccentShort(curAccent))}</span>
          </div>
          <div class="accent-pills">${renderAccentPillsHtml(curAccent)}</div>
          ${accentHint ? `<p class="accent-rec-hint">${esc(accentHint)}</p>` : ''}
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
        <button type="button" data-action="toggle-mobile-menu" class="mobile-menu-trigger ${State.mobileMenuOpen ? 'active' : ''}" aria-label="메뉴 열기" aria-expanded="${State.mobileMenuOpen ? 'true' : 'false'}">
          ${Icons.more(18)}
          ${bk.urgent ? `<span class="mobile-menu-dot" aria-hidden="true"></span>` : ''}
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
    const reconnect = (CFG.FS_OK && !Storage.fileHandle && Storage.savedHandle) ? `
      <div class="card mb-5" style="background:var(--brand-soft); border-color:var(--brand-border);">
        <div class="flex items-center justify-between gap-3 flex-wrap">
          <div class="flex items-center gap-3">
            ${Icons.folder(22)}
            <div>
              <p class="t-base fw-700" style="color:var(--brand-hover); margin:0;">이전 저장 파일이 있습니다</p>
              <p class="t-sm c-2" style="margin:2px 0 0;">${esc(Storage.savedHandle.name)}</p>
            </div>
          </div>
          <button data-action="fs-reconnect" class="btn btn-primary btn-sm">이전 파일 다시 연결</button>
        </div>
      </div>
    ` : '';

    const cards = State.store.books.map(b => {
      const r = b.currentRound || 1;
      const rKey = `r${r}`;
      const done = b.dayOrder.filter(d => b.dayProgress[d]?.[rKey]?.status === 'done').length;
      const pct = b.dayOrder.length ? Math.round((done / b.dayOrder.length) * 100) : 0;
      const menuOpen = State.deckMenuId === b.id;

      return `
        <div class="deck-card" data-action="open-book" data-book-id="${esc(b.id)}">
          <div class="deck-card-top">
            <div class="deck-icon-box">${Icons.purpose(b.purpose, 24)}</div>
            <div style="flex:1; min-width:0;">
              <div class="deck-card-title truncate">${esc(b.name)}</div>
              <div class="deck-card-meta">
                <span class="badge badge-brand">${esc(b.purpose || '기타')}</span>
                <span class="t-xs fw-600 c-3">${r >= 3 ? '3회독+' : r + '회독'}</span>
              </div>
            </div>
            <button data-action="toggle-deck-menu" data-book-id="${esc(b.id)}" class="pill-btn deck-card-more" aria-label="단어장 메뉴">${Icons.more(15)}</button>
          </div>
          ${menuOpen ? `
            <div class="deck-menu-popover">
              <button data-action="open-rename-book" data-book-id="${esc(b.id)}" class="deck-menu-item">이름 · 태그 변경</button>
              <button data-action="export-book-csv" data-book-id="${esc(b.id)}" class="deck-menu-item">CSV 내보내기</button>
              <button data-action="open-reset-book" data-book-id="${esc(b.id)}" class="deck-menu-item">진도 초기화</button>
              <button data-action="open-delete-book" data-book-id="${esc(b.id)}" class="deck-menu-item danger">단어장 삭제</button>
            </div>
          ` : ''}
          <div class="deck-card-bottom">
            <div class="deck-card-progress-row tnum">
              <span>${done} / ${b.dayOrder.length} DAY · ${b.words.length}단어</span>
              <span class="fw-700" style="color:var(--brand);">${pct}%</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <header class="top-header">
        <div class="header-inner">
          <div class="brand-popover-anchor">
            <button type="button" data-action="toggle-brand-menu" class="brand-btn ${State.brandMenuOpen ? 'active' : ''}" aria-haspopup="menu" aria-expanded="${State.brandMenuOpen ? 'true' : 'false'}" title="버전 및 패치노트 보기">
              ${Icons.logo(36)}<span>보카 트레이너</span>
            </button>
            ${renderBrandPopover()}
          </div>
          <div class="header-actions-desktop">
            ${renderStoragePill()}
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
    const accentHint = getAccentRecommendHint(book.purpose);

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
                  <div class="t-xs fw-700 c-3" style="padding:2px 6px 4px;">회독 모드 선택</div>
                  <button type="button" data-action="set-round" data-round="1" class="round-opt ${r === 1 ? 'active' : ''}">
                    <div class="round-opt-head">
                      <span class="round-opt-title">1회독 · 정밀 이해</span>
                      <span class="badge badge-brand">시간 무제한</span>
                    </div>
                    <p class="round-opt-desc">뜻 + 발음 + 문장 빈칸 + 문장 해석까지 꼼꼼하게 체화합니다.</p>
                  </button>
                  <button type="button" data-action="set-round" data-round="2" class="round-opt ${r === 2 ? 'active' : ''}">
                    <div class="round-opt-head">
                      <span class="round-opt-title">2회독 · 실전 속도</span>
                      <span class="badge badge-amber">20초 타이머</span>
                    </div>
                    <p class="round-opt-desc">헷갈리는 선지와 실전 빈칸 비중 강화, 오답을 최우선 출제합니다.</p>
                  </button>
                  <button type="button" data-action="set-round" data-round="3" class="round-opt ${r >= 3 ? 'active' : ''}">
                    <div class="round-opt-head">
                      <span class="round-opt-title">3회독+ · 출력 완성</span>
                      <span class="badge badge-rose">15초 · 1.2x</span>
                    </div>
                    <p class="round-opt-desc">직접 입력 능동 회상과 1.2배속 LC 듣기로 고득점을 완성합니다.</p>
                  </button>
                  <div class="round-accent-section">
                    <div class="flex items-center justify-between gap-2">
                      <span class="t-xs fw-700 c-2 flex items-center gap-1">${Icons.globe(13)}<span>발음 악센트 (LC 대비)</span></span>
                      <span class="badge badge-muted">${esc(getAccentShort(curAccent))}</span>
                    </div>
                    <div class="accent-pills">${renderAccentPillsHtml(curAccent)}</div>
                    ${accentHint ? `<p class="accent-rec-hint">${esc(accentHint)}</p>` : ''}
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
    const roundLabel = r === 1 ? '1회독 정밀 이해' : r === 2 ? '2회독 실전 속도' : '3회독+ 출력 완성';
    const profile = getPurposeProfile(book.purpose);
    const doneDays = book.dayOrder.filter(d => book.dayProgress[d]?.[rKey]?.status === 'done').length;
    const pct = book.dayOrder.length ? Math.round((doneDays / book.dayOrder.length) * 100) : 0;
    const recDay = book.dayOrder.find(d => book.dayProgress[d]?.[rKey]?.status !== 'done') || book.dayOrder[0] || 'DAY 1';
    const recWordsCount = book.words.filter(w => w.day === recDay).length;

    const selDay = getSelectedDay(book);
    const selWords = book.words.filter(w => w.day === selDay);
    const selWrong = selWords.filter(w => book.wordStats[w.id]?.status === 'weak').length;
    const selStatus = getDayStatus(book, selDay);
    const counts = getBookWordCounts(book);

    const dueDays = getDueReviewDays(book);
    const dueDaySet = new Set(dueDays.map(d => d.day));

    const dueBannerHtml = dueDays.length ? `
      <div class="card review-due-card flex-col gap-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2">
            ${Icons.clock(18)}
            <span class="t-base fw-700 c-1">에빙하우스 복습 추천</span>
          </div>
          <span class="badge badge-amber tnum">복습 권장 ${dueDays.length}개 DAY</span>
        </div>
        <p class="t-sm c-2" style="margin:0;">망각 주기가 도래한 DAY입니다. 실전 퀴즈 80% 이상 통과 시 다음 복습 주기로 진급합니다.</p>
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

    const dayTiles = book.dayOrder.map(day => {
      const st = getDayStatus(book, day);
      const isSel = day === selDay;
      const isDue = dueDaySet.has(day);
      return `
        <button type="button" data-action="select-day" data-day="${esc(day)}" class="day-tile ${st.code} ${isSel ? 'selected' : ''}" ${isDue ? 'title="복습 권장 시기"' : ''}>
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
              <p class="t-sm c-2" style="margin:4px 0 0;">${recWordsCount}단어 · 단어 스캔 → 실전 퀴즈 → 문장 훈련</p>
            </div>
            <div>
              <div class="flex items-center justify-between t-sm mb-2 tnum">
                <span class="fw-600 c-1">${r}회독 전체 진도 ${doneDays}/${book.dayOrder.length} DAY</span>
                <span class="fw-700" style="color:var(--brand);">${pct}%</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            </div>
            <div class="flex items-center gap-3 flex-wrap">
              <button type="button" data-action="launch-step" data-step="scan" data-day="${esc(recDay)}" class="btn btn-primary btn-lg flex-1">
                ${esc(recDay)} 학습 시작
              </button>
              <button type="button" data-action="launch-wrong-quiz" class="btn btn-lg ${counts.weak > 0 ? 'btn-rose-soft' : 'btn-outline'}" ${counts.weak === 0 ? 'disabled' : ''}>
                누적 오답 ${counts.weak}개 복습
              </button>
            </div>
          </div>

          <div class="card">
            <div class="flex items-center justify-between flex-wrap gap-2 mb-4">
              <h2 class="t-md c-1" style="margin:0;">DAY 선택</h2>
              <div class="flex items-center gap-3 t-xs c-3">
                <span>미학습</span>
                <span style="color:var(--brand); font-weight:700;">진행 중</span>
                <span style="color:var(--success); font-weight:700;">1차 완료</span>
                <span style="color:var(--amber); font-weight:700;">완전 정복</span>
              </div>
            </div>
            <div class="day-grid">${dayTiles}</div>
          </div>
        </div>

        <aside class="flex-col gap-6">
          <div class="card flex-col gap-3">
            <div>
              <div class="flex items-center justify-between gap-2">
                <span class="t-xs fw-600 c-3">선택한 DAY 바로가기</span>
                <button type="button" data-action="open-word-add" data-day="${esc(selDay)}" class="btn btn-outline btn-xs">${Icons.plus(13)}<span>단어 추가</span></button>
              </div>
              <div class="flex items-center gap-2 mt-1 flex-wrap">
                <h3 class="t-lg c-1" style="font-size:20px; margin:0;">${esc(selDay)}</h3>
                <span class="badge badge-brand">${r >= 3 ? '3회독+' : r + '회독'}</span>
                <span class="badge ${selStatus.badge}">${selStatus.label}</span>
              </div>
              <p class="t-sm c-2 tnum" style="margin:4px 0 0;">${selWords.length}단어 · 오답 ${selWrong}개</p>
            </div>

            <div class="flex-col gap-2 mt-1">
              <button type="button" data-action="launch-step" data-step="scan" data-day="${esc(selDay)}" class="quick-action-btn">
                <span class="quick-action-icon">${Icons.book(17)}</span>
                <div class="flex-1" style="min-width:0;">
                  <div class="t-base fw-600 c-1">단어 스캔</div>
                  <div class="t-xs c-3">표제어·발음·1줄 메모 빠르게 익히기</div>
                </div>
                <span class="c-3">${Icons.chevRight(15)}</span>
              </button>
              <button type="button" data-action="launch-step" data-step="quiz" data-day="${esc(selDay)}" class="quick-action-btn">
                <span class="quick-action-icon">${Icons.target(17)}</span>
                <div class="flex-1" style="min-width:0;">
                  <div class="t-base fw-600 c-1">실전 퀴즈</div>
                  <div class="t-xs c-3">${esc(profile.tag)} · ${selWords.length}단어</div>
                </div>
                <span class="c-3">${Icons.chevRight(15)}</span>
              </button>
              <button type="button" data-action="launch-step" data-step="sentence" data-day="${esc(selDay)}" class="quick-action-btn">
                <span class="quick-action-icon">${Icons.sentence(17)}</span>
                <div class="flex-1" style="min-width:0;">
                  <div class="t-base fw-600 c-1">문장 훈련</div>
                  <div class="t-xs c-3">${esc(selDay)} 단어로 실전 문장 해석</div>
                </div>
                <span class="c-3">${Icons.chevRight(15)}</span>
              </button>
            </div>

            <button type="button" data-action="launch-step" data-step="scan" data-day="${esc(selDay)}" class="btn btn-primary w-full mt-2">
              ${esc(selDay)} 학습 시작하기
            </button>
          </div>

          <div class="card flex-col gap-3">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">${Icons.puzzle(20)}<h3 class="t-md c-1" style="margin:0;">단어 짝맞추기</h3></div>
              <span class="badge badge-amber">60초 · 15쌍</span>
            </div>
            <p class="t-sm c-2" style="margin:0;">제한 시간 60초 안에 영단어와 뜻을 빠르게 연결하세요. 실수하거나 시간 내 못 맞춘 단어는 오답노트에 자동 기록됩니다.</p>
            <button type="button" data-action="launch-match" data-scope="recent" class="btn btn-brand-soft w-full">바로 짝맞추기 시작</button>
          </div>
        </aside>
      </div>
    `;
  };

  const renderPracticeTab = (book) => {
    const aiOn = Gemini.isConnected();
    const profile = getPurposeProfile(book.purpose);
    const learnedDays = book.dayOrder.filter(d => Object.keys(book.dayProgress[d] || {}).length > 0);
    const learnedCount = learnedDays.length ? book.words.filter(w => learnedDays.includes(w.day)).length : 0;
    const hasStudied = !!(book.lastStudiedDay || learnedDays.length);
    const recentDay = book.lastStudiedDay || learnedDays[learnedDays.length - 1] || book.dayOrder[0] || 'DAY 1';
    const recentCount = book.words.filter(w => w.day === recentDay).length;
    const counts = getBookWordCounts(book);

    let mockTargetHtml = '';
    if (State.mockScope === 'learned') {
      mockTargetHtml = learnedDays.length
        ? `<div class="match-target-box">${Icons.book(15)}<span>출제 대상: 학습한 <strong>${learnedDays.length}개 DAY</strong> (${learnedCount}단어 중 최대 ${Math.min(State.mockCount, learnedCount)}문항)</span></div>`
        : `<div class="match-target-box">${Icons.info(15)}<span>아직 학습한 DAY가 없습니다. <strong>전체 단어장</strong>을 선택하거나 먼저 DAY를 학습하세요.</span></div>`;
    } else if (State.mockScope === 'wrong') {
      mockTargetHtml = counts.weak
        ? `<div class="match-target-box">${Icons.target(15)}<span>출제 대상: <strong>누적 오답 ${counts.weak}단어</strong> 중 최대 ${Math.min(State.mockCount, counts.weak)}문항</span></div>`
        : `<div class="match-target-box">${Icons.info(15)}<span>현재 누적 오답이 없습니다. 다른 출제 범위를 선택해 주세요.</span></div>`;
    } else if (State.mockScope === 'bookmark') {
      mockTargetHtml = counts.bookmark
        ? `<div class="match-target-box">${Icons.star(true, 15)}<span>출제 대상: <strong>별표 단어 ${counts.bookmark}단어</strong> 중 최대 ${Math.min(State.mockCount, counts.bookmark)}문항</span></div>`
        : `<div class="match-target-box">${Icons.info(15)}<span>별표로 저장된 단어가 없습니다. 단어에 별표를 추가해 보세요.</span></div>`;
    } else {
      mockTargetHtml = `<div class="match-target-box">${Icons.target(15)}<span>출제 대상: 전체 <strong>${counts.total}단어</strong> 중 최대 ${Math.min(State.mockCount, counts.total)}문항</span></div>`;
    }

    let matchTargetHtml = '';
    if (State.matchScope === 'recent') {
      matchTargetHtml = `
        <div class="match-target-box">
          ${Icons.book(15)}
          <span>출제 대상: <strong>${esc(recentDay)}</strong> (${recentCount}단어 · ${hasStudied ? '최근 학습' : '첫 DAY 기준'})</span>
        </div>
      `;
    } else if (State.matchScope === 'wrong') {
      matchTargetHtml = `
        <div class="match-target-box">
          ${Icons.target(15)}
          <span>출제 대상: <strong>누적 오답 ${counts.weak}단어</strong>${counts.weak < 5 ? ' (5단어 미만 시 다른 단어 자동 보충)' : ''}</span>
        </div>
      `;
    } else if (State.matchScope === 'bookmark') {
      matchTargetHtml = `
        <div class="match-target-box">
          ${Icons.star(true, 15)}
          <span>출제 대상: <strong>별표 단어 ${counts.bookmark}단어</strong>${counts.bookmark < 5 ? ' (5단어 미만 시 다른 단어 자동 보충)' : ''}</span>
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
            <span class="badge ${aiOn ? 'badge-brand' : 'badge-muted'}">${esc(profile.tag)}</span>
          </div>
          <p class="t-sm c-2" style="margin:0;">${esc(book.purpose || '기타')} 출제 성향에 맞춰 학습한 단어와 오답을 최우선으로 묶어 15초 타이머 실전 모의고사를 진행합니다.</p>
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
            <button data-action="launch-mock" class="btn btn-primary btn-lg w-full">모의고사 시작하기</button>
          </div>
        </div>

        <div class="card practice-card">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">${Icons.puzzle(22)}<h2 class="t-md c-1" style="margin:0;">단어 짝맞추기</h2></div>
            <span class="badge badge-amber">3라운드 · 60초</span>
          </div>
          <p class="t-sm c-2" style="margin:0;">통합 60초 제한 시간 안에 3라운드(15쌍)를 빠르게 짝지으세요. 실수하거나 시간 내 못 맞춘 단어는 오답에 자동 반영됩니다.</p>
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
      const wc = book.wordStats[w.id]?.wrongCount || 0;
      const isStar = !!book.bookmarks?.[w.id];
      return `
        <div class="card-soft note-word-card flex-col gap-2">
          <div class="note-word-header">
            <div class="note-word-main">
              <button type="button" data-action="speak-text" data-text="${esc(w.word)}" class="pill-btn" style="height:28px; padding:0 8px; flex-shrink:0;" aria-label="발음 듣기">${Icons.speaker(14)}</button>
              <strong class="t-base fw-700 note-word-text" title="${esc(w.word)}">${esc(w.word)}</strong>
              <span class="t-sm c-2 note-word-meaning" title="${esc(w.meaning)}">${esc(w.meaning)}</span>
            </div>
            <div class="flex items-center gap-1" style="flex-shrink:0;">
              ${wc > 0
                ? `<span class="badge badge-rose note-day-label">오답 ${wc}회</span>`
                : `<span class="t-xs c-3 note-day-label" style="margin-right:2px;">${esc(w.day)}</span>`}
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
    const pL = Math.round((counts.learning / total) * 100);
    const pW = Math.round((counts.weak / total) * 100);
    const pU = Math.max(0, 100 - pM - pL - pW);

    const chartExpanded = !!State.chartExpanded;
    const hist = (book.history || []).slice(-10);
    let trendSvg = `<p class="t-sm c-3 text-center" style="margin:0;">실전 퀴즈나 모의고사를 완료하면 추이 그래프가 표시됩니다.</p>`;
    if (hist.length) {
      const w = 520;
      const h = chartExpanded ? 196 : 160;
      const px = 30;
      const pyTop = 24;
      const pyBot = chartExpanded ? 42 : 24;
      const stepX = hist.length > 1 ? (w - px * 2) / (hist.length - 1) : 0;
      const pts = hist.map((it, i) => ({
        x: hist.length > 1 ? px + i * stepX : w / 2,
        y: pyTop + ((100 - Math.max(0, Math.min(100, it.score))) / 100) * (h - pyTop - pyBot),
        score: it.score,
        type: it.type,
        dateShort: formatShortDate(it.date),
        label: it.label || (it.type === 'mock' ? '모의고사' : formatShortDate(it.date))
      }));
      const poly = pts.map(p => `${p.x},${p.y}`).join(' ');
      const area = pts.length > 1 ? `${pts[0].x},${h - pyBot} ${poly} ${pts[pts.length - 1].x},${h - pyBot}` : '';
      const midY = pyTop + (h - pyTop - pyBot) / 2;
      const xLabelsSvg = chartExpanded
        ? pts.map(p => `
            <text x="${p.x}" y="${h - 20}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#475569">${esc(p.label.length > 6 ? p.label.slice(0, 6) : p.label)}</text>
            <text x="${p.x}" y="${h - 6}" text-anchor="middle" font-size="10" font-weight="600" fill="#94A3B8">${esc(p.dateShort)}</text>
          `).join('')
        : '';

      trendSvg = `
        <svg viewBox="0 0 ${w} ${h}" style="width:100%; height:${h}px; display:block;">
          <defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#4F46E5" stop-opacity="0.18"/><stop offset="100%" stop-color="#4F46E5" stop-opacity="0"/></linearGradient></defs>
          <line x1="${px}" y1="${pyTop}" x2="${w - px}" y2="${pyTop}" stroke="#E2E8F0" stroke-dasharray="4" />
          <line x1="${px}" y1="${midY}" x2="${w - px}" y2="${midY}" stroke="#E2E8F0" stroke-dasharray="4" />
          <line x1="${px}" y1="${h - pyBot}" x2="${w - px}" y2="${h - pyBot}" stroke="#E2E8F0" />
          ${area ? `<polygon points="${area}" fill="url(#tg)" />` : ''}
          ${pts.length > 1 ? `<polyline fill="none" stroke="#4F46E5" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${poly}" />` : ''}
          ${pts.map(p => `<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="${p.type === 'mock' ? '#D97706' : '#4F46E5'}" stroke="#FFFFFF" stroke-width="2" /><text x="${p.x}" y="${p.y - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="#475569">${p.score}%</text>`).join('')}
          ${xLabelsSvg}
        </svg>
      `;
    }

    const chartDetailListHtml = (chartExpanded && hist.length) ? `
      <div class="chart-history-list">
        ${hist.slice().reverse().map(it => `
          <div class="chart-history-row tnum">
            <div class="flex items-center gap-2" style="min-width:0;">
              <span class="badge ${it.type === 'mock' ? 'badge-amber' : 'badge-brand'}" style="padding:2px 8px; font-size:11px;">${it.type === 'mock' ? '모의고사' : '학습'}</span>
              <span class="t-sm fw-700 c-1 truncate">${esc(it.label || (it.type === 'mock' ? '전 범위 모의고사' : 'DAY 학습'))}</span>
            </div>
            <div class="flex items-center gap-3" style="flex-shrink:0;">
              <span class="t-xs c-3">${esc(it.date || '')}</span>
              <span class="t-sm fw-800" style="color:${it.score >= 80 ? 'var(--success)' : it.score >= 60 ? 'var(--brand)' : 'var(--danger)'};">${it.score}%</span>
            </div>
          </div>
        `).join('')}
      </div>
    ` : '';

    const weakDays = book.dayOrder.map(day => ({
      day,
      errs: book.words.filter(w => w.day === day).reduce((s, w) => s + (book.wordStats[w.id]?.wrongCount || 0), 0)
    })).filter(x => x.errs > 0).sort((a, b) => b.errs - a.errs).slice(0, 3);

    const collapsed = !!State.notesCollapsed;
    const aiRep = book.lastAiReport;
    const aiRepCollapsed = !!State.aiReportCollapsed;
    const aiExpanded = !!(aiRep && !aiRepCollapsed);

    const hasMatchedFocusWords = !!(aiRep?.focusWords?.length && aiRep.focusWords.some(fw =>
      book.words.some(w => w.word.trim().toLowerCase() === String(fw.word || '').trim().toLowerCase())
    ));

    const aiReportPanelHtml = aiRep ? `
      <div class="ai-report-divider">
        <div class="flex items-center justify-between gap-2">
          <span class="t-xs fw-700 c-2 tnum">최근 AI 진단 · ${esc(aiRep.date || '')}</span>
          <button type="button" data-action="toggle-ai-report" class="pill-btn notes-toggle-btn ${aiRepCollapsed ? '' : 'expanded'}" style="height:30px; padding:0 10px; font-size:12px;" aria-expanded="${aiRepCollapsed ? 'false' : 'true'}">
            <span>${aiRepCollapsed ? '펼치기' : '접기'}</span>${Icons.chevDown(13)}
          </button>
        </div>
        ${!aiRepCollapsed ? `
          <div class="ai-report-body">
            <div class="ai-report-section">
              <div class="t-xs fw-700" style="color:var(--brand);">약점 패턴 진단</div>
              <p class="t-sm c-1" style="margin:0; line-height:1.55;">${esc(aiRep.summary)}</p>
            </div>
            ${aiRep.routine?.length ? `
              <div class="ai-report-section">
                <div class="t-xs fw-700" style="color:var(--brand);">다음 7일 맞춤 보완 루틴</div>
                <ol class="ai-report-list">${aiRep.routine.map(step => `<li>${esc(step)}</li>`).join('')}</ol>
              </div>
            ` : ''}
            ${aiRep.focusWords?.length ? `
              <div class="ai-report-section">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <span class="t-xs fw-700" style="color:var(--brand);">최우선 집중 단어</span>
                  ${hasMatchedFocusWords ? `<button type="button" data-action="launch-ai-focus-quiz" class="btn btn-brand-soft btn-xs">${Icons.target(13)}<span>집중 단어 바로 복습</span></button>` : ''}
                </div>
                <div class="flex-col gap-2">
                  ${aiRep.focusWords.map(fw => {
                    const matched = book.words.find(w => w.word.trim().toLowerCase() === String(fw.word || '').trim().toLowerCase());
                    const isStar = !!(matched && book.bookmarks?.[matched.id]);
                    return `
                      <div class="ai-report-focus-item">
                        <div class="flex items-center justify-between gap-2">
                          <div class="flex items-center gap-2" style="min-width:0;">
                            <strong class="t-sm fw-700 c-1 truncate">${esc(fw.word)}</strong>
                            ${matched ? `<span class="t-xs c-3 truncate">${esc(matched.meaning)}</span>` : ''}
                          </div>
                          <div class="flex items-center gap-1" style="flex-shrink:0;">
                            <button type="button" data-action="speak-text" data-text="${esc(fw.word)}" class="word-icon-btn" aria-label="발음 듣기">${Icons.speaker(13)}</button>
                            ${matched ? `<button type="button" data-action="toggle-bookmark" data-word-id="${esc(matched.id)}" data-star-size="13" class="word-icon-btn ${isStar ? 'active-star' : ''}" aria-label="별표 북마크" aria-pressed="${isStar ? 'true' : 'false'}">${Icons.star(isStar, 13)}</button>` : ''}
                          </div>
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
              <span class="badge badge-brand" style="align-self:flex-start;">맞춤 학습 코칭</span>
              <h2 class="t-md c-1" style="margin:0;">AI 연동 정밀 학습 진단</h2>
              <p class="t-sm c-2" style="margin:0;">${aiOn ? '연동된 Gemini API로 현재 학습 데이터를 즉시 분석하거나, 외부 AI에 복사해 활용할 수 있습니다.' : '현재까지의 학습 데이터를 복사하여 구독 중인 AI(Gemini, ChatGPT, Claude 등)에 붙여넣어 맞춤 코칭을 받으세요.'}</p>
            </div>
            <div style="flex-shrink:0;">${Icons.aiIllus(56)}</div>
          </div>
          ${aiReportPanelHtml}
          <div style="margin-top:auto; padding-top:8px;">
            ${aiOn ? `
              <div class="flex gap-2 flex-wrap">
                <button type="button" data-action="run-ai-diagnosis" class="btn btn-primary btn-lg flex-1" ${State.aiReportLoading ? 'disabled' : ''}>
                  ${Icons.sparkle(16)}<span>${State.aiReportLoading ? 'AI 진단 중...' : (aiRep ? 'AI 다시 진단받기' : 'AI 바로 진단받기')}</span>
                </button>
                <button type="button" data-action="copy-ai-diagnosis" class="btn btn-outline btn-lg" aria-label="내 학습 데이터 복사하기">
                  ${Icons.copy(15)}<span>복사</span>
                </button>
              </div>
            ` : `
              <button type="button" data-action="copy-ai-diagnosis" class="btn btn-primary btn-lg w-full">${Icons.copy(16)}<span>내 학습 데이터 복사하기</span></button>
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
          <h3 class="t-md c-1" style="margin:0;">4단계 어휘 숙련도</h3>
          <div class="pipeline-bar">
            <div style="width:${pM}%; background:var(--success);"></div>
            <div style="width:${pL}%; background:var(--brand);"></div>
            <div style="width:${pW}%; background:var(--danger);"></div>
            <div style="width:${pU}%; background:var(--surface-muted);"></div>
          </div>
          <div class="flex flex-wrap justify-between gap-2 t-xs tnum">
            <span><strong style="color:var(--success);">완전 정복</strong> ${counts.mastered} (${pM}%)</span>
            <span><strong style="color:var(--brand);">학습 중</strong> ${counts.learning} (${pL}%)</span>
            <span><strong style="color:var(--danger);">오답</strong> ${counts.weak} (${pW}%)</span>
            <span class="c-3"><strong>미학습</strong> ${counts.unseen}</span>
          </div>
          <div class="mt-2">
            <div class="t-sm fw-700 c-2 mb-2">취약 DAY TOP 3</div>
            <div class="flex-col gap-2">
              ${weakDays.length ? weakDays.map(x => `
                <div class="card-soft flex items-center justify-between gap-2" style="padding:10px 14px;">
                  <div style="min-width:0;"><strong class="t-sm fw-700">${esc(x.day)}</strong> <span class="t-xs c-3" style="margin-left:6px;">누적 오답 ${x.errs}회</span></div>
                  <button data-action="launch-step" data-step="quiz" data-day="${esc(x.day)}" class="btn btn-outline btn-xs" style="flex-shrink:0;">바로 복습</button>
                </div>
              `).join('') : `<p class="t-sm c-3" style="margin:0;">아직 오답이 누적된 DAY가 없습니다.</p>`}
            </div>
          </div>
        </div>

        <div class="card report-card report-chart">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex-col gap-1" style="min-width:0;">
              <h3 class="t-md c-1" style="margin:0;">정답률 · 모의고사 추이</h3>
              <span class="t-xs c-3">인디고: 학습 · 앰버: 모의고사</span>
            </div>
            ${hist.length ? `
              <button type="button" data-action="toggle-chart-expand" class="pill-btn notes-toggle-btn ${chartExpanded ? 'expanded' : ''}" style="height:32px; padding:0 11px; font-size:12.5px;" aria-expanded="${chartExpanded ? 'true' : 'false'}">
                <span>${chartExpanded ? '접기' : '상세 보기'}</span>${Icons.chevDown(13)}
              </button>
            ` : ''}
          </div>
          <div class="report-chart-body">${trendSvg}</div>
          ${chartDetailListHtml}
        </div>

        <div class="card report-card report-notes">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="t-md c-1" style="margin:0;">오답 노트 &amp; 내 단어 메모</h3>
              <span class="t-xs fw-600 c-3 tnum" id="notes-summary-counts">오답 ${counts.weak} · 별표 ${counts.bookmark} · 메모 ${counts.memo}</span>
            </div>
            <div class="flex items-center gap-2 flex-wrap">
              ${counts.weak ? `<button type="button" data-action="launch-wrong-quiz" class="btn btn-brand-soft btn-xs">오답 퀴즈 (${counts.weak})</button>` : ''}
              <span id="bookmark-quiz-slot">${counts.bookmark ? `<button type="button" data-action="launch-bookmark-quiz" class="btn btn-amber-soft btn-xs">${Icons.star(true, 13)}<span>별표 퀴즈 (${counts.bookmark})</span></button>` : ''}</span>
              <button type="button" data-action="open-word-add" data-day="${esc(getSelectedDay(book))}" class="btn btn-outline btn-xs">${Icons.plus(13)}<span>단어 추가</span></button>
              <button type="button" data-action="toggle-notes-collapse" class="pill-btn notes-toggle-btn ${collapsed ? '' : 'expanded'}" aria-expanded="${collapsed ? 'false' : 'true'}">
                <span>${collapsed ? '펼치기' : '접기'}</span>${Icons.chevDown(14)}
              </button>
            </div>
          </div>
          ${!collapsed ? `
            <div class="notes-controls-row">
              <div class="notes-seg-wrap">
                <div class="segmented segmented-4">
                  <button type="button" data-action="set-growth-sub" data-sub="wrong" data-seg-count="wrong" class="seg-btn ${State.growthSub === 'wrong' ? 'active' : ''}">오답 ${segCounts.weak}</button>
                  <button type="button" data-action="set-growth-sub" data-sub="bookmark" data-seg-count="bookmark" class="seg-btn ${State.growthSub === 'bookmark' ? 'active' : ''}">별표 ${segCounts.bookmark}</button>
                  <button type="button" data-action="set-growth-sub" data-sub="memo" data-seg-count="memo" class="seg-btn ${State.growthSub === 'memo' ? 'active' : ''}">메모 ${segCounts.memo}</button>
                  <button type="button" data-action="set-growth-sub" data-sub="all" data-seg-count="all" class="seg-btn ${State.growthSub === 'all' ? 'active' : ''}">전체 ${segCounts.total}</button>
                </div>
              </div>
              <div class="notes-filter-group">
                <select class="custom-select input-compact notes-day-select" data-action="set-growth-day" aria-label="DAY별 필터">${dayFilterOpts}</select>
                <input type="text" class="input input-compact notes-search-input" data-action="growth-search" placeholder="단어 · 뜻 · 메모 검색..." value="${esc(State.growthSearch)}" />
              </div>
            </div>
            <div id="growth-notes-list">${renderGrowthNotesListHtml(book)}</div>
          ` : ''}
        </div>
      </div>
    `;
  };

  /* =========================================================================
     AI MNEMONIC TIP BOX HELPER
     ========================================================================= */
  const renderAiTipBlock = (book, wordId, ctx, lightSurface = false) => {
    if (!Gemini.isConnected()) return '';
    const f = State.focus;
    const tip = book?.aiTips?.[wordId];
    const loading = ctx === 'scan' ? f.scanAiLoading : f.qAiLoading;

    if (tip) {
      return `
        <div class="ai-tip-box ${lightSurface ? 'ai-tip-box-light' : ''}" data-stop-reveal="true">
          <div class="ai-tip-head">
            <span class="ai-tip-label">${Icons.bulb(14)}<span>AI 암기 팁</span></span>
            <button type="button" data-action="save-tip-memo" data-word-id="${esc(wordId)}" class="btn btn-brand-soft btn-xs">메모에 저장</button>
          </div>
          <p class="t-sm fw-600 c-1" style="margin:0; line-height:1.5;">${esc(tip.mnemonic)}</p>
          ${tip.collocation ? `<p class="t-xs c-2" style="margin:0; line-height:1.45;">${esc(tip.collocation)}</p>` : ''}
        </div>
      `;
    }

    return `
      <div class="flex justify-center" data-stop-reveal="true">
        <button type="button" data-action="fetch-ai-tip" data-word-id="${esc(wordId)}" data-ctx="${esc(ctx)}" class="pill-btn active" ${loading ? 'disabled' : ''}>
          ${Icons.sparkle(14)}<span>${loading ? 'AI 암기 팁 생성 중...' : 'AI 암기 팁'}</span>
        </button>
      </div>
    `;
  };

  /** Disambiguate match right-column labels when two words share the same first meaning */
  const getMatchRightLabelMap = (rightWords) => {
    const shortCounts = new Map();
    const fullCounts = new Map();
    rightWords.forEach(w => {
      const shortM = String(w.meaning || '').split(/[,;]/)[0].trim();
      const fullM = String(w.meaning || '').trim();
      shortCounts.set(shortM, (shortCounts.get(shortM) || 0) + 1);
      fullCounts.set(fullM, (fullCounts.get(fullM) || 0) + 1);
    });

    const labelMap = new Map();
    rightWords.forEach(w => {
      const shortM = String(w.meaning || '').split(/[,;]/)[0].trim();
      const fullM = String(w.meaning || '').trim();
      if ((shortCounts.get(shortM) || 0) <= 1) {
        labelMap.set(w.id, shortM);
      } else if ((fullCounts.get(fullM) || 0) <= 1) {
        labelMap.set(w.id, fullM);
      } else {
        labelMap.set(w.id, `${fullM} (${(w.word || '')[0] || ''}...)`);
      }
    });
    return labelMap;
  };

  /* =========================================================================
     VIEW 3: FOCUS (SCAN / QUIZ / SENTENCE / MATCH / COMPLETE)
     ========================================================================= */
  const renderFocusView = () => {
    const book = getBook();
    const f = State.focus;
    const r = book.currentRound || 1;
    const hasQuizTimer = f.step === 'quiz' && (f.mode === 'mock' || r >= 2);
    const hasMatchTimer = f.step === 'match';
    const hasRadialTimer = hasQuizTimer || hasMatchTimer;

    let timerVis = null;
    if (hasMatchTimer) {
      const remain = Math.max(0, f.matchEndTs - Date.now());
      timerVis = getTimerVisual(remain, f.matchDurationMs, 10);
    } else if (hasQuizTimer) {
      const remain = f.qAnswered
        ? (f.quizFrozenRemainMs ?? 0)
        : (f.quizEndTs > 0 ? Math.max(0, f.quizEndTs - Date.now()) : f.quizTotalMs);
      timerVis = getTimerVisual(remain, f.quizTotalMs || 15000, 4);
    }

    let title = f.day;
    let pct = 10;
    if (f.step === 'scan') {
      title = `${f.day} · 1. 단어 스캔`;
      pct = f.scanItems.length ? Math.round(((f.scanIdx + 1) / f.scanItems.length) * 100) : 100;
    } else if (f.step === 'quiz') {
      const curSet = f.quizSets[f.setIdx];
      title = f.mode === 'mock' ? '전 범위 통합 모의고사' : `${f.day} · 2. 실전 퀴즈 (${curSet?.title || ''})`;
      pct = curSet?.items.length ? Math.round(((f.qIdx + 1) / curSet.items.length) * 100) : 100;
    } else if (f.step === 'sentence') {
      title = `${f.day} · 3. 문장 훈련`;
      pct = f.s3Items.length ? Math.round(((f.s3Idx + 1) / f.s3Items.length) * 100) : 50;
    } else if (f.step === 'match') {
      title = '단어 짝맞추기';
      pct = Math.round(((f.matchRound + 1) / f.matchMaxRounds) * 100);
    } else if (f.step === 'complete') {
      title = `${f.day} 완료`;
      pct = 100;
    }

    let body = '';
    if (f.step === 'scan') {
      const w = f.scanItems[f.scanIdx];
      const canUndo = f.scanHistory.length > 0;
      const isStar = !!(w && book.bookmarks?.[w.id]);
      body = w ? `
        <div class="flex-col gap-4">
          <div class="card scan-card-wrap text-center" data-action="toggle-scan-reveal" style="padding:36px 24px; min-height:300px; display:flex; flex-direction:column; align-items:center; justify-content:center; cursor:pointer;">
            <button type="button" data-action="toggle-bookmark" data-word-id="${esc(w.id)}" data-star-size="17" class="card-corner-btn ${isStar ? 'active-star' : ''}" aria-label="별표 북마크" aria-pressed="${isStar ? 'true' : 'false'}">
              ${Icons.star(isStar, 17)}
            </button>
            <span class="t-xs fw-700 c-3 mb-2 tnum">${f.scanIdx + 1} / ${f.scanItems.length}</span>
            <h2 class="t-hero c-1" style="margin:0 0 14px;">${esc(w.word)}</h2>
            <div class="flex gap-2 mb-5">
              <button type="button" data-action="speak-text" data-text="${esc(w.word)}" data-rate="1.0" class="pill-btn active">${Icons.speaker(15)}<span>발음 듣기</span></button>
              <button type="button" data-action="speak-text" data-text="${esc(w.word)}" data-rate="1.2" class="pill-btn">${Icons.speaker(15)}<span>1.2x 듣기</span></button>
            </div>
            ${f.scanRevealed ? `
              <div class="w-full flex-col items-center gap-3" style="max-width:520px;">
                <div>
                  <p class="t-lg" style="color:var(--brand); font-size:20px; margin:0;">${esc(w.meaning)}</p>
                  ${w.example ? `<p style="font-size:15.5px; font-weight:600; color:var(--text-1); margin:12px auto 0;">${esc(w.example)}</p>` : ''}
                  ${w.translation ? `<p style="font-size:14.5px; color:var(--text-2); margin:4px auto 0;">${esc(w.translation)}</p>` : ''}
                </div>
                ${renderAiTipBlock(book, w.id, 'scan', false)}
              </div>
            ` : `<p class="t-sm c-3" style="margin:0;">카드를 탭하거나 Space를 눌러 뜻을 확인하세요</p>`}
          </div>
          <div class="card-soft flex items-center gap-3" style="padding:10px 14px;">
            ${Icons.pencil(18)}
            <input type="text" class="input input-scan-memo" data-action="edit-memo" data-word-id="${esc(w.id)}" placeholder="단어 1줄 메모 저장..." value="${esc(book.memos[w.id] || '')}" />
          </div>
          <div class="flex gap-3">
            <button type="button" data-action="scan-mark" data-known="false" class="btn btn-rose-soft btn-lg flex-1">헷갈려요</button>
            <button type="button" data-action="scan-mark" data-known="true" class="btn btn-mint btn-lg flex-1">알아요</button>
          </div>
          <div class="flex gap-2">
            <button type="button" data-action="scan-undo" class="btn btn-outline btn-sm" ${canUndo ? '' : 'disabled'}>
              ${Icons.undo(15)}<span>되돌리기</span>
            </button>
            <button type="button" data-action="open-scan-skip" class="btn btn-outline btn-sm flex-1">바로 실전 퀴즈로 넘어가기</button>
          </div>
        </div>
      ` : '';
    } else if (f.step === 'quiz') {
      const curSet = f.quizSets[f.setIdx];
      const item = curSet?.items[f.qIdx];
      if (item) {
        const w = item.wordObj;
        const type = item.activeType || item.type;
        const rate = r >= 3 ? 1.2 : 1.0;
        const labels = { meaning: '뜻 고르기', blank: '문장 빈칸', lc: rate > 1 ? 'LC 듣기 (1.2x)' : 'LC 듣기', typing: '직접 입력' };

        let promptHtml = '';
        if (type === 'blank') {
          const blank = item.blankSentence || makeBlank(w.example, w.word) || '';
          promptHtml = blank
            ? `<div class="card-soft"><p style="font-size:17px; font-weight:700; color:var(--text-1); margin:0;">${esc(blank)}</p></div>`
            : `<div class="text-center"><h2 class="t-hero c-1" style="margin:0 0 12px;">${esc(w.word)}</h2></div>`;
        } else if (type === 'lc') {
          promptHtml = `<div class="text-center"><p class="t-base c-2 mb-3">원어민 발음을 듣고 알맞은 뜻을 고르세요</p><button data-action="speak-text" data-text="${esc(w.word)}" data-rate="${rate}" class="btn btn-brand-soft btn-sm">${Icons.speaker(16)}<span>발음 다시 듣기</span></button></div>`;
        } else if (type === 'typing') {
          promptHtml = `<div class="text-center"><p class="t-sm c-3 mb-2">뜻에 맞는 영단어를 입력하세요</p><h2 class="t-lg c-1" style="margin:0;">${esc(w.meaning)}</h2><p class="t-sm fw-700 mt-2" style="color:var(--brand);">힌트: ${esc(formatTypingHint(w.word))}</p></div>`;
        } else {
          promptHtml = `<div class="text-center"><h2 class="t-hero c-1" style="margin:0 0 12px;">${esc(w.word)}</h2><button data-action="speak-text" data-text="${esc(w.word)}" data-rate="${rate}" class="pill-btn">${Icons.speaker(15)}<span>발음 듣기</span></button></div>`;
        }

        const optionsHtml = type === 'typing' ? `
          <div class="flex-col gap-3">
            <input id="quiz-typing-input" type="text" class="input" autocomplete="off" placeholder="영단어를 직접 입력하세요" value="${esc(f.qTypedValue || '')}" ${f.qAnswered ? 'disabled' : ''} />
            <button data-action="quiz-typing-submit" class="btn btn-primary btn-lg w-full" ${f.qAnswered ? 'disabled' : ''}>정답 확인</button>
          </div>
        ` : `
          <div class="flex-col gap-3">
            ${(item.choices || []).map((c, idx) => {
              let cls = '';
              if (f.qAnswered) {
                if (c.ok) cls = 'correct';
                else if (item.chosenIdx === idx) cls = 'wrong';
              }
              return `<button data-action="quiz-choice" data-idx="${idx}" class="opt-btn ${cls}" ${f.qAnswered ? 'disabled' : ''}><span class="opt-num">${idx + 1}</span><span>${esc(c.label)}</span></button>`;
            }).join('')}
          </div>
        `;

        body = `
          <div class="flex-col gap-4">
            ${f.mode !== 'mock' ? `
              <div class="choice-group">
                ${[['auto', '회독 맞춤'], ['blank', '문장 빈칸'], ['lc', 'LC 듣기'], ['typing', '직접 입력']].map(([k, lbl]) => `
                  <button data-action="set-quiz-mode" data-mode="${k}" class="choice-pill ${f.quizMode === k ? 'active' : ''}">${lbl}</button>
                `).join('')}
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
                  ${item.blankFallbackNotice ? `<span class="t-xs c-3">예문 없음 · 뜻 고르기 자동 전환</span>` : ''}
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
      if (f.s3Loading) {
        body = `<div class="card text-center" style="padding:48px 24px;"><div class="spin" style="margin:0 auto 14px;"></div><p class="t-base fw-700 c-1" style="margin:0;">실전 문장을 준비하고 있습니다...</p></div>`;
      } else {
        const cur = f.s3Items[f.s3Idx];
        body = cur ? `
          <div class="card flex-col gap-4">
            <div class="flex items-center justify-between flex-wrap gap-2">
              <span class="badge badge-brand">실전 문장 ${f.s3Idx + 1} / ${f.s3Items.length}</span>
              <div class="flex gap-2">
                ${Gemini.isConnected() ? `<button data-action="s3-ai-gen" class="pill-btn active">${Icons.sparkle(14)}<span>AI 새 예문 생성</span></button>` : ''}
                <button data-action="copy-s3-prompt" class="pill-btn">${Icons.copy(14)}<span>프롬프트 복사</span></button>
              </div>
            </div>
            <div class="card-soft">
              <p style="font-size:17px; font-weight:700; color:var(--text-1); margin:0;">${esc(cur.sentence)}</p>
              <button data-action="speak-text" data-text="${esc(cur.sentence)}" data-rate="${r >= 3 ? 1.2 : 1.0}" class="pill-btn mt-3" style="background:var(--surface);">${Icons.speaker(15)}<span>문장 듣기</span></button>
            </div>
            ${!f.s3Result ? `
              <div class="flex-col gap-3">
                <textarea id="s3-input" rows="3" class="textarea" placeholder="한국어 해석을 적어보세요 (API 미연동 시 바로 자가 확인 가능)">${esc(f.s3UserInput)}</textarea>
                <button data-action="s3-submit" class="btn btn-primary btn-lg w-full">해석 확인하기</button>
                <button data-action="open-s3-complete" class="btn btn-outline btn-sm w-full">학습 완료 처리</button>
              </div>
            ` : `
              <div class="flex-col gap-3">
                <div class="card-soft" style="background:var(--brand-soft); border-color:var(--brand-border);">
                  <div class="flex items-center justify-between mb-2">
                    <span class="t-xs fw-700" style="color:var(--brand);">직독직해 · 해설</span>
                    <span class="badge ${f.s3AiGrading ? 'badge-amber' : f.s3Result.autoWeak ? 'badge-rose' : f.s3Result.autoBoost ? 'badge-mint' : 'badge-brand'}">${esc(f.s3Result.scoreText)}</span>
                  </div>
                  <p class="t-base fw-700 c-1" style="margin:0;">${esc(f.s3Result.chunked)}</p>
                  <p class="t-sm c-2 mt-2" style="margin:0;">${esc(f.s3Result.feedback)}</p>
                  ${(f.s3Result.autoWeak || f.s3Result.autoBoost) ? `
                    <div class="s3-stat-row">
                      ${f.s3Result.autoWeak ? `<span class="badge badge-rose">60점 미만 · 오답노트에 자동 기록됨</span>` : ''}
                      ${f.s3Result.autoBoost ? `<span class="badge badge-mint">85점 이상 · 숙련도 상승 반영됨</span>` : ''}
                    </div>
                  ` : ''}
                </div>
                ${(f.s3Result.usedApi || f.s3AiGrading) ? `
                  <button data-action="s3-next" data-self="ok" class="btn btn-primary btn-lg w-full">다음 문장</button>
                ` : `
                  <div class="flex gap-2">
                    <button data-action="s3-next" data-self="perfect" class="btn btn-mint btn-sm flex-1">완벽 이해</button>
                    <button data-action="s3-next" data-self="vague" class="btn btn-amber-soft btn-sm flex-1">애매함</button>
                    <button data-action="s3-next" data-self="unknown" class="btn btn-rose-soft btn-sm flex-1">모름</button>
                  </div>
                `}
              </div>
            `}
          </div>
        ` : '';
      }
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
      const canReviewWrong = f.wrongItems.length > 0 && book.words.some(w => book.wordStats[w.id]?.status === 'weak');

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

      const headingText = isMatch
        ? (isMatchTimeout
          ? `시간 초과 · ${f.matchCompletedPairs}/${f.matchTotalPairs}쌍 완료`
          : `${f.matchTotalPairs}쌍 매칭 완료`)
        : `${esc(f.day)} 완료`;

      const subText = isMatchTimeout
        ? '제한 시간 60초 초과 · 미완료 단어는 오답노트에 기록되었습니다'
        : `소요 시간 ${sec}초`;

      body = `
        <div class="card text-center flex-col items-center gap-4" style="padding:36px 24px;">
          ${isMatchTimeout ? Icons.timeoutBadge(54) : Icons.trophy(54)}
          <div>
            ${badgeHtml}
            <h2 class="t-lg c-1" style="margin:8px 0 0;">${headingText}</h2>
            <p class="t-sm c-2" style="margin:4px 0 0;">${subText}</p>
          </div>
          <div class="card-soft w-full flex justify-between" style="max-width:460px;">
            <div class="flex-1 text-center">
              <div class="t-xs c-3">${isMatch ? '최대 콤보' : '정답률'}</div>
              <div class="t-lg tnum mt-1" style="color:var(--brand);">${isMatch ? f.matchMaxCombo : accDisplay}</div>
            </div>
            <div class="flex-1 text-center" style="border-left:1px solid var(--border); border-right:1px solid var(--border);">
              <div class="t-xs c-3">${isMatch ? '실수' : '오답'}</div>
              <div class="t-lg tnum mt-1" style="color:var(--danger);">${isMatch ? f.matchMistakes + '회' : f.wrongItems.length}</div>
            </div>
            <div class="flex-1 text-center">
              <div class="t-xs c-3">${isMatch ? '완료 쌍' : '졸업'}</div>
              <div class="t-lg tnum mt-1" style="color:${isMatchTimeout ? 'var(--amber)' : 'var(--success)'};">${isMatch ? `${f.matchCompletedPairs}/${f.matchTotalPairs}` : f.graduatedCount}</div>
            </div>
          </div>
          <div class="flex gap-2 w-full" style="max-width:460px;">
            ${canReviewWrong ? `<button data-action="launch-wrong-quiz" class="btn btn-rose-soft btn-lg flex-1">오답 바로 복습</button>` : ''}
            <button data-action="exit-focus" class="btn btn-primary btn-lg flex-1">대시보드로 돌아가기</button>
          </div>
        </div>
      `;
    }

    let fbHtml = '';
    if (f.step === 'quiz' && f.qFeedback) {
      const { ok, isTimeout, graduated, wordObj } = f.qFeedback;
      const isStar = !!book.bookmarks?.[wordObj.id];
      const fbTitle = ok
        ? (graduated ? '정답입니다! 오답노트에서 졸업했어요' : `정답입니다! ${wordObj.word} (${wordObj.meaning})`)
        : (isTimeout ? `시간 초과: ${wordObj.word} (${wordObj.meaning})` : `정답: ${wordObj.word} (${wordObj.meaning})`);
      fbHtml = `
        <div class="feedback-sheet ${ok ? 'ok' : 'no'}">
          <div class="feedback-sheet-inner">
            <div class="feedback-sheet-body">
              <div class="flex items-center justify-between gap-3">
                <div class="flex items-center gap-3" style="min-width:0;">
                  ${ok ? Icons.fbOk(26) : isTimeout ? Icons.fbTime(26) : Icons.fbNo(26)}
                  <p class="fb-title" style="color:${ok ? 'var(--success)' : 'var(--danger)'};">${esc(fbTitle)}</p>
                </div>
                <button type="button" data-action="toggle-bookmark" data-word-id="${esc(wordObj.id)}" data-star-size="16" class="word-icon-btn ${isStar ? 'active-star' : ''}" style="width:34px; height:34px;" aria-label="별표 북마크" aria-pressed="${isStar ? 'true' : 'false'}">
                  ${Icons.star(isStar, 16)}
                </button>
              </div>
              <div>
                <p style="font-size:15px; font-weight:600; color:var(--text-1); margin:0;">${esc(wordObj.example || `${wordObj.word} · ${wordObj.meaning}`)}</p>
                ${wordObj.translation ? `<p style="font-size:14px; color:var(--text-2); margin:4px 0 0;">${esc(wordObj.translation)}</p>` : ''}
              </div>
              ${renderAiTipBlock(book, wordObj.id, 'quiz', true)}
              <input type="text" class="input fb-memo-input" data-action="edit-memo" data-word-id="${esc(wordObj.id)}" placeholder="단어 1줄 메모 저장..." value="${esc(book.memos[wordObj.id] || '')}" />
            </div>
            <div class="feedback-sheet-footer">
              <button data-action="quiz-next" class="btn fb-next-btn w-full ${ok ? 'btn-mint' : 'btn-rose'}">다음 문제</button>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="focus-container">
        <div class="flex items-center gap-3 mb-5">
          <button data-action="exit-focus" class="pill-btn" style="padding:0 10px;" aria-label="닫기">${Icons.close(16)}</button>
          <div class="flex-1" style="min-width:0;">
            <div class="flex items-center justify-between t-sm fw-700 mb-2">
              <span class="c-2 truncate">${esc(title)}</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          </div>
          ${hasRadialTimer && timerVis ? `
            <div id="radial-timer-wrap" class="radial-timer-wrap ${timerVis.urgent && !(hasQuizTimer && f.qAnswered) ? 'timer-urgent' : ''}">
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
    renderFocusView,
    getMatchRightLabelMap
  };
})();
