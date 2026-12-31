(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});

  /* =========================================================================
     VERSION & DEVELOPER CHANGELOG (Folder Name = Version)
     ========================================================================= */
  const APP_VERSION = 'beta_5';

  const PATCH_NOTES = [
    {
      version: 'beta_5',
      title: 'UX 안정화 · 리포트 고도화 · 실사용 버그 일괄 수정',
      summary: 'macOS 스타일 앱 메뉴·패치노트 추가, 대용량 단어장 페이지네이션·DAY 필터, AI 진단 즉시 복습 연결 및 6종 실사용 QA 버그 해결',
      sections: [
        {
          type: 'Added',
          label: '추가됨',
          items: [
            '메인 화면 보카 트레이너 아이콘 클릭 시 버전 및 패치노트를 확인할 수 있는 드롭다운 메뉴와 상세 패치노트 모달 추가',
            '리포트 단어 목록에 DAY별 필터 및 40개 단위 페이지네이션(더 보기) 도입으로 대용량 단어장(1,000단어+) 렌더링 성능 최적화',
            'AI 정밀 학습 진단 결과의 최우선 집중 단어에 발음 듣기·별표 토글·집중 단어 바로 복습(Actionable CTA) 기능 연결',
            '정답률 · 모의고사 추이 그래프에 펼치기/접기 토글 추가 (펼침 시 X축 날짜·DAY 라벨과 최근 학습 이력 상세 목록 표시)',
            '실전 훈련 모의고사 카드에 현재 출제 대상 및 가용 단어 수 사전 안내 박스 추가'
          ]
        },
        {
          type: 'Improved',
          label: '개선됨',
          items: [
            '상단 백업 상태 표시를 누적 건수 대신 마지막 백업 시점 기준으로 개편해 불필요한 불안감과 헤더 공간 점유 해소',
            '모바일 퀴즈 오답 피드백 시트에 동적 뷰포트 높이 제한(dvh)·내부 스크롤·하단 고정 다음 버튼 적용으로 AI 팁 및 가상 키보드 충돌 해결',
            '숙어·구동사 직접 입력(typing) 힌트에서 공백을 제외한 단어 수·실제 글자 수 및 각 단어 첫 글자 힌트 제공',
            '중간 가로 폭(841px~1179px)에서 상단 헤더 탭과 우측 액션 버튼이 겹치지 않도록 반응형 그리드 분기점 최적화'
          ]
        },
        {
          type: 'Fixed',
          label: '수정됨',
          items: [
            '2·3회독 퀴즈 중 유형 전환 시 남은 타이머가 초기 시간으로 리셋되던 오류 및 정답 제출 후 유형 버튼 활성화 상태 미반영 수정',
            '오프라인 문장 훈련의 완벽 이해·애매함 자가 평가 버튼이 어휘 숙련도(wordStats)에 반영되지 않던 문제 해결',
            '단어 짝맞추기 같은 라운드 내 첫 뜻이 동일한 단어가 중복 출제될 때 전체 뜻·구분 힌트를 자동 표시하도록 보완',
            'CSV 가져오기 모달에서 카테고리 버튼 클릭 시 사용자가 수동 지정한 열 매핑이 초기화되던 버그 수정',
            '미학습 단어장에서 학습한 DAY 전체 모의고사 시작 시 무경고로 전체 단어가 출제되던 동작을 명확한 안내 후 차단하도록 수정'
          ]
        }
      ]
    },
    {
      version: 'beta_4',
      title: 'Gemini 429 할당량 대응 · 시험별 특화 학습 엔진',
      summary: '무료 API 429 경량 모델 자동 우회, 카테고리별 실제 시험 출제 프로필, Same-DAY 변별력 오답 선지 및 채점-오답노트 자동 연동',
      sections: [
        {
          type: 'Added',
          label: '추가됨',
          items: [
            'Gemini API HTTP 429 발생 시 경량 모델 자동 우회, 모델별 쿨다운 회로 차단기, 대기 시간(retryDelay) 파싱 및 키만 먼저 저장 지원',
            '토익·수능/내신·토플/아이엘츠·비즈니스·기타 5개 시험 카테고리별 퀴즈 출제 비율 및 AI 프롬프트 프로필 적용',
            'DAY별 AI 실전 예문 영구 캐시(daySentences) 및 문장 훈련 AI 채점 점수(60점 미만 오답 / 85점 이상 숙련도 상승) 자동 연동'
          ]
        },
        {
          type: 'Fixed',
          label: '수정됨',
          items: [
            '퀴즈 0문제 완료 시 100% 및 완전 정복이 잘못 부여되던 버그 차단, 에빙하우스 복습 진급 기준(80% 이상) 도입',
            '어간 변화·구동사 인식 makeBlank 고도화 및 예문 미매칭 시 가짜 문장 폴백 제거(뜻 고르기 자동 전환)'
          ]
        }
      ]
    },
    {
      version: 'beta_3',
      title: 'AI 암기 팁 · 인앱 코치 진단 · 에빙하우스 · 단어 편집',
      summary: 'AI 1줄 암기 팁, 인앱 AI 코치 진단, 다국적 발음 악센트(US/UK/AU/랜덤), 별표 북마크, 에빙하우스 복습 추천 및 개별 단어 편집 추가',
      sections: [
        {
          type: 'Added',
          label: '추가됨',
          items: [
            'AI 1줄 암기 팁 영구 캐시, 인앱 AI 정밀 학습 진단(펼치기/접기), 발음 악센트 선택, 별표 북마크, 에빙하우스 복습 추천, 개별 단어 추가·편집·삭제',
            'Duotone SVG 아이콘 시스템 전면 통일(이모지 제거) 및 Gemini Thinking 전략 자동 협상 도입'
          ]
        }
      ]
    }
  ];

  /* =========================================================================
     EXAM-SPECIFIC LEARNING PROFILES (Grounded in TOEIC/CSAT/TOEFL/Business)
     ========================================================================= */
  const PURPOSE_PROFILES = {
    '토익': {
      tag: 'Part 5 빈칸 · LC 집중',
      quizPatterns: {
        1: ['blank', 'lc', 'meaning', 'blank', 'lc', 'meaning', 'blank', 'lc', 'blank', 'meaning'],
        2: ['blank', 'lc', 'blank', 'lc', 'meaning', 'blank', 'lc', 'blank', 'lc', 'meaning'],
        3: ['lc', 'typing', 'blank', 'lc', 'typing', 'lc', 'typing', 'blank', 'lc', 'typing']
      },
      mockPattern: ['blank', 'lc', 'blank', 'meaning', 'lc'],
      tipDirective: '토익 Part 5/7 기출 관점에서 빈출 전치사·동사 짝꿍(콜로케이션)과 토익 단골 혼동어(유사 철자·품사)를 우선 정리해 줘.',
      sentenceDirective: '토익 Part 5~7 실전 비즈니스 이메일·사내 공지·회의·계약·출장 상황의 자연스러운 단문으로 작성해 줘.',
      coachDirective: '토익 LC 순발력과 RC Part 5 품사·전치사·콜로케이션 함정 극복 관점에서 코칭해 줘.'
    },
    '수능/내신': {
      tag: '문맥 빈칸 · 다의어 · 서술형',
      quizPatterns: {
        1: ['meaning', 'blank', 'meaning', 'blank', 'meaning', 'lc', 'blank', 'meaning', 'blank', 'meaning'],
        2: ['blank', 'meaning', 'blank', 'typing', 'meaning', 'blank', 'meaning', 'blank', 'typing', 'meaning'],
        3: ['typing', 'blank', 'typing', 'meaning', 'typing', 'blank', 'typing', 'blank', 'typing', 'meaning']
      },
      mockPattern: ['blank', 'meaning', 'blank', 'meaning', 'typing'],
      tipDirective: '수능 평가원·내신 관점에서 헷갈리기 쉬운 다의어(문맥별 뜻 변화)와 핵심 반의어·파생어를 중심으로 정리해 줘.',
      sentenceDirective: '수능·평가원 독해 지문(인문·사회·과학·심리) 스타일의 논리적인 영어 문장으로 작성해 줘.',
      coachDirective: '수능 문맥 추론(다의어)과 내신 서술형 철자 정확도 향상 관점에서 코칭해 줘.'
    },
    '토플/아이엘츠': {
      tag: '학술 문맥 · 동의어 · 받아쓰기',
      quizPatterns: {
        1: ['blank', 'meaning', 'lc', 'blank', 'meaning', 'lc', 'blank', 'meaning', 'lc', 'blank'],
        2: ['blank', 'lc', 'typing', 'blank', 'meaning', 'lc', 'typing', 'blank', 'lc', 'typing'],
        3: ['typing', 'lc', 'blank', 'typing', 'lc', 'typing', 'lc', 'blank', 'typing', 'lc']
      },
      mockPattern: ['blank', 'lc', 'meaning', 'typing', 'blank'],
      tipDirective: 'TOEFL/IELTS 고득점 관점에서 필수 영어 동의어(Paraphrasing) 2개와 라틴·그리스 어근/접두사를 중심으로 정리해 줘.',
      sentenceDirective: 'TOEFL/IELTS 아카데믹 리딩·렉처(과학·역사·환경·경제) 스타일의 학술 문장으로 작성해 줘.',
      coachDirective: '아카데믹 패러프레이징(동의어 치환)과 IELTS 리스닝 받아쓰기 정확도 관점에서 코칭해 줘.'
    },
    '비즈니스': {
      tag: '실무 청취 · 이메일 · 협상',
      quizPatterns: {
        1: ['lc', 'blank', 'meaning', 'lc', 'blank', 'meaning', 'lc', 'blank', 'lc', 'meaning'],
        2: ['blank', 'lc', 'typing', 'blank', 'lc', 'blank', 'lc', 'typing', 'blank', 'lc'],
        3: ['lc', 'typing', 'blank', 'lc', 'typing', 'lc', 'blank', 'typing', 'lc', 'typing']
      },
      mockPattern: ['lc', 'blank', 'meaning', 'lc', 'blank'],
      tipDirective: '실무 영어 관점에서 이메일·회의·협상에서 바로 쓰는 핵심 청크 표현과 격식(뉘앙스) 차이를 정리해 줘.',
      sentenceDirective: '실제 글로벌 사내 이메일·화상회의·프레젠테이션·클라이언트 협상 상황의 실무 문장으로 작성해 줘.',
      coachDirective: '실무 리스닝 즉각 반응력과 이메일·미팅 출력 표현력 향상 관점에서 코칭해 줘.'
    },
    '기타': {
      tag: '균형 어휘 · 문맥 암기',
      quizPatterns: {
        1: ['meaning', 'blank', 'lc', 'meaning', 'blank', 'lc', 'meaning', 'blank', 'lc', 'meaning'],
        2: ['blank', 'lc', 'meaning', 'blank', 'lc', 'meaning', 'blank', 'lc', 'meaning', 'blank'],
        3: ['typing', 'lc', 'typing', 'lc', 'typing', 'lc', 'typing', 'lc', 'typing', 'lc']
      },
      mockPattern: ['blank', 'meaning', 'lc'],
      tipDirective: '한국어 학습자가 한 번에 기억할 수 있는 직관적인 어원·연상법과 일상 활용 짝꿍 표현을 정리해 줘.',
      sentenceDirective: '일상과 실용 독해에서 자연스럽게 쓰이는 명확한 영어 예문으로 작성해 줘.',
      coachDirective: '단기 기억을 장기 기억으로 전환하는 균형 잡힌 복습 루틴 관점에서 코칭해 줘.'
    }
  };

  const getPurposeProfile = (purpose) => PURPOSE_PROFILES[purpose] || PURPOSE_PROFILES['기타'];

  const CFG = {
    VERSION: APP_VERSION,
    STORE_KEY: 'voca_trainer_store_v6',
    API_KEY: 'voca_trainer_gemini_key_v6',
    API_MODEL: 'voca_trainer_gemini_model_v6',
    IDB_NAME: 'VocaTrainerDB_v6',
    IDB_STORE: 'kv',
    FS_OK: ('showSaveFilePicker' in window && 'showOpenFilePicker' in window),
    RADIAL_CIRC: 113.097,
    MATCH_DURATION_MS: 60000,
    MATCH_MAX_ROUNDS: 3,
    MATCH_PAIRS_PER_ROUND: 5,
    REVIEW_INTERVALS: [1, 3, 7, 14],
    REVIEW_PASS_ACC: 80,
    NOTES_PAGE_SIZE: 40,
    TTS_ACCENTS: [
      { id: 'en-US', label: '미국', short: 'US' },
      { id: 'en-GB', label: '영국', short: 'UK' },
      { id: 'en-AU', label: '호주', short: 'AU' },
      { id: 'random', label: '랜덤', short: '랜덤' }
    ]
  };

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const normDay = (d) => String(d == null ? 'DAY 1' : d).trim() || 'DAY 1';

  const normTypingAnswer = (s) => String(s == null ? '' : s)
    .trim()
    .toLowerCase()
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ');

  /** Format typing hint accurately for both single words and multi-word phrases */
  const formatTypingHint = (word) => {
    const clean = String(word || '').trim();
    if (!clean) return '';
    const tokens = clean.split(/\s+/);
    const letterCount = clean.replace(/[\s-]+/g, '').length;
    if (tokens.length > 1) {
      const masked = tokens.map(t => (t[0] || '') + '_'.repeat(Math.max(1, Math.min(4, t.length - 1)))).join(' ');
      return `${masked} (${tokens.length}단어 · ${letterCount}글자)`;
    }
    return `${clean[0] || ''}___ (${letterCount}글자)`;
  };

  const localDateKey = (date = new Date()) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const daysBetween = (fromKey, toKey = localDateKey()) => {
    if (!fromKey || !toKey) return 0;
    const [fy, fm, fd] = String(fromKey).split('-').map(Number);
    const [ty, tm, td] = String(toKey).split('-').map(Number);
    if (!fy || !fm || !fd || !ty || !tm || !td) return 0;
    return Math.floor((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
  };

  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const makeBlank = (sentence, word) => {
    if (!sentence || !word) return null;
    const clean = String(word).trim();
    if (!clean) return null;

    if (/\s+/.test(clean)) {
      const phraseRe = new RegExp(`\\b${escapeRegex(clean)}\\b`, 'i');
      if (phraseRe.test(sentence)) return sentence.replace(phraseRe, '______');
      const parts = clean.split(/\s+/);
      const head = parts[0];
      const tail = parts.slice(1).map(escapeRegex).join('\\s+');
      const stems = new Set([escapeRegex(head)]);
      if (head.length >= 4 && /e$/i.test(head)) stems.add(escapeRegex(head.slice(0, -1)));
      if (head.length >= 4 && /[^aeiou]y$/i.test(head)) stems.add(escapeRegex(head.slice(0, -1)) + 'i');
      const phrInflectRe = new RegExp(`\\b(?:${Array.from(stems).join('|')})[a-z]{0,4}\\s+${tail}\\b`, 'i');
      return phrInflectRe.test(sentence) ? sentence.replace(phrInflectRe, '______') : null;
    }

    const directRe = new RegExp(`\\b${escapeRegex(clean)}(?:s|es|ed|d|ing|er|est|ly)?\\b`, 'i');
    if (directRe.test(sentence)) return sentence.replace(directRe, '______');

    const variants = [];
    if (clean.length >= 4 && /e$/i.test(clean)) {
      variants.push(`${escapeRegex(clean.slice(0, -1))}(?:ing|ed|er|est|ation|al|able)`);
    }
    if (clean.length >= 4 && /[^aeiou]y$/i.test(clean)) {
      variants.push(`${escapeRegex(clean.slice(0, -1))}(?:ies|ied|ier|iest|ily)`);
    }
    if (clean.length >= 4 && /[aeiou][bcdfghlmnprstvz]$/i.test(clean)) {
      const lastChar = escapeRegex(clean.slice(-1));
      variants.push(`${escapeRegex(clean)}${lastChar}(?:ed|ing|er|est)`);
    }
    if (variants.length) {
      const varRe = new RegExp(`\\b(?:${variants.join('|')})\\b`, 'i');
      if (varRe.test(sentence)) return sentence.replace(varRe, '______');
    }

    if (clean.length >= 5) {
      const rootRe = new RegExp(`\\b${escapeRegex(clean.slice(0, -1))}[a-z]{1,5}\\b`, 'i');
      if (rootRe.test(sentence)) return sentence.replace(rootRe, '______');
    }
    return null;
  };

  const getTimerVisual = (remainMs, totalMs, urgentSec = 4) => {
    const safeTotal = Math.max(1, totalMs || 1);
    const clamped = Math.max(0, Math.min(safeTotal, remainMs));
    const ratio = clamped / safeTotal;
    const sec = Math.ceil(clamped / 1000);
    const urgent = ratio <= 0.25 || sec <= urgentSec;
    const color = urgent ? '#DC2626' : ratio <= 0.5 ? '#D97706' : '#4F46E5';
    return {
      remainMs: clamped,
      ratio,
      sec,
      urgent,
      color,
      dashOffset: (CFG.RADIAL_CIRC * (1 - ratio)).toFixed(2),
      barPct: (ratio * 100).toFixed(1)
    };
  };

  let toastTimer = null;
  const showToast = (msg) => {
    const el = document.getElementById('toast');
    if (!el) return;
    el.innerHTML = `${App.Icons ? App.Icons.check(15) : ''}<span>${esc(msg)}</span>`;
    el.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  };

  const copyText = (text, msg = '복사되었습니다') => {
    const el = document.getElementById('copy-helper');
    if (el) {
      el.value = text;
      el.select();
      try {
        if (document.execCommand('copy')) { showToast(msg); return; }
      } catch {}
    }
    try {
      navigator.clipboard?.writeText(text)
        .then(() => showToast(msg))
        .catch(() => showToast('복사에 실패했습니다'));
    } catch {
      showToast('복사에 실패했습니다');
    }
  };

  /* Multi-Accent TTS Engine (US / UK / AU / Random for TOEIC LC) */
  let cachedVoices = [];
  const refreshVoices = () => {
    try {
      if ('speechSynthesis' in window && typeof window.speechSynthesis.getVoices === 'function') {
        const v = window.speechSynthesis.getVoices();
        if (Array.isArray(v) && v.length) cachedVoices = v;
      }
    } catch {}
  };
  try {
    if ('speechSynthesis' in window) {
      refreshVoices();
      if ('onvoiceschanged' in window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = refreshVoices;
      }
    }
  } catch {}

  const pickVoiceForLang = (lang) => {
    if (!cachedVoices.length) refreshVoices();
    if (!cachedVoices.length) return null;
    const target = lang.toLowerCase();
    return cachedVoices.find(v => (v.lang || '').toLowerCase() === target)
      || cachedVoices.find(v => (v.lang || '').toLowerCase().replace('_', '-') === target)
      || cachedVoices.find(v => (v.lang || '').toLowerCase().startsWith(target))
      || null;
  };

  const getAccentLabel = (accentId) => {
    const found = CFG.TTS_ACCENTS.find(a => a.id === accentId);
    return found ? `${found.label} (${found.short})` : '미국 (US)';
  };

  const getAccentShort = (accentId) => {
    const found = CFG.TTS_ACCENTS.find(a => a.id === accentId);
    return found ? found.short : 'US';
  };

  const speak = (text, rate = 1.0, accentOverride = null) => {
    try {
      if (!('speechSynthesis' in window) || !text) return null;
      const pref = accentOverride || App.State?.store?.settings?.ttsAccent || 'en-US';
      const pool = ['en-US', 'en-GB', 'en-AU'];
      const chosenLang = pref === 'random'
        ? pool[Math.floor(Math.random() * pool.length)]
        : (pool.includes(pref) ? pref : 'en-US');

      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const voice = pickVoiceForLang(chosenLang);
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      } else {
        u.lang = chosenLang;
      }
      u.rate = rate;
      window.speechSynthesis.speak(u);
      return chosenLang.split('-')[1] || 'US';
    } catch {
      return null;
    }
  };

  const createSampleBook = () => ({
    id: 'book_ets_sample',
    name: 'ETS 토익 필수 보카 · 샘플',
    purpose: '토익',
    currentRound: 1,
    lastStudiedDay: null,
    dayOrder: ['DAY 1', 'DAY 2', 'DAY 3'],
    dayProgress: {},
    wordStats: {},
    memos: {},
    bookmarks: {},
    aiTips: {},
    daySentences: {},
    lastAiReport: null,
    history: [],
    words: [
      { id: 't1_1', day: 'DAY 1', word: 'submit', meaning: '제출하다', example: 'All applicants must submit their resumes by Friday.', translation: '모든 지원자는 금요일까지 이력서를 제출해야 한다.' },
      { id: 't1_2', day: 'DAY 1', word: 'revise', meaning: '수정하다, 변경하다', example: 'The team had to revise the project schedule.', translation: '팀은 프로젝트 일정을 수정해야 했다.' },
      { id: 't1_3', day: 'DAY 1', word: 'postpone', meaning: '연기하다, 미루다', example: 'We had to postpone the outdoor event due to rain.', translation: '비 때문에 야외 행사를 연기해야 했다.' },
      { id: 't1_4', day: 'DAY 1', word: 'confirm', meaning: '확인하다', example: 'Please call the front desk to confirm your reservation.', translation: '예약을 확인하려면 프런트에 전화해 주세요.' },
      { id: 't1_5', day: 'DAY 1', word: 'agenda', meaning: '안건, 의제', example: 'Please review the meeting agenda before we begin.', translation: '시작하기 전에 회의 안건을 검토해 주세요.' },
      { id: 't1_6', day: 'DAY 1', word: 'supervisor', meaning: '상사, 감독관', example: 'Ask your immediate supervisor before taking time off.', translation: '휴가를 내기 전에 직속 상사에게 문의하세요.' },
      { id: 't1_7', day: 'DAY 1', word: 'attend', meaning: '참석하다', example: 'All new employees are required to attend the orientation.', translation: '모든 신입사원은 오리엔테이션에 참석해야 한다.' },
      { id: 't1_8', day: 'DAY 1', word: 'applicant', meaning: '지원자', example: 'Each applicant will be interviewed by the manager.', translation: '각 지원자는 매니저와 면접을 볼 것이다.' },
      { id: 't1_9', day: 'DAY 1', word: 'department', meaning: '부서', example: 'The marketing department is located on the fourth floor.', translation: '마케팅 부서는 4층에 위치해 있다.' },
      { id: 't1_10', day: 'DAY 1', word: 'schedule', meaning: '일정을 잡다; 일정', example: 'Let us schedule a brief meeting for Tuesday morning.', translation: '화요일 오전에 짧은 회의를 잡읍시다.' },

      { id: 't2_1', day: 'DAY 2', word: 'complimentary', meaning: '무료의', example: 'Hotel guests receive complimentary breakfast every morning.', translation: '호텔 투숙객은 매일 아침 무료 조식을 제공받는다.' },
      { id: 't2_2', day: 'DAY 2', word: 'eligible', meaning: '자격이 있는', example: 'Full-time staff are eligible for the health benefit.', translation: '정규직 직원은 건강 복지 혜택을 받을 자격이 있다.' },
      { id: 't2_3', day: 'DAY 2', word: 'accommodate', meaning: '수용하다, 편의를 도모하다', example: 'The conference hall can accommodate up to 200 guests.', translation: '회의장은 최대 200명의 손님을 수용할 수 있다.' },
      { id: 't2_4', day: 'DAY 2', word: 'implement', meaning: '시행하다, 실행하다', example: 'Management will implement a new safety policy next month.', translation: '경영진은 다음 달 새로운 안전 정책을 시행할 것이다.' },
      { id: 't2_5', day: 'DAY 2', word: 'budget', meaning: '예산', example: 'The project was completed strictly within our budget.', translation: '그 프로젝트는 우리 예산 내에서 엄격히 완료되었다.' },
      { id: 't2_6', day: 'DAY 2', word: 'deadline', meaning: '마감 기한', example: 'We worked overtime to meet the project deadline.', translation: '우리는 프로젝트 마감 기한을 맞추기 위해 야근했다.' },
      { id: 't2_7', day: 'DAY 2', word: 'notify', meaning: '알리다, 통지하다', example: 'We will notify you as soon as your order ships.', translation: '주문이 발송되는 대로 알려드리겠습니다.' },
      { id: 't2_8', day: 'DAY 2', word: 'evaluate', meaning: '평가하다', example: 'Managers evaluate employee performance twice a year.', translation: '매니저들은 1년에 두 번 직원 성과를 평가한다.' },
      { id: 't2_9', day: 'DAY 2', word: 'approve', meaning: '승인하다', example: 'The committee will approve the budget proposal today.', translation: '위원회는 오늘 예산 제안서를 승인할 것이다.' },
      { id: 't2_10', day: 'DAY 2', word: 'register', meaning: '등록하다', example: 'Participants can register for the workshop online.', translation: '참가자들은 온라인으로 워크숍에 등록할 수 있다.' },

      { id: 't3_1', day: 'DAY 3', word: 'purchase', meaning: '구매하다; 구매', example: 'Customers who purchase two items receive a free gift.', translation: '두 품목을 구매하는 고객은 무료 사은품을 받는다.' },
      { id: 't3_2', day: 'DAY 3', word: 'refund', meaning: '환불; 환불하다', example: 'You may request a full refund within fourteen days.', translation: '14일 이내에 전액 환불을 요청할 수 있다.' },
      { id: 't3_3', day: 'DAY 3', word: 'receipt', meaning: '영수증', example: 'Keep your original receipt in case you need an exchange.', translation: '교환이 필요할 경우에 대비해 원본 영수증을 보관하세요.' },
      { id: 't3_4', day: 'DAY 3', word: 'invoice', meaning: '송장, 청구서', example: 'Payment is due within thirty days of the invoice date.', translation: '결제는 청구서 발행일로부터 30일 이내에 해야 한다.' },
      { id: 't3_5', day: 'DAY 3', word: 'deliver', meaning: '배달하다, 전달하다', example: 'The courier will deliver the package before noon.', translation: '택배 기사는 정오 전에 소포를 배달할 것이다.' },
      { id: 't3_6', day: 'DAY 3', word: 'warehouse', meaning: '창고', example: 'All extra supplies are stored in the main warehouse.', translation: '모든 여분 비품은 중앙 창고에 보관된다.' },
      { id: 't3_7', day: 'DAY 3', word: 'inventory', meaning: '재고', example: 'The store checks its inventory at the end of every month.', translation: '그 매장은 매달 말에 재고를 확인한다.' },
      { id: 't3_8', day: 'DAY 3', word: 'contract', meaning: '계약, 계약서', example: 'Both parties signed the two-year service contract.', translation: '양측은 2년 서비스 계약서에 서명했다.' },
      { id: 't3_9', day: 'DAY 3', word: 'negotiate', meaning: '협상하다', example: 'Our director will negotiate a better price with the supplier.', translation: '우리 이사는 공급업체와 더 나은 가격을 협상할 것이다.' },
      { id: 't3_10', day: 'DAY 3', word: 'efficient', meaning: '효율적인', example: 'The new software provides a more efficient way to track sales.', translation: '새 소프트웨어는 매출을 추적할 더 효율적인 방법을 제공한다.' }
    ]
  });

  App.CFG = CFG;
  App.APP_VERSION = APP_VERSION;
  App.PATCH_NOTES = PATCH_NOTES;
  App.PURPOSE_PROFILES = PURPOSE_PROFILES;
  App.Utils = {
    esc,
    normDay,
    normTypingAnswer,
    formatTypingHint,
    localDateKey,
    daysBetween,
    shuffle,
    makeBlank,
    getTimerVisual,
    showToast,
    copyText,
    speak,
    getAccentLabel,
    getAccentShort,
    getPurposeProfile,
    createSampleBook
  };
})();
