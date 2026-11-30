# PHILOVERSE_HANDOVER.md
> Claude Code 인계 문서: 프로젝트 히스토리, 확정 결정, 다음 작업

---

## 1. 프로젝트 개요

- **이름**: Philoverse (필로버스)
- **형태**: 단일 `index.html` 파일(~617KB)로 된 서양철학사 인터랙티브 시각화
- **배포**: https://philosophy-universe.vercel.app/ (GitHub `opethianist-stack/philosophy-universe`의 `main`과 Vercel 자동 배포 연결, 정적 호스팅)
- **대상**: 철학 입문자 (고등학생 ~ 대학 초년생)
- **목표**: 지적 위압감 없이 사상사를 탐색하게 하기. 서지 정보보다 핵심 개념과 철학사적 위치를 우선하고, 시각적 화려함보다 가독성을 우선
- **부가 목적**: 제작자(송무석)의 포트폴리오
- **협업 모델**: 사용자 = 비전·큐레이션·품질 판단 / Claude = 코드·데이터 직렬화·초안 작성. 계정 생성·결제·크리덴셜 입력은 항상 사용자 몫
- **커밋 이력 주의**: 모든 커밋이 GitHub 웹 업로드("Add files via upload")라서 커밋 메시지에 결정 이력이 없음. 이 문서가 유일한 이력 기록

### 시각화 구조
- 2D 캔버스: 세로축 = 출생 연도(구간별 일정 축척), 가로축 = 사조(tradition). 상세는 §12
- 사조별 성운(nebula) 효과, 서양 주류 밖에서 진입한 철학자는 혜성(comet) 효과 (`COMET_IDS` 9명)
- 시간적으로 멀지만 개념적으로 연결된 사상가 간 웜홀(wormhole) 연결 (10개)
- 추천 항로 5개(A~E), 핵심 질문 필터 8개, 관계선 클릭 팝업
- 주제 항로(TOPIC_ROUTES) 패널, 입문 모드(영향력 0.85+ 67명), 시대별 연표 토글
- 사조 라벨: 캔버스 상단 스트립(`drawTradLabels()`) + 필터 패널, 데스크톱 호버 툴팁 / 모바일 ⓘ 클릭 확장
- 첫 진입 모달: 철학자 우주 둘러보기 / 문제의식에서 시작하기 / 사조 영향 관계로 보기 (localStorage `philoverse_entry_seen`)
- 사조 영향 그래프: 전체화면 오버레이, force-directed, 임계값 슬라이더·가중치(강도/개수) 전환 (`initTradGraph`)

---

## 2. 현재 데이터 규모 (`index.html` 기준 실측)

| 자산 | 규모 |
|---|---|
| 철학자 (`RAW.n`) | 214명 (2026-11-30 이언 해킹 추가) |
| 영향 관계 (`RAW.l`) | 566개 |
| 웜홀 (`RAW.wormholes`) | 10개 |
| 사조 (traditions) | **41개** = 근대·현대 31 + 고대·중세 10. `colors` / `TRAD_KO` / `TRAD_INFO` / 필터 패널 모두 41로 일치. TRAD_INFO 5필드(era / meaning / reps / q / metaphor) 완비 |
| 시대 띠 (`EPOCHS`) | 12개 (출생 연도 구간 + 사조 이름) |
| 역사 이벤트 (`HISTORICAL_EVENTS`) | 43개 |
| 주제 항로 (`TOPIC_ROUTES`) | 22개 |
| EXTRA (hook/problem/metaphor) | 214명 전원 보유 |
| 임베딩 대상 문서 | 277개 = 학자 214 + 사조 41 + 항로 22. 텍스트 총 ~110,000자 ≈ 88,000 토큰 |

### 사조 목록 (41)
- **고대·중세 (10)**: presocratics, ancient-greek, cynicism, stoicism, epicureanism, neoplatonism, alexandrian-school, patristics, scholasticism, islamic-philosophy
- **근대 (5)**: continental-rationalism, british-empiricism, enlightenment, german-idealism, neo-kantianism
- **19~20세기 대륙 (13)**: vitalism, phenomenology, existentialism, hermeneutics, psychoanalysis, critical-theory, structuralism, post-structuralism, postmodernism, classical-marxism, western-marxism, post-marxism, sociology
- **영미·과학 (3)**: analytic-philosophy, philosophy-of-science, pragmatism
- **정치철학 전통 (6)**: political-philosophy, liberalism, republicanism, conservatism, communitarianism, anarchism
- **현대 확장 (4)**: postcolonialism, feminist-philosophy, speculative-realism-new-materialism, cultural-studies

