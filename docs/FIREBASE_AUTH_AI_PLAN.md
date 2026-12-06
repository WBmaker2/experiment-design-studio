# Firebase 실배포 · Google 로그인 · 실제 AI 검증 계획

- 작성일: 2026-12-01
- 후속: 2026-12-02에 Firestore 컬렉션 분리·maxInstances 10·PWA/TTS·30명 리허설을 완료했습니다. 2026-12-06에 교사 확인 코드 입력을 화면에서 제거하고 Google 로그인 전용으로 정리했습니다. 최신 내용은 `docs/PHASE5_SCALE_PWA_PILOT_PLAN.md`를 참고하세요.
- 대상: `experiment-design-studio` (Firebase 프로젝트 새로 생성)
- 목표: 파일럿용 Firebase 어댑터를 실제 클라우드에 배포하고, 교사 인증을 Google 로그인 + Allowlist + App Check로 바꾸고, 실제 OpenCode 키로 AI 품질·비용·지연을 측정한다.

## 1. 이번 작업 범위

| 순서 | 작업 | 완료 기준 |
|---|---|---|
| 1 | Firebase 실배포 | Hosting URL에서 앱이 열리고, `/api/**`가 Functions를 거쳐 Firestore에 저장된다. |
| 2 | Google 로그인 + 교사 Allowlist + App Check | 허용된 Google 계정만 교사 화면에 들어가고, App Check 토큰이 없는 API 요청은 거부된다. |
| 3 | 실제 OpenCode 키 검증 | 설계 검토·힌트·분석 호출의 품질, 토큰, 지연, 비용이 문서에 숫자로 남는다. |

### 하지 않는 것

- Firestore 컬렉션 분리(사용자·학급·세션별 문서)는 이번 범위가 아니다. 파일럿용 단일 문서(`system/studio`)를 유지한다.
- 학생 Google 계정 로그인은 도입하지 않는다. 학생은 기존처럼 학급 코드 + 별명으로 입장하고, App Check로 API 남용을 막는다.
- 30명 실제 수업 파일럿은 사람이 필요하므로 별도 단계로 남긴다.

## 2. 현재 상태와 문제

- `firebase.json`, `firestore.rules`, `functions/` 어댑터는 있으나 실제 프로젝트에 배포된 적이 없다.
- 교사 인증은 공유 확인 코드(`STUDIO_TEACHER_CODE`)다. 코드가 유출되면 누구나 교사 화면에 들어갈 수 있다.
- API는 공개 HTTPS Function이라 브라우저 외 스크립트가 직접 호출할 수 있다. App Check가 없다.
- AI 프록시는 `OPENCODE_MOCK=1`과 규칙 폴백만 검증했다. 실제 키의 응답 품질·비용·지연은 측정하지 않았다.

## 3. Firebase 프로젝트 설계

| 항목 | 값 |
|---|---|
| 프로젝트 ID | `experiment-design-studio` |
| 리전 | `asia-northeast3` (서울) |
| 요금제 | Blaze (Functions·Secret Manager·App Check 사용) |
| Hosting | `https://experiment-design-studio.web.app` |
| Functions | `studioApi` (Node.js 22, 512MiB, 120초, maxInstances 1) |
| Firestore | Native 모드, `asia-northeast3`, `system/studio` 단일 문서 |
| Auth | Google 제공업체, 승인 도메인 `web.app`·`firebaseapp.com`·`localhost` |
| App Check | reCAPTCHA Enterprise 웹 키, Functions에서 서버 검증 |
| Secret | `OPENCODE_API_KEY` (교사 확인 코드는 로컬 개발 전용) |

> `maxInstances: 1`은 파일럿 기간의 단일 문서 저장소에서 인스턴스 간 덮어쓰기를 막기 위한 설정이다. 컬렉션 분리 후 늘린다.

## 4. 서버 인증 구조

### 4.1 공통 어댑터

`server/auth.ts`에 인증 어댑터 인터페이스를 두고, Vite 개발 서버와 Firebase Functions가 각자 구현을 주입한다.

```ts
interface StudioAuthAdapter {
  teacherMode: 'code' | 'google';
  appCheck: boolean;
  verifyTeacher(req): Promise<TeacherIdentity>;
  verifyAppCheck(token): Promise<void>;
}
```

- 개발 서버: 어댑터 없음 → 로컬 개발용 교사 세션(화면 비노출), App Check 없음.
- Firebase Functions: `teacherMode: 'google'`, `appCheck: true`.
- `/health`와 `/bootstrap` 응답에 `auth: { teacherMode, appCheck }`를 포함해 클라이언트가 로그인 UI를 고른다.

### 4.2 Google 로그인

1. 클라이언트가 Firebase Web SDK로 Google 팝업 로그인을 한다.
2. 모든 교사 API 요청에 `Authorization: Bearer <Firebase ID token>`을 붙인다.
3. Functions가 Admin SDK `verifyIdToken()`으로 토큰을 검증한다.
4. `email_verified === true`이고 이메일이 Allowlist에 있을 때만 교사를 허용한다.
5. 통과하면 `teachers/{uid}` 문서를 만들고, 기존 `db.teachers` 레코드와 연결한다.

