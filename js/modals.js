(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});
  const { CFG, Icons, Utils, State, Domain, Storage, Gemini } = App;
  const { esc } = Utils;

  const PATCH_TYPE_BADGE = {
    Added: 'badge-mint',
    Improved: 'badge-brand',
    Fixed: 'badge-amber'
  };

  const renderModalHtml = () => {
    if (!State.modal) return '';

    let inner = '';
    if (State.modal === 'patchNotes') {
      const notes = App.PATCH_NOTES || [];
      inner = `
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            ${Icons.logo(30)}
            <div>
              <div class="flex items-center gap-2">
                <h2 class="t-lg c-1" style="margin:0; font-size:19px;">패치노트</h2>
                <span class="badge badge-brand tnum">${esc(CFG.VERSION)}</span>
              </div>
              <p class="t-xs c-3" style="margin:2px 0 0;">보카 트레이너 버전별 변경 이력</p>
            </div>
          </div>
          <button type="button" data-action="close-modal" class="pill-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <div class="flex-col gap-3">
          ${notes.map((n, idx) => `
            <div class="patch-card ${idx === 0 ? 'latest' : ''}">
              <div class="patch-ver-row">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="badge ${idx === 0 ? 'badge-brand' : 'badge-muted'} tnum">${esc(n.version)}</span>
                  <strong class="t-sm fw-700 c-1">${esc(n.title)}</strong>
                </div>
                ${idx === 0 ? `<span class="badge badge-mint" style="font-size:11px;">현재 버전</span>` : ''}
              </div>
              ${n.summary ? `<p class="t-xs c-2" style="margin:0; line-height:1.5;">${esc(n.summary)}</p>` : ''}
              <div class="flex-col gap-2">
                ${(n.sections || []).map(sec => `
                  <div class="patch-section">
                    <div class="flex items-center gap-2">
                      <span class="badge ${PATCH_TYPE_BADGE[sec.type] || 'badge-muted'} patch-type-badge">${esc(sec.type)}</span>
                      <span class="t-xs fw-700 c-2">${esc(sec.label)}</span>
                    </div>
                    <ul class="patch-list">
                      ${sec.items.map(item => `<li>${esc(item)}</li>`).join('')}
                    </ul>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (State.modal === 'storage') {
      const bk = Domain.getBackupStatus(Storage.fileHandle);
      const lastBackupText = State.store.lastBackupAt ? `${State.store.lastBackupAt}` : '아직 JSON 백업 기록 없음';
      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">데이터 저장 · 백업</h2>
          <button data-action="close-modal" class="pill-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <div class="card-soft flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2">
            <span class="status-dot ${bk.dotClass}"></span>
            <span class="t-sm fw-700 c-1">${esc(bk.pillLabel)}</span>
          </div>
          <span class="t-xs c-3 tnum">마지막 백업: ${esc(lastBackupText)}</span>
        </div>
        ${CFG.FS_OK ? `
          <div class="card-soft">
            <p class="t-sm fw-700 c-1" style="margin:0 0 4px;">실시간 로컬 파일 연동 (크롬 · 엣지)</p>
            <p class="t-sm c-2" style="margin:0;">내 PC 폴더의 JSON 파일에 매 변경마다 자동으로 덮어쓰기 저장합니다.</p>
          </div>
          <div class="flex gap-2 flex-wrap">
            ${Storage.savedHandle && !Storage.fileHandle ? `<button data-action="fs-reconnect" class="btn btn-primary btn-sm w-full">이전 파일 다시 연결</button>` : ''}
            <button data-action="fs-create" class="btn btn-primary btn-sm flex-1">새 저장 파일 만들기</button>
            <button data-action="fs-open" class="btn btn-outline btn-sm flex-1">기존 파일 연결하기</button>
          </div>
        ` : `
          <div class="card-soft" style="background:var(--amber-soft); border-color:var(--amber-border);">
            <p class="t-sm fw-700" style="color:var(--amber); margin:0 0 4px;">브라우저 자동 저장 활성화 (주기적 로컬 백업 권장)</p>
            <p class="t-sm c-2" style="margin:0;">사파리·모바일 환경에서는 브라우저 이중 자동 저장이 작동 중입니다. 주기적으로 JSON 백업을 내려받거나 화면에 끌어다 놓아 복원하세요.</p>
          </div>
        `}
        <div class="flex gap-2">
          <button data-action="export-json" class="btn btn-primary btn-sm flex-1">${Icons.download(15)}<span>JSON 백업 저장</span></button>
          <label class="btn btn-outline btn-sm flex-1" style="cursor:pointer;">
            <span>JSON 복원하기</span>
            <input id="json-import-input" type="file" accept=".json" class="hidden" />
          </label>
        </div>
        <p class="t-xs c-3" style="margin:0;">개인 Gemini API 키는 보안을 위해 백업 파일에서 자동 제외됩니다.</p>
        <div style="padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:flex-end;">
          <button data-action="open-modal" data-modal="confirmResetAll" class="btn btn-rose-soft btn-xs">전체 데이터 초기화</button>
        </div>
      `;
    } else if (State.modal === 'api') {
      const keyVal = State.apiModal.draftKey;
      const m = State.apiModal.model;
      const discovered = State.apiModal.availableModels || [];
      const modelOptions = discovered.length
        ? discovered.map(item => ({ id: item.id, label: item.id }))
        : Gemini.PRESET_MODELS;

      const hasSelected = modelOptions.some(opt => opt.id === m);
      const displayModels = hasSelected || !m
        ? modelOptions
        : [{ id: m, label: `${m} (현재 선택)` }, ...modelOptions];

      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">개인 Gemini API 연동</h2>
          <button data-action="close-modal" class="pill-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <p class="t-sm c-2" style="margin:0;">API 키는 <strong>내 기기 브라우저에만 저장</strong>되며 백업 파일에 포함되지 않습니다. 키 없이도 오프라인 학습과 AI 연동 정밀 학습 진단 복사를 100% 사용할 수 있습니다.</p>
        <div class="card-soft t-xs c-2" style="line-height:1.65;">
          <strong class="c-1">무료 API 키 발급 방법:</strong><br/>
          1. Google AI Studio (aistudio.google.com) 로그인<br/>
          2. 좌측 메뉴 <strong>Get API key → Create API key</strong> 클릭<br/>
          3. 생성된 키를 아래에 붙여넣고 연결 테스트 진행
        </div>
        <div>
          <label class="t-sm fw-700 c-2">API 키</label>
          <div class="flex gap-2 mt-1">
            <input id="api-key-input" data-action="api-key-draft" type="${State.apiModal.showKey ? 'text' : 'password'}" class="input flex-1" placeholder="AIzaSy..." value="${esc(keyVal)}" autocomplete="off" />
            <button type="button" data-action="toggle-api-vis" class="btn btn-outline btn-sm">${State.apiModal.showKey ? '숨기기' : '보기'}</button>
          </div>
        </div>
        <div>
          <div class="flex items-center justify-between gap-2 mb-2">
            <span class="t-sm fw-700 c-2">${discovered.length ? '내 키에서 사용 가능한 모델' : '사용 모델'}</span>
            <button type="button" data-action="fetch-api-models" class="btn btn-outline btn-xs" ${State.apiModal.loadingModels ? 'disabled' : ''}>
              ${State.apiModal.loadingModels ? '조회 중...' : '사용 가능 모델 조회'}
            </button>
          </div>
          <div class="choice-group">
            ${displayModels.map(opt => `
              <button type="button" data-action="select-api-model" data-model="${esc(opt.id)}" class="choice-pill ${m === opt.id ? 'active' : ''}">${esc(opt.label)}</button>
            `).join('')}
          </div>
          <p class="t-xs c-3 mt-2" style="margin-bottom:0;">모델 종료(404)나 무료 할당량 초과(429) 시 내 키에서 여유 있는 경량 모델로 자동 우회 시도합니다.</p>
        </div>
        ${State.apiModal.statusText ? `<div class="api-status-msg" style="color:${State.apiModal.statusType === 'ok' ? 'var(--success)' : State.apiModal.statusType === 'err' ? 'var(--danger)' : 'var(--brand)'};">${esc(State.apiModal.statusText)}</div>` : ''}
        <div class="flex gap-2 flex-wrap">
          <button type="button" data-action="test-save-api" class="btn btn-primary btn-sm flex-1">연결 테스트 및 저장</button>
          ${State.apiModal.canForceSave ? `<button type="button" data-action="force-save-api" class="btn btn-outline btn-sm">키만 먼저 저장</button>` : ''}
          <button type="button" data-action="clear-api" class="btn btn-rose-soft btn-sm">키 삭제</button>
        </div>
      `;
    } else if (State.modal === 'wordEditor' && State.wordEditor) {
      const ed = State.wordEditor;
      const book = Domain.getBook();
      const dayOpts = (book?.dayOrder || ['DAY 1']).map(d =>
        `<option value="${esc(d)}" ${!ed.isCustomDay && ed.day === d ? 'selected' : ''}>${esc(d)}</option>`
      ).join('');
      const isEdit = ed.mode === 'edit';

      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">${isEdit ? '단어 편집' : '새 단어 추가'}</h2>
          <button type="button" data-action="close-modal" class="pill-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <div class="flex-col gap-3">
          <div>
            <label class="t-sm fw-700 c-2">DAY</label>
            <select id="we-day-select" data-action="we-day-select" class="custom-select mt-1">
              ${dayOpts}
              <option value="__custom__" ${ed.isCustomDay ? 'selected' : ''}>새 DAY 직접 입력...</option>
            </select>
            ${ed.isCustomDay ? `<input id="we-custom-day" data-action="we-field" data-field="customDay" type="text" class="input mt-2" placeholder="예: DAY 4" value="${esc(ed.customDay || '')}" />` : ''}
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <div>
              <label class="t-sm fw-700 c-2">영단어 *</label>
              <input id="we-word" data-action="we-field" data-field="word" type="text" class="input mt-1" placeholder="예: negotiate" value="${esc(ed.word || '')}" />
            </div>
            <div>
              <label class="t-sm fw-700 c-2">뜻 *</label>
              <input id="we-meaning" data-action="we-field" data-field="meaning" type="text" class="input mt-1" placeholder="예: 협상하다" value="${esc(ed.meaning || '')}" />
            </div>
          </div>
          <div>
            <label class="t-sm fw-700 c-2">예문 (선택)</label>
            <textarea id="we-example" data-action="we-field" data-field="example" rows="2" class="textarea mt-1" placeholder="영어 예문을 입력하세요">${esc(ed.example || '')}</textarea>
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
    } else if (State.modal === 'csv') {
      const hdr = State.csv.rows[0] || [];
      const cols = State.csv.cols || { day: -1, word: 0, meaning: 1, example: -1, trans: -1 };
      const opts = (def, noneLbl) => (noneLbl ? `<option value="-1" ${def === -1 ? 'selected' : ''}>${noneLbl}</option>` : '') +
        hdr.map((h, i) => `<option value="${i}" ${i === def ? 'selected' : ''}>열 ${i + 1} (${esc(h)})</option>`).join('');
      const csvNameVal = State.csv.name || State.csv.filename.replace(/\.csv$/i, '');

      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">새 단어장 추가</h2>
          <button data-action="close-modal" class="pill-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <label class="card-soft text-center flex-col items-center gap-2" style="border:1.5px dashed var(--border-hover); cursor:pointer; padding:24px 16px;">
          <input id="csv-file-input" type="file" accept=".csv" class="hidden" />
          ${Icons.upload(28)}
          <p class="t-base fw-700 c-1" style="margin:0;">CSV 파일 선택 또는 끌어다 놓기</p>
          <p class="t-sm c-3" style="margin:0;">${esc(State.csv.filename || 'UTF-8 및 한국 엑셀(EUC-KR) 자동 인식')}</p>
        </label>
        <div class="flex justify-between items-center">
          <span class="t-xs c-3">양식이 필요하신가요?</span>
          <button data-action="download-sample-csv" class="btn btn-outline btn-xs">${Icons.download(13)}<span>샘플 CSV 다운로드</span></button>
        </div>
        ${State.csv.rows.length > 1 ? `
          <div class="flex items-center justify-between card-soft" style="padding:10px 14px;">
            <span class="t-sm fw-700 c-2">인식된 행: ${State.csv.rows.length - 1}개 (한글 깨짐 시 전환)</span>
            <div class="flex gap-1">
              <button data-action="csv-enc" data-enc="utf-8" class="btn btn-xs ${State.csv.encoding === 'utf-8' ? 'btn-primary' : 'btn-outline'}">UTF-8</button>
              <button data-action="csv-enc" data-enc="euc-kr" class="btn btn-xs ${State.csv.encoding === 'euc-kr' ? 'btn-primary' : 'btn-outline'}">EUC-KR</button>
            </div>
          </div>
          <div style="overflow-x:auto; border:1px solid var(--border); border-radius:12px;">
            <table class="preview-table">${State.csv.rows.slice(0, 4).map((r, ri) => `<tr>${r.map(c => ri === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>
          </div>
          <div>
            <label class="t-sm fw-700 c-2">단어장 이름</label>
            <input id="csv-name" data-action="csv-name-draft" type="text" class="input mt-1" value="${esc(csvNameVal)}" />
          </div>
          <div>
            <div class="t-sm fw-700 c-2 mb-2">카테고리</div>
            <div class="choice-group">
              ${['토익', '수능/내신', '토플/아이엘츠', '비즈니스', '기타'].map(p => `<button data-action="csv-purpose" data-val="${p}" class="choice-pill ${State.csv.purpose === p ? 'active' : ''}">${p}</button>`).join('')}
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
            <div><label class="t-xs fw-700 c-2">DAY 열</label><select id="col-day" data-action="csv-col-change" data-col="day" class="custom-select mt-1">${opts(cols.day, '없음 (30단어씩 분할)')}</select></div>
            <div><label class="t-xs fw-700 c-2">영단어 열 *</label><select id="col-word" data-action="csv-col-change" data-col="word" class="custom-select mt-1">${opts(cols.word, null)}</select></div>
            <div><label class="t-xs fw-700 c-2">뜻 열 *</label><select id="col-meaning" data-action="csv-col-change" data-col="meaning" class="custom-select mt-1">${opts(cols.meaning, null)}</select></div>
            <div><label class="t-xs fw-700 c-2">예문 열</label><select id="col-example" data-action="csv-col-change" data-col="example" class="custom-select mt-1">${opts(cols.example, '없음')}</select></div>
            <div><label class="t-xs fw-700 c-2">해석 열</label><select id="col-trans" data-action="csv-col-change" data-col="trans" class="custom-select mt-1">${opts(cols.trans, '없음')}</select></div>
          </div>
          <button data-action="csv-save" class="btn btn-primary btn-lg w-full">단어장 저장하기</button>
        ` : ''}
      `;
    } else if (State.modal === 'renameBook') {
      const b = State.store.books.find(x => x.id === State.targetBookId);
      if (b) {
        inner = `
          <div class="flex items-center justify-between">
            <h2 class="t-lg c-1" style="margin:0;">단어장 이름 · 태그 변경</h2>
            <button data-action="close-modal" class="pill-btn" aria-label="닫기">${Icons.close(15)}</button>
          </div>
          <div>
            <label class="t-sm fw-700 c-2">단어장 이름</label>
            <input id="rename-book-input" data-action="rename-draft" type="text" class="input mt-1" value="${esc(State.renameDraftName || b.name)}" />
          </div>
          <div>
            <div class="t-sm fw-700 c-2 mb-2">카테고리</div>
            <div class="choice-group">
              ${['토익', '수능/내신', '토플/아이엘츠', '비즈니스', '기타'].map(p => `<button data-action="set-rename-purpose" data-val="${p}" class="choice-pill ${State.renamePurpose === p ? 'active' : ''}">${p}</button>`).join('')}
            </div>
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
        <p class="t-base c-2" style="margin:0;"><strong>${esc(b?.name || '')}</strong>의 모든 회독 진도, 오답 기록, 모의고사 추이를 초기화할까요? (단어·메모·별표는 유지됩니다)</p>
        <div class="flex gap-2 mt-2">
          <button data-action="close-modal" class="btn btn-outline btn-sm flex-1">취소</button>
          <button data-action="confirm-reset-book" class="btn btn-rose btn-sm flex-1">초기화</button>
        </div>
      `;
    } else if (State.modal === 'confirmDeleteBook') {
      const b = State.store.books.find(x => x.id === State.targetBookId);
      inner = `
        <h2 class="t-lg c-1" style="margin:0;">단어장 삭제</h2>
        <p class="t-base c-2" style="margin:0;"><strong>${esc(b?.name || '')}</strong> 단어장을 영구적으로 삭제할까요?</p>
        <div class="flex gap-2 mt-2">
          <button data-action="close-modal" class="btn btn-outline btn-sm flex-1">취소</button>
          <button data-action="confirm-delete-book" class="btn btn-rose btn-sm flex-1">삭제</button>
        </div>
      `;
    } else if (State.modal === 'confirmResetAll') {
      inner = `
        <h2 class="t-lg c-1" style="margin:0;">전체 데이터 초기화</h2>
        <p class="t-base c-2" style="margin:0;">모든 단어장과 학습 기록을 삭제하고 기본 샘플 단어장 상태로 되돌릴까요?</p>
        <div class="flex gap-2 mt-2">
          <button data-action="close-modal" class="btn btn-outline btn-sm flex-1">취소</button>
          <button data-action="confirm-reset-all" class="btn btn-rose btn-sm flex-1">전체 초기화</button>
        </div>
      `;
    } else if (State.modal === 'confirmScanComplete') {
      const f = State.focus;
      const unk = f.scanUnknownIds.length;
      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">실전 퀴즈로 넘어갈까요?</h2>
          <button data-action="close-modal" class="pill-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <p class="t-base c-2" style="margin:0;">
          <strong>${esc(f.day)}</strong> 단어 스캔(${f.scanItems.length}단어)을 모두 마쳤습니다.
          ${unk > 0 ? `체크한 헷갈리는 단어 ${unk}개를 우선 출제해 실전 퀴즈를 진행할까요?` : '바로 실전 퀴즈로 넘어갈까요?'}
        </p>
        <div class="flex-col gap-2 mt-2">
          <button type="button" data-action="confirm-scan-to-quiz" class="btn btn-primary btn-lg w-full">실전 퀴즈 시작</button>
          <div class="flex gap-2">
            <button type="button" data-action="close-modal" class="btn btn-outline btn-sm flex-1">스캔 다시 보기</button>
            <button type="button" data-action="exit-focus" class="btn btn-outline btn-sm flex-1">대시보드로 나가기</button>
          </div>
        </div>
      `;
    } else if (State.modal === 'confirmScanSkip') {
      const f = State.focus;
      const remain = f.scanLastDone ? 0 : Math.max(0, f.scanItems.length - f.scanIdx);
      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">실전 퀴즈로 바로 넘어갈까요?</h2>
          <button data-action="close-modal" class="pill-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <p class="t-base c-2" style="margin:0;">
          ${remain > 0
            ? `아직 스캔하지 않은 단어가 ${remain}개 남아 있습니다. 단어 스캔을 건너뛰고 바로 <strong>${esc(f.day)} 실전 퀴즈</strong>로 이동할까요?`
            : `<strong>${esc(f.day)} 실전 퀴즈</strong>로 바로 이동할까요?`}
        </p>
        <div class="flex gap-2 mt-2">
          <button type="button" data-action="close-modal" class="btn btn-outline btn-sm flex-1">계속 스캔하기</button>
          <button type="button" data-action="confirm-scan-skip" class="btn btn-primary btn-sm flex-1">실전 퀴즈 시작</button>
        </div>
      `;
    } else if (State.modal === 'confirmQuizToSentence') {
      const f = State.focus;
      const acc = f.totalAnswered ? Math.round((f.totalCorrect / f.totalAnswered) * 100) : 0;
      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">문장 훈련으로 넘어갈까요?</h2>
          <button data-action="close-modal" class="pill-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <p class="t-base c-2" style="margin:0;">
          <strong>${esc(f.day)}</strong> 실전 퀴즈를 완료했습니다${f.totalAnswered ? ` (정답률 ${acc}%)` : ''}. 이어서 실전 문장 해석 훈련을 진행할까요?
        </p>
        <div class="flex-col gap-2 mt-2">
          <button type="button" data-action="confirm-quiz-to-sentence" class="btn btn-primary btn-lg w-full">문장 훈련 시작</button>
          <button type="button" data-action="confirm-quiz-finish-only" class="btn btn-outline btn-sm w-full">여기서 학습 마무리</button>
        </div>
      `;
    } else if (State.modal === 'confirmSentenceComplete') {
      const f = State.focus;
      inner = `
        <div class="flex items-center justify-between">
          <h2 class="t-lg c-1" style="margin:0;">학습을 완료 처리할까요?</h2>
          <button data-action="close-modal" class="pill-btn" aria-label="닫기">${Icons.close(15)}</button>
        </div>
        <p class="t-base c-2" style="margin:0;">
          남은 문장 훈련을 마치고 <strong>${esc(f.day)}</strong> 학습 완료 리포트로 이동할까요?
        </p>
        <div class="flex gap-2 mt-2">
          <button type="button" data-action="close-modal" class="btn btn-outline btn-sm flex-1">계속 훈련하기</button>
          <button type="button" data-action="confirm-sentence-complete" class="btn btn-primary btn-sm flex-1">학습 완료하기</button>
        </div>
      `;
    }

    if (!inner) return '';
    return `<div class="modal-backdrop" data-action="backdrop-close"><div class="modal-panel flex-col gap-4">${inner}</div></div>`;
  };

  App.Modals = { renderModalHtml };
})();