### 사조 개수 변천 (커밋 기준)
| 커밋 | 날짜 | 학자 | 관계 | 사조 |
|---|---|---|---|---|
| `297c133` | 04-27 | 105 | 228 | 10 |
| `b859787` ~ `b312e02` | 04-27 ~ 05-03 | 105 | 228 | 24 |
| `093eebf` | 05-04 | 172 | 461 | 30 |
| `b56f5c6` | 05-06 | 172 | 461 | 29 (사변적 실재론 + 신유물론 통합) |
| `7cc73aa` | 05-08 | 213 | 562 | 41 (+postmodernism, classical-marxism, 고대·중세 10) |
| `df76d7a` | 05-26 | 213 | 562 | 41 (현재 배포본) |

HTML `#legend`는 CSS로 숨겨져 있고(`display:none`, 필터 패널과 중복) 05-06 시점의 29개 항목에서 갱신되지 않았음. 과거 문서의 "29개" 표기는 이 시점 기준.

---

## 3. 히스토리 요약

### 04-25 ~ 05-03 — 구상 단계
- 105명 / 관계 228개 / 사조 24개로 시작. SEP·Routledge·Oxford Handbook 분류 기준
- 비선형 시간축, 웜홀, 성운, 혜성, 추천 항로, 핵심 질문 필터, 관계선 클릭 팝업 구현
- Vercel + GitHub 자동 배포 파이프라인 구축
- 05-03에 `philosophy_universe.html`을 올렸다가 삭제하고 `index.html`로 일원화

### 05-04 ~ 05-06 — 확장 및 사조 정리
- 172명 / 461개 관계로 확장, 첫 진입 모달 도입 (05-04)
- 사조 통합: 사변적 실재론 + 신유물론 → `speculative-realism-new-materialism` (30 → 29)
- 생철학(vitalism) 정리: 하위징아·카이와 → sociology 이동, 쇼펜하우어·니체·베르그송만 유지
- 구조주의/후기구조주의와 실존주의/현상학은 분리 유지
- TRAD_INFO 작성, 사조 라벨 스트립 + 호버/모바일 ⓘ 툴팁 (`showTradTooltipAtPoint` / `hideTradTooltipExternal` 전역 함수화)
- 2.5D 깊이감(`TRAD_Z`, 패럴랙스) 도입 (05-06)

### 05-08 — 고대·중세 보강 + 사조 영향 그래프
- 172 → 213명, 461 → 562개 관계. 사조 29 → 41 (postmodernism, classical-marxism, 고대·중세 10개 추가)
- 고대/중세 좌표 재배치 (평균 간격 4.8 → 36.4 유닛)
- EPOCHS 11개, HISTORICAL_EVENTS 43개, TOPIC_ROUTES 22개로 확장
- 사조 영향 그래프(force-directed) 구현
- "비유로 이해하기" 38명 리라이팅 (품질 기준은 §5)

### 05-26 — RAG Phase 1 + Phase 2 클라이언트
- EXTRA 213명 전원 완비 (Phase 0)
- 검색 패널에 키워드(TF-IDF) / 의미(AI) 모드 토글 추가 (Phase 1)
- Phase 2 클라이언트 코드(`loadSemanticIndex`, `runSemanticSearch`, 코사인 유사도) 포함해 배포. 백엔드와 `embeddings.json`은 미작성·미배포

이후 사용자 이직으로 공백 → Phase 2 백엔드 작성부터 재개.

---

## 4. 확정 결정사항 (변경 금지)

- **Nick Land 제외** (완전 배제). `delanda`는 마누엘 데란다로 무관
- 볼테르 노드 크기 축소 유지 (현재 14, 전체 범위 12~17)
- 카시러는 **neo-kantianism** 분류 (이 사조의 유일한 소속)
- 프랑크푸르트학파는 **critical-theory** 단일 사조 + themes에 세대 서브태그 (`프랑크푸르트학파1세대` 벤야민·아도르노·프롬 / `2세대` 하버마스 / `3세대` 호네트)
- 알튀세르는 **structuralism**
- ID `bachler`는 **의도적 철자**: 절대 수정하지 말 것
- **거부된 기능**: 랜덤 학자 카드, 관계선 호버 팝업 (클릭 팝업은 유지). 스코프를 타이트하게 유지
- 검색은 키워드 매칭 + 임베딩 의미 검색까지만. 챗봇형 UI는 Phase 3 이전에 도입하지 않음

---

## 5. 콘텐츠 품질 기준

### "비유로 이해하기" (metaphor) 작성 규칙
1. 철학자 이름을 언급하지 않은 **구체적 일상 장면**으로 시작 → 그 다음 사상과 연결
2. 도입부 형식은 **평서문 / 질문 / 가정법 / 직접화법**으로 다양하게. 모든 항목을 "마치 ~"로 시작하는 것 금지
3. 직접 인용보다 일상 비유 우선

