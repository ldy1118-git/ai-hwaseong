# 화성시 소상공인 지원사업 매칭 서비스

2026 화성시 AI 해커톤 출품작. 창업 준비자와 소상공인이 자기 조건에 맞는
지원사업을 찾고, **신청 완료까지** 안내받는 서비스.

> 🏆 **2026 AI화성 챌린지 대학생 AI·DATA 경진대회 최우수상** (2026.09.17, 화성특례시·화성시연구원·화성산업진흥원·수원대·협성대 공동 추진 — 24개 과제 중 최종 8개 선정)<br>
> 🏅 **DS-DAY 2026 장려상** (교내 공모전), 31개 팀 출전
>
> 서비스명 **Mars-Fit** · 팀 임대윤 · 전서희 · 전성현 · [서비스 바로가기](https://ai-hwaseong-ten.vercel.app) · [수상 보도](https://www.hsj.co.kr/news/articleView.html?idxno=55485)

신청까지 돕는 것이 이 서비스의 특징이다. 행정 용어를 쉬운 말로 풀어 주고,
필요한 서류를 어디서 어떻게 발급받는지 알려 준다.

---

## 폴더 구조

```
ai-hwaseong/
├── backend/             매칭 엔진 + API 서버 (담당: 성현·대윤)
│   ├── matching.py        조건 판정·점수화·HTTP 서버
│   ├── OCR.py             사업자등록증 OCR 및 필드 추출
│   ├── index.html         테스트용 화면 (버튼 문답식)
│   └── notices/           형식 참고용 샘플 19건
├── project/             React 화면 — Vercel 이 여기를 빌드한다 (담당: 서희)
│   ├── src/pages/         랜딩·로그인·온보딩·대시보드·공고상세·신청동행·챗봇
│   ├── src/utils/         api.js (서버 호출) · llm/ (LLM 호출)
│   └── design/            로고·캐릭터 이미지
├── api/                 Vercel 서버리스 함수 (담당: 대윤)
│   ├── match.py           매칭
│   ├── glossary.py        용어 사전
│   ├── llm.py             LLM 호출 프록시 (API 키를 숨긴다)
│   ├── auth_kakao.py      카카오 로그인
│   └── onboarding.py      온보딩 저장
├── llm/                 LLM / RAG (담당: 서희)
│   ├── scripts/           모델 비교·평가 스크립트
│   └── report/            벤치마크 결과
├── policy_data/         공고 수집·요건 추출·용어 사전 (담당: 대윤)
│   ├── notices/           실제 공고 ← 서버가 기본으로 읽는 곳. 매일 새벽 갱신된다
│   └── terms.json         행정용어 + 서류 (건수는 늘어난다. 여기 적지 않는다)
├── scripts/
│   ├── preflight.py       시연 20분 전 점검. 실제 사용 순서대로 기능을 확인한다
│   ├── run_server.sh      리눅스 서버 실행
│   └── test.bat           윈도우 실행
├── docs/
│   ├── meetings/          회의록 + 원본 녹취
│   └── 화성시_소상공인_서비스_기획안.docx
└── .venv/               가상환경 (git 제외)
```

개인정보(사업자등록증 이미지, 사용자 프로필)는 저장소에 두지 않는다.
실제 파일은 `../_private_hwaseong/users/` 에 있고 `.gitignore`에도 넣어 두었다.
서버는 `backend/users/` 를 필요할 때 자동으로 다시 만든다.

---

## 실행

### 리눅스 (연구실 서버)

```bash
./scripts/run_server.sh          # http://127.0.0.1:8000/index.html
./scripts/run_server.sh 8123     # 포트 지정
```

스크립트에 `OMP_NUM_THREADS=4` 가 설정되어 있다. **반드시 필요하다.**
이 서버는 코어가 80개라 스레드 수를 제한하지 않으면 torch/OpenMP 스레드가
너무 많이 생겨 easyocr 호출이 CPU 0%인 채로 멈춘다(SIGTERM으로도 종료되지 않는다).

### 윈도우

```
scripts\test.bat
```

easyocr가 없으면 자동으로 설치한 뒤 서버를 띄우고 브라우저를 연다.

### 최초 환경 구축

```bash
python3 -m venv .venv
.venv/bin/python -m pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision
.venv/bin/python -m pip install easyocr
```

OCR은 CPU로만 돌리므로(`gpu=False`) CPU 빌드 torch면 충분하다.
첫 실행 때 한국어 모델(약 95MB)이 `~/.EasyOCR/` 로 자동 다운로드된다.

---

## API

서버는 표준 라이브러리 `http.server` 기반이며 외부 의존성이 없다.

| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/api/health` | 헬스체크 |
| POST | `/api/match` | 프로필로 공고 매칭, 점수순 정렬 |
| POST | `/api/user/load` | 기기별 프로필·채팅기록 조회 |
| POST | `/api/user/save` | 프로필·채팅기록 저장 |
| POST | `/api/business-registration` | 사업자등록증 → OCR → 프로필 자동 반영 (로컬 서버 전용. 사진을 저장하지 않는다) |
| GET | `/api/terms` | 행정용어 사전 원본 (용어와 서류) |
| POST | `/api/terms/lookup` | 공고문에 나온 용어만 + 서류 발급 방법 |

### 용어 사전은 복사하지 말 것

`terms.json` 을 프론트에 복사해 두면 사전을 고쳐도 복사본에는 반영되지
않는다. `GET /api/terms` 로 받아 쓰면 원본 하나만 관리하면 된다.

`POST /api/terms/lookup` 은 공고문에 **실제로 등장한** 용어만 골라 준다.
사전 전체를 LLM 프롬프트에 넣으면 토큰이 낭비되고, 공고와 관계없는 용어까지 설명에 섞인다.

```js
const res = await fetch("http://127.0.0.1:8000/api/terms/lookup", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    text: notice.summary,                              // 공고문
    documents: result.expected_documents.map(d => d.name),  // 매칭 결과의 서류명
  }),
})
const { terms, documents, glossary } = await res.json()
```

- `terms` — 등장한 용어. 쉬운 설명·주의사항이 붙어 있다
- `documents` — 서류별 발급처·비용·소요시간 (`issue` 필드)
- `glossary` — 위 내용을 LLM 프롬프트에 바로 넣을 수 있게 만든 문자열

### 배포 (Vercel)

`api/` 의 파이썬 서버리스 함수가 같은 도메인에서 API 를 제공한다.
프론트는 `/api/match` 처럼 **상대경로**로 부르면 된다. 호스트를 코드에 적어 두면
배포 주소가 바뀔 때마다 다시 빌드해야 한다.

| 경로 | 파일 | 비고 |
|---|---|---|
| `/api/health` | `api/health.py` | 배포 직후 가장 먼저 확인할 것 |
| `/api/match` | `api/match.py` | 매칭. 외부 패키지 0개 |
| `/api/terms` | `api/glossary.py` | 사전 원본 (GET) |
| `/api/terms/lookup` | `api/glossary.py` | 공고에 나온 용어만 (POST). 같은 파일이다 |
| `/api/llm` | `api/llm.py` | LLM 호출 프록시 |

**Vercel Hobby 요금제는 함수를 12개까지만 배포한다.** 13개가 되면
빌드 전체가 실패해서 아무도 배포할 수 없다. 실제로 한 번 겪었다.
그래서 `/api/terms` 와 `/api/terms/lookup` 을 한 파일에 넣었고,
진단용 `ping` 은 `api/_ping.py` 로 이름을 바꿔 제외했다(밑줄로 시작하는 파일은
함수로 세지 않는다. 필요해지면 이름만 되돌린다).

**함수를 새로 만들기 전에 개수를 확인할 것.**

    ls api/*.py | grep -v '/_' | wc -l      # 12를 넘기면 안 된다

파일 이름이 `glossary` 인 이유는 `api/terms.py` 로 두면 `policy_data/terms.py`
를 가려서 `import terms` 가 자기 자신을 불러오기 때문이다. `vercel.json` 의
rewrites 가 경로를 이어준다.

**API 키는 프론트에 두지 않는다.** `VITE_` 로 시작하는 환경변수는 빌드
결과물에 그대로 들어가서, 배포하면 누구나 개발자 도구에서 볼 수 있다.
Vercel → Settings → Environment Variables 에 `GEMINI_API_KEY` 를 넣고
프론트는 `/api/llm` 을 부른다.

```js
const res = await fetch("/api/llm", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ prompt, system, json: true }),
})
const { text } = await res.json()
```

**OCR 은 Vercel 에 배포할 수 없다.** torch 가 1.4GB 라 함수 용량 한도(250MB)를
넘는다. 사업자등록증 인식은 로컬 서버(`./scripts/run_server.sh`)로 시연한다.

배포된 함수는 매칭 이력을 남기지 않는다. 서버리스는 파일시스템이 읽기
전용이라 `backend/users/` 에 쓸 수 없다. 이력이 필요하면 로컬 서버를 쓸 것.

### 다른 포트에서 부를 때 (React 등)

CORS를 허용해 두었다. Vite(5173)에서 이 서버(8000)를 그대로 부르면 된다.
`Content-Type: application/json` 을 붙인 POST 는 브라우저가 OPTIONS 를
먼저 보내는데, 서버가 이 요청도 처리한다.

```js
const res = await fetch("http://127.0.0.1:8000/api/match", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ device_id, user_profile }),
})
const { results } = await res.json()
```

`user_profile` 의 키 이름은 아래를 그대로 써야 한다. 다른 이름으로 보내면
**에러 없이 무시되고** 그 조건은 판정에서 빠진다.

```
region  business_status  category  career_experience  asset_group
age  business_period_months  annual_revenue_krw  marital_status  living_with_parents
```

값 목록은 `policy_data/schema.md` 참고. 값에 오타가 하나라도 있으면 매칭되지 않는다.

결과 1건에 들어 있는 신청 안내 필드는 다음과 같다. 값이 없을 수도 있으니 확인하고 쓸 것.

```
apply_url      실제 접수 사이트 (source_url 은 공고 페이지라 다르다)
apply_method   접수 방법
contact        문의처
organizer      소관기관    operator  수행기관
```

### 어느 공고를 읽는가

기본값은 `policy_data/notices/` — 기업마당에서 수집한 실제 공고다.
`backend/notices/` 는 형식 참고용 샘플이라 실제 공고가 아니다.
샘플로 돌려보려면 요청에 `notices_folder: "notices"` 를 넣으면 된다.

CLI로도 쓸 수 있다.

```bash
cd backend
python3 matching.py                 # 샘플 프로필로 추천 출력
python3 matching.py --interactive   # 조건 직접 입력
python3 matching.py --json          # 전체 결과 JSON
python3 OCR.py <이미지경로>          # OCR 단독 테스트
```

---

## 모듈 간 인터페이스

모듈은 **JSON 파일**로 주고받는다. 매칭 엔진의 출력이 LLM의 입력이 되므로,
출력 양식은 LLM 담당이 정의해서 매칭 담당에게 전달한다.

```
사용자 입력 ─┐
             ├─→ matching (점수화, 상위 3건) ─→ JSON ─→ llm (RAG) ─→ 화면