### 4.3 교사 Allowlist

- Firestore `system/teacherAllowlist` 문서의 `emails` 배열이 단일 기준이다.
- Functions는 Allowlist를 5분간 메모리 캐시한다. 변경 후 최대 5분 내 반영된다.
- Allowlist에 없는 계정은 `403 TEACHER_NOT_ALLOWED`와 함께 본인 이메일을 안내받는다.
- 시드 도구: `node scripts/seed-allowlist.mjs <email> [email...]`
- Firestore 보안 규칙은 클라이언트의 Allowlist 읽기·쓰기를 모두 거부한다. Admin SDK만 접근한다.

### 4.4 App Check

- Firebase App Check에 reCAPTCHA Enterprise 웹 키를 등록한다.
- 클라이언트는 `initializeAppCheck()` 후 `getToken()`으로 받은 토큰을 `X-Firebase-AppCheck` 헤더에 붙인다.
- Functions는 `/health`를 제외한 모든 API에서 `getAppCheck().verifyToken()`을 호출한다.
- 검증된 토큰은 만료 시각까지 메모리 캐시해 매 요청 검증 비용을 줄인다.
- 토큰이 없거나 잘못되면 `401 APP_CHECK_REQUIRED` / `401 APP_CHECK_INVALID`.
- 로컬 개발은 App Check를 끄고, 배포 환경에서만 강제한다.

## 5. 클라이언트 변경

- `src/lib/firebase.ts`: Firebase App·Auth·App Check 초기화, Google 로그인/로그아웃, ID 토큰·App Check 토큰 발급.
- `src/lib/api.ts`: 모든 요청에 Bearer ID 토큰과 App Check 헤더 자동 첨부, `/teacher/session` 추가, `/health` 응답 타입 확장.
- `src/context/StudioContext.tsx`: `authMode` 상태, Google 교사 로그인, 새로고침 후 세션 복원, 로그아웃 시 Firebase signOut.
- `src/pages/TeacherLogin.tsx`: Google 로그인 버튼과 교사 등록 명단 안내. 교사 확인 코드 입력은 화면에서 제거.
- Firebase 웹 설정과 reCAPTCHA 사이트 키는 공개 값이므로 기본값을 코드에 두고 `VITE_*` 환경 변수로 덮어쓸 수 있게 한다.

## 6. AI 품질·비용·지연 검증

### 6.1 방법

`scripts/ai-eval.mjs`가 실제 키가 설정된 개발 서버에 학생 흐름을 실행한다.

1. `/api/health`에서 `ai.mode === 'live'` 확인
2. 7개 템플릿의 예시 설계로 세션 생성 → 제출 → 검토(AI 호출)
3. 세션 1개에서 힌트·시뮬레이션·분석 피드백(AI 호출)
4. 각 호출 지연을 브라우저와 동일한 HTTP 왕복으로 측정
5. `.data/studio.json`의 `aiUsage`에서 입력·출력 토큰 합계 확인
6. 품질 검사: JSON 스키마, 한국어 비율, 길이 제한, 점수 불변, 허용된 이슈 ID만 사용
7. 결과를 `docs/AI_EVAL_RESULTS.md`에 표로 기록

### 6.2 비용 기준

OpenCode 모델 목록의 `deepseek-v4.1-flash` 가격을 사용한다.

- 입력: $0.15 / 1M tokens
- 출력: $0.60 / 1M tokens
- 캐시 읽기: $0.003 / 1M tokens
- 평일 UTC 01~04시, 06~10시(한국 10~13시, 15~19시)는 2배 multiplier

### 6.3 품질 기준

- 7개 설계 검토가 모두 HTTP 200이고 서버 점수·승인 여부가 AI 때문에 바뀌지 않는다.
- AI가 추가한 질문은 서버가 만든 이슈 ID만 참조한다.
- 응답은 초등 5~6학년이 읽을 수 있는 한국어 존댓말이다. (한글 포함 비율과 금지어 휴리스틱)
- 힌트는 1~2문장, 분석 피드백은 260자 이내다.
- 실패·타임아웃 시 규칙 기반 폴백이 동작한다.

## 7. 실행 순서

1. Firebase 프로젝트 생성, Blaze 연결, API 활성화, Firestore 생성
2. Google 로그인 제공업체 설정, 승인 도메인 추가
3. reCAPTCHA Enterprise 키 생성, App Check 등록
4. 서버·클라이언트 코드 구현, `npm test`, `npm run build`, Functions 빌드
5. Secret 등록 후 Functions·Hosting·Firestore 배포
6. Allowlist 시드
7. 배포 URL에서 학생 흐름·교사 Google 로그인·App Check 차단 확인
8. 실제 키로 AI 평가 실행, 결과 문서화
9. README·구현 계획·업데이트 내역 갱신