현황: 학자 EXTRA 213개 중 "마치"로 시작 0개. TRAD_INFO 사조 비유는 41개 전부 "마치 ~"로 시작 (규칙 적용 범위 미정).

### 사조 변경 시 동기화 체크리스트 (하나라도 빠지면 렌더링 깨짐)
- [ ] `RAW.colors`
- [ ] `TRAD_KO`
- [ ] `TRAD_INFO`
- [ ] HTML 필터 패널 (`#filter-panel input[data-trad]`)
- [ ] 메타 통계 (`#meta`, 진입 모달 문구 "41개 사조")

### 학자 추가 시 체크리스트
- [ ] `RAW.n` (4번째 값 y는 더 이상 쓰지 않음. 5번째 값이 사조 열, 생몰 표기에서 출생 연도를 읽어 세로 위치 결정)
- [ ] `RAW.l` 관계, `EXTRA` (hook / metaphor / problem / inherits / reactsAgainst)
- [ ] `#meta`와 진입 모달의 인원·관계 수
- [ ] `embeddings.json` 재생성 (§8)

### 빌드/검증 패턴
- 데이터 수정: 정규식으로 RAW JSON 추출 → 파싱 → 수정 → 재직렬화 → 원위치 기록
- 모든 변경 후 `new Function(scriptContent)`로 JS 문법 검증 후 파일 출력
- 최종 품질은 사용자가 렌더링 결과를 직접 눈으로 확인해서 판정. 논리 검증만으로 완료 처리하지 말 것

---

## 6. RAG 로드맵

| Phase | 내용 | 상태 |
|---|---|---|
| 0 | 데이터 정비: 213명 전원 EXTRA(hook/problem/metaphor) 완비 | ✅ 완료 |
| 1 | 클라이언트 TF-IDF 키워드 검색 + "의미 검색" 사이드 패널 | ✅ 완료 (배포본 포함) |
| **2** | **Gemini 임베딩 기반 의미 검색 (검색 = RAG의 R)** | ✅ 완료 (2026-11-30 라이브 활성화) |
| 3 | LLM 응답 생성 (사용자 고민에 가이드 답변 + 항로 추천, RAG의 G) | 계획만 존재 |
| 4 | 운영·개선 (사용 통계, 캐싱, 응답 품질 평가) | 계획만 존재 |

각 Phase는 독립적으로 가치를 가짐. Phase 2에서 멈춰도 완결된 기능.

### Phase 2 확정 아키텍처 결정
- **백엔드**: Vercel Functions (Cloudflare Workers 검토 후 기각. 기존 Vercel/GitHub 계정 활용)
- **임베딩 모델**: Google Gemini `gemini-embedding-001`, **1536차원**(기본 3072에서 `outputDimensionality`로 축소, MRL 방식). 문서는 `RETRIEVAL_DOCUMENT`(+title), 검색어는 `RETRIEVAL_QUERY` 태스크 타입
  - 제공자 변경 이력: 처음엔 OpenAI `text-embedding-3-small`로 결정했으나, 키 발급에 결제수단 등록이 필요해 진행이 막혀 무료 등급이 있는 Gemini로 변경 (2026-09). Anthropic은 자체 임베딩 모델이 없고 Voyage AI를 권장하므로 제외. Claude는 Phase 3(응답 생성) 후보
  - 문서와 검색어 임베딩은 반드시 같은 모델·차원이어야 함. 모델을 바꾸면 `embeddings.json` 재생성 필수
- **요금 등급**: Gemini API **무료 등급** (결제가 연결되지 않은 GCP 프로젝트의 키)
  - 대가 ①: 무료 등급 입력(검색어)은 Google 서비스 개선에 활용될 수 있고 사람이 검토할 수 있음 → 의미(AI) 모드 안내 문구에 "Google Gemini API로 전송, 개인정보 입력 금지" 표시
  - 대가 ②: 프로젝트 단위 호출 한도(외부 정리 자료 기준 대략 분당 100회·3만 토큰, 일 1,000회 수준. Google이 공식 표를 더 이상 공개하지 않으므로 AI Studio에서 확인). 사이트 전체가 공유 → 초과 시 클라이언트가 **키워드 검색으로 자동 전환**
  - EEA·영국·스위스 사용자 대상 서비스는 약관상 유료 등급 필요 (현재 대상은 한국 입문자)
  - 전환: 방문자가 늘거나 검색어 활용이 문제가 되면 해당 GCP 프로젝트에 결제만 연결하면 유료 등급 (코드 변경 없음, 단가 $0.15/100만 토큰 수준)
- **임베딩 저장**: 정적 파일 `embeddings.json`, 클라이언트가 **검색 시작 시 lazy load**. Vercel KV 기각
  - 용량: 소수점 6자리 반올림 JSON 약 4MB(전송 시 gzip/brotli 압축)
