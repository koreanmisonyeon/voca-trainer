(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG, Icons, Utils, State, Domain, Storage, CSV, Gemini } = App;
  const { esc, isJapaneseBook, isJapanesePurpose } = Utils;
  const { getBook } = Domain;

  const renderPurposePills = (actionName, activeVal) => `
    <div class="flex-col gap-2">
      <div class="choice-group">
        ${CFG.ENGLISH_PURPOSES.map(p => `<button type="button" data-action="${actionName}" data-val="${esc(p)}" class="choice-pill ${activeVal === p ? 'active' : ''}">${esc(p)}</button>`).join('')}
      </div>
      <div class="choice-group">
        ${CFG.JLPT_PURPOSES.map(p => `<button type="button" data-action="${actionName}" data-val="${esc(p)}" class="choice-pill ${activeVal === p ? 'active' : ''}">${esc(p)}</button>`).join('')}
      </div>
    </div>
  `;

  const renderModalHtml = () => {
    if (!State.modal) return '';
    let inner = '';

    if (State.modal === 'patchNotes') {
      const notes = App.PATCH_NOTES || [];
      const typeBadgeClass = (t) => (
        t === 'Added' ? 'badge-brand'
          : t === 'Fixed' ? 'badge-rose'
            : t === 'Removed' ? 'badge-muted'
              : 'badge-mint'
      );

      inner = `
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            ${Icons.logo(28)}
            <div>
              <h2 class="t-lg c-1" style="margin:0;">패치노트</h2>
              <div class="t-xs c-3">현재 설치 버전: <strong class="c-1 mono">${esc(CFG.VERSION)}</strong></div>
            </div>
          </div>
          <button data-action="close-modal" class="icon-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <div class="flex-col gap-3">
          ${notes.map((n, idx) => `
            <div class="patch-card ${idx === 0 ? 'latest' : ''}">
              <div class="patch-ver-row">
                <div class="flex items-center gap-2">
                  <span class="badge ${idx === 0 ? 'badge-brand' : 'badge-muted'} mono">${esc(n.version)}</span>
                  ${idx === 0 ? `<span class="badge badge-mint">현재 버전</span>` : ''}
                </div>
                <span class="t-xs fw-700 c-2">${esc(n.title)}</span>
              </div>
              <p class="t-xs c-2" style="margin:0; line-height:1.5;">${esc(n.summary)}</p>
              ${(n.sections || []).map(sec => `
                <div class="patch-section">
                  <div><span class="badge ${typeBadgeClass(sec.type)}">${esc(sec.label)}</span></div>
                  <ul class="patch-list">
                    ${sec.items.map(it => `<li>${esc(it)}</li>`).join('')}
                  </ul>
                </div>
              `).join('')}
            </div>
          `).join('')}
        </div>
        <button type="button" data-action="close-modal" class="btn btn-primary btn-lg w-full" style="flex-shrink:0;">확인</button>
      `;
    } else if (State.modal === 'confirmFillDayExamples') {
      const book = getBook();
      const isJa = isJapaneseBook(book);
      const eg = State.exampleGenModal || { day: '', missingCount: 0, loading: false, progressText: '', errorText: '' };
      inner = `
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="badge badge-brand">${esc(book?.purpose || '기타')}</span>
            <h2 class="t-lg c-1" style="margin:0;">예문 AI 자동 추가</h2>
          </div>
          ${!eg.loading ? `<button data-action="dismiss-fill-day-examples" class="icon-btn" aria-label="닫기">${Icons.close(15)}</button>` : ''}
        </div>
        <p class="t-base c-2" style="margin:0; line-height:1.6;">
          <strong>${esc(eg.day)}</strong>에 예문이 없는 단어가 <strong>${eg.missingCount}개</strong> 있습니다.<br/>
          연동된 Gemini API로 <strong>${esc(book?.purpose || '기타')}</strong> 출제 스타일에 맞춘 ${isJa ? '일본어 예문·읽기' : '영어 예문'}와 한국어 해석을 생성해 단어장에 영구 저장할까요?
        </p>
        <div class="card-soft t-xs c-3" style="line-height:1.55;">
          이미 예문이 등록된 단어는 수정하지 않으며, 생성 후에는 오프라인에서도 문장 빈칸 · 문장 훈련 · 모의고사를 바로 이용할 수 있습니다.
        </div>
        ${eg.loading ? `
          <div class="card-soft flex items-center gap-3" style="background:var(--brand-soft); border-color:var(--brand-border);">
            <div class="spin" style="flex-shrink:0;"></div>
            <div class="t-sm fw-700" style="color:var(--brand);">${esc(eg.progressText || '예문과 해석을 생성하는 중...')}</div>
          </div>
        ` : ''}
        ${eg.errorText ? `<div class="api-status-msg" style="color:var(--danger);">${esc(eg.errorText)}</div>` : ''}
        <div class="flex gap-2 mt-1">
          <button type="button" data-action="dismiss-fill-day-examples" class="btn btn-outline btn-sm flex-1" ${eg.loading ? 'disabled' : ''}>나중에</button>
          <button type="button" data-action="confirm-fill-day-examples" class="btn btn-primary btn-sm flex-1" ${eg.loading ? 'disabled' : ''}>${eg.loading ? '생성 중...' : 'API로 예문 추가'}</button>
        </div>
      `;
    } else if (State.modal === 'storage') {
      const lastBk = State.store.lastBackupAt ? `마지막 백업: ${State.store.lastBackupAt}` : '아직 JSON 백업 기록이 없습니다.';
      const inBook = State.view !== 'library' && !!State.activeBookId;
      const curBook = inBook ? getBook() : null;
      const canShare = Storage.canNativeShareFile();
      const snaps = State.backupSnapshots || [];
      const snapExpanded = !!State.snapshotsExpanded;

      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">데이터 저장 · 백업</h2>
          <button data-action="close-modal" class="icon-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <p class="t-sm c-2" style="margin:0;">모든 단어장과 학습 진도는 브라우저 내부(localStorage + IndexedDB)에 실시간 자동 저장됩니다. (${esc(lastBk)})</p>
        ${CFG.FS_OK ? `
          <div class="card-soft flex-col gap-3" style="background:var(--brand-soft); border-color:var(--brand-border);">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2" style="color:var(--brand);">${Icons.folder(17)}<strong class="t-base">로컬 파일 실시간 자동 저장 (PC 크롬/엣지)</strong></div>
              ${Storage.fileHandle ? `<span class="badge badge-mint" style="height:22px; font-size:11px;">연동 중</span>` : ''}
            </div>
            <p class="t-xs c-2" style="margin:0;">컴퓨터의 파일(또는 iCloud·드라이브 동기화 폴더)과 연결하면 학습 기록이 실시간 자동 기록됩니다.</p>
            ${Storage.savedHandle && !Storage.fileHandle ? `
              <button data-action="fs-reconnect" class="btn btn-primary btn-sm w-full">이전 연동 파일 바로 다시 연결</button>
            ` : ''}
            <div class="flex gap-2 flex-wrap">
              <button data-action="fs-create" class="btn ${Storage.savedHandle && !Storage.fileHandle ? 'btn-outline' : 'btn-primary'} btn-sm flex-1">새 데이터 파일 연결</button>
              <button data-action="fs-open" class="btn btn-outline btn-sm flex-1">기존 파일 열기</button>
            </div>
          </div>
        ` : ''}
        <div class="card-soft flex-col gap-3">
          <div class="flex items-center justify-between gap-2">
            <strong class="t-base c-1">백업 파일 내보내기 · 가져오기</strong>
            <span class="t-xs c-3">스마트 병합 지원</span>
          </div>
          <div class="flex gap-2 flex-wrap">
            <button data-action="export-json" class="btn btn-primary btn-sm flex-1">${Icons.download(14)}<span>JSON 저장</span></button>
            ${canShare ? `<button data-action="share-json" class="btn btn-brand-soft btn-sm flex-1">${Icons.share(14)}<span>공유로 백업</span></button>` : ''}
            <label class="btn btn-outline btn-sm flex-1" style="cursor:pointer;">
              ${Icons.upload(14)}<span>불러오기</span>
              <input id="json-import-input" type="file" accept=".json" class="hidden" />
            </label>
          </div>
        </div>
        <div class="card-soft flex-col gap-3">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2" style="min-width:0;">
              <span style="color:var(--brand); display:inline-flex;">${Icons.timeMachine(16)}</span>
              <strong class="t-sm c-1">자동 타임머신 (최근 ${snaps.length}/${CFG.MAX_SNAPSHOTS}개)</strong>
            </div>
            <div class="flex items-center gap-1">
              <button type="button" data-action="create-snapshot-now" class="btn btn-outline btn-xs">지금 저장</button>
              <button type="button" data-action="toggle-snapshots" class="btn btn-outline btn-xs notes-toggle-btn ${snapExpanded ? 'expanded' : ''}">
                <span>${snapExpanded ? '접기' : '목록'}</span>${Icons.chevDown(12)}
              </button>
            </div>
          </div>
          <p class="t-xs c-3" style="margin:0; line-height:1.5;">IndexedDB에 Gzip 압축 저장되어 localStorage 용량을 쓰지 않으며, 일일 첫 학습 및 초기화·삭제 직전에 자동 기록됩니다.</p>
          ${snapExpanded ? (snaps.length ? `
            <div class="flex-col gap-2">
              ${snaps.map(s => `
                <div class="snap-row">
                  <div style="min-width:0; flex:1;">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="t-xs fw-700 c-1">${esc(s.reason)}</span>
                      <span class="mono t-xs c-3">${esc(s.timeLabel)}</span>
                    </div>
                    <div class="t-xs c-3 mono mt-1">${s.bookCount}권 · ${s.wordCount}단어 · ${esc(s.sizeLabel)}${s.compressed ? ' (gzip)' : ''}</div>
                  </div>
                  <div class="flex items-center gap-1" style="flex-shrink:0;">
                    <button type="button" data-action="restore-snapshot" data-snap-id="${esc(s.id)}" class="btn btn-outline btn-xs">복구</button>
                    <button type="button" data-action="delete-snapshot" data-snap-id="${esc(s.id)}" class="icon-btn" style="width:32px; height:32px;" aria-label="스냅샷 삭제">${Icons.trash(13)}</button>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `<p class="t-xs c-3 text-center" style="margin:4px 0;">아직 보관된 타임머신 스냅샷이 없습니다.</p>`) : ''}
        </div>
        <div style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
          ${curBook ? `
            <span class="t-xs c-3" style="flex:1; min-width:0;">현재 단어장(<strong class="c-2">${esc(curBook.name)}</strong>)의 학습 진도만 초기화합니다</span>
            <button data-action="open-reset-book" data-book-id="${esc(curBook.id)}" class="btn btn-rose-soft btn-xs">이 단어장 초기화</button>
          ` : `
            <span class="t-xs c-3" style="flex:1; min-width:0;">모든 데이터를 초기 샘플 상태로 되돌립니다</span>
            <button data-action="open-modal" data-modal="confirmResetAll" class="btn btn-rose-soft btn-xs">전체 초기화</button>
          `}
        </div>
      `;
    } else if (State.modal === 'importBackupMode') {
      const p = State.importPending;
      if (p) {
        inner = `
          <div class="flex items-center justify-between">
            <h2 class="t-lg c-1" style="margin:0;">백업 파일 불러오기 방식 선택</h2>
            <button data-action="close-modal" class="icon-btn" aria-label="닫기">${Icons.close(15)}</button>
          </div>
          <div class="card-soft flex items-center justify-between gap-2">
            <span class="t-sm fw-700 c-1 truncate">${esc(p.filename)}</span>
            <span class="badge badge-brand mono">${p.bookCount}권 · ${p.wordCount}단어</span>
          </div>
          <p class="t-xs c-3" style="margin:0; line-height:1.5;">실행 직전 현재 기기 상태가 자동으로 타임머신 스냅샷에 보관되므로 안심하고 진행할 수 있습니다.</p>
          <div class="flex-col gap-2">
            <button type="button" data-action="apply-import-merge" class="import-mode-card recommended">
              <div class="flex items-center justify-between gap-2">
                <strong class="t-sm c-1">스마트 병합 (추천)</strong>
                <span class="badge badge-mint" style="height:20px; font-size:10.5px;">안전</span>
              </div>
              <span class="t-xs c-2">현재 기기의 단어장·학습 기록을 유지하면서, 백업 파일의 신규 단어장과 더 최신 학습 기록만 안전하게 합칩니다.</span>
            </button>
            <button type="button" data-action="apply-import-overwrite" class="import-mode-card">
              <div class="flex items-center justify-between gap-2">
                <strong class="t-sm c-1">전체 덮어쓰기</strong>
                <span class="badge badge-muted" style="height:20px; font-size:10.5px;">완전 복원</span>
              </div>
              <span class="t-xs c-2">현재 기기 데이터를 백업 파일의 내용으로 완전히 교체합니다.</span>
            </button>
          </div>
          <button type="button" data-action="close-modal" class="btn btn-outline btn-sm w-full">취소</button>
        `;
      }
    } else if (State.modal === 'api') {
      const am = State.apiModal;
      const modelCandidates = (am.availableModels && am.availableModels.length)
        ? am.availableModels.map(m => ({ id: m.id, label: m.id }))
        : Gemini.PRESET_MODELS;

      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">개인 Gemini API 연동</h2>
          <button data-action="close-modal" class="icon-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <p class="t-sm c-2" style="margin:0;">API 키는 <strong>내 기기 브라우저에만 저장</strong>되며 백업 파일에 포함되지 않습니다. 연동 시 <strong>최근 7일 AI 정밀 진단</strong>과 <strong>예문 없는 DAY 자동 예문 생성</strong>을 사용할 수 있습니다.</p>
        <div class="card-soft t-xs c-2 flex-col gap-1" style="line-height:1.6;">
          <strong>무료 API 키 발급 방법:</strong>
          <div>1. Google AI Studio (aistudio.google.com) 로그인</div>
          <div>2. 좌측 메뉴 <strong>Get API key → Create API key</strong> 클릭</div>
          <div>3. 생성된 키를 아래에 붙여넣고 <strong>연결 테스트 및 저장</strong> 진행</div>
        </div>
        <div class="flex-col gap-2">
          <label class="t-sm fw-700 c-2">API 키</label>
          <div class="flex gap-2">
            <input id="api-key-input" type="${am.showKey ? 'text' : 'password'}" class="input" placeholder="AIzaSy..." value="${esc(am.draftKey)}" />
            <button data-action="toggle-api-vis" class="btn btn-outline btn-sm">${am.showKey ? '숨기기' : '보기'}</button>
          </div>
        </div>
        <div class="flex-col gap-2">
          <div class="flex items-center justify-between gap-2">
            <label class="t-sm fw-700 c-2">사용 모델</label>
            <button type="button" data-action="fetch-api-models" class="btn btn-outline btn-xs" ${am.loadingModels ? 'disabled' : ''}>${am.loadingModels ? '조회 중...' : '사용 가능 모델 조회'}</button>
          </div>
          <div class="choice-group">
            ${modelCandidates.map(m => `
              <button data-action="select-api-model" data-model="${esc(m.id)}" class="choice-pill ${am.model === m.id ? 'active' : ''}">${esc(m.label)}</button>
            `).join('')}
          </div>
        </div>
        ${am.statusText ? `<div class="api-status-msg" style="color:${am.statusType === 'ok' ? 'var(--success)' : am.statusType === 'err' ? 'var(--danger)' : 'var(--brand)'};">${esc(am.statusText)}</div>` : ''}
        <div class="flex gap-2 mt-2 flex-wrap">
          <button data-action="test-save-api" class="btn btn-primary btn-lg flex-1">연결 테스트 및 저장</button>
          ${am.canForceSave ? `<button data-action="force-save-api" class="btn btn-amber-soft btn-lg">키만 먼저 저장</button>` : ''}
          ${Gemini.isConnected() ? `<button data-action="clear-api" class="btn btn-rose-soft btn-lg">키 삭제</button>` : ''}
        </div>
      `;
    } else if (State.modal === 'wordEditor') {
      const book = getBook();
      const ed = State.wordEditor;
      if (book && ed) {
        const isEdit = ed.mode === 'edit';
        const isJa = isJapaneseBook(book);
        const dayOpts = book.dayOrder.map(d => `<option value="${esc(d)}" ${!ed.isCustomDay && ed.day === d ? 'selected' : ''}>${esc(d)}</option>`).join('');
        inner = `
          <div class="flex items-center justify-between">
            <h2 class="t-lg c-1" style="margin:0;">${isEdit ? '단어 편집' : '새 단어 추가'}</h2>
            <button data-action="close-modal" class="icon-btn" aria-label="닫기">${Icons.close(15)}</button>
          </div>
          <div class="flex-col gap-3">
            <div>
              <label class="t-sm fw-700 c-2">DAY 선택</label>
              <select id="we-day-select" data-action="we-day-select" class="custom-select mt-1">
                ${dayOpts}
                <option value="__custom__" ${ed.isCustomDay ? 'selected' : ''}>새 DAY 직접 입력...</option>
              </select>
              ${ed.isCustomDay ? `<input id="we-custom-day" data-action="we-field" data-field="customDay" type="text" class="input mt-2" placeholder="예: DAY 4" value="${esc(ed.customDay || '')}" />` : ''}
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
              <div>
                <label class="t-sm fw-700 c-2">${isJa ? '단어 (한자/가나) *' : '영단어 *'}</label>
                <input id="we-word" data-action="we-field" data-field="word" type="text" class="input mt-1 ${isJa ? 'jp-text' : ''}" placeholder="${isJa ? '예: 準備' : '예: negotiate'}" value="${esc(ed.word || '')}" />
              </div>
              <div>
                <label class="t-sm fw-700 c-2">뜻 *</label>
                <input id="we-meaning" data-action="we-field" data-field="meaning" type="text" class="input mt-1" placeholder="${isJa ? '예: 명. 준비' : '예: v. 협상하다'}" value="${esc(ed.meaning || '')}" />
              </div>
            </div>
            ${isJa ? `
              <div>
                <label class="t-sm fw-700 c-2">읽기 / 후리가나 (선택)</label>
                <input id="we-reading" data-action="we-field" data-field="reading" type="text" class="input mt-1 jp-text" placeholder="예: じゅんび (히라가나/가타카나)" value="${esc(ed.reading || '')}" />
              </div>
            ` : ''}
            <div>
              <label class="t-sm fw-700 c-2">예문 (선택)</label>
              <textarea id="we-example" data-action="we-field" data-field="example" rows="2" class="textarea mt-1 ${isJa ? 'jp-text' : ''}" placeholder="${isJa ? '일본어 예문을 입력하세요' : '영어 예문을 입력하세요'}">${esc(ed.example || '')}</textarea>
            </div>
            <div>
              <label class="t-sm fw-700 c-2">해석 (선택)</label>
              <input id="we-translation" data-action="we-field" data-field="translation" type="text" class="input mt-1" placeholder="예문 한국어 해석" value="${esc(ed.translation || '')}" />
            </div>
            <div>
              <label class="t-sm fw-700 c-2">내 1줄 메모 (선택)</label>
              <input id="we-memo" data-action="we-field" data-field="memo" type="text" class="input mt-1" placeholder="암기 팁이나 혼동 어휘 메모" value="${esc(ed.memo || '')}" />
            </div>
          </div>
          ${isEdit && ed.confirmDelete ? `
            <div class="delete-confirm-bar">
              <span class="t-sm fw-700" style="color:var(--danger);">정말 '${esc(ed.word)}' 단어를 삭제할까요?</span>
              <div class="flex gap-2">
                <button type="button" data-action="we-delete-cancel" class="btn btn-outline btn-xs">취소</button>
                <button type="button" data-action="we-delete-confirm" class="btn btn-rose btn-xs">삭제 확정</button>
              </div>
            </div>
          ` : ''}
          <div class="flex items-center justify-between gap-2 mt-1">
            ${isEdit && !ed.confirmDelete
              ? `<button type="button" data-action="we-delete-ask" class="btn btn-rose-soft btn-sm">${Icons.trash(14)}<span>단어 삭제</span></button>`
              : `<span></span>`}
            <div class="flex gap-2">
              <button type="button" data-action="close-modal" class="btn btn-outline btn-sm">취소</button>
              <button type="button" data-action="we-save" class="btn btn-primary btn-sm">${isEdit ? '수정 저장' : '단어 추가'}</button>
            </div>
          </div>
        `;
      }
    } else if (State.modal === 'csv') {
      const cState = State.csv;
      const hdr = cState.rows[0] || [];
      const hasHeader = cState.hasHeader !== false;
      const cols = cState.cols || { day: -1, word: 0, reading: -1, meaning: 1, example: -1, trans: -1 };
      const isJaCat = isJapanesePurpose(cState.purpose);
      const showReadingCol = isJaCat || cols.reading !== -1 || cState.hasKanaParenCandidate;
      const report = cState.rows.length ? CSV.extractWordsWithReport(cState) : null;

      const opts = (def, noneLbl) => (noneLbl ? `<option value="-1" ${def === -1 ? 'selected' : ''}>${noneLbl}</option>` : '') +
        hdr.map((h, i) => `<option value="${i}" ${i === def ? 'selected' : ''}>열 ${i + 1}${h ? ` (${esc(h)})` : ''}</option>`).join('');
      const csvNameVal = cState.name || cState.filename.replace(/\.(csv|tsv|xlsx|xls|ods)$/i, '');

      const previewHtml = hasHeader
        ? cState.rows.slice(0, 4).map((r, ri) => `<tr>${r.map(c => ri === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('')
        : `<tr>${hdr.map((_, i) => `<th>열 ${i + 1}</th>`).join('')}</tr>` +
          cState.rows.slice(0, 3).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');

      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">새 단어장 추가</h2>
          <button data-action="close-modal" class="icon-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <label class="card-soft text-center flex-col items-center gap-2" style="border:1.5px dashed var(--border-hover); cursor:pointer; padding:22px 16px;">
          <input id="csv-file-input" type="file" accept=".csv,.tsv,.xlsx,.xls,.ods" class="hidden" />
          <span style="color:var(--brand);">${Icons.upload(28)}</span>
          <p class="t-base fw-700 c-1" style="margin:0;">엑셀(.xlsx · .xls) 또는 CSV 파일 선택</p>
          <p class="t-sm c-3" style="margin:0;">${esc(cState.filename || '오프라인 로컬 파싱 · 한글 인코딩 자동 인식')}</p>
        </label>
        <div class="flex justify-between items-center flex-wrap gap-2">
          <span class="t-xs c-3">표준 양식이 필요하신가요?</span>
          <div class="flex items-center gap-2">
            <button type="button" data-action="download-sample-template" data-lang="en" class="btn btn-outline btn-xs">${Icons.download(13)}<span>영어 양식 (.xlsx)</span></button>
            <button type="button" data-action="download-sample-template" data-lang="ja" class="btn btn-outline btn-xs">${Icons.download(13)}<span>JLPT 양식 (.xlsx)</span></button>
          </div>
        </div>
        ${cState.rows.length > 0 && report ? `
          ${cState.isExcel && cState.sheetNames.length > 1 ? `
            <div class="card-soft flex-col gap-2" style="padding:12px 14px;">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="t-xs fw-700 c-2 flex items-center gap-1">${Icons.sheet(14)}<span>엑셀 시트 (${cState.sheetNames.length}개 감지)</span></span>
                <label class="flex items-center gap-2 t-xs fw-700 c-1" style="cursor:pointer;">
                  <input id="csv-sheet-as-day" type="checkbox" ${cState.sheetAsDay ? 'checked' : ''} style="accent-color:var(--brand); width:15px; height:15px;" />
                  <span>모든 시트를 시트명 DAY로 묶기</span>
                </label>
              </div>
              ${!cState.sheetAsDay ? `
                <select id="csv-sheet-select" class="custom-select input-compact">
                  ${cState.sheetNames.map(sn => `<option value="${esc(sn)}" ${cState.selectedSheet === sn ? 'selected' : ''}>${esc(sn)} (${(cState.rawSheetMap?.[sn] || []).length}행)</option>`).join('')}
                </select>
              ` : ''}
            </div>
          ` : ''}

          <div class="flex items-center justify-between card-soft flex-wrap gap-2" style="padding:10px 14px;">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="t-sm fw-700 c-1">인식 단어 <strong style="color:var(--brand);">${report.words.length}개</strong></span>
              <span class="t-xs c-3 mono">(${report.dayOrder.length} DAY · 총 ${report.totalDataRows}행)</span>
              ${report.skipped.length > 0 ? `
                <button type="button" data-action="csv-toggle-skipped" class="badge badge-amber" style="cursor:pointer;">제외 ${report.skipped.length}건 확인</button>
              ` : `<span class="badge badge-mint" style="height:22px; font-size:11px;">누락 0건</span>`}
            </div>
            ${!cState.isExcel ? `
              <div class="flex gap-1">
                <button data-action="csv-enc" data-enc="utf-8" class="btn btn-xs ${cState.encoding === 'utf-8' ? 'btn-primary' : 'btn-outline'}">UTF-8</button>
                <button data-action="csv-enc" data-enc="euc-kr" class="btn btn-xs ${cState.encoding === 'euc-kr' ? 'btn-primary' : 'btn-outline'}">EUC-KR</button>
              </div>
            ` : `<span class="badge badge-muted mono" style="height:22px; font-size:11px;">Excel</span>`}
          </div>

          ${report.skipped.length > 0 && cState.skippedOpen ? `
            <div class="card-soft flex-col gap-1" style="padding:10px 12px; max-height:130px; overflow-y:auto; background:var(--amber-soft); border-color:var(--amber-border);">
              <div class="t-xs fw-700" style="color:var(--amber);">제외된 행 내역 (단어 또는 뜻 누락 행만 제외되며 원본은 수정되지 않습니다)</div>
              ${report.skipped.slice(0, 20).map(sk => `
                <div class="t-xs c-2 mono">${sk.rowNum}행 · ${esc(sk.reason)} — ${esc(sk.preview)}</div>
              `).join('')}
              ${report.skipped.length > 20 ? `<div class="t-xs c-3">외 ${report.skipped.length - 20}건 더 있음</div>` : ''}
            </div>
          ` : ''}

          <div class="flex-col gap-2">
            <label class="csv-header-toggle">
              <input id="csv-has-header" type="checkbox" data-action="csv-toggle-header" ${hasHeader ? 'checked' : ''} />
              <span class="t-sm fw-600 c-1">첫 행은 열 제목(헤더)입니다</span>
              <span class="t-xs c-3" style="margin-left:auto;">${hasHeader ? '2행부터 저장' : '1행부터 저장'}</span>
            </label>
            ${cState.hasFillDownCandidate ? `
              <label class="csv-header-toggle">
                <input id="csv-fill-down" type="checkbox" ${cState.fillDownDay ? 'checked' : ''} />
                <span class="t-sm fw-600 c-1">비어 있는 DAY 칸에 위 행의 DAY 자동 채우기</span>
              </label>
            ` : ''}
            ${cState.hasKanaParenCandidate ? `
              <label class="csv-header-toggle">
                <input id="csv-split-kana" type="checkbox" ${cState.splitKanaParen ? 'checked' : ''} />
                <span class="t-sm fw-600 c-1">괄호 속 순수 가나 읽기 자동 분리 (예: 準備(じゅんび))</span>
              </label>
            ` : ''}
          </div>

          <div style="overflow-x:auto; border:1px solid var(--border); border-radius:var(--r-md);">
            <table class="preview-table">${previewHtml}</table>
          </div>
          <div class="flex-col gap-3">
            <div>
              <label class="t-sm fw-700 c-2">단어장 이름</label>
              <input id="csv-name" type="text" class="input mt-1" value="${esc(csvNameVal)}" />
            </div>
            <div>
              <label class="t-sm fw-700 c-2 mb-1" style="display:block;">카테고리 (영어 · JLPT)</label>
              ${renderPurposePills('csv-purpose', cState.purpose)}
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
              <div><label class="t-xs fw-700 c-3">DAY 열</label><select id="col-day" data-csv-col="day" class="custom-select mt-1">${opts(cols.day, '자동 (30개씩)')}</select></div>
              <div><label class="t-xs fw-700 c-3">${isJaCat ? '단어(표기) 열 *' : '영단어 열 *'}</label><select id="col-word" data-csv-col="word" class="custom-select mt-1">${opts(cols.word)}</select></div>
              ${showReadingCol ? `
                <div><label class="t-xs fw-700 c-3">읽기(후리가나) 열</label><select id="col-reading" data-csv-col="reading" class="custom-select mt-1">${opts(cols.reading, '없음')}</select></div>
              ` : ''}
              <div><label class="t-xs fw-700 c-3">뜻 열 *</label><select id="col-meaning" data-csv-col="meaning" class="custom-select mt-1">${opts(cols.meaning)}</select></div>
              <div><label class="t-xs fw-700 c-3">예문 열</label><select id="col-example" data-csv-col="example" class="custom-select mt-1">${opts(cols.example, '없음')}</select></div>
              <div ${showReadingCol ? '' : 'style="grid-column:span 2;"'}><label class="t-xs fw-700 c-3">해석 열</label><select id="col-trans" data-csv-col="trans" class="custom-select mt-1">${opts(cols.trans, '없음')}</select></div>
            </div>
          </div>
          <button data-action="csv-save" class="btn btn-primary btn-lg w-full" ${report.words.length === 0 ? 'disabled' : ''}>단어장 생성 완료 (${report.words.length}단어)</button>
        ` : ''}
      `;
    } else if (State.modal === 'renameBook') {
      const b = State.store.books.find(x => x.id === State.targetBookId);
      if (b) {
        inner = `
          <h2 class="t-lg c-1" style="margin:0;">단어장 정보 수정</h2>
          <div>
            <label class="t-sm fw-700 c-2">단어장 이름</label>
            <input id="rename-book-input" type="text" class="input mt-1" value="${esc(State.renameDraftName || b.name)}" />
          </div>
          <div>
            <div class="t-sm fw-700 c-2 mb-2">카테고리</div>
            ${renderPurposePills('set-rename-purpose', State.renamePurpose)}
          </div>
          <div class="flex gap-2">
            <button data-action="close-modal" class="btn btn-outline btn-sm flex-1">취소</button>
            <button data-action="confirm-rename-book" class="btn btn-primary btn-sm flex-1">저장</button>
          </div>
        `;
      }
    } else if (State.modal === 'confirmResetBook') {
      const b = State.store.books.find(x => x.id === State.targetBookId);
      inner = `
        <h2 class="t-lg c-1" style="margin:0;">진도 초기화</h2>
        <p class="t-base c-2" style="margin:0;"><strong>${esc(b?.name || '')}</strong>의 모든 회독 진도, 숙련도, 모의고사 추이를 초기화할까요? (단어·메모·별표는 유지되며, 초기화 직전 타임머신에 자동 백업됩니다)</p>
        <div class="flex gap-2 mt-2">
          <button data-action="close-modal" class="btn btn-outline btn-sm flex-1">취소</button>
          <button data-action="confirm-reset-book" class="btn btn-rose btn-sm flex-1">초기화</button>
        </div>
      `;
    } else if (State.modal === 'confirmDeleteBook') {
      const b = State.store.books.find(x => x.id === State.targetBookId);
      inner = `
        <h2 class="t-lg c-1" style="margin:0;">단어장 삭제</h2>
        <p class="t-base c-2" style="margin:0;"><strong>${esc(b?.name || '')}</strong> 단어장을 삭제할까요? (삭제 직전 타임머신 스냅샷에 자동 백업됩니다)</p>
        <div class="flex gap-2 mt-2">
          <button data-action="close-modal" class="btn btn-outline btn-sm flex-1">취소</button>
          <button data-action="confirm-delete-book" class="btn btn-rose btn-sm flex-1">삭제</button>
        </div>
      `;
    } else if (State.modal === 'confirmResetAll') {
      inner = `
        <h2 class="t-lg c-1" style="margin:0;">전체 데이터 초기화</h2>
        <p class="t-base c-2" style="margin:0;">모든 단어장과 학습 기록을 삭제하고 기본 샘플 단어장 상태로 되돌릴까요? (초기화 직전 타임머신 스냅샷에 자동 백업됩니다)</p>
        <div class="flex gap-2 mt-2">
          <button data-action="close-modal" class="btn btn-outline btn-sm flex-1">취소</button>
          <button data-action="confirm-reset-all" class="btn btn-rose btn-sm flex-1">전체 초기화</button>
        </div>
      `;
    } else if (State.modal === 'confirmScanComplete') {
      const f = State.focus;
      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">DAY 퀴즈로 넘어갈까요?</h2>
          <button data-action="close-modal" class="icon-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <p class="t-base c-2" style="margin:0;">
          <strong>${esc(f.day)}</strong> 단어 보기(${f.scanItems.length}단어)를 모두 마쳤습니다. 바로 DAY 퀴즈로 넘어갈까요?
        </p>
        <div class="flex-col gap-2 mt-2">
          <button type="button" data-action="confirm-scan-to-quiz" class="btn btn-primary btn-lg w-full">DAY 퀴즈 시작</button>
          <div class="flex gap-2">
            <button type="button" data-action="close-modal" class="btn btn-outline btn-sm flex-1">단어 다시 보기</button>
            <button type="button" data-action="exit-focus" class="btn btn-outline btn-sm flex-1">대시보드로 나가기</button>
          </div>
        </div>
      `;
    } else if (State.modal === 'confirmScanSkip') {
      const f = State.focus;
      const remain = f.scanLastDone ? 0 : Math.max(0, f.scanItems.length - f.scanIdx);
      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">DAY 퀴즈로 바로 넘어갈까요?</h2>
          <button data-action="close-modal" class="icon-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <p class="t-base c-2" style="margin:0;">
          ${remain > 0
            ? `아직 보지 않은 단어가 ${remain}개 남아 있습니다. 건너뛰고 바로 <strong>${esc(f.day)} DAY 퀴즈</strong>로 이동할까요?`
            : `<strong>${esc(f.day)} DAY 퀴즈</strong>로 바로 이동할까요?`}
        </p>
        <div class="flex gap-2 mt-2">
          <button type="button" data-action="close-modal" class="btn btn-outline btn-sm flex-1">계속 보기</button>
          <button type="button" data-action="confirm-scan-skip" class="btn btn-primary btn-sm flex-1">DAY 퀴즈 시작</button>
        </div>
      `;
    } else if (State.modal === 'confirmQuizToSentence') {
      const f = State.focus;
      const acc = f.totalAnswered ? Math.round((f.totalCorrect / f.totalAnswered) * 100) : 100;
      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">문장 훈련으로 넘어갈까요?</h2>
          <button data-action="close-modal" class="icon-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <p class="t-base c-2" style="margin:0;">
          <strong>${esc(f.day)} DAY 퀴즈</strong>를 마쳤습니다 (정답률 <strong style="color:var(--brand);">${acc}%</strong>). 이어서 어절 조립 문장 훈련을 진행할까요?
        </p>
        <div class="flex-col gap-2 mt-2">
          <button type="button" data-action="confirm-quiz-to-sentence" class="btn btn-primary btn-lg w-full">문장 훈련 시작</button>
          <button type="button" data-action="confirm-quiz-finish-only" class="btn btn-outline btn-sm w-full">여기서 학습 마무리</button>
        </div>
      `;
    } else if (State.modal === 'confirmSentenceComplete') {
      const f = State.focus;
      const doneCnt = f.s3Idx + (f.s3Answered ? 1 : 0);
      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">학습을 완료 처리할까요?</h2>
          <button data-action="close-modal" class="icon-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <p class="t-base c-2" style="margin:0;">
          현재까지 <strong>${doneCnt}/${f.s3Items.length}문장</strong>을 학습했습니다. <strong>${esc(f.day)}</strong> 학습을 마무리하고 완료 리포트로 이동할까요?
        </p>
        <div class="flex gap-2 mt-2">
          <button type="button" data-action="close-modal" class="btn btn-outline btn-sm flex-1">계속 훈련하기</button>
          <button type="button" data-action="confirm-sentence-complete" class="btn btn-primary btn-sm flex-1">완료 처리</button>
        </div>
      `;
    }

    if (!inner) return '';
    return `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal-panel flex-col gap-4">${inner}</div>
      </div>
    `;
  };

  App.Modals = { renderModalHtml };
})();