## 8. 검증 체크리스트

- [ ] `https://experiment-design-studio.web.app` 랜딩·학생·교사 화면이 열린다.
- [ ] Hosting `/api/health`가 Functions 응답을 반환한다.
- [ ] App Check 토큰 없는 `POST /api/joinClass`가 401로 거부된다.
- [ ] 브라우저 앱에서는 학생 입장과 설계 저장이 된다.
- [ ] Allowlist에 없는 Google 계정은 교사 화면 진입이 거부된다.
- [ ] Allowlist에 있는 Google 계정은 교사 대시보드에 들어간다.
- [ ] Firestore `system/studio`에 세션·감사 로그가 저장된다.
- [ ] 실제 AI 검토가 `live`로 기록되고 비용·지연 표가 남는다.
- [ ] `npm test`, `npm run build`, Functions 타입 검사가 통과한다.

## 9. 위험과 대응

| 위험 | 대응 |
|---|---|
| Google 팝업이 자동화 브라우저에서 차단됨 | 로그인 화면에서 직접 확인하고, 실패 시 리다이렉트 방식으로 전환 |
| App Check 토큰 발급 실패로 전체 API 401 | `/health`는 예외, 클라이언트는 실패 시 새로고침 안내, 서버 로그 확인 |
| 단일 Firestore 문서 동시 쓰기 | 파일럿 동안 maxInstances 1, 컬렉션 분리는 다음 단계 |
| AI 응답 지연·타임아웃 | 75초 타임아웃 + 규칙 폴백, 지연 p95를 문서화 |
| OpenCode 키 노출 | Secret Manager만 사용, 브라우저 번들·로그에 키 미포함 확인 |
| Allowlist 변경 미반영 | 5분 캐시 명시, 긴급 시 Functions 재배포 또는 재시작 |

## 10. 산출물

- 코드: `server/auth.ts`, `functions/src/index.ts`, `src/lib/firebase.ts`, `src/lib/api.ts`, `src/context/StudioContext.tsx`, `src/pages/TeacherLogin.tsx`
- 도구: `scripts/seed-allowlist.mjs`, `scripts/ai-eval.mjs`
- 문서: 이 문서, `docs/AI_EVAL_RESULTS.md`, `README.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/UPDATELOG.md`, `functions/README.md`

## 11. 실행 결과 (2026-12-01)

| 항목 | 결과 |
|---|---|
| 배포 | https://experiment-design-studio.web.app (Functions·Hosting·Firestore) |
| Google 로그인 | 마스터 Google 계정으로 교사 로그인 성공, 교사 대시보드 진입 |
| Allowlist | `system/teacherAllowlist`에 2명 시드, 허용 계정만 통과 |
| App Check | 토큰 없는 `curl` 요청 `401 APP_CHECK_REQUIRED` |
| Firestore | `system/studio`에 세션 2개, AI 사용량 1건 저장 확인, 배포 환경 AI 검토 8.6초 (확인 후 시험 기록 비움) |
| AI 품질 | 7/7 설계 검토 AI 병합, 한국어 7/7, 점수 유지, 힌트 45자 |
| AI 지연 | 설계 검토 p50 5.6초, p95 8.3초, 분석 6.2초, 힌트 4.0초 |
| AI 비용 | 9회 목록가 $0.002487, Go allowance $0.001492, 30명 1회 약 $0.0107 |
| 테스트 | `npm test` 24개 통과 |

### 배포 중 발견해 고친 문제

1. **요청 본문이 비어 있음** — Firebase Functions v2의 Express 래퍼가 본문을 먼저 읽어서, API의 스트림 읽기가 빈 객체를 받았다. 미리 파싱된 `req.body`를 재사용하도록 고치고 회귀 테스트를 추가했다.
2. **Firestore `undefined` 저장 실패** — AI가 실패해 토큰 사용량이 비어 있을 때 Firestore가 저장을 거부했다. 저장 직전 JSON 직렬화로 선택 값을 제거했다.
3. **OpenCode 엔드포인트·세션 헤더** — 기본 URL을 `https://opencode.ai/inference/go/openai`로 바꾸고 `x-opencode-session`을 보내도록 수정했다.
4. **힌트 토큰 부족** — `max_tokens` 400에서 추론 토큰이 모두 소모돼 빈 응답이 왔다. 힌트는 `max_tokens 1200`, `reasoning_effort low`로 조정했다.
5. **Node.js 20 지원 종료** — Firebase 배포가 거부되어 Node.js 22로 올렸다.

### 남은 확인

- Allowlist에 없는 실제 Google 계정의 브라우저 로그인은 비밀번호가 필요한 계정이라 자동 확인하지 못했다. 동일 경로는 API 테스트에서 403으로 검증했다.
- Firestore 컬렉션 분리, 30명 실제 파일럿은 다음 단계다.