- **검색 연산 분담**: 백엔드는 쿼리 임베딩 생성 프록시만 담당. **코사인 유사도 계산은 클라이언트**에서 수행
- **API 키 관리**: 운영자 키(Vercel 환경변수 `GEMINI_API_KEY`) + IP당 일 50회 한도. 저장소가 없어 IP 한도는 함수 인스턴스 메모리 기준(best-effort). BYOK는 공개 확장 시점에 재검토

---

## 7. Phase 2 구성

예전 세션의 `philoverse-deploy/` 패키지는 저장소 이력에 존재하지 않음 → §6 결정대로 재작성해 저장소에 포함.

```
philosophy-universe/
├── index.html                 ← 시각화 본체 (Phase 2 클라이언트 포함)
├── embeddings.json            ← 생성 산출물 (276 docs × 1536차원), 저장소에 커밋
├── api/
│   └── search.js              ← Vercel Function: POST {query} → {embedding} + IP 한도
├── scripts/
│   └── generate_embeddings.js ← index.html에서 문서 추출 → Gemini 임베딩(20개씩, 분당 토큰 한도에 맞춰 대기) → embeddings.json
├── package.json
├── .env.example               ← GEMINI_API_KEY 템플릿
├── .gitignore                 ← .env, node_modules 제외
└── .vercelignore              ← scripts/, 문서, .env 배포 제외
```

### 클라이언트 ↔ 백엔드 계약 (`index.html`에 이미 구현된 쪽 기준)
- 요청: `POST /api/search`, body `{ "query": "<문자열>" }`
- 성공 응답: `{ "embedding": number[1536] }`
- 실패 응답: HTTP 4xx/5xx + `{ "error": "<메시지>" }`. 429 = IP 일 한도 또는 Gemini 프로젝트 한도 초과
- 클라이언트는 실패(백엔드 오류·네트워크·`embeddings.json` 없음·차원 불일치) 시 `semanticFallback()`으로 **키워드 검색 결과를 대신 표시**하고 "AI 검색을 지금 쓸 수 없어…" 안내
- `embeddings.json`: `{ provider, model, dimensions, count, generated, docs: [{ type, id, title, meta, snippet, embedding }] }`, `type`은 `philosopher` / `tradition` / `topic`

### 클라이언트 측 검색 흐름
1. 의미(AI) 모드에서 검색 → `loadSemanticIndex()`가 `embeddings.json` 로드(1회, 메모리 캐시)
2. `fetch('/api/search')` → IP 한도 확인 → Gemini 쿼리 임베딩(`RETRIEVAL_QUERY`) → 1536차원 벡터 반환
3. 문서 벡터와 코사인 유사도 계산 → 상위 8개를 기존 검색 패널 카드 UI로 표시

---

## 8. Phase 2 작업 순서

### 사용자가 직접 하는 일
1. Google AI Studio(aistudio.google.com)에서 Gemini API 키 발급
   - **결제(billing)가 연결되지 않은 GCP 프로젝트**를 선택하거나 새로 만들 것. 결제가 연결된 프로젝트(예: Drive API용으로 결제를 켠 프로젝트)의 키는 유료 등급으로 과금됨
   - AI Studio에서 해당 프로젝트의 `gemini-embedding-001` 한도 확인
2. 로컬 `.env`에 `GEMINI_API_KEY=...` 입력 (절대 커밋 금지)
3. Vercel 대시보드 → philosophy-universe → Settings → Environment Variables에 `GEMINI_API_KEY` 등록 (Production + Preview)

### Claude Code가 하는 일
1. ~~저장소 상태 파악~~ (완료: 배포 패키지 부재, `index.html`은 Phase 2 클라이언트까지 포함)
2. ~~`api/search.js`, `scripts/generate_embeddings.js`, `package.json` 등 작성~~ (완료)
3. ~~`npm run embed` 실행 → `embeddings.json` 생성·검증~~ (완료 2026-11-30: 해킹 추가 후 재생성해 277 docs = 학자 214 + 사조 41 + 항로 22, 1536차원, 4.05MB. 소요 약 5분, 마지막 배치에서 429 두 번 후 자동 재시도로 통과)
   - 재생성이 필요한 경우: 학자·사조·항로 텍스트(EXTRA, TRAD_INFO, TOPIC_ROUTES 등)를 고쳤을 때, 모델·차원을 바꿨을 때
   - 클라우드 세션에서는 키가 환경의 네트워크 시크릿(`generativelanguage.googleapis.com`, 헤더 `x-goog-api-key`)으로 주입되므로 `.env` 없이 `GEMINI_API_KEY=placeholder NODE_USE_ENV_PROXY=1 node scripts/generate_embeddings.js`로 실행