사업자등록증 ─┘                                  ↑
                                          policy_data (공고·요건·용어)
```

---

## 성능 참고

| 항목 | 소요 |
|---|---|
| 첫 OCR 요청 | 약 78초 (easyocr Reader 초기화 + 모델 로딩, 서버 프로세스당 1회) |
| 이후 OCR 요청 | 약 17초 (전역 Reader 캐시) |
| 공고 25건 매칭 | 1초 미만 |

---

## 알려진 이슈

- 업태 OCR에서 `종목`이 `종콩]`으로 오인식된다. 매칭에는 영향 없지만
  화면에 그대로 노출되므로 후처리가 필요하다.
- PDF 업로드는 미지원. 이미지 파일만 받는다.
- easyocr 미설치 시 크래시 없이 `ocr_status: not_configured` 를 반환한다.

---

## 일정

| 날짜 | 내용 |
|---|---|
| 8/15 (토) | 각자 담당 모듈 완료 |
| 8/16 (일) | 다음 전체 회의 |
| 8/18 (화) | 전체 통합 및 최종 마무리 |
| 8/19 (수) | 발표자료 제작 + 발표 연습 |
| 8/20 (목) | 1차 예선 발표 |

제출물: 시연 영상 / 웹 주소 / Git 주소

자세한 배경과 결정 사항은 `docs/meetings/20260809_회의록.txt` 참고.
