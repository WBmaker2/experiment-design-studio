# 실험설계 스튜디오

초등 5~6학년 과학 수업을 위한 실험 설계 웹앱입니다. 학생이 질문·가설·변인·절차·데이터·안전을 직접 설계하면, 실험 멘토 루미가 질문으로 다듬어 주고, 승인된 설계를 결정론적 시뮬레이션으로 실행해 데이터 분석과 보고서까지 완성합니다.

- **배포 주소: <https://experiment-design-studio.web.app>**
- **소스: <https://github.com/WBmaker2/experiment-design-studio>**
- 설계 문서: [`docs/DESIGN.md`](docs/DESIGN.md)
- 구현 계획: [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md)
- Firebase·인증·AI 계획: [`docs/FIREBASE_AUTH_AI_PLAN.md`](docs/FIREBASE_AUTH_AI_PLAN.md)
- 5단계 계획·결과: [`docs/PHASE5_SCALE_PWA_PILOT_PLAN.md`](docs/PHASE5_SCALE_PWA_PILOT_PLAN.md)
- AI 실측 결과: [`docs/AI_EVAL_RESULTS.md`](docs/AI_EVAL_RESULTS.md)
- 30명 리허설: [`docs/PILOT_REHEARSAL_RESULTS.md`](docs/PILOT_REHEARSAL_RESULTS.md)
- 파일럿 가이드: [`docs/PILOT_GUIDE.md`](docs/PILOT_GUIDE.md)
- 업데이트 내역: [`docs/UPDATELOG.md`](docs/UPDATELOG.md)
- 기술: React 19, TypeScript, Vite, React Router, Firebase Functions v2, Firestore(컬렉션 분리), Firebase Auth, App Check, PWA, Web Speech API
- 기본 실행: 서버 연결 모드 (API가 없으면 브라우저 모드로 자동 폴백)

## 실행

```bash
npm install
npm run dev
```

기본 주소는 `http://localhost:5173`입니다. Vite 개발 서버가 `/api/**` 미들웨어를 함께 실행합니다.

```bash
npm run build       # 앱 + 서버 타입 검사 + 프론트 빌드
npm run preview     # 빌드 결과와 API를 함께 미리보기
npm test            # 핵심 로직·시뮬레이션·AI 프록시·API 인증 테스트
npm run smoke:api   # 개발 서버가 켜진 상태에서 전체 API 흐름 검사
npm run ai:eval     # GEMINI_API_KEY로 품질·비용·지연 측정 (AI_MOCK=1이면 흐름 검증)
```

## 체험 방법

### 학생

1. `/join`에서 학급 코드 `LUMI-5-2`와 별명을 입력합니다.
2. `오늘의 실험`에서 7개 실험 중 하나를 고릅니다. 선생님이 배정한 실험이 있으면 배정된 것만 보입니다.
3. 브리핑에서 `예시 설계로 둘러보기`를 누르면 6단계가 채워진 노트로 전체 흐름을 볼 수 있습니다.
4. `검토 받기` → `실험실로 가기` → `실험 실행` → `분석하기` → `보고서 완성` 순서로 진행합니다.
5. 선생님이 실제 실험을 승인하면 보고서 아래에서 실제 측정값을 입력할 수 있습니다.

### 교사

1. `/login`에서 **Google 계정으로 로그인**합니다. 관리자가 미리 등록한 Google 이메일만 들어갈 수 있습니다. 여러 사람이 쓰는 컴퓨터에서는 **공용 PC예요**를 체크하면 탭이나 창을 닫을 때 로그아웃됩니다.
2. `설정`에서 본인의 Gemini API 키를 입력하고 **연결 확인**으로 응답을 확인합니다. 사용할 학급을 고르고 **Gemini 키 연결**을 누릅니다. 키는 같은 화면의 **Google AI Studio에서 키 만들기**에서 만들 수 있습니다.
3. 연결한 키는 선택한 학급 학생의 AI 멘토 호출에 사용됩니다. 키가 없거나 오류가 생기면 규칙 기반 루미로 동작합니다.
4. 대시보드에서 학급 현황과 최근 설계를 확인합니다.
5. `템플릿`에서 학급별 템플릿을 배정하거나 새 템플릿 초안을 만듭니다.
6. `설계 검토`에서 학생 설계, 루브릭, AI 이슈, 교사 메모를 확인합니다.
7. 학생이 보고서에서 실제 실험 확인을 요청하면 `실험 승인`에서 승인·반려합니다.
8. `파일럿`에서 설계 완료율, 변인 정확도, 분석 향상도, 안전 플래그를 확인하고 CSV로 내려받습니다.
9. 마스터 계정으로 로그인하면 `/admin`에서 교사 Google 계정을 추가·수정·삭제할 수 있습니다.

> 배포 환경의 교사 인증은 Google 로그인 + Firestore 교사 등록 명단(`system/teacherAllowlist`)입니다. 마스터 목록은 `system/masterUsers`에 있습니다. Gemini API 키는 AI 멘토 호출에만 쓰이며 화면에 끝 4자리만 표시되고 학생에게는 보이지 않습니다. Gemini 무료 등급 키는 입력이 Google 제품 개선에 사용될 수 있어 학생 데이터에는 유료 등급 키를 권장합니다.