4. ~~`/api/search` 동작 확인~~ (로컬 완료: `api/search.js` 핸들러를 로컬 서버에 물리고 `SEMANTIC_ENABLED`만 서버 응답에서 켠 상태로 Playwright 확인. 데스크톱 1280px·모바일 390px 모두 15개 결과 표시, 폴백 없음, 가로 오버플로 없음. GET 405, 빈 검색어·500자 초과 400)
   - 라이브 확인(2026-11-30): `POST https://philosophy-universe.vercel.app/api/search` → 200, 1536차원. 배포된 `embeddings.json`은 저장소 파일과 동일
5. ~~`index.html`의 `SEMANTIC_ENABLED`를 `true`로 변경~~ (완료 2026-11-30. `false`로 되돌리면 검색 패널의 키워드/의미(AI) 모드 선택이 숨겨지고 키워드 검색만 노출)
6. ~~`main` 반영 → 자동 배포~~ (완료)
7. 배포 후 확인: Vercel Functions 탭에 `api/search` 존재, 환경변수 반영, 라이브 사이트에서 의미 검색 동작

### 트러블슈팅

| 증상 | 원인 | 해결 |
|---|---|---|
| `generate_embeddings.js` 400/403 | 잘못된 API 키, 또는 프로젝트에 Generative Language API 비활성 | `.env` 점검, AI Studio에서 키 재발급 |
| `generate_embeddings.js` 429 반복 | 무료 등급 분당/일당 한도 초과 (스크립트가 `retryDelay`만큼 자동 대기·최대 5회 재시도) | 잠시 후 재실행, 일 한도면 다음 날 |
| AI 검색이 계속 키워드 결과로 바뀜 | Gemini 프로젝트 한도 초과, IP 한도 초과, 또는 백엔드 오류 | 브라우저 콘솔 `[Semantic] fallback` 사유, Vercel Functions 로그 확인 |
| 사이트는 뜨는데 검색만 안 됨 | API 함수 미배포 or 환경변수 누락 | Vercel → Functions 탭에서 `api/search` 확인, 환경변수 추가 후 재배포 |
| 키워드 결과로 바뀌며 콘솔에 `index: embeddings.json not found` | `embeddings.json` 미배포 | 저장소 루트에 파일 존재 확인 후 재배포 |
| 백엔드 에러 "server not configured" | `GEMINI_API_KEY` 미설정 | Vercel 환경변수 등록 후 재배포 |

**현재 라이브 상태**: `SEMANTIC_ENABLED = true`. 검색 패널에서 키워드 / 의미(AI) 모드를 고를 수 있고 기본값은 키워드. Vercel 환경변수 `GEMINI_API_KEY`는 Production·Preview에 등록됨. 문제가 생기면 `SEMANTIC_ENABLED`만 `false`로 되돌리면 키워드 검색만 남음.

---

## 9. Phase 2 이후 대기 중인 과제

1. **검색 품질 평가** → 임베딩 텍스트 합성 방식 조정
2. ~~모바일 최적화~~ (§11 항목 모두 처리). 남은 것: 실기기 Safari 확인, 시트 드래그 제스처, 데스크톱 글자 크기·대비
3. **UI/UX 고도화 큐**: 성운 레이어 정제, 관계선 팝업 안정화
4. ~~범례·통계 동기화~~ (숨겨 둔 옛 `#legend` 제거)
5. Phase 3: LLM 가이드 응답 / Phase 4: 운영·통계

완료되어 큐에서 제외: 2.5D 깊이감(05-06), 사조 간 영향 관계 시각화(force-directed, 05-08)

---

## 10. 협업 방식 메모

- 구현 전 **명확히 라벨링된 옵션**을 제시하면 사용자가 빠르게 결정함 ("옵션 b로 진행" 식)
- 디자인 방향은 커밋 전 목업 요청 가능성 있음
- 시각 밀도·가독성에 민감. 이를 해치는 기능은 거부됨
- 산출물(문서·다이어그램 포함)에 작업 맥락 메타 서술 넣지 말 것. 구조적 라벨(제목/헤더)만 사용

---

## 11. 모바일 검토 결과 (iPhone 13 / SE / 가로 모드, Playwright)

### 치명 (수정 완료)
1. ~~가로 오버플로~~: 상단바에 로고·통계·검색창·버튼 4개가 한 줄로 들어가 390px 폭을 넘기면서 레이아웃 뷰포트가 560px로 늘어나 모달·카드 오른쪽이 잘리던 문제
   - 600px 이하: 상단바 2행(로고+버튼 / 전체폭 검색창), `#meta` 숨김, 검색창 16px(iOS 포커스 확대 방지), 패널 버튼은 1행 가로 스크롤, `#hint` 숨김
   - 374px 이하: ＋/－ 버튼 숨김 (핀치 줌으로 대체)
   - 진입·주제 선택 모달이 화면보다 길면 위가 잘리지 않고 스크롤되도록 변경
   - 확인: 320 / 360 / 390px, 가로 모드, 데스크톱 1280px에서 가로 오버플로 없음
