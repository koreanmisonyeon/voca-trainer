(() => {
  'use strict';

  const App = (window.VocaApp = window.VocaApp || {});

  /* =========================================================================
     VERSION & DEVELOPER CHANGELOG (Folder Name = Version)
     ========================================================================= */
  const APP_VERSION = 'beta_10';

  const PATCH_NOTES = [
    {
      version: 'beta_10',
      title: '유연 어순 채점 · 칩 드래그 · 모바일 팝오버 · UX 정교화',
      summary: '어절 조립 한국어 유연 어순 채점(구문 블록·절 경계·서술어 고정+수동 정답 인정), 올려둔 어절 조각 드래그 순서 변경, 일본어 긴 문장 잘림 완전 수정, 2회독+ 자동 넘김 10초 대기 및 스마트 일시정지, 모바일 DAY·실전 훈련 팝오버 및 여백 정교화 적용',
      sections: [
        {
          type: 'Added',
          label: '추가됨',
          items: [
            '어절 조립 한국어 유연 어순 채점 엔진(evaluateWordBankAssembly): 관형어·수식어구·후치사구·보조용언·절 경계와 문장 끝 서술어(SOV)를 보존하면서 의미가 동일한 자연스러운 어순 변형(예: "지금 나는 밥을 먹습니다" ↔ "나는 지금 밥을 먹습니다", "추가 베개를 옷장에" ↔ "옷장에 추가 베개를")을 정답으로 인정하고, 비문 어순은 엄격히 오답 처리',
            '어절 조립 수동 정답 인정 안전장치: 오답 조각 없이 정답 조각만 모두 사용했으나 유연 어순 규칙에 걸린 경우 "내 답 정답 인정" 버튼 제공',
            '올려둔 어절 조각 드래그 순서 변경: 문장 훈련·모의고사 어절 조립에서 올려둔 칩을 터치(모바일)·마우스(PC)로 끌어 자유롭게 순서를 재배치할 수 있는 Pointer Events 드래그 앤 드롭 추가',
            '실전 훈련 탭 모바일 옵션 팝오버: 좁은 화면에서 모의고사·짝맞추기의 출제 범위·문항 수·매칭 방식을 현재 적용 값이 표시되는 선택 바 + 설정 스타일 팝오버로 전환'
          ]
        },
        {
          type: 'Improved',
          label: '개선됨',
          items: [
            '2회독+ 정답 자동 넘김 대기 시간을 10초로 확대하고 버튼에 남은 초 카운트다운 표시 추가, 피드백 메모 입력·발음 듣기·별표 조작 시 자동 넘김을 즉시 일시정지하도록 스마트 정지 적용',
            '모바일 학습 탭에서 DAY 제목과 진행률 원형 링이 항상 나란히 한 줄에 배치되도록 구조를 개선하고 상·하단 과도한 모바일 여백 축소',
            '실전 훈련 전 범위 통합 모의고사 카드에서 "20s · 35s · 45s" 배지 제거, 짝맞추기 시작하기 버튼 브랜드 메인 컬러 통일 및 한국어 어절 분할 시 수식어+피수식어 결합 우선도 개선'
          ]
        },
        {
          type: 'Fixed',
          label: '수정됨',
          items: [
            '띄어쓰기 없는 긴 일본어 예문이 전역 word-break: keep-all 때문에 카드 밖으로 뚫고 잘리던 문제 수정(.jp-text/[lang="ja"] 전용 normal + overflow-wrap: anywhere + line-break: strict 적용)',
            '모바일 터치(iOS Safari)에서 탭 전환·버튼 탭 후 다른 버튼에 :hover 색상이 눌린 채로 남던 현상을 앱 전체 :hover 규칙 @media (hover: hover) 격리 + tap-highlight 제거 + 화면 전환 시 포커스 해제로 완전 해결'
          ]
        }
      ]
    },
    {
      version: 'beta_9',
      title: 'JLPT 일본어 · 엑셀 업로드 · 타임머신 백업 · 스마트 병합',
      summary: 'JLPT N5~N1 전용 일본어 학습 체계(후리가나 루비·한자 읽기/표기·장음/탁음/촉음 변별 오답·로마자 실시간 자동 변환·ja-JP TTS·한자↔읽기 짝맞추기·JLPT N3 샘플), 로컬 SheetJS 무손실 엑셀(.xlsx/.xls) 파서, 압축 타임머신 스냅샷·스마트 병합·모바일 공유 백업 도입',
      sections: [
        {
          type: 'Added',
          label: '추가됨',
          items: [
            'JLPT N5~N1 카테고리 및 일본어 학습 엔진 구축: 3요소 단어(표기·읽기/후리가나·뜻), 루비(Ruby) ON/OFF 토글, Noto Sans JP 신자체 폰트, ja-JP TTS 자동 전환 및 JLPT N3 샘플 단어장(20단어) 제공',
            '실제 JLPT 출제 유형 반영: 한자 읽기(장음·탁음·촉음 함정 선지 자동 생성), 한자 표기, 띄어쓰기 없는 일본어 문장 빈칸(동사·형용사 활용형 매칭), WanaKana식 로마자→히라가나 실시간 변환 입력, 일본어 짝맞추기(단어↔뜻 / 한자↔읽기) 토글 추가',
            '로컬 SheetJS 번들 내장(.xlsx/.xls/.csv/.tsv 오프라인 지원): 멀티 시트=DAY 일괄 변환, 병합/빈 DAY 비파괴 채우기, 괄호 속 순수 가나 읽기 분리, 누락 0% 검증 리포트 및 영어/JLPT 엑셀 양식(.xlsx) 다운로드 추가',
            '백업 고도화: IndexedDB 전용 Gzip 압축 타임머신 스냅샷(최근 5개 자동 보관·원클릭 복구), JSON 백업 가져오기 스마트 병합(덮어쓰기 선택), 모바일 네이티브 공유 백업(navigator.share) 추가'
          ]
        },
        {
          type: 'Improved',
          label: '개선됨',
          items: [
            'DAY 퀴즈 숙련도 기반 계단식 난이도 상승 적용: 미학습·취약 단어는 가장 쉬운 뜻 고르기부터 출제하고, 정답이 누적될수록 듣기/한자 읽기 → 문장 빈칸/표기 → 직접 입력으로 단계적 상승',
            '일본어 단어의 한자 포함 여부와 읽기 보유 여부에 따라 퀴즈 유형을 자동 분기해 순수 가나 단어에 어색한 한자 읽기 문제가 출제되지 않도록 지능화',
            'PC 로컬 파일 연결 재승인 UX 개선 및 위험 작업(초기화·삭제·덮어쓰기) 직전 자동 타임머신 스냅샷 생성으로 데이터 안전성 극대화'
          ]
        },
        {
          type: 'Fixed',
          label: '수정됨',
          items: [
            'localStorage 5MB 초과 시 IndexedDB 최신 데이터를 우선 로드하도록 단조 타임스탬프(savedAt) 비교 적용 및 PC 로컬 파일 재연결 시 최신 브라우저 기록 보호(스마트 병합) 추가',
            'DAY 퀴즈 0세트(타 DAY 취약 오답) 워밍업 점수가 현재 DAY 최고 정답률(bestAcc)을 오염시키지 않도록 집계 분리 및 한국어 뜻 채점 어미(해지다·어지다·1글자 동사) 보강',
            '일본어 1한자 동사 복합어 빈칸 오매칭 방지, JLPT 함정 가나 음운론 필터링 및 멀티 시트 혼합 헤더 누출 수정'
          ]
        }
      ]
    },
    {
      version: 'beta_8',
      title: '스튜디오 브랜딩 · C레이아웃 · Quiet 헤더 · 5종 테마',
      summary: 'Modern Study Studio 브랜딩 개편, 사이드바 없는 1020px 62:38 스튜디오 레이아웃, Inter 타이포그래피, 설정 통합 Quiet 헤더, 5종 브랜드 컬러 테마 전환, 전용 AI 예문 슬롯 및 최근 7일 학습 페이스 위젯 도입',
      sections: [
        {
          type: 'Added',
          label: '추가됨',
          items: [
            '설정 팝오버 내 5종 브랜드 컬러 테마(Deep Indigo · Forest Teal · Royal Navy · Burgundy · Ink Slate) 실시간 전환 및 기기 영구 저장 기능 추가',
            '자체 2D 기하학 SVG 앱 아이콘 및 테마 연동 아이콘 시스템 구축 (OS 기본 이모지 0%)',
            '학습 탭 우측 현황 컬럼에 실제 activityLog 기반 최근 7일 학습 페이스 미니 바 차트 위젯 및 모바일 DAY 1행 접기 토글 추가'
          ]
        }
      ]
    },
    {
      version: 'beta_7',
      title: '어절 조립 · 5단계 숙련도 · 고속 회독 · 7일 진단',
      summary: '듀오링고식 어절 조각 조립, 5단계 숙련도(당일 완전 정복 불가·난이도 연동·2단계 하락), 한국어 뜻 직접 입력, 문장 빈칸 선지 뜻 공개, 3유형 실전 모의고사, AI DAY 예문 배치 생성 및 최근 잔디 7일 정밀 진단 도입',
      sections: [
        {
          type: 'Added',
          label: '추가됨',
          items: [
            '듀오링고식 어절 조각 조립, 한국어 뜻 직접 입력, 5단계 숙련도, 3유형 실전 모의고사 및 AI 예문 배치 생성 추가'
          ]
        }
      ]
    },
    {
      version: 'beta_6',
      title: '로컬 정밀 채점 · 무예문 방어 · 품사 일치 · 헤더 감지',
      summary: '예문 없는 CSV 안전 처리, 품사 스포일러 차단, CSV 헤더 자동 감지, 스캔 간소화 및 7종 실사용 버그 수정',
      sections: [
        {
          type: 'Fixed',
          label: '수정됨',
          items: [
            '예문 없는 단어장에서 문장 빈칸·문장 훈련 비활성화 및 품사 일치 4단계 오답 선지, CSV 헤더 자동 판별 도입'
          ]
        }
      ]
    },
    {
      version: 'beta_5',
      title: '패치노트 메뉴 · 페이지네이션 · 즉시 복습 · UX 안정화',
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
    },
    {
      version: 'beta_4',
      title: '429 우회 · 시험별 프로필 · 변별력 선지 · 채점 연동',
      summary: 'Gemini 429 경량 모델 자동 우회·쿨다운, 5개 시험 카테고리 출제 프로필, Same-DAY 오답 선지 및 채점-오답노트 자동 연동',
      sections: [
        {
          type: 'Added',
          label: '추가됨',
          items: [
            'HTTP 429 경량 모델 자동 우회·대기 시간 파싱·키만 먼저 저장 및 시험별 출제 프로필 적용'
          ]
        }
      ]
    },
    {
      version: 'beta_3',
      title: 'AI 코치 · 에빙하우스 · 다국적 억양 · 단어 편집',
      summary: '인앱 AI 정밀 학습 진단, 에빙하우스 망각곡선 복습 추천, US/UK/AU 발음 억양, 별표 북마크, 개별 단어 편집 및 Duotone SVG 아이콘 도입',
      sections: [
        {
          type: 'Added',
          label: '추가됨',
          items: [
            '인앱 AI 정밀 진단, 에빙하우스 D+1·3·7·14 복습 추천, 발음 억양 선택, 별표 북마크 및 단어 추가·편집·삭제 추가'
          ]
        }
      ]
    },
    {
      version: 'beta_2',
      title: '모델 자동 탐색 · 404 복구 · API 안정화',
      summary: '신규 API 키 모델 목록 동적 조회 및 HTTP 404 종료 모델 자동 폴백 복구 도입',
      sections: [
        {
          type: 'Fixed',
          label: '수정됨',
          items: [
            '사용 가능 모델 자동 조회(listModels), 권장 별칭 프리셋 및 HTTP 404 자동 전환 복구 구현'
          ]
        }
      ]
    },
    {
      version: 'beta_1',
      title: '모듈 재설계 · 60초 타이머 · 되돌리기 · 모바일 최적화',
      summary: '단일 HTML 구조 모듈화, 짝맞추기 통합 60초 카운트다운, 스캔 완전 되돌리기(Undo), 단계 전환 모달 및 모바일·리포트 버그 일괄 해결',
      sections: [
        {
          type: 'Added',
          label: '추가됨',
          items: [
            'HTML/CSS/JS 모듈 분리, 60초 통합 카운트다운, scanHistory 스택 Undo, 단계 전환 확인 모달 및 모바일 오버플로우·IME 최적화'
          ]
        }
      ]
    }
  ];

  /* =========================================================================
     EXAM-SPECIFIC PROFILES (ENGLISH + JLPT N5~N1) & MASTERY HIERARCHY
     ========================================================================= */
  const ENGLISH_PURPOSES = ['토익', '수능/내신', '토플/아이엘츠', '비즈니스', '기타'];
  const JLPT_PURPOSES = ['JLPT N5', 'JLPT N4', 'JLPT N3', 'JLPT N2', 'JLPT N1'];
  const ALL_PURPOSES = [...ENGLISH_PURPOSES, ...JLPT_PURPOSES];

  const QUIZ_DIFFICULTY = {
    meaning: 1,
    lc: 2,
    jp_reading: 2,
    jp_kanji: 3,
    blank: 3,
    sentence_bank: 3,
    sentence_lc_bank: 3,
    typing_ko: 4,
    typing_en: 4,
    typing_ja: 4,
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

  const JLPT_PATTERNS = {
    1: ['jp_reading', 'meaning', 'lc', 'jp_kanji', 'blank', 'jp_reading', 'typing_ko', 'meaning', 'blank', 'typing_ja'],
    2: ['jp_reading', 'jp_kanji', 'blank', 'lc', 'typing_ja', 'jp_reading', 'typing_ko', 'blank', 'jp_kanji', 'typing_ja'],
    3: ['typing_ja', 'jp_kanji', 'blank', 'lc', 'typing_ko', 'typing_ja', 'jp_reading', 'blank', 'typing_ja', 'lc']
  };

  const PURPOSE_PROFILES = {
    '토익': {
      lang: 'en',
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
      lang: 'en',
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
      lang: 'en',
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
      lang: 'en',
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
      lang: 'en',
      tag: '균형 어휘 · 문맥 암기',
      quizPatterns: {
        1: ['meaning', 'lc', 'blank', 'meaning', 'lc', 'blank', 'typing_ko', 'meaning', 'blank', 'typing_en'],
        2: ['blank', 'lc', 'typing_ko', 'blank', 'lc', 'typing_en', 'blank', 'typing_ko', 'lc', 'typing_en'],
        3: ['typing_en', 'lc', 'blank', 'typing_ko', 'typing_en', 'lc', 'typing_en', 'blank', 'typing_ko', 'typing_en']
      },
      exampleStyle: '자연스럽고 실용적인 현대 영어 문장 (10~17단어, 해당 영단어 필수 포함)',
      coachDirective: '단기 기억을 장기 기억으로 전환하는 균형 잡힌 복습 루틴 관점에서 코칭해 줘.'
    },
    'JLPT N5': {
      lang: 'ja',
      tag: '기초 한자 · 일상 회화 · 청해',
      quizPatterns: JLPT_PATTERNS,
      exampleStyle: 'JLPT N5 기초 일상 회화·정중체(です/ます) 일본어 단문 (12~24자, 해당 단어 원형 또는 기초 활용형 필수 포함, 후리가나 괄호 넣지 말 것)',
      coachDirective: 'JLPT N5 기초 한자 음독·훈독 정착과 기본 동사 활용·청해 적응 관점에서 코칭해 줘.'
    },
    'JLPT N4': {
      lang: 'ja',
      tag: '생활 한자 · 동사 활용 · 문맥',
      quizPatterns: JLPT_PATTERNS,
      exampleStyle: 'JLPT N4 일상·학교·여행 상황의 자연스러운 일본어 문장 (15~28자, 해당 단어 필수 포함, 후리가나 괄호 넣지 말 것)',
      coachDirective: 'JLPT N4 기본 한자 읽기(장음·탁음) 정확도와 동사·형용사 문맥 활용 관점에서 코칭해 줘.'
    },
    'JLPT N3': {
      lang: 'ja',
      tag: '한자 읽기 · 표기 · 문맥 규정',
      quizPatterns: JLPT_PATTERNS,
      exampleStyle: 'JLPT N3 문자·어휘 문맥 규정 기출 문체 (일상·사회 기사·직장 대화, 18~34자, 해당 단어 필수 포함, 후리가나 괄호 넣지 말 것)',
      coachDirective: 'JLPT N3 한자 읽기(장음·탁음·촉음) 함정 극복과 순일본어·부사 문맥 파악 관점에서 코칭해 줘.'
    },
    'JLPT N2': {
      lang: 'ja',
      tag: '실무·뉴스 한자 · 유의어 · 청해',
      quizPatterns: JLPT_PATTERNS,
      exampleStyle: 'JLPT N2 문자·어휘 기출 문체 (비즈니스·뉴스·평론 문맥, 20~38자, 해당 단어 필수 포함, 후리가나 괄호 넣지 말 것)',
      coachDirective: 'JLPT N2 고급 한자어 음훈독 변별과 복합동사·문맥 규정 정확도 관점에서 코칭해 줘.'
    },
    'JLPT N1': {
      lang: 'ja',
      tag: '고급 한자 · 문어 표현 · 정밀 독해',
      quizPatterns: JLPT_PATTERNS,
      exampleStyle: 'JLPT N1 문자·어휘·독해 기출 문체 (사설·학술·고급 추상 어휘 문맥, 22~42자, 해당 단어 필수 포함, 후리가나 괄호 넣지 말 것)',
      coachDirective: 'JLPT N1 난해 한자 읽기·표기 정확도와 미묘한 어감·콜로케이션 구별 관점에서 코칭해 줘.'
    }
  };

  const getPurposeProfile = (purpose) => PURPOSE_PROFILES[purpose] || PURPOSE_PROFILES['기타'];
  const isJapanesePurpose = (purpose) => getPurposeProfile(purpose).lang === 'ja';
  const isJapaneseBook = (book) => !!(book && (book.lang === 'ja' || isJapanesePurpose(book.purpose)));

  const CFG = {
    VERSION: APP_VERSION,
    STORE_KEY: 'voca_trainer_store_v6',
    API_KEY: 'voca_trainer_gemini_key_v6',
    API_MODEL: 'voca_trainer_gemini_model_v6',
    IDB_NAME: 'VocaTrainerDB_v6',
    IDB_STORE: 'kv',
    IDB_SNAP_KEY: 'timemachine_snapshots_v1',
    MAX_SNAPSHOTS: 5,
    FS_OK: ('showSaveFilePicker' in window && 'showOpenFilePicker' in window),
    RADIAL_CIRC: 113.097,
    MATCH_DURATION_MS: 60000,
    MATCH_MAX_ROUNDS: 3,
    MATCH_PAIRS_PER_ROUND: 5,
    REVIEW_INTERVALS: [1, 3, 7, 14],
    REVIEW_PASS_ACC: 80,
    NOTES_PAGE_SIZE: 40,
    ENGLISH_PURPOSES,
    JLPT_PURPOSES,
    ALL_PURPOSES,
    BRAND_THEMES: [
      { id: 'indigo', label: 'Deep Indigo', hex: '#3730A3' },
      { id: 'teal', label: 'Forest Teal', hex: '#0F766E' },
      { id: 'navy', label: 'Royal Navy', hex: '#1E3A8A' },
      { id: 'burgundy', label: 'Burgundy', hex: '#881337' },
      { id: 'ink', label: 'Ink Slate', hex: '#18181B' }
    ],
    TTS_ACCENTS: [
      { id: 'en-US', label: '미국', short: 'US' },
      { id: 'en-GB', label: '영국', short: 'UK' },
      { id: 'en-AU', label: '호주', short: 'AU' },
      { id: 'random', label: '랜덤', short: '랜덤' }
    ]
  };

  /* =========================================================================
     BASIC & TEXT UTILITIES
     ========================================================================= */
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

  /* =========================================================================
     JAPANESE / JLPT ENGINE: KANJI, KANA, RUBY, WANAKANA ROMAJI & TRAP GEN
     ========================================================================= */
  const KANJI_RE = /[\u4E00-\u9FFF\u3400-\u4DBF\u3005]/;
  const KANA_RE = /[\u3040-\u309F\u30A0-\u30FF]/;
  const PURE_KANA_RE = /^[\u3040-\u309F\u30A0-\u30FFー・〜\s]+$/;
  const PAREN_KANA_RE = /^(.+?)\s*[([（【]\s*([\u3040-\u309F\u30A0-\u30FFー・]+)\s*[)\]）】]\s*$/;

  const hasKanji = (s) => KANJI_RE.test(String(s || ''));
  const hasJapaneseChars = (s) => KANJI_RE.test(String(s || '')) || KANA_RE.test(String(s || ''));
  const isPureKana = (s) => {
    const t = String(s || '').trim();
    return !!t && PURE_KANA_RE.test(t) && KANA_RE.test(t);
  };

  /** Non-destructive split ONLY when parentheses contain 100% pure Japanese kana */
  const splitKanaParen = (raw) => {
    const s = String(raw || '').trim();
    const m = s.match(PAREN_KANA_RE);
    if (!m) return null;
    const base = m[1].trim();
    const kana = m[2].trim();
    if (!base || !kana || !isPureKana(kana)) return null;
    return { word: base, reading: kana };
  };

  const toHiragana = (s) => String(s || '').replace(/[\u30A1-\u30F6]/g, ch =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );

  /** WanaKana-style real-time Romaji -> Hiragana converter (zero dependency) */
  const ROMAJI_TABLE = {
    // 4-char
    ltsu: 'っ', xtsu: 'っ',
    // 3-char
    sha: 'しゃ', shi: 'し', shu: 'しゅ', she: 'しぇ', sho: 'しょ',
    cha: 'ちゃ', chi: 'ち', chu: 'ちゅ', che: 'ちぇ', cho: 'ちょ',
    tsu: 'つ', dzu: 'づ', dji: 'ぢ',
    kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
    gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
    sya: 'しゃ', syu: 'しゅ', syo: 'しょ',
    jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ',
    zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ',
    tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ',
    cya: 'ちゃ', cyu: 'ちゅ', cyo: 'ちょ',
    dya: 'ぢゃ', dyu: 'ぢゅ', dyo: 'ぢょ',
    nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
    hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
    bya: 'びゃ', byu: 'びゅ', byo: 'びょ',
    pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
    mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
    rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
    lya: 'ゃ', lyu: 'ゅ', lyo: 'ょ', xya: 'ゃ', xyu: 'ゅ', xyo: 'ょ',
    ltu: 'っ', xtu: 'っ',
    // 2-char
    ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
    ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
    sa: 'さ', si: 'し', su: 'す', se: 'せ', so: 'そ',
    za: 'ざ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
    ja: 'じゃ', ji: 'じ', ju: 'じゅ', je: 'じぇ', jo: 'じょ',
    ta: 'た', ti: 'ち', tu: 'つ', te: 'て', to: 'と',
    da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
    na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
    ha: 'は', hi: 'ひ', hu: 'ふ', he: 'へ', ho: 'ほ',
    fu: 'ふ', fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ',
    ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
    pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
    ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
    ya: 'や', yu: 'ゆ', yo: 'よ',
    ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
    wa: 'わ', wi: 'うぃ', we: 'うぇ', wo: 'を',
    la: 'ぁ', li: 'ぃ', lu: 'ぅ', le: 'ぇ', lo: 'ぉ',
    xa: 'ぁ', xi: 'ぃ', xu: 'ぅ', xe: 'ぇ', xo: 'ぉ',
    nn: 'ん', "n'": 'ん',
    // 1-char
    a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お', '-': 'ー'
  };

  const ROMAJI_PREFIXES = new Set();
  Object.keys(ROMAJI_TABLE).forEach(k => {
    for (let len = 1; len < k.length; len++) ROMAJI_PREFIXES.add(k.slice(0, len));
  });

  const romajiToHiragana = (input, flushEnd = false) => {
    const src = String(input || '');
    let out = '';
    let i = 0;

    while (i < src.length) {
      const ch = src[i];
      if (!/[a-zA-Z'-]/.test(ch)) {
        out += ch;
        i++;
        continue;
      }

      const rest = src.slice(i).toLowerCase();

      // Double consonant -> sokuon っ (except 'n' which forms ん)
      if (
        rest.length >= 2
        && rest[0] === rest[1]
        && /^[bcdfghjklmpqrstvwxyz]$/.test(rest[0])
      ) {
        out += 'っ';
        i++;
        continue;
      }

      // 'n' before non-vowel / non-y consonant -> ん
      if (rest[0] === 'n' && rest.length >= 2) {
        const next = rest[1];
        if (next === 'n' || next === "'") {
          out += 'ん';
          i += 2;
          continue;
        }
        if (!/[aiueoy]/.test(next) && /[a-z]/.test(next)) {
          out += 'ん';
          i++;
          continue;
        }
      }

      // Longest exact match (4 -> 1)
      let matched = false;
      for (let len = Math.min(4, rest.length); len >= 1; len--) {
        const chunk = rest.slice(0, len);
        if (ROMAJI_TABLE[chunk]) {
          out += ROMAJI_TABLE[chunk];
          i += len;
          matched = true;
          break;
        }
      }
      if (matched) continue;

      // Keep incomplete trailing romaji buffer while typing
      if (!flushEnd && ROMAJI_PREFIXES.has(rest)) {
        out += src.slice(i);
        break;
      }

      // Flush final standalone 'n' on submit
      if (flushEnd && rest === 'n') {
        out += 'ん';
        break;
      }

      out += ch;
      i++;
    }
    return out;
  };

  const normJapaneseReadingAnswer = (s) => toHiragana(romajiToHiragana(String(s || '').trim(), true))
    .replace(/[\s・]/g, '');

  const checkJapaneseReadingInput = (userInput, targetReading) => {
    const u = normJapaneseReadingAnswer(userInput);
    const t = toHiragana(String(targetReading || '').trim()).replace(/[\s・]/g, '');
    return !!u && !!t && u === t;
  };

  /** JLPT Problem-1 style distractor generator: long-vowel / dakuten / sokuon traps */
  const DAKUTEN_MAP = {
    か: ['が'], が: ['か'], き: ['ぎ'], ぎ: ['き'], く: ['ぐ'], ぐ: ['く'], け: ['げ'], げ: ['け'], こ: ['ご'], ご: ['こ'],
    さ: ['ざ'], ざ: ['さ'], し: ['じ'], じ: ['し'], す: ['ず'], ず: ['す'], せ: ['ぜ'], ぜ: ['せ'], そ: ['ぞ'], ぞ: ['そ'],
    た: ['だ'], だ: ['た'], ち: ['じ', 'ぢ'], ぢ: ['ち'], つ: ['ず', 'づ'], づ: ['つ'], て: ['で'], で: ['て'], と: ['ど'], ど: ['と'],
    は: ['ば', 'ぱ'], ば: ['は', 'ぱ'], ぱ: ['ば', 'は'],
    ひ: ['び', 'ぴ'], び: ['ひ', 'ぴ'], ぴ: ['び', 'ひ'],
    ふ: ['ぶ', 'ぷ'], ぶ: ['ふ', 'ぷ'], ぷ: ['ぶ', 'ふ'],
    へ: ['べ', 'ぺ'], べ: ['へ', 'ぺ'], ぺ: ['べ', 'へ'],
    ほ: ['ぼ', 'ぽ'], ぼ: ['ほ', 'ぽ'], ぽ: ['ぼ', 'ほ']
  };
  const O_ROW = 'こそとのほもよろごぞどぼぽょ';
  const E_ROW = 'けせてねへめれげぜでべぺ';
  const U_ROW = 'くすつぬふむゆるぐずづぶぷゅ';

  const UNNATURAL_JP_TRAP_RE = /っっ|ううう|いいい|おおお|ゅうん|ょうん|ゃうん|ょお|ゅお|^っ|^ん/;

  const generateJlptReadingTraps = (reading, forbiddenSet = new Set(), maxCount = 2) => {
    const base = toHiragana(String(reading || '').trim());
    if (base.length < 2) return [];
    const cands = [];
    const add = (str) => {
      if (!str || str === base || str.length < 2) return;
      if (UNNATURAL_JP_TRAP_RE.test(str)) return;
      if (forbiddenSet.has(str) || cands.includes(str)) return;
      cands.push(str);
    };

    // 1. Long vowel drop / insert (おう↔お, ょう↔ょ, えい↔え, ゅう↔ゅ, うう↔う)
    for (let i = 0; i < base.length; i++) {
      const ch = base[i];
      const nx = base[i + 1] || '';
      if (O_ROW.includes(ch) && nx === 'う') {
        add(base.slice(0, i + 1) + base.slice(i + 2));
      } else if (O_ROW.includes(ch) && nx !== 'う' && nx !== 'お' && nx !== 'ん' && ch !== 'ょ') {
        add(base.slice(0, i + 1) + 'う' + base.slice(i + 1));
      }
      if (E_ROW.includes(ch) && nx === 'い') {
        add(base.slice(0, i + 1) + base.slice(i + 2));
      } else if (E_ROW.includes(ch) && nx !== 'い' && nx !== 'ん' && i === 0) {
        add(base.slice(0, i + 1) + 'い' + base.slice(i + 1));
      }
      if (U_ROW.includes(ch) && nx === 'う') {
        add(base.slice(0, i + 1) + base.slice(i + 2));
      } else if (ch === 'ゅ' && nx !== 'う' && nx !== 'ん' && nx !== 'っ') {
        add(base.slice(0, i + 1) + 'う' + base.slice(i + 1));
      }
    }

    // 2. Sokuon (っ) drop / insert
    if (base.includes('っ')) {
      add(base.replace('っ', ''));
    } else if (base.length >= 3) {
      for (let i = 1; i < base.length - 1; i++) {
        if ('きくちつ'.includes(base[i]) && 'かさたぱきくけこしすせそちてとぴぷぺぽ'.includes(base[i + 1])) {
          add(base.slice(0, i) + 'っ' + base.slice(i + 1));
        }
      }
      if ('かさたぱきくけこてと'.includes(base[base.length - 1])) {
        add(base.slice(0, base.length - 1) + 'っ' + base.slice(base.length - 1));
      }
    }

    // 3. Dakuten / Handakuten toggle (き↔ぎ, し↔じ, は↔ば↔ぱ)
    for (let i = 0; i < base.length; i++) {
      const alts = DAKUTEN_MAP[base[i]];
      if (alts) {
        for (const alt of alts) {
          add(base.slice(0, i) + alt + base.slice(i + 1));
        }
      }
    }

    return shuffle(cands).slice(0, maxCount);
  };

  const renderRubyHtml = (word, reading, showFurigana = true) => {
    const w = String(word || '').trim();
    const r = String(reading || '').trim();
    if (!showFurigana || !r || !hasKanji(w) || r === w) return esc(w);
    return `<ruby class="jp-ruby">${esc(w)}<rt>${esc(r)}</rt></ruby>`;
  };

  const formatTypingHint = (word, hideFirst = false, isJapaneseReading = false) => {
    const clean = String(word || '').trim();
    if (!clean) return '';
    if (isJapaneseReading) {
      const len = clean.replace(/\s+/g, '').length;
      if (hideFirst) return `${'○'.repeat(Math.min(6, len))} (${len}글자)`;
      return `${clean[0]}${'○'.repeat(Math.max(0, Math.min(5, len - 1)))} (${len}글자)`;
    }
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
  const POS_PREFIX_RE = /^\s*(?:\[|\()?(phr|phrasal|id|idiom|vt|vi|v|adj|a|adv|ad|prep|conj|pron|n|명사|명|동사|동|형용사|형|부사|부|전치사|전|접속사|접|숙어|な형용사|い형용사|형동|자동사|타동사|자|타)(?:\]|\)|\.)?(?:\s+|(?=[가-힣]))/i;
  const POS_NORM_MAP = {
    n: 'n', '명': 'n', '명사': 'n',
    v: 'v', vt: 'v', vi: 'v', '동': 'v', '동사': 'v', '자동사': 'v', '타동사': 'v', '자': 'v', '타': 'v',
    adj: 'adj', a: 'adj', '형': 'adj', '형용사': 'adj', 'な형용사': 'adj', 'い형용사': 'adj', '형동': 'adj',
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

  const KO_VERB_END_RE = /(스러워지다|해지다|어지다|아지다|하다|되다|이다|지다|시키다|스럽다|롭다|적인|하는|되는|한|된|함|됨|기|다|적)$/;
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
        const compact = c.replace(/\s+/g, '').toLowerCase();
        candidates.add(compact);
        if (compact.length === 2 && compact.endsWith('다')) {
          candidates.add(compact[0]);
        }
        const st = normKoMeaningStem(c);
        if (st) candidates.add(st);
      });
    }

    if (candidates.has(uFull) || candidates.has(uStem)) return true;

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
    const isUpper = diff >= 3;
    const firstLearnedAt = prev.firstLearnedAt || todayKey;

    if (isCorrect) {
      const nextStreak = (prev.streak || 0) + 1;
      let nextStatus = status;

      if (isUpper) {
        if (status === 'unseen' || status === 'weak' || status === 'familiar') {
          nextStatus = 'proficient';
        } else if (status === 'proficient') {
          nextStatus = (firstLearnedAt !== todayKey) ? 'mastered' : 'proficient';
        } else {
          nextStatus = 'mastered';
        }
      } else {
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
     DUOLINGO-STYLE WORD BANK CHUNK BUILDER
     ========================================================================= */
  const WORD_BANK_TIERS = {
    easy: { label: '쉬움', minChunks: 3, maxChunks: 4, minDist: 3, maxDist: 4, maxTotal: 9 },
    medium: { label: '보통', minChunks: 5, maxChunks: 6, minDist: 5, maxDist: 6, maxTotal: 13 },
    hard: { label: '어려움', minChunks: 7, maxChunks: 8, minDist: 6, maxDist: 7, maxTotal: 16 }
  };

  const getRoundBankDifficulty = (round = 1) => (round >= 3 ? 'hard' : round === 2 ? 'medium' : 'easy');

  const KO_BOUND_HEADS = new Set([
    '위해', '위해서', '위한', '통해', '통해서', '통한', '대해', '대해서', '대한',
    '관해', '관해서', '관한', '따라', '따라서', '인해', '인해서', '대신', '대신에',
    '전에', '후에', '이후에', '이전에', '동안', '동안에', '중에', '중에서',
    '안에', '밖에', '위에', '아래에', '앞에', '뒤에', '옆에', '때', '때에', '때문에',
    '것', '것이', '것을', '것은', '것도', '것이다', '것입니다',
    '수', '수가', '수를', '수는', '데', '데에', '줄', '법', '법을', '뿐',
    '여부', '여부를', '예정이다', '예정입니다', '계획이다', '계획입니다',
    '생각이다', '생각입니다', '원본을', '기한을', '정책을', '혜택을'
  ]);

  const KO_MOVABLE_ADVERBS = new Set([
    '지금', '오늘', '내일', '어제', '항상', '매일', '바로', '곧', '이미', '아직',
    '먼저', '다시', '함께', '모두', '갑자기', '천천히', '빨리', '쉽게', '열심히',
    '효과적으로', '직접', '자주', '가끔', '전혀', '깔끔하게', '반드시', '꼭',
    '보통', '대개', '보통은', '최근', '최근에', '요즘', '가끔씩', '종종', '계속',
    '잠시', '금방', '방금', '이제', '마침내', '결국', '다행히', '불행히',
    '안전하게', '정확하게', '신속하게', '충분히', '완전히', '즉시', '현재', '당장'
  ]);

  const KO_PARTICLE_END_RE = /(?:에서|에게|한테|으로|부터|까지|처럼|보다|마다|이며|이고|에는|에도|과는|와는|로는|로도|은|는|이|가|을|를|에|로|와|과|도|만|께)$/;
  const KO_ADNOMINAL_VERB_END_RE = /(?:하는|되는|있는|없는|오는|가는|보는|주는|받는|쓰는|읽는|먹는|사는|내는|드는|타는|만드는|보내는|모르는|외우는|지내는|진정하는|일하는|공부하는|기다리는|사용하는|제공하는|통하는|남은|끝난|일한|연습한|변경될|참가할|출발할|개조할|시행할|제출할|협상할|점검할|환급할|준수할|위임할|받을|할|될|좋은|나쁜|큰|작은|높은|낮은|많은|적은|어려운|쉬운|강한|약한|빠른|느린|소중한|중요한|새로운|오래된|깨끗한|복잡한|간단한|가능한|필요한|유명한|친절한|따뜻한|차가운|다른|같은|긴|먼|젊은|늙은|밝은|깊은|넓은|좁은|짧은|맑은)$/;
  const KO_CLAUSE_END_RE = /(?:으면|면|지만|는데|은데|는데도|니까|으니까|므로|으므로|면서|으면서|자마자|도록|려고|으려고|거나|든지|더라도|기\s*때문에|때문에|기\s*전에|기\s*후에|해서|아서|어서)$/;
  const KO_AUX_HEAD_RE = /^(?:주세요|주셨다|주었다|주십시오|줍니다|준다|버렸다|버렸습니다|있다|있습니다|있었다|있었습니다|없다|없습니다|없었다|없었습니다|한다|합니다|했다|했습니다|된다|됩니다|되었다|되었습니다|안|못|수|것이다|것입니다|예정이다|예정입니다|계획이다|계획입니다|생각이다|생각입니다|싶다|싶습니다|같다|같습니다|보았다|보았습니다|하고|되고|와|가)/;
  const KO_AUX_PREV_RE = /(?:해야|할|될|해|아|어|고|게|지|수|것|것이|것을|법을|줄|안|못|잘|매우|아주|너무|더|도록|려고|와|두고|보고|받고|하고|되고|잊어서는|알아|찾아|치워|설명해|연락해|주의해|이해하기)$/;

  const getChunkFirstWord = (chunk) => String(chunk || '').trim().split(/\s+/)[0] || '';
  const getChunkLastWord = (chunk) => {
    const parts = String(chunk || '').trim().split(/\s+/).filter(Boolean);
    return parts.length ? parts[parts.length - 1] : '';
  };

  const KO_BLOCK_CLOSERS = new Set([
    '위해', '위해서', '통해', '통해서', '대해', '대해서', '관해', '관해서',
    '따라', '따라서', '인해', '인해서', '대신', '대신에',
    '전에', '후에', '이후에', '이전에', '동안', '동안에', '중에', '중에서',
    '안에', '밖에', '위에', '아래에', '앞에', '뒤에', '옆에', '때', '때에', '때문에'
  ]);

  const KO_PRENOUN_MODIFIERS = new Set([
    '추가', '무료', '유료', '신규', '기존', '임시', '정기', '별도', '사전', '사후',
    '자체', '자동', '수동', '기초', '기본', '필수', '핵심', '주요', '일반', '특별',
    '전용', '공식', '최종', '최대', '최소', '최고', '최저', '전액', '전체', '일부',
    '모든', '각종', '여러', '다른', '새', '새로운', '헌', '이', '그', '저', '각', '매',
    '국가', '회사', '업무', '안전', '원격', '메인', '잠정', '출장', '봉사', '창고',
    '데이터', '프로젝트', '건강보험', '정규직', '신입', '첫', '마지막', '한', '두', '세', '네'
  ]);

  const isTightKoPair = (curChunk, nextChunk) => {
    const cur = String(curChunk || '').trim();
    const next = String(nextChunk || '').trim();
    if (!cur || !next) return false;
    const curLast = getChunkLastWord(cur);
    const nextFirst = getChunkFirstWord(next);

    // 0. Postpositional block closers (위해/통해/대해/인해/전에/후에...) finish their own block
    if (KO_BLOCK_CLOSERS.has(curLast)) return false;
    // 1. Pre-noun modifiers that may coincidentally end in a particle syllable (e.g. 추가/국가/기초/주요/별도)
    if (KO_PRENOUN_MODIFIERS.has(curLast) || KO_PRENOUN_MODIFIERS.has(cur)) return true;
    // 2. Genitive (~의) + head noun
    if (curLast.length >= 2 && curLast.endsWith('의') && !KO_MOVABLE_ADVERBS.has(curLast)) return true;
    // 3. Preceding chunk + postposition / bound noun head (e.g., 편안함을 + 위해, 회의 + 전에)
    if (KO_BOUND_HEADS.has(nextFirst) || KO_BOUND_HEADS.has(next)) return true;
    // 4. Auxiliary / compound verb link (e.g., 연락해 + 주세요, 두고 + 와 + 버렸다)
    if (KO_AUX_HEAD_RE.test(nextFirst) && KO_AUX_PREV_RE.test(curLast)) return true;
    // 5. Nominalizer (~기) + 위해/전에/후에/때문에
    if (curLast.endsWith('기') && /^(?:위해|위해서|전에|후에|때문에|쉽게|어렵게)/.test(nextFirst)) return true;
    // 6. Adnominal verb / adjective modifier (e.g., 강한 + 태풍이, 새로운 + 문법을)
    if (KO_ADNOMINAL_VERB_END_RE.test(curLast)) return true;
    // 7. Bare noun / determiner without case particle (e.g., 프로젝트 + 마감, 안전 + 교육은)
    if (!KO_PARTICLE_END_RE.test(curLast) && !KO_MOVABLE_ADVERBS.has(cur) && !KO_MOVABLE_ADVERBS.has(curLast) && !KO_CLAUSE_END_RE.test(curLast)) {
      return true;
    }
    return false;
  };

  const isClauseBoundaryChunk = (curChunk, nextChunk) => {
    if (!nextChunk) return false;
    const cur = String(curChunk || '').trim();
    const curLast = getChunkLastWord(cur);
    const nextFirst = getChunkFirstWord(nextChunk);
    if (!KO_CLAUSE_END_RE.test(cur) && !KO_CLAUSE_END_RE.test(curLast)) return false;
    // Do NOT split if ~아/어/해/서 is directly followed by an auxiliary verb (e.g., 연락해 주세요, 두고 와 버렸다)
    if (/(?:해서|아서|어서)$/.test(curLast) && KO_AUX_HEAD_RE.test(nextFirst)) return false;
    return true;
  };

  const buildKoreanClauseStructure = (correctOrder) => {
    // 1. Split correctOrder into sequential clauses
    const rawClauses = [];
    let current = [];
    for (let i = 0; i < correctOrder.length; i++) {
      current.push(correctOrder[i]);
      if (i < correctOrder.length - 1 && isClauseBoundaryChunk(correctOrder[i], correctOrder[i + 1])) {
        rawClauses.push(current);
        current = [];
      }
    }
    if (current.length) rawClauses.push(current);

    // 2. For each clause, lock trailing SOV predicate chain and group remaining chunks into indivisible phrase blocks
    return rawClauses.map(chunks => {
      let predStart = chunks.length - 1;
      while (predStart > 0) {
        const prev = chunks[predStart - 1];
        const head = chunks[predStart];
        const prevLast = getChunkLastWord(prev);
        const headFirst = getChunkFirstWord(head);
        const isAuxLink = (KO_AUX_HEAD_RE.test(headFirst) && KO_AUX_PREV_RE.test(prevLast))
          || (/^(?:안|못|잘|매우|아주|너무|더|훨씬|가장|꼭|절대)$/.test(prevLast))
          || (prevLast.endsWith('기') && /^(?:쉽게|어렵게|위해|위해서|전에|후에|때문에)/.test(headFirst))
          || (KO_BOUND_HEADS.has(headFirst) && (prevLast.endsWith('을') || prevLast.endsWith('를') || prevLast.endsWith('이') || prevLast.endsWith('가') || !KO_PARTICLE_END_RE.test(prevLast)));
        if (isAuxLink) predStart--;
        else break;
      }

      const lockedTail = chunks.slice(predStart);
      const prefix = chunks.slice(0, predStart);

      const blocks = [];
      let i = 0;
      while (i < prefix.length) {
        const grp = [prefix[i]];
        while (i + 1 < prefix.length && isTightKoPair(prefix[i], prefix[i + 1])) {
          i++;
          grp.push(prefix[i]);
        }
        blocks.push(grp);
        i++;
      }

      return { totalLen: chunks.length, blocks, lockedTail };
    });
  };

  const matchBlocksPermutation = (slice, blocks) => {
    const used = new Array(blocks.length).fill(false);
    const dfs = (pos) => {
      if (pos === slice.length) return used.every(Boolean);
      for (let b = 0; b < blocks.length; b++) {
        if (used[b]) continue;
        const blk = blocks[b];
        if (pos + blk.length > slice.length) continue;
        let ok = true;
        for (let k = 0; k < blk.length; k++) {
          if (slice[pos + k] !== blk[k]) { ok = false; break; }
        }
        if (ok) {
          used[b] = true;
          if (dfs(pos + blk.length)) return true;
          used[b] = false;
        }
      }
      return false;
    };
    return dfs(0);
  };

  const evaluateWordBankAssembly = (selectedTexts, correctOrder) => {
    const sel = (selectedTexts || []).map(s => String(s || '').trim()).filter(Boolean);
    const cor = (correctOrder || []).map(s => String(s || '').trim()).filter(Boolean);
    if (!sel.length || !cor.length) {
      return { ok: false, flexible: false, sameMultiset: false, canOverride: false };
    }

    // 1. Exact match
    if (sel.length === cor.length && sel.every((t, i) => t === cor[i])) {
      return { ok: true, flexible: false, sameMultiset: true, canOverride: false };
    }

    // 2. Exact multiset check (zero distractor chips, zero missing chips)
    if (sel.length !== cor.length) {
      return { ok: false, flexible: false, sameMultiset: false, canOverride: false };
    }
    const selSorted = [...sel].sort();
    const corSorted = [...cor].sort();
    const sameMultiset = selSorted.every((t, i) => t === corSorted[i]);
    if (!sameMultiset) {
      return { ok: false, flexible: false, sameMultiset: false, canOverride: false };
    }

    // 3. Clause-bounded, modifier-locked, SOV-predicate-locked flexible Korean grading
    const clauses = buildKoreanClauseStructure(cor);
    let cursor = 0;
    let allClausesOk = true;
    for (const cl of clauses) {
      const slice = sel.slice(cursor, cursor + cl.totalLen);
      cursor += cl.totalLen;
      const tailLen = cl.lockedTail.length;
      const sliceTail = slice.slice(slice.length - tailLen);
      const tailMatches = cl.lockedTail.every((t, idx) => sliceTail[idx] === t);
      if (!tailMatches) {
        allClausesOk = false;
        break;
      }
      const slicePrefix = slice.slice(0, slice.length - tailLen);
      if (!matchBlocksPermutation(slicePrefix, cl.blocks)) {
        allClausesOk = false;
        break;
      }
    }

    if (allClausesOk && cursor === sel.length) {
      return { ok: true, flexible: true, sameMultiset: true, canOverride: false };
    }

    // Same multiset (0 distractors) but failed syntactic check -> allow user manual override
    return { ok: false, flexible: false, sameMultiset: true, canOverride: true };
  };

  const splitKoreanIntoChunks = (koreanSentence, minChunks, maxChunks) => {
    const cleaned = String(koreanSentence || '')
      .trim()
      .replace(/[.!?。]+$/, '')
      .replace(/\s+/g, ' ');
    if (!cleaned) return [];
    let tokens = cleaned.split(' ').filter(Boolean);
    if (tokens.length <= maxChunks) return tokens;

    while (tokens.length > maxChunks) {
      let bestIdx = 0;
      let bestScore = Infinity;
      for (let i = 0; i < tokens.length - 1; i++) {
        const pairLen = tokens[i].length + tokens[i + 1].length;
        const tightBonus = isTightKoPair(tokens[i], tokens[i + 1]) ? -3.0 : 0;
        const clausePenalty = isClauseBoundaryChunk(tokens[i], tokens[i + 1]) ? 6.0 : 0;
        const score = pairLen + (tokens[i].length <= 2 ? -1.5 : 0) + tightBonus + clausePenalty;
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
     BLANK GENERATOR (ENGLISH + JAPANESE INFLECTION-AWARE) & TIMER VISUALS
     ========================================================================= */
  const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  const JP_INFLECT_TAIL = '(?:ませんでした|なかった|ましょう|ました|ません|ます|ない|なく|なくて|かった|くなかった|くない|くて|って|った|いて|いた|いで|いだ|んで|んだ|して|した|され|させ|れる|られる|れば|よう|おう|て|た|く|い|な|に|す|し|せ|さ|う|え|お)?';
  const JP_STRICT_VERB_TAIL = '(?:ませんでした|なかった|ましょう|ました|ません|ます|ない|なく|なくて|かった|くなかった|くない|くて|って|った|いて|いた|いで|いだ|んで|んだ|して|した|され|させ|れる|られる|れば|よう|おう|て|た|く|い|す|し|せ|さ|う|え|お)';

  const replaceSafeJpStem = (sentence, stem, requireNonKanjiBefore = false, strictTail = false) => {
    const re = new RegExp(`${escapeRegex(stem)}${strictTail ? JP_STRICT_VERB_TAIL : JP_INFLECT_TAIL}`, 'g');
    let m;
    while ((m = re.exec(sentence)) !== null) {
      const idx = m.index;
      if (requireNonKanjiBefore && idx > 0 && KANJI_RE.test(sentence[idx - 1])) {
        continue;
      }
      return sentence.slice(0, idx) + '______' + sentence.slice(idx + m[0].length);
    }
    return null;
  };

  const makeJapaneseBlank = (sentence, word, reading = '') => {
    const clean = String(word || '').trim().replace(/^[〜~]+/, '');
    if (!clean) return null;

    // 1. Direct exact substring match
    if (sentence.includes(clean)) {
      return sentence.replace(clean, '______');
    }

    // 2. Verb / i-adjective inflection stem match (guards 1-kanji verbs inside compound nouns like 銀行に行った)
    if (clean.length >= 2 && /[\u3041-\u3096]$/.test(clean)) {
      if (clean.endsWith('する') && clean.length >= 3) {
        const suruStem = clean.slice(0, -2);
        const reSuru = new RegExp(`${escapeRegex(suruStem)}(?:しませんでした|しなかった|しましょう|しました|しません|します|しない|して|した|する|すれば|しよう|できる|された|される)?`);
        if (reSuru.test(sentence)) return sentence.replace(reSuru, '______');
      }
      const stem = clean.slice(0, -1);
      if (stem.length >= 1) {
        const isSingleKanji = stem.length === 1 && KANJI_RE.test(stem);
        const replaced = replaceSafeJpStem(sentence, stem, isSingleKanji, isSingleKanji);
        if (replaced) return replaced;
      }
    }

    // 3. Reading fallback if example uses kana spelling
    const cleanRead = String(reading || '').trim();
    if (cleanRead && cleanRead.length >= 2) {
      if (sentence.includes(cleanRead)) return sentence.replace(cleanRead, '______');
      if (/[\u3041-\u3096]$/.test(cleanRead) && cleanRead.length >= 3) {
        const rStem = cleanRead.slice(0, -1);
        const replaced = replaceSafeJpStem(sentence, rStem, false, false);
        if (replaced) return replaced;
      }
    }
    return null;
  };

  const makeBlank = (sentence, word, reading = '') => {
    if (!sentence || !word) return null;
    const clean = String(word).trim();
    if (!clean) return null;

    if (hasJapaneseChars(clean) || hasJapaneseChars(sentence)) {
      return makeJapaneseBlank(sentence, clean, reading);
    }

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
    const color = urgent ? 'var(--danger)' : ratio <= 0.5 ? 'var(--amber)' : 'var(--brand)';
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
     DEVICE-AWARE MULTI-LANGUAGE & MULTI-ACCENT TTS ENGINE (EN + JA)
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
          if (App.UI && typeof App.UI.render === 'function' && (App.State?.roundPopoverOpen || App.State?.settingsPopoverOpen)) {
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
    if (!voicesLoadedOnce && !cachedVoices.length) return ['en-US'];
    return ['en-US', 'en-GB', 'en-AU'].filter(lang => !!pickVoiceForLang(lang));
  };

  const isJapaneseVoiceSupported = () => {
    if (!('speechSynthesis' in window)) return false;
    refreshVoices();
    if (!voicesLoadedOnce && !cachedVoices.length) return true;
    return !!(pickVoiceForLang('ja-JP') || pickVoiceForLang('ja'));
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

  const speak = (text, rate = 1.0, accentOverride = null, langOverride = null) => {
    try {
      if (!('speechSynthesis' in window) || !text) return null;
      const activeBook = App.Domain?.getBook ? App.Domain.getBook() : null;
      const wantJa = langOverride === 'ja'
        || accentOverride === 'ja-JP'
        || (langOverride !== 'en' && (hasJapaneseChars(text) || isJapaneseBook(activeBook)));

      if (wantJa) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        const voice = pickVoiceForLang('ja-JP') || pickVoiceForLang('ja');
        if (voice) {
          u.voice = voice;
          u.lang = voice.lang;
        } else {
          u.lang = 'ja-JP';
        }
        u.rate = rate;
        window.speechSynthesis.speak(u);
        return 'JP';
      }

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

  /* =========================================================================
     SAMPLE DECKS (ENGLISH TOEIC + JLPT N3 JAPANESE)
     ========================================================================= */
  const createSampleBook = () => ({
    id: 'book_ets_sample',
    name: 'ETS 토익 필수 보카 (샘플)',
    purpose: '토익',
    lang: 'en',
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
      { id: 's1', day: 'DAY 1', word: 'submit', reading: '', meaning: 'v. 제출하다', example: 'All applicants must submit their resumes by Friday.', translation: '모든 지원자는 금요일까지 이력서를 제출해야 한다.' },
      { id: 's2', day: 'DAY 1', word: 'confirm', reading: '', meaning: 'v. 확인하다', example: 'Please confirm your attendance at the meeting.', translation: '회의 참석 여부를 확인해 주세요.' },
      { id: 's3', day: 'DAY 1', word: 'postpone', reading: '', meaning: 'v. 연기하다', example: 'We had to postpone the launch due to bad weather.', translation: '악천후로 인해 출시를 연기해야 했다.' },
      { id: 's4', day: 'DAY 1', word: 'accommodate', reading: '', meaning: 'v. 수용하다', example: 'The conference hall can accommodate up to 300 guests.', translation: '회의장은 최대 300명의 손님을 수용할 수 있다.' },
      { id: 's5', day: 'DAY 1', word: 'eligible', reading: '', meaning: 'adj. 자격이 있는', example: 'Full-time staff are eligible for health benefits.', translation: '정규직 직원은 건강보험 혜택을 받을 자격이 있다.' },
      { id: 's6', day: 'DAY 1', word: 'deadline', reading: '', meaning: 'n. 마감 기한', example: 'We worked overtime to meet the project deadline.', translation: '우리는 프로젝트 마감 기한을 맞추기 위해 야근했다.' },
      { id: 's7', day: 'DAY 1', word: 'negotiate', reading: '', meaning: 'v. 협상하다', example: 'They will negotiate the final terms tomorrow.', translation: '그들은 내일 최종 조건을 협상할 것이다.' },
      { id: 's8', day: 'DAY 1', word: 'receipt', reading: '', meaning: 'n. 영수증', example: 'Keep your original receipt for a full refund.', translation: '전액 환불을 위해 영수증 원본을 보관하세요.' },
      { id: 's9', day: 'DAY 1', word: 'mandatory', reading: '', meaning: 'adj. 의무적인', example: 'Safety training is mandatory for all new hires.', translation: '안전 교육은 모든 신입 사원에게 의무적이다.' },
      { id: 's10', day: 'DAY 1', word: 'revise', reading: '', meaning: 'v. 수정하다', example: 'Please revise the draft before sending it to the client.', translation: '고객에게 보내기 전에 초안을 수정해 주세요.' },
      { id: 's11', day: 'DAY 2', word: 'implement', reading: '', meaning: 'v. 시행하다', example: 'The company will implement a new remote work policy.', translation: '회사는 새로운 원격 근무 정책을 시행할 것이다.' },
      { id: 's12', day: 'DAY 2', word: 'allocate', reading: '', meaning: 'v. 배정하다', example: 'We need to allocate more budget to marketing.', translation: '마케팅에 더 많은 예산을 배정해야 한다.' },
      { id: 's13', day: 'DAY 2', word: 'inventory', reading: '', meaning: 'n. 재고', example: 'Staff will check the warehouse inventory tonight.', translation: '직원들이 오늘 밤 창고 재고를 점검할 것이다.' },
      { id: 's14', day: 'DAY 2', word: 'renovate', reading: '', meaning: 'v. 개조하다', example: 'The hotel plans to renovate its main lobby.', translation: '호텔은 메인 로비를 개조할 계획이다.' },
      { id: 's15', day: 'DAY 2', word: 'tentative', reading: '', meaning: 'adj. 잠정적인', example: 'This is a tentative schedule subject to change.', translation: '이것은 변경될 수 있는 잠정 일정이다.' },
      { id: 's16', day: 'DAY 2', word: 'complimentary', reading: '', meaning: 'adj. 무료의', example: 'Guests receive complimentary breakfast every morning.', translation: '투숙객은 매일 아침 무료 조식을 제공받는다.' },
      { id: 's17', day: 'DAY 2', word: 'reimburse', reading: '', meaning: 'v. 환급하다', example: 'The firm will reimburse all travel expenses.', translation: '회사는 모든 출장 경비를 환급해 줄 것이다.' },
      { id: 's18', day: 'DAY 2', word: 'comply', reading: '', meaning: 'v. 준수하다', example: 'All factories must comply with safety standards.', translation: '모든 공장은 안전 기준을 준수해야 한다.' },
      { id: 's19', day: 'DAY 2', word: 'delegate', reading: '', meaning: 'v. 위임하다', example: 'Good leaders know how to delegate tasks effectively.', translation: '좋은 리더는 업무를 효과적으로 위임하는 법을 안다.' },
      { id: 's20', day: 'DAY 2', word: 'proficient', reading: '', meaning: 'adj. 능숙한', example: 'Candidates should be proficient in data analysis.', translation: '지원자는 데이터 분석에 능숙해야 한다.' }
    ]
  });

  const createJlptSampleBook = () => ({
    id: 'book_jlpt_n3_sample',
    name: 'JLPT N3 필수 어휘 (샘플)',
    purpose: 'JLPT N3',
    lang: 'ja',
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
      { id: 'j1', day: 'DAY 1', word: '準備', reading: 'じゅんび', meaning: '명. 준비', example: '会議の前に資料の準備を終わらせました。', translation: '회의 전에 자료 준비를 끝냈습니다.' },
      { id: 'j2', day: 'DAY 1', word: '影響', reading: 'えいきょう', meaning: '명. 영향', example: '強い台風が電車に大きな影響を与えた。', translation: '강한 태풍이 전철에 큰 영향을 주었다.' },
      { id: 'j3', day: 'DAY 1', word: '経験', reading: 'けいけん', meaning: '명. 경험', example: '海外で働いた経験が今の仕事に役立っている。', translation: '해외에서 일한 경험이 지금 일에 도움이 되고 있다.' },
      { id: 'j4', day: 'DAY 1', word: '連絡', reading: 'れんらく', meaning: '명. 연락', example: '駅に着いたらすぐに私に連絡してください。', translation: '역에 도착하면 바로 나에게 연락해 주세요.' },
      { id: 'j5', day: 'DAY 1', word: '確認', reading: 'かくにん', meaning: '명. 확인', example: 'メールを送る前に宛先をもう一度確認した。', translation: '메일을 보내기 전에 수신인을 한 번 더 확인했다.' },
      { id: 'j6', day: 'DAY 1', word: '出発', reading: 'しゅっぱつ', meaning: '명. 출발', example: '明日の朝七時にホテルを出発する予定です。', translation: '내일 아침 7시에 호텔을 출발할 예정입니다.' },
      { id: 'j7', day: 'DAY 1', word: '落ち着く', reading: 'おちつく', meaning: '동. 진정하다, 침착해지다', example: '試験の前は深呼吸して落ち着くことが大切だ。', translation: '시험 전에는 심호흡하고 진정하는 것이 중요하다.' },
      { id: 'j8', day: 'DAY 1', word: '片付ける', reading: 'かたづける', meaning: '동. 치우다, 정리하다', example: '食事が終わったらすぐにお皿を片付けましょう。', translation: '식사가 끝나면 바로 접시를 치웁시다.' },
      { id: 'j9', day: 'DAY 1', word: 'うっかり', reading: 'うっかり', meaning: '부. 깜빡, 무심코', example: 'うっかりして財布を家に忘れてしまった。', translation: '깜빡해서 지갑을 집에 두고 와 버렸다.' },
      { id: 'j10', day: 'DAY 1', word: '大切', reading: 'たいせつ', meaning: '형. 소중하다, 중요하다', example: '家族と一緒に過ごす時間はとても大切だ。', translation: '가족과 함께 보내는 시간은 매우 소중하다.' },
      { id: 'j11', day: 'DAY 2', word: '結果', reading: 'けっか', meaning: '명. 결과', example: '毎日練習した結果、試験に合格できた。', translation: '매일 연습한 결과 시험에 합격할 수 있었다.' },
      { id: 'j12', day: 'DAY 2', word: '説明', reading: 'せつめい', meaning: '명. 설명', example: '先生が新しい文法をわかりやすく説明してくれた。', translation: '선생님이 새 문법을 이해하기 쉽게 설명해 주셨다.' },
      { id: 'j13', day: 'DAY 2', word: '参加', reading: 'さんか', meaning: '명. 참가, 참여', example: '今週末のボランティア活動に参加するつもりだ。', translation: '이번 주말 봉사 활동에 참가할 생각이다.' },
      { id: 'j14', day: 'DAY 2', word: '解決', reading: 'かいけつ', meaning: '명. 해결', example: 'みんなで話し合って難しい問題を解決した。', translation: '모두 함께 의논해서 어려운 문제를 해결했다.' },
      { id: 'j15', day: 'DAY 2', word: '注意', reading: 'ちゅうい', meaning: '명. 주의, 조심', example: '雨の日は道が滑りやすいので注意してください。', translation: '비 오는 날은 길이 미끄러우니 주의해 주세요.' },
      { id: 'j16', day: 'DAY 2', word: '約束', reading: 'やくそく', meaning: '명. 약속', example: '友達との大切な約束を忘れてはいけない。', translation: '친구와의 소중한 약속을 잊어서는 안 된다.' },
      { id: 'j17', day: 'DAY 2', word: '間に合う', reading: 'まにあう', meaning: '동. 제시간에 맞추다', example: '急いで走ったので始発電車に間に合った。', translation: '서둘러 뛰었기 때문에 첫차에 제시간에 맞췄다.' },
      { id: 'j18', day: 'DAY 2', word: '調べる', reading: 'しらべる', meaning: '동. 조사하다, 찾아보다', example: 'わからない言葉はすぐ辞書で調べるようにしている。', translation: '모르는 단어는 바로 사전에서 찾아보도록 하고 있다.' },
      { id: 'j19', day: 'DAY 2', word: 'さっぱり', reading: 'さっぱり', meaning: '부. 산뜻하게, 전혀', example: 'シャワーを浴びて気分がさっぱりした。', translation: '샤워를 해서 기분이 산뜻해졌다.' },
      { id: 'j20', day: 'DAY 2', word: '便利', reading: 'べんり', meaning: '형. 편리하다', example: 'このアプリは通学中に単語を覚えるのに便利だ。', translation: '이 앱은 통학 중에 단어를 외우는 데 편리하다.' }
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
    evaluateWordBankAssembly,
    buildWordBankQuestion,
    localDateKey,
    daysBetween,
    shuffle,
    makeBlank,
    getTimerVisual,
    getPurposeProfile,
    isJapanesePurpose,
    isJapaneseBook,
    hasKanji,
    hasJapaneseChars,
    isPureKana,
    splitKanaParen,
    toHiragana,
    romajiToHiragana,
    normJapaneseReadingAnswer,
    checkJapaneseReadingInput,
    generateJlptReadingTraps,
    renderRubyHtml,
    showToast,
    getSupportedBaseAccents,
    isJapaneseVoiceSupported,
    isAccentSupported,
    getAccentLabel,
    getAccentShort,
    speak,
    createSampleBook,
    createJlptSampleBook
  };
})();