체험용 학급 코드:

| 학급 코드 | 학급 |
|---|---|
| `LUMI-5-2` | 5학년 2반 |
| `LUMI-6-1` | 6학년 1반 |
| `LUMI-4-3` | 4학년 3반 |

## 지금 동작하는 것

### 설계와 시뮬레이션

- 6단계 설계 노트: 질문, 가설, 변인, 절차, 데이터 계획, 안전
- 자동 저장과 단계별 입력 검증, 루미 힌트·예시
- 독립 1개·종속 1개·통제 2개 이상 검증
- 7개 결정론 시뮬레이션
  - 종이 헬리콥터 · 진자
  - 마찰 자동차 · 용해도 · 식물 성장 · 전구 밝기 · 종이 다리
- 범주형 조건(표면, 빛의 색, 접는 방법)을 숫자 코드 대신 학생용 이름으로 표시
- 조건별 3회 반복, 평균, 표, 꺾은선/막대 그래프, 표 대체 보기

### AI 멘토와 채점

- 100점 설계 루브릭과 서버 규칙 채점
- AI 검토는 루미의 질문·강점·다음 행동만 보강하고 점수는 바꾸지 않음
- AI 장애 시 규칙 기반 검토로 수업 계속
- **교사 BYOK**: 교사가 Gemini 3.5 Flash Lite API 키를 연결하고 학급을 지정
- 학생은 키를 보지 못하고, 연결된 학급의 AI 호출에만 사용
- 키가 없으면 규칙 기반 루미로 동작
- `AI_MOCK=1` 고정 응답으로 연결 흐름 검증
- 실제 Gemini 키 실측: 9회 호출, 품질 통과, 설계 검토 p95 1.1초, 30명 1회 약 $0.029
- 프롬프트 파일: `shared/prompts/`

### 교실 운영

- Google 로그인 + Firestore 교사 등록 명단 (배포 환경), 공용 PC 선택
- 마스터 관리자 페이지 `/admin`: 교사 Google 계정 추가·수정·삭제
- reCAPTCHA Enterprise App Check로 `/health`를 제외한 모든 API 보호
- 로컬 개발은 화면에 노출되지 않는 개발용 체험 세션 사용
- 학급별 템플릿 배정
- 참여 학생 명단
- 실제 실험 승인 후 실제 측정값 입력
- 시뮬레이션 데이터와 실제 데이터 구분 표시
- 감사 로그: 입장, 검토, 승인, 데이터 입력, 템플릿 공개·배정, 삭제, 보존 정리
- 보존 기간 설정과 오래된 기록 정리
- 학생 기록 삭제
- 파일럿 지표와 CSV

### 디자인·접근성

- 실험 노트/모눈종이/마스킹 테이프 테마
- 반응형 390px 모바일, 1280px 데스크톱
- 키보드 초점, 표 대체 보기, `prefers-reduced-motion`
- 글자 크기 100/115/130%
- 주요 화면 axe-core 위반 없음

### PWA·읽어 주기

- 홈 화면에 설치 가능한 PWA (`manifest.webmanifest`, Service Worker)
- 오프라인에서 앱 껍데기가 열리고 로컬 체험 모드로 동작
- `/api/**` 응답은 캐시하지 않음
- 브리핑·검토·분석·보고서를 한국어로 읽어 주기
- 읽기 / 일시정지 / 이어 읽기 / 그만, 다른 화면으로 이동하면 자동 정지
- Web Speech API 미지원 브라우저에서는 버튼 숨김

## 서버 모드와 로컬 모드

앱은 시작할 때 `/api/health`를 확인합니다.

- **서버 모드**: Vite API 또는 Firebase Hosting `/api/**`가 있으면 세션·채점·시뮬레이션·승인·감사 로그를 서버에 저장합니다.
- **로컬 모드**: API가 없거나 오프라인이면 기존처럼 브라우저 `localStorage`에서 동작합니다.

개발 서버의 데이터는 `.data/studio.json`에 저장됩니다. `ignore` 대상이며, 설정의 **모든 체험 데이터 지우기**로 초기화할 수 있습니다.

배포 Firestore는 `students`, `teachers`, `tokens`, `designSessions`, `templates`, `assignments`, `auditLogs`, `aiUsage`, `config/studio` 컬렉션으로 나뉘어 있습니다.

### AI 키 (교사 BYOK)

```bash
cp .env.example .env.local
# STUDIO_AI_KEY_ENCRYPTION_KEY=... (openssl rand -base64 32)
npm run dev
```

배포 환경에서는 교사가 Google로 로그인한 뒤 `설정`에서 자기 Gemini API 키를 연결하고, 사용 학급을 바꾸거나 연결을 해제할 수 있습니다. 사이트 공용 OpenCode/Gemini 키는 환경 변수에 두지 않으며 기존 OpenCode 키는 폐기했습니다. 키가 없으면 규칙 기반 루미로 동작하고, 연결된 학급의 학생 AI 호출에만 교사 키가 사용됩니다.