2. ~~의미 검색 패널이 항상 열린 채 시작~~: `#search-panel`의 `display:flex` 제거 (열린 상태는 원래 `togglePanel`이 인라인 `block`으로 표시했으므로 모양 변화 없음)

### 주요
3. ~~첫 화면에서 노드가 거의 보이지 않는 빈 영역으로 시작함~~ → 수정 완료: 600px 이하에서 `initialPosition()`이 배율 0.7로, 화면에 보이는 시대 구간(상단바~탭바)의 가장 왼쪽 노드부터 보이게 시작 (390px 기준 처음 보이는 노드 0 → 14개, 데카르트~헤겔). 데스크톱 초기 위치는 변경 없음
4. ~~터치 타깃이 작음~~ / 5. ~~사이드 패널이 고정폭으로 좌상단에 붙음~~ → 하단 탭바 + 시트(B안)로 수정 완료
   - 600px 이하: 패널 버튼 6개를 하단 탭바(높이 52px, 아이콘 + 짧은 라벨 `data-short`)로 이동
   - 패널은 탭바 위로 올라오는 시트(상단 여백 150px 확보), 드래그 핸들 모양 + 스크롤해도 고정되는 ✕ 닫기(`closePanel()`)
   - 사조 필터 2열, 버튼·체크 행 40px 이상, 입력창 16px
   - 모바일에서 학자 카드(`#card`)와 시트는 동시에 하나만: 카드가 뜨면 시트 닫힘(`showCard`), 탭을 누르면 카드 닫힘(`togglePanel`)
   - 데스크톱 레이아웃·동작은 변경 없음 (라벨은 `.pb-ic` + `.pb-lb` 두 span으로 분리됐지만 표시는 동일)
   - 미구현: 시트 드래그로 크기 조절, 아래로 쓸어 닫기
6. ~~사조 영향 그래프 라벨 겹침~~ → 수정 완료 (데스크톱 포함)
   - 배치: 노드 충돌을 원 반지름 대신 라벨 폭을 포함한 박스로 판정하고, 힘이 아닌 위치 직접 보정(반복 3회)으로 처리 → 허브 노드 주변에서도 라벨이 원에 눌리지 않음
   - 그리기: 원을 모두 그린 뒤 라벨을 포커스 → 이웃 → 호버 → 큰 노드 순으로 배치, 이미 놓인 라벨과 겹치면 생략 (포커스 계열은 항상 표시)
   - 밝은 원(과학철학·정신분석)의 원 안 라벨은 어두운 글자, 원 아래 라벨은 화면 밖으로 잘리지 않게 보정
   - 첫 표시 시 레이아웃에 맞춰 자동 맞춤(배율 ≤ 1). 사용자가 줌·패닝하면 중단, "레이아웃 재계산" 시 재개
   - 터치 지원 추가(이전엔 마우스 이벤트만 있었음): 탭 선택, 한 손가락 드래그(노드 이동·패닝), 두 손가락 핀치 줌. `touch-action:none`
   - 모바일 컨트롤 박스 2줄로 압축, 헤더 한 줄(통계 숨김), 안내 문구 터치용으로 교체
   - 결과(Playwright 실측): 데스크톱 41개 라벨 전부 표시·겹침 0 (수정 전 원-라벨 가림 다수, 라벨 간 겹침 3). 390px는 전체 맞춤 상태에서 19개 표시·겹침 0, 나머지는 확대하면 표시 (수정 전 10개가 화면 밖)
7. ~~글자 크기·대비~~ → 수정 완료 (600px 이하만, 데스크톱 변경 없음)
   - 체계: 라벨·메타 11px / 보조 본문 12px / 본문 13px, 흰색 불투명도 0.55 이상 (`</style>` 직전 "모바일 글자 크기·대비" 블록)
   - 대상: 탭바 라벨, 관계 범례, 진입·주제 선택 모달, 시트 제목, 추천 항로·핵심 질문 설명, 효과 패널, 주제 항로 결과(태그·질문·항로 카드), 의미 검색 결과, 학자 카드 전체, 관계선 팝업, 사조 그래프 컨트롤·정보 패널
   - 학자 카드 사조명은 사조 색을 글자색으로 쓰므로 `filter:brightness(2)`로 밝힘 (가장 어두운 `#791F1F`도 대비 5.3)
   - 측정(Playwright, 390px, 화면별 보이는 텍스트 전수): 수정 전 12px 미만 또는 대비 4.5 미만 항목 다수(최저 8.5px, 대비 1.8) → 수정 후 11px 미만 없음, 대비 4.5 미만 없음 (장식용 SVG 글자 제외)
   - 미적용: 캔버스에 직접 그리는 노드·시대 라벨, 데스크톱 전체 (데스크톱도 9~10px·저대비 텍스트가 같은 수준으로 남아 있음)

