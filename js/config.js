(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});

  /* =========================================================================
     VERSION & DEVELOPER CHANGELOG (Folder Name = Version)
     ========================================================================= */
  const APP_VERSION = 'beta_7';

  const PATCH_NOTES = [
    {
      version: 'beta_7',
      title: '어절 조립 문장 훈련 · 5단계 숙련도 · 2·3회독 고속화 · AI 7일 정량 진단',
      summary: '듀오링고식 어절 조각 조립, 5단계 숙련도(당일 완전 정복 불가·난이도 연동·2단계 하락), 한국어 뜻 직접 입력, 문장 빈칸 선지 뜻 공개, 3유형 실전 모의고사, AI DAY 예문 배치 생성 및 최근 잔디 7일 정밀 진단 도입',
      sections: [
        {
          type: 'Added',
          label: '추가됨',
          items: [
            'DAY 퀴즈 직접 입력에 영단어 스펠링 입력과 한국어 뜻 직접 입력(품사·괄호·복수 뜻·어미 정규화 + 내 답 정답 인정) 동시 지원',
            '문장 빈칸 정답 선택 직후 4개 영단어 선지 오른쪽에 각각의 한국어 뜻을 모두 표시해 1문항 4단어 복습 효과 제공',
            '문장 훈련을 듀오링고식 어절 조각 조립(Word Bank)으로 전면 개편 (1회독 쉬움 3~4청크 / 2회독 보통 5~6청크 / 3회독+ 어려움 7~8청크 + 유사 조사·어미 함정 오답 공유)',
            'API 연동 상태에서 예문이 비어 있는 DAY 선택 시 카테고리 맞춤 영어 예문·한국어 해석을 AI로 배치 생성해 단어장에 영구 저장하는 제안 모달 추가',
            '기기 TTS API(getVoices)를 검사해 미지원 발음 억양 버튼 및 단일 억양 시 랜덤 버튼을 자동 비활성화',
            '일자별 학습 스냅샷(dailySnapshots) 누적 기록을 추가해 AI 정밀 진단이 최근 잔디가 칠해진 7일 기준 진도율·오답 변화율·모의고사 추이를 정확히 분석'
          ]
        },
        {
          type: 'Improved',
          label: '개선됨',
          items: [
            '단어 숙련도를 미학습(초기 분리) + 취약(0) < 초급 암기(1) < 중급 암기(2) < 완전 정복(3)으로 재구분하고, 난이도(뜻<LC<빈칸<직접입력) 연동·당일 완전 정복 불가·오답 시 2단계 하락 규칙 적용',
            '2·3회독 차별화 강화: 2회독(15초 · 정답 자동 넘김 · 완전 정복 스킵 토글), 3회독+(10초 · 1.2x · 첫 글자 힌트 숨김 · 자동 넘김)',
            '학습 시작 진입점을 단어 보기(스캔)와 학습(DAY 퀴즈 + 문장 훈련)으로 분리하고, 네이밍을 DAY 퀴즈 · 실전 훈련 · 오늘의 복습 · 단어 관리 · 오답노트로 정비',
            '전 범위 통합 모의고사를 문장 훈련(35초) · 문장 듣기 조립(45초) · 문장 빈칸(20초) 3유형으로 개편하고 예문 없는 경우 비활성화 처리',
            '전체 회독(모든 DAY 1회+ 완료)과 DAY별 망각곡선 복습의 역할을 분리하고, 실제 1문항 이상 풀이 시에만 DAY 진행 중으로 기록되도록 신뢰성 개선'
          ]
        },
        {
          type: 'Removed',
          label: '제거됨',
          items: [
            '지연·할당량 소모가 잦던 AI 1줄 암기 팁, 외부 AI 프롬프트 복사 기능, 문장 훈련 애매함 버튼 및 미사용 더미 코드 일괄 제거'
          ]
        }
      ]
    },
    {
      version: 'beta_6',
      title: '로컬 정밀 채점 엔진 · 예문 없는 단어장 완벽 대응 · QA 전면 보완',
      summary: '예문 없는 CSV 안전 처리, 품사 스포일러 차단, CSV 헤더 자동 감지, 스캔 간소화 및 7종 실사용 버그 수정',
      sections: [
        {
          type: 'Fixed',
          label: '수정됨',
          items: [
            '예문 없는 단어장에서 문장 빈칸·문장 훈련 비활성화 및 품사 일치 4단계 오답 선지 적용',
            'CSV 첫 행 헤더 자동 판별 및 수동 체크박스 도입, 모바일 토스트 줄바꿈 및 짝맞추기 타임아웃 이중 오답 방어'
          ]
        }
      ]
    },
    {
      version: 'beta_5',
      title: 'UX 안정화 · 리포트 고도화 · 실사용 버그 일괄 수정',
      summary: 'macOS 스타일 앱 메뉴·패치노트 추가, 대용량 단어장 페이지네이션·DAY 필터, AI 진단 즉시 복습 연결 및 6종 실사용 QA 버그 해결',
      sections: [
        {
          type: 'Added',
          label: '추가됨',
          items: [
            '메인 화면 로고 클릭 시 버전·패치노트 메뉴, 리포트 DAY 필터·40개 페이지네이션, 추이 그래프 상세 보기 토글 추가'
          ]
        }
      ]
    }
  ];

  /* =========================================================================
     EXAM-SPECIFIC PROFILES & QUIZ DIFFICULTY HIERARCHY
     ========================================================================= */
  const QUIZ_DIFFICULTY = {
    meaning: 1,
    lc: 2,
    blank: 3,
    sentence_bank: 3,
    sentence_lc_bank: 3,
    typing_ko: 4,
    typing_en: 4,
    typing: 4
  };

  const MASTERY_META = {
    unseen: { rank: -1, label: '미학습', color: 'var(--surface-muted)', textColor: 'var(--text-3)' },
    weak: { rank: 0, label: '취약', color: 'var(--danger)', textColor: 'var(--danger)' },
    familiar: { rank: 1, label: '초급 암기', color: 'var(--amber)', textColor: 'var(--amber)' },
    proficient: { rank: 2, label: '중급 암기', color: 'var(--brand)', textColor: 'var(--brand)' },
    mastered: { rank: 3, label: '완전 정복', color: 'var(--success)', textColor: 'var(--success)' }
  };

  const RANK_TO_STATUS = ['weak', 'familiar', 'proficient', 'mastered'];

  const PURPOSE_PROFILES = {
    '토익': {
      tag: 'Part 5 빈칸 · LC 집중',
      quizPatterns: {
        1: ['meaning', 'lc', 'blank', 'meaning', 'lc', 'blank', 'typing_ko', 'lc', 'blank', 'typing_en'],
        2: ['blank', 'lc', 'typing_ko', 'blank', 'lc', 'typing_en', 'blank', 'lc', 'typing_ko', 'typing_en'],
        3: ['typing_en', 'lc', 'blank', 'typing_en', 'typing_ko', 'lc', 'typing_en', 'blank', 'lc', 'typing_en']
      },
      exampleStyle: 'ETS 토익 Part 5·6 비즈니스·오피스·안내문 기출 문체 (10~18단어, 해당 영단어의 원형 또는 자연스러운 활용형 필수 포함)',
      coachDirective: '토익 LC 순발력과 RC Part 5 품사·콜로케이션 약점 극복 관점에서 코칭해 줘.'
    },
    '수능/내신': {
      tag: '문맥 빈칸 · 다의어 · 서술형',
      quizPatterns: {
        1: ['meaning', 'blank', 'meaning', 'typing_ko', 'lc', 'blank', 'meaning', 'blank', 'typing_ko', 'typing_en'],
        2: ['blank', 'typing_ko', 'blank', 'typing_en', 'lc', 'blank', 'typing_ko', 'blank', 'typing_en', 'meaning'],
        3: ['typing_en', 'blank', 'typing_ko', 'typing_en', 'blank', 'typing_en', 'typing_ko', 'blank', 'typing_en', 'lc']
      },
      exampleStyle: '한국 평가원 수능·모의고사 독해 지문 문체 (논리적·학술적 문장, 12~20단어, 해당 영단어 필수 포함)',
      coachDirective: '수능 문맥 추론과 내신 서술형 철자·뜻 정확도 향상 관점에서 코칭해 줘.'
    },
    '토플/아이엘츠': {
      tag: '학술 문맥 · 청취 · 철자',
      quizPatterns: {
        1: ['meaning', 'blank', 'lc', 'meaning', 'blank', 'lc', 'typing_ko', 'blank', 'lc', 'typing_en'],
        2: ['blank', 'lc', 'typing_en', 'blank', 'typing_ko', 'lc', 'typing_en', 'blank', 'lc', 'typing_ko'],
        3: ['typing_en', 'lc', 'blank', 'typing_en', 'lc', 'typing_ko', 'typing_en', 'blank', 'lc', 'typing_en']
      },
      exampleStyle: 'TOEFL/IELTS Academic Reading·Lecture 기출 스타일 (학술·사회·과학 문맥, 12~20단어, 해당 영단어 필수 포함)',
      coachDirective: '아카데믹 문맥 파악과 IELTS 리스닝 받아쓰기 정확도 관점에서 코칭해 줘.'
    },
    '비즈니스': {
      tag: '실무 청취 · 이메일 · 협상',
      quizPatterns: {
        1: ['lc', 'meaning', 'blank', 'lc', 'typing_ko', 'blank', 'lc', 'meaning', 'blank', 'typing_en'],
        2: ['lc', 'blank', 'typing_ko', 'lc', 'typing_en', 'blank', 'lc', 'typing_ko', 'blank', 'typing_en'],
        3: ['lc', 'typing_en', 'blank', 'lc', 'typing_en', 'typing_ko', 'lc', 'blank', 'typing_en', 'lc']
      },
      exampleStyle: '글로벌 비즈니스 이메일·회의·협상 실무 문체 (10~18단어, 해당 영단어 필수 포함)',
      coachDirective: '실무 리스닝 즉각 반응력과 이메일·미팅 어휘 출력 정확도 관점에서 코칭해 줘.'
    },
    '기타': {
      tag: '균형 어휘 · 문맥 암기',
      quizPatterns: {
        1: ['meaning', 'lc', 'blank', 'meaning', 'lc', 'blank', 'typing_ko', 'meaning', 'blank', 'typing_en'],
        2: ['blank', 'lc', 'typing_ko', 'blank', 'lc', 'typing_en', 'blank', 'typing_ko', 'lc', 'typing_en'],
        3: ['typing_en', 'lc', 'blank', 'typing_ko', 'typing_en', 'lc', 'typing_en', 'blank', 'typing_ko', 'typing_en']
      },
      exampleStyle: '자연스럽고 실용적인 현대 영어 문장 (10~17단어, 해당 영단어 필수 포함)',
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

  const normTypingAnswer = (s) => String(s == null ? '' : s)
    .trim()
    .toLowerCase()
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ');

  const formatTypingHint = (word, hideFirst = false) => {
    const clean = String(word || '').trim();
    if (!clean) return '';
    const tokens = clean.split(/\s+/);
    const letterCount = clean.replace(/[\s-]+/g, '').length;
    if (hideFirst) {
      if (tokens.length > 1) {
        return `${tokens.map(t => '_'.repeat(Math.max(2, Math.min(4, t.length)))).join(' ')} (${tokens.length}단어 · ${letterCount}글자)`;
      }
      return `____ (${letterCount}글자)`;
    }
    if (tokens.length > 1) {
      const masked = tokens.map(t => (t[0] || '') + '_'.repeat(Math.max(1, Math.min(4, t.length - 1)))).join(' ');
      return `${masked} (${tokens.length}단어 · ${letterCount}글자)`;
    }
    return `${clean[0] || ''}___ (${letterCount}글자)`;
  };

  /* =========================================================================
     POS TAG EXTRACTION & KOREAN MEANING DIRECT-TYPING CHECKER
     ========================================================================= */
  const POS_PREFIX_RE = /^\s*(?:\[|\()?(phr|phrasal|id|idiom|vt|vi|v|adj|a|adv|ad|prep|conj|pron|n|명사|명|동사|동|형용사|형|부사|부|전치사|전|접속사|접|숙어)(?:\]|\)|\.)?(?:\s+|(?=[가-힣]))/i;
  const POS_NORM_MAP = {
    n: 'n', '명': 'n', '명사': 'n',
    v: 'v', vt: 'v', vi: 'v', '동': 'v', '동사': 'v',
    adj: 'adj', a: 'adj', '형': 'adj', '형용사': 'adj',
    adv: 'adv', ad: 'adv', '부': 'adv', '부사': 'adv',
    phr: 'phr', phrasal: 'phr', id: 'phr', idiom: 'phr', '숙어': 'phr',
    prep: 'prep', '전': 'prep', '전치사': 'prep',
    conj: 'conj', '접': 'conj', '접속사': 'conj',
    pron: 'pron'
  };

  const extractPosTag = (meaning) => {
    const m = String(meaning || '').match(POS_PREFIX_RE);
    if (!m) return '';
    return POS_NORM_MAP[m[1].toLowerCase()] || m[1].toLowerCase();
  };

  const stripPosTag = (meaning) => String(meaning || '').replace(POS_PREFIX_RE, '').trim();

  const KO_VERB_END_RE = /(하다|되다|이다|시키다|스럽다|롭다|적인|하는|되는|한|된|함|됨|기|다|적)$/;
  const normKoMeaningStem = (s) => {
    let t = String(s || '')
      .trim()
      .toLowerCase()
      .replace(/[~·….,!?;:'"()[\]{}]/g, '')
      .replace(/\s+/g, '');
    if (t.length >= 3) {
      const stripped = t.replace(KO_VERB_END_RE, '');
      if (stripped.length >= 2) t = stripped;
    }
    return t;
  };

  /**
   * Grade direct Korean meaning input flexibly:
   * Strips POS tags & optional parenthetical notes, matches any comma/semicolon/slash gloss,
   * and normalizes Korean verbal/adjectival endings ("제출" == "제출하다").
   */
  const checkKoreanMeaningInput = (userInput, targetMeaning) => {
    const rawUser = String(userInput || '').trim();
    if (!rawUser) return false;
    const uFull = rawUser.replace(/\s+/g, '').toLowerCase();
    const uStem = normKoMeaningStem(rawUser);
    if (!uStem) return false;

    const base = stripPosTag(targetMeaning);
    const segments = base.split(/[,;/]/).map(x => x.trim()).filter(Boolean);
    const candidates = new Set();

    for (const seg of segments) {
      const cleanSeg = stripPosTag(seg);
      const noParen = cleanSeg.replace(/\([^)]*\)/g, '').trim();
      const withParenText = cleanSeg.replace(/[()]/g, '').trim();
      [cleanSeg, noParen, withParenText].forEach(c => {
        if (!c) return;
        candidates.add(c.replace(/\s+/g, '').toLowerCase());
        const st = normKoMeaningStem(c);
        if (st) candidates.add(st);
      });
    }

    if (candidates.has(uFull) || candidates.has(uStem)) return true;

    // Allow close containment for 2+ char stems (e.g. user types "수용하다" vs "수용하다(받아들이다)")
    for (const cand of candidates) {
      if (cand.length >= 2 && uStem.length >= 2) {
        if (cand === uStem) return true;
        if (uFull.length >= 2 && cand.length >= 2 && (uStem === normKoMeaningStem(cand))) return true;
      }
    }
    return false;
  };

  /* =========================================================================
     5-STATE MASTERY TRANSITION ENGINE
     Unseen (isolated initial state) | Active ladder: weak(0) < familiar(1) < proficient(2) < mastered(3)
     - First-day mastered is impossible (requires different day + upper difficulty)
     - Wrong: unseen -> -1 (weak), familiar/proficient -> -2 (weak), mastered -> -2 (familiar)
     ========================================================================= */
  const normalizeWordStatus = (rawStatus) => {
    if (rawStatus === 'learning') return 'familiar';
    if (MASTERY_META[rawStatus]) return rawStatus;
    return 'unseen';
  };

  const applyWordOutcome = (curStat, isCorrect, quizType = 'meaning', todayKey = localDateKey()) => {
    const prev = curStat ? { ...curStat } : { status: 'unseen', wrongCount: 0, streak: 0 };
    const status = normalizeWordStatus(prev.status);
    const diff = QUIZ_DIFFICULTY[quizType] || 1;
    const isUpper = diff >= 3; // blank, sentence_bank, sentence_lc_bank, typing_ko, typing_en
    const firstLearnedAt = prev.firstLearnedAt || todayKey;

    if (isCorrect) {
      const nextStreak = (prev.streak || 0) + 1;
      let nextStatus = status;

      if (isUpper) {
        if (status === 'unseen' || status === 'weak' || status === 'familiar') {
          nextStatus = 'proficient';
        } else if (status === 'proficient') {
          // Cannot reach Mastered on the very first day the word was learned
          nextStatus = (firstLearnedAt !== todayKey) ? 'mastered' : 'proficient';
        } else {
          nextStatus = 'mastered';
        }
      } else {
        // Lower difficulty (meaning / lc): caps at familiar
        if (status === 'unseen' || status === 'weak') {
          nextStatus = 'familiar';
        } else {
          nextStatus = status;
        }
      }

      return {
        status: nextStatus,
        wrongCount: prev.wrongCount || 0,
        streak: nextStreak,
        firstLearnedAt,
        lastReviewedAt: todayKey,
        graduated: status === 'weak' && nextStatus !== 'weak'
      };
    }

    // Wrong / timeout outcome:
    // unseen -> 1 step down -> weak(0)
    // weak(0) -> stays weak(0)
    // familiar(1) / proficient(2) -> 2 steps down (clamped at 0) -> weak(0)
    // mastered(3) -> 2 steps down -> familiar(1)
    let nextStatus = 'weak';
    if (status === 'unseen' || status === 'weak') {
      nextStatus = 'weak';
    } else {
      const curRank = MASTERY_META[status]?.rank ?? 0;
      const nextRank = Math.max(0, curRank - 2);
      nextStatus = RANK_TO_STATUS[nextRank] || 'weak';
    }

    return {
      status: nextStatus,
      wrongCount: (prev.wrongCount || 0) + 1,
      streak: 0,
      firstLearnedAt,
      lastReviewedAt: todayKey,
      graduated: false
    };
  };

  /* =========================================================================
     DUOLINGO-STYLE WORD BANK CHUNK BUILDER (3 Difficulty Tiers + Smart Distractors)
     Easy (1회독): 3~4 answer chunks + 3~4 distractors
     Medium (2회독): 5~6 answer chunks + 5~6 distractors
     Hard (3회독+): 7~8 answer chunks + 6~7 distractors (max 16 total chips)
     ========================================================================= */
  const WORD_BANK_TIERS = {
    easy: { label: '쉬움', minChunks: 3, maxChunks: 4, minDist: 3, maxDist: 4, maxTotal: 9 },
    medium: { label: '보통', minChunks: 5, maxChunks: 6, minDist: 5, maxDist: 6, maxTotal: 13 },
    hard: { label: '어려움', minChunks: 7, maxChunks: 8, minDist: 6, maxDist: 7, maxTotal: 16 }
  };

  const getRoundBankDifficulty = (round = 1) => (round >= 3 ? 'hard' : round === 2 ? 'medium' : 'easy');

  const splitKoreanIntoChunks = (koreanSentence, minChunks, maxChunks) => {
    const cleaned = String(koreanSentence || '')
      .trim()
      .replace(/[.!?。]+$/, '')
      .replace(/\s+/g, ' ');
    if (!cleaned) return [];
    let tokens = cleaned.split(' ').filter(Boolean);
    if (tokens.length <= maxChunks) {
      // If very short sentence (e.g., 2 words), split longest word with comma/particle only if natural, else keep tokens
      return tokens;
    }

    // Greedily merge the shortest adjacent pair to preserve natural Korean meaning phrases
    while (tokens.length > maxChunks) {
      let bestIdx = 0;
      let bestScore = Infinity;
      for (let i = 0; i < tokens.length - 1; i++) {
        const pairLen = tokens[i].length + tokens[i + 1].length;
        // Prefer merging modifier/short particle phrases
        const score = pairLen + (tokens[i].length <= 2 ? -1.5 : 0);
        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      tokens.splice(bestIdx, 2, `${tokens[bestIdx]} ${tokens[bestIdx + 1]}`);
    }
    return tokens;
  };

  const getLastHangulChar = (text) => {
    const m = String(text || '').replace(/[^가-힣]/g, '');
    return m ? m[m.length - 1] : '';
  };

  const buildWordBankQuestion = (targetWordObj, bookWords, difficulty = 'easy') => {
    const tier = WORD_BANK_TIERS[difficulty] || WORD_BANK_TIERS.easy;
    const rawTranslation = String(targetWordObj?.translation || '').trim();
    const answerChunks = splitKoreanIntoChunks(rawTranslation, tier.minChunks, tier.maxChunks);
    if (!answerChunks.length) return null;

    const answerSet = new Set(answerChunks.map(c => c.toLowerCase()));
    const answerEndings = new Set(answerChunks.map(getLastHangulChar).filter(Boolean));

    // Gather distractor chunks from other words (same DAY prioritized, then other DAYs)
    const sameDayOthers = (bookWords || []).filter(w => w.id !== targetWordObj.id && w.day === targetWordObj.day && w.translation && w.translation.trim());
    const otherDayOthers = (bookWords || []).filter(w => w.id !== targetWordObj.id && w.day !== targetWordObj.day && w.translation && w.translation.trim());

    const collectPool = (list) => {
      const out = [];
      for (const w of shuffle(list)) {
        const chs = splitKoreanIntoChunks(w.translation, tier.minChunks, tier.maxChunks);
        for (const c of chs) {
          const low = c.toLowerCase();
          if (!c || answerSet.has(low)) continue;
          out.push(c);
        }
      }
      return out;
    };

    const rawCandidates = [...collectPool(sameDayOthers), ...collectPool(otherDayOthers)];
    const uniqueCandidates = [];
    const seenCand = new Set();
    for (const c of rawCandidates) {
      const low = c.toLowerCase();
      if (seenCand.has(low)) continue;
      seenCand.add(low);
      uniqueCandidates.push(c);
    }

    // Prioritize tricky distractors sharing the same Korean particle/ending character!
    const similarEnding = [];
    const normalDistractors = [];
    for (const c of uniqueCandidates) {
      const last = getLastHangulChar(c);
      if (last && answerEndings.has(last)) similarEnding.push(c);
      else normalDistractors.push(c);
    }

    const desiredDist = Math.min(
      tier.maxDist,
      Math.max(tier.minDist, Math.min(tier.maxTotal - answerChunks.length, tier.maxDist))
    );
    const maxAllowedDist = Math.max(2, Math.min(desiredDist, tier.maxTotal - answerChunks.length));
    const distractors = [
      ...shuffle(similarEnding).slice(0, Math.ceil(maxAllowedDist * 0.65)),
      ...shuffle(normalDistractors)
    ].slice(0, maxAllowedDist);

    const poolItems = shuffle([
      ...answerChunks.map((text, idx) => ({ id: `a_${idx}`, text, isAnswer: true })),
      ...distractors.map((text, idx) => ({ id: `d_${idx}`, text, isAnswer: false }))
    ]);

    return {
      difficulty,
      difficultyLabel: tier.label,
      correctOrder: answerChunks,
      answerText: answerChunks.join(' '),
      pool: poolItems,
      selectedIds: []
    };
  };

  /* =========================================================================
     BLANK GENERATOR & TIMER VISUALS
     ========================================================================= */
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
    el.innerHTML = `<span class="toast-icon">${App.Icons ? App.Icons.check(15) : ''}</span><span class="toast-text">${esc(msg)}</span>`;
    el.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  };

  /* =========================================================================
     DEVICE-AWARE MULTI-ACCENT TTS ENGINE
     Inspects speechSynthesis.getVoices() to disable unsupported accent buttons
     ========================================================================= */
  let cachedVoices = [];
  let voicesLoadedOnce = false;

  const refreshVoices = () => {
    try {
      if ('speechSynthesis' in window && typeof window.speechSynthesis.getVoices === 'function') {
        const v = window.speechSynthesis.getVoices();
        if (Array.isArray(v) && v.length) {
          cachedVoices = v;
          voicesLoadedOnce = true;
        }
      }
    } catch {}
  };

  try {
    if ('speechSynthesis' in window) {
      refreshVoices();
      if ('onvoiceschanged' in window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = () => {
          refreshVoices();
          if (App.UI && typeof App.UI.render === 'function' && (App.State?.roundPopoverOpen || App.State?.mobileMenuOpen)) {
            App.UI.render();
          }
        };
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

  const getSupportedBaseAccents = () => {
    if (!('speechSynthesis' in window)) return [];
    refreshVoices();
    if (!voicesLoadedOnce && !cachedVoices.length) {
      // Voices not populated yet: conservatively report only en-US until voiceschanged fires
      return ['en-US'];
    }
    return ['en-US', 'en-GB', 'en-AU'].filter(lang => !!pickVoiceForLang(lang));
  };

  const isAccentSupported = (accentId) => {
    const supported = getSupportedBaseAccents();
    if (accentId === 'random') return supported.length >= 2;
    return supported.includes(accentId);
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
      const supported = getSupportedBaseAccents();
      const pref = accentOverride || App.State?.store?.settings?.ttsAccent || 'en-US';

      let chosenLang = 'en-US';
      if (pref === 'random') {
        const pool = supported.length ? supported : ['en-US'];
        chosenLang = pool[Math.floor(Math.random() * pool.length)];
      } else if (supported.includes(pref)) {
        chosenLang = pref;
      } else if (supported.length) {
        chosenLang = supported[0];
      }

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
    name: 'ETS 토익 필수 보카 (샘플)',
    purpose: '토익',
    currentRound: 1,
    lastStudiedDay: null,
    dayOrder: ['DAY 1', 'DAY 2'],
    dayProgress: {},
    wordStats: {},
    memos: {},
    bookmarks: {},
    dailySnapshots: {},
    lastAiReport: null,
    history: [],
    words: [
      { id: 's1', day: 'DAY 1', word: 'submit', meaning: 'v. 제출하다', example: 'All applicants must submit their resumes by Friday.', translation: '모든 지원자는 금요일까지 이력서를 제출해야 한다.' },
      { id: 's2', day: 'DAY 1', word: 'confirm', meaning: 'v. 확인하다', example: 'Please confirm your attendance at the meeting.', translation: '회의 참석 여부를 확인해 주세요.' },
      { id: 's3', day: 'DAY 1', word: 'postpone', meaning: 'v. 연기하다', example: 'We had to postpone the launch due to bad weather.', translation: '악천후로 인해 출시를 연기해야 했다.' },
      { id: 's4', day: 'DAY 1', word: 'accommodate', meaning: 'v. 수용하다', example: 'The conference hall can accommodate up to 300 guests.', translation: '회의장은 최대 300명의 손님을 수용할 수 있다.' },
      { id: 's5', day: 'DAY 1', word: 'eligible', meaning: 'adj. 자격이 있는', example: 'Full-time staff are eligible for health benefits.', translation: '정규직 직원은 건강보험 혜택을 받을 자격이 있다.' },
      { id: 's6', day: 'DAY 1', word: 'deadline', meaning: 'n. 마감 기한', example: 'We worked overtime to meet the project deadline.', translation: '우리는 프로젝트 마감 기한을 맞추기 위해 야근했다.' },
      { id: 's7', day: 'DAY 1', word: 'negotiate', meaning: 'v. 협상하다', example: 'They will negotiate the final terms tomorrow.', translation: '그들은 내일 최종 조건을 협상할 것이다.' },
      { id: 's8', day: 'DAY 1', word: 'receipt', meaning: 'n. 영수증', example: 'Keep your original receipt for a full refund.', translation: '전액 환불을 위해 영수증 원본을 보관하세요.' },
      { id: 's9', day: 'DAY 1', word: 'mandatory', meaning: 'adj. 의무적인', example: 'Safety training is mandatory for all new hires.', translation: '안전 교육은 모든 신입 사원에게 의무적이다.' },
      { id: 's10', day: 'DAY 1', word: 'revise', meaning: 'v. 수정하다', example: 'Please revise the draft before sending it to the client.', translation: '고객에게 보내기 전에 초안을 수정해 주세요.' },
      { id: 's11', day: 'DAY 2', word: 'implement', meaning: 'v. 시행하다', example: 'The company will implement a new remote work policy.', translation: '회사는 새로운 원격 근무 정책을 시행할 것이다.' },
      { id: 's12', day: 'DAY 2', word: 'allocate', meaning: 'v. 배정하다', example: 'We need to allocate more budget to marketing.', translation: '마케팅에 더 많은 예산을 배정해야 한다.' },
      { id: 's13', day: 'DAY 2', word: 'inventory', meaning: 'n. 재고', example: 'Staff will check the warehouse inventory tonight.', translation: '직원들이 오늘 밤 창고 재고를 점검할 것이다.' },
      { id: 's14', day: 'DAY 2', word: 'renovate', meaning: 'v. 개조하다', example: 'The hotel plans to renovate its main lobby.', translation: '호텔은 메인 로비를 개조할 계획이다.' },
      { id: 's15', day: 'DAY 2', word: 'tentative', meaning: 'adj. 잠정적인', example: 'This is a tentative schedule subject to change.', translation: '이것은 변경될 수 있는 잠정 일정이다.' },
      { id: 's16', day: 'DAY 2', word: 'complimentary', meaning: 'adj. 무료의', example: 'Guests receive complimentary breakfast every morning.', translation: '투숙객은 매일 아침 무료 조식을 제공받는다.' },
      { id: 's17', day: 'DAY 2', word: 'reimburse', meaning: 'v. 환급하다', example: 'The firm will reimburse all travel expenses.', translation: '회사는 모든 출장 경비를 환급해 줄 것이다.' },
      { id: 's18', day: 'DAY 2', word: 'comply', meaning: 'v. 준수하다', example: 'All factories must comply with safety standards.', translation: '모든 공장은 안전 기준을 준수해야 한다.' },
      { id: 's19', day: 'DAY 2', word: 'delegate', meaning: 'v. 위임하다', example: 'Good leaders know how to delegate tasks effectively.', translation: '좋은 리더는 업무를 효과적으로 위임하는 법을 안다.' },
      { id: 's20', day: 'DAY 2', word: 'proficient', meaning: 'adj. 능숙한', example: 'Candidates should be proficient in data analysis.', translation: '지원자는 데이터 분석에 능숙해야 한다.' }
    ]
  });

  App.CFG = CFG;
  App.PATCH_NOTES = PATCH_NOTES;
  App.QUIZ_DIFFICULTY = QUIZ_DIFFICULTY;
  App.MASTERY_META = MASTERY_META;
  App.PURPOSE_PROFILES = PURPOSE_PROFILES;
  App.Utils = {
    esc,
    normDay,
    normTypingAnswer,
    formatTypingHint,
    extractPosTag,
    stripPosTag,
    checkKoreanMeaningInput,
    normalizeWordStatus,
    applyWordOutcome,
    getRoundBankDifficulty,
    splitKoreanIntoChunks,
    buildWordBankQuestion,
    localDateKey,
    daysBetween,
    shuffle,
    makeBlank,
    getTimerVisual,
    getPurposeProfile,
    showToast,
    getSupportedBaseAccents,
    isAccentSupported,
    getAccentLabel,
    getAccentShort,
    speak,
    createSampleBook
  };
})();