자세한 전환 내용은 [`docs/BYOK_GEMINI_PLAN.md`](docs/BYOK_GEMINI_PLAN.md)를 참고하세요.

## Firebase 배포

`functions/`에는 같은 API 계약을 Firebase Functions v2 + Firestore 어댑터로 실행하는 코드가 있습니다. 자세한 절차는 [`functions/README.md`](functions/README.md)를 참고하세요.

```bash
firebase login
firebase use experiment-design-studio
firebase functions:secrets:set STUDIO_AI_KEY_ENCRYPTION_KEY
npm run build:functions
npm run build
firebase deploy --only functions:studioApi,hosting,firestore
node scripts/seed-allowlist.mjs teacher@school.kr   # 교사 등록 명단
node scripts/seed-allowlist.mjs --master <master-email>  # 마스터 관리자
```

마스터는 `/admin`에서 교사 등록 명단을 관리할 수 있습니다. `STUDIO_MASTER_EMAILS` 환경 변수로도 마스터를 추가할 수 있습니다.

배포 환경은 다음 보안을 사용합니다.

- 교사: Firebase Auth Google 로그인, Firestore `system/teacherAllowlist` 이메일만 허용
- API: reCAPTCHA Enterprise App Check 토큰을 Functions에서 직접 검증 (`/health` 제외)
- 저장: 브라우저는 Firestore에 직접 접근하지 않고 모두 Functions API를 통과
- AI 키: 교사가 설정에서 연결한 Gemini 키를 Functions에서만 사용. 사이트 공용 AI 키 없음

Firestore는 엔티티별 컬렉션으로 나뉘어 있고, Functions는 바뀐 문서만 저장합니다. 파일럿 기준 `maxInstances: 10`, 2초 캐시를 사용합니다. 같은 세션을 두 곳에서 동시에 수정하면 마지막 쓰기가 이기므로, 다중 교사 동시 편집이 많아지면 세션 단위 트랜잭션이 필요합니다.

## 테스트

```bash
npm test
npm run build
npm run smoke:api   # npm run dev를 먼저 실행
npm run build:functions
npm run pilot:30    # 개발 서버 + 실제 AI 표본 6명
```

검증 항목:

- 7개 템플릿 예시 설계가 모두 승인 기준을 통과하는지
- 같은 시드에서 같은 시뮬레이션 결과가 나오는지
- 범주형 변인의 단위 없이도 변인 검증이 통과하는지
- 불·화학 위험이 `critical`로 차단되는지
- 실제 데이터의 조건 누락·반복 부족 검증
- AI 목 응답이 기존 이슈 id만 사용하고 점수를 바꾸지 않는지
- 교사 Gemini 키 연결·해제, 학급 충돌 차단, 키 원문이 파일·응답에 남지 않는지
- 교사마다 자기 Gemini 키만 쓰는지, 다른 교사의 키·학급과 충돌하면 막는지
- API에서 학생이 교사 승인을 할 수 없는지, 승인 전 실제 데이터 입력이 막히는지
- 마스터 관리자만 교사 허용 목록을 조회·추가·수정·삭제할 수 있는지
- 교사 코드 오류가 거부되는지
- Firebase Functions가 파싱한 body를 API가 다시 읽는지
- App Check 토큰 없음/있음, Google 교사 허용/거부, Google 모드에서 확인 코드·예전 교사 토큰 차단
- Firestore 컬렉션 diff: 바뀐 문서만 쓰고, 30개 세션 중 1개만 수정했을 때 1개만 쓰는지
- 30명 입장·세션 소유권·다른 학생 세션 차단·교사 명단 30명
- PWA 설치 가능성, Service Worker precache, 오프라인 로컬 모드
- 파일럿 지표·감사 로그·보존 설정

## 폴더 구조

```
src/                 React 앱
  components/        노트, 실험실, 보고서, 교사, UI
  context/           서버/로컬 모드, 교사 세션 상태와 액션
  data/              템플릿 7개, 단계 안내, 루브릭, 안전 규칙
  lib/               시뮬레이션, 채점, 분석, API, Firebase, 실제 데이터, 파일럿 지표
  pages/             학생·교사·관리자·공개 화면
server/              Vite 개발 API, JSON 저장소, AI 프록시, 인증 어댑터
functions/           Firebase Functions v2 배포 어댑터 (컬렉션 저장, Google/App Check)
shared/prompts/      AI 프롬프트 v1
scripts/             함수 동기화, API 스모크, Allowlist 시드, AI 평가, 30명 리허설
tests/               Vitest 핵심·API 인증·마스터 관리·Firestore diff 테스트
docs/                설계·구현 계획·파일럿·AI 결과·업데이트 문서
firestore.rules      클라이언트 직접 접근 차단
```

## 남은 운영 과제

1. 5~6학년 1개 학급 30명 실제 파일럿 (사람 필요)
2. 같은 세션을 여러 교사가 동시에 수정할 때의 트랜잭션·충돌 처리
3. 오프라인 기록의 서버 자동 동기화

자세한 단계별 상태는 [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md)에 있습니다.