### 양호
- 노드 선택 시 하단 시트 카드(`#card`), 핀치 줌, 모바일 ⓘ 사조 툴팁은 동작함

---

## 12. 배치 규칙 (2026-11-30 개편)

밀도와 클릭 어려움을 줄이려고 좌표를 데이터에 박아 두던 방식에서 규칙으로 계산하는 방식으로 바꿈. `RAW.breakpoints`, `RAW.w`, `RAW.n`의 y값은 남아 있지만 사용하지 않음.

### 세로: 출생 연도 + 구간별 일정 축척
- 노드의 세로 위치 = 출생 연도 (`birthYear()`가 생몰 표기에서 읽음)
- 눈금 1칸은 어디서나 100px(`TICK_PX`), 구간마다 1칸의 햇수만 다름 (`TIME_ZONES`)

| 구간 | 눈금 1칸 |
|---|---|
| BC 650 ~ BC 300 | 20년 |
| BC 300 ~ 1500 | 100년 |
| 1500 ~ 1860 | 25년 (시작 화면에 학자가 15명뿐이라 20년에서 조정, 23명) |
| 1860 ~ | 5년 |

- 전 구간 단일 축척은 기각: 214명 중 107명이 1900~1945년생이라, 이 구간이 읽히는 축척(1칸 5년)을 고대까지 쓰면 세로 약 53,000px
- 왼쪽 연도 눈금자(`drawTimeRuler`), 축척이 바뀌는 지점에 안내 문구, 좌하단에 현재 구간 축척 표시
- 시대 띠(`EPOCHS`) 12개: 구간은 출생 연도 기준, 이름은 철학자가 아니라 그 세대를 대표하는 사조
- 선택·호버한 노드는 출생~사망 생애선 표시

### 가로: 겹치지 않는 사조 열 (`layoutNodes`)
- 사조 열(`RAW.n`의 5번째 값)을 왼쪽부터 배치. 시기가 겹치는 앞 열보다 100px(1500년 이전 출생 구간은 250px: 동시대 사조가 적어 왼쪽에 몰리는 것을 완화) 오른쪽에서 시작하고, 이름표를 포함한 상자가 이미 놓인 노드와 겹치면 20px씩 오른쪽으로 밀어냄
- 한 열 안에서 시대가 크게 벌어진 구성원(키케로와 근대 공화주의)은 따로 배치
- 결과: 월드 약 2,818 × 8,950px (이전 2,315 × 5,048). 40px 이내로 붙은 노드 쌍 61 → 0
- 이름표는 영향력 순으로 놓고 먼저 놓인 이름표와 겹치면 생략(선택·호버는 항상 표시) → 축소해도 이름표끼리 겹치지 않음. 배율 1 이상에서는 214명 전부 표시
- 모바일 시작 배율 0.7 → 1

### 조작
- 마우스 휠 = 연도(세로) 이동, Shift+휠·가로 휠 = 좌우 이동, Ctrl/⌘+휠(트랙패드 핀치) = 확대·축소. ＋/－ 버튼과 터치 핀치는 그대로
- 가장 축소된 상태 = "전체 보기" 배율(`fitScale()`: 가로 전체가 화면에 들어오는 배율, 1440px 화면에서 약 0.47. 모바일은 0.45). 그보다 더 축소되지 않음
- `clampView()`가 화면이 월드 밖 빈 공간으로 벗어나지 않게 이동 범위를 제한
- 추천 항로·핵심 질문·주제 항로는 같은 안내(tour) 방식으로 동작(`startTour`): 해당 학자와 그 사이 관계선을 밝히고, 순서가 있는 항로는 길잡이 점선으로 잇고, 상단 배너의 ‹ › 로 학자를 하나씩 따라감(`tourStep`). 모바일은 고르는 즉시 시트를 접고 배너만 남김
- 고르면 `frameNodes()`가 해당 학자들로 화면을 옮김. 패널·시트에 가리지 않는 영역(`visibleRect()`) 기준이고, 한 화면에 다 안 들어오면 가장 이른 학자가 위에 오게 맞춤
- 모바일 관계선 범례는 화면 위에 띄우지 않고 효과 시트 안에 표시
- 모바일에서 배너의 ‹ › 로 넘길 때는 학자 카드를 화면 높이의 46%까지만 띄워(`.tour-card`) 지도에서 해당 학자가 보이게 함
- 웜홀은 기본 꺼짐(효과 패널에서 켤 수 있음). 꺼져 있어도 학자를 선택하면 그 학자의 웜홀은 표시
- 모바일은 왼쪽 시대 띠 없이 연도 눈금만 두고, 현재 구간의 시대 이름을 화면 위쪽 한 줄에 고정. 그 오른쪽에 사조 라벨
- 데스크톱 연도 눈금은 왼쪽 위 패널 버튼 줄(열린 패널 포함) 아래부터 그림
- 글자 기준은 데스크톱·모바일 공통으로 11px 이상, 대비 4.5 이상 (`</style>` 직전 "데스크톱 글자 크기·대비" 블록 + 캔버스 글자)

### 제거
- 2.5D 깊이감(사조별 z값, 마우스 패럴랙스, 효과 패널 토글). 노드 크기는 영향력으로만 결정

---

## 13. 도서 추천 (진행 중)

원전만 나열된 저작 목록으로는 입문자가 무엇을 읽을지 정하기 어려워, 주제 항로 22개 기준으로 입문 도서를 붙이는 작업.

### 확정한 방향
- AI가 책을 지어내지 않도록 **미리 대조한 목록 안에서만** 보여 주고 검색한다
- 범위는 책부터(영상 등은 이후), 기준은 주제 항로 22개
- 원전도 넣되 카드에 `원전` 표시를 한다
- 구매 링크는 교보문고 검색 주소(제목 + 저자). 교보문고는 공개 API가 없고, 알라딘 OpenAPI는 2026-10-30 종료

### 현재 상태
- `index.html`: `READINGS`(항로 id → 도서 배열), `renderReadings()`. 주제 항로 패널의 "생각해볼 논제"와 "추천 항로" 사이에 "처음 읽는다면" 칸 표시. 대조를 마친 4권만 들어 있음
- `READINGS_DRAFT.md`: 22개 항로 72권 초안과 확신도. 대조 전

### 다음 작업
1. 국립중앙도서관 Open API 인증키 승인 대기(2026-11-30 신청, 업무일 1~2일). 승인 후 키를 클라우드 환경 변수 `NL_API_KEY`로, 허용 도메인에 `www.nl.go.kr` 추가 → 새 세션부터 적용
2. ISBN 서지정보 API(`https://www.nl.go.kr/seoji/SearchApi.do`, `cert_key` 파라미터)로 초안 전 권을 대조. 통과한 책만 `READINGS`에 넣고, 틀린 서지사항은 API 값으로 고침
3. 도서를 임베딩 문서에 추가(`scripts/generate_embeddings.js`에 `type: 'reading'`)하고 검색 결과 카드에 표시
4. 같은 API의 발행일 범위 조회로 철학 분야 신간 후보를 월 1회 수집(분야 필터 가능 여부는 미확인). 반영은 사용자 선별 후

---

## 14. 검색 품질 평가 (2026-11-30)

- 도구: `scripts/eval_queries.json`(질문 40개 = 고민 10 · 주제 10 · 개념 14 · 사조 6, 질문마다 기대하는 학자·사조·항로) + `scripts/eval_search.mjs`(페이지를 띄워 실제 `dsSearch`·코사인 계산으로 순위 측정). 검색어 임베딩은 `scripts/.eval_query_cache.json`에 저장(커밋 제외)
- 지표: 첫 번째 기대 항목의 1위 / 3위 내 비율, 기대 항목 중 하나라도 상위 5위에 든 비율, 기대 항목의 상위 10위 재현율

| 방식 | 1위 | 3위 내 | 상위 5 | 재현 10 |
|---|---|---|---|---|
| 의미(AI) 검색 | 80% | 93% | 100% | 88% |
| 키워드 검색 | 48% | 73% | 83% | 68% |
| 둘을 결합(RRF, 가산) | 63~80% | 83~93% | 95~100% | 78~86% |

- 결론: 순위 자체는 양호. 키워드 결합은 고민형 질문에서 오히려 나빠져(키워드 단독 1위 10%) 채택하지 않음. 임베딩 텍스트 구성은 바꾸지 않음
- 점수 분포: 1위 평균 0.678, 10위 0.585, 30위 0.564, 최하위 0.477. 화면의 % 표시는 이 좁은 구간을 그대로 보여 주는 것이라 순위 차이를 전달하지 못함
- 절대 점수로는 무관한 질문을 걸러낼 수 없음: "오늘 점심 뭐 먹지" 1위 0.611 > "시험에 떨어져서 내가 쓸모없게 느껴져" 1위 0.555
- 한계: 질문과 기대 항목을 데이터 내용을 아는 상태에서 작성했으므로 수치는 낙관적일 수 있음
- 반영: 의미 검색 결과를 15개 → 8개로 줄이고, % 숫자 대신 상대 막대(1위 = 가득, 30위 = 빈 막대) 표시
