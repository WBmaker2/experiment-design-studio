# Firebase Functions 배포 어댑터

이 폴더는 실험설계 스튜디오의 개발 API(`server/`)를 Firebase Functions v2, Firestore, Firebase Auth, App Check에서 실행하기 위한 **파일럿 배포 어댑터**입니다.

## 배포 정보

| 항목 | 값 |
|---|---|
| 프로젝트 | `experiment-design-studio` |
| 리전 | `asia-northeast3` |
| 런타임 | Node.js 22 |
| Hosting | <https://experiment-design-studio.web.app> |
| Function | `studioApi` (512MiB, 120초, maxInstances 10) |
| Firestore | Native, 엔티티별 컬렉션, `system/teacherAllowlist`, `system/masterUsers` |
| Secret | `STUDIO_AI_KEY_ENCRYPTION_KEY` |

## 동작 방식

- 브라우저는 `/api/**`만 호출합니다. Hosting rewrite가 `studioApi`로 보냅니다.
- Functions는 Admin SDK로 Firestore 컬렉션을 읽고 씁니다.
  - `students`, `teachers`, `tokens`, `designSessions`, `templates`, `assignments`, `auditLogs`, `aiUsage`, `config/studio`
  - `aiKeys`, `classroomAiKeys`는 교사 Gemini BYOK 키와 학급 연결을 보관합니다.
  - `system/teacherAllowlist`와 `system/masterUsers`는 교사와 마스터 관리자를 확인하는 명단입니다.
  - 마스터는 Google 로그인 후 `/admin`에서 교사 허용 목록을 추가·수정·삭제할 수 있습니다.
- 저장은 직전 스냅샷과 비교해 **바뀐 문서만** batch로 씁니다. 다른 인스턴스가 만든 문서는 삭제하지 않습니다.
- 인스턴스 간 stale read를 줄이기 위해 2초 캐시를 사용합니다.
- 교사는 Google로 로그인하고 Firebase ID 토큰을 `Authorization: Bearer`로 보냅니다.
- Functions는 ID 토큰을 검증하고, Google 계정이며 교사 등록 명단이나 마스터 목록에 있는 이메일인지 확인합니다. `x-teacher-token`은 로컬 개발 서버 전용이며 배포 환경에서는 무시합니다.
- 교사 확인 코드는 로컬 개발 서버 전용입니다. Functions는 배포 모드에서 확인 코드 로그인을 거부합니다.
- 2026-12-20~26에 쓰던 Gemini API 키 로그인은 없앴습니다. 그때 저장된 키(`key_`로 시작하는 소유자)는 사용하지 않으며, 교사가 같은 학급이나 같은 키를 연결하면 새 계정으로 바뀝니다.
- App Check는 `/api/health`를 제외한 모든 요청에서 `x-firebase-appcheck` 토큰을 검증합니다.
- AI는 교사 BYOK입니다. 교사가 설정에서 연결한 Gemini 3.5 Flash Lite 키를 Functions가 검증·암호화해 보관하고, 지정된 학급 학생의 AI 호출에만 사용합니다.
- 키 원문은 API 응답·감사 로그·클라이언트에 내려가지 않습니다. 연결을 해제하면 키와 학급 연결을 삭제합니다.
- 사이트 공용 OpenCode/Gemini API 키는 없습니다. `AI_MOCK=1`일 때만 고정 응답으로 검증합니다.
- `functions/src/generated/`는 `npm run sync:functions`가 만드는 파일이므로 직접 수정하지 않습니다.

## 최초 배포

```bash
firebase login
firebase use experiment-design-studio

firebase functions:secrets:set STUDIO_AI_KEY_ENCRYPTION_KEY

npm run build:functions
npm run build
firebase deploy --only functions:studioApi,hosting,firestore

node scripts/seed-allowlist.mjs teacher@school.kr
node scripts/seed-allowlist.mjs --master <master-email>
```

> 이 Firebase 프로젝트에는 이 저장소 밖에서 만든 다른 함수가 있을 수 있습니다. `--only functions`로 전체 배포하면 그 함수들을 삭제하려고 하므로, 반드시 `functions:studioApi`처럼 이 함수만 지정하세요.

Firebase 콘솔에서 다음도 확인합니다.

1. Authentication > 로그인 방법 > Google 사용 설정
2. Authentication > 설정 > 승인된 도메인에 `localhost`, `*.web.app`, `*.firebaseapp.com`
3. App Check > 웹 앱에 reCAPTCHA Enterprise 사이트 키 등록
4. Firestore 위치 `asia-northeast3`, 보안 규칙 배포

## 교사 Allowlist 관리 (마스터 관리자용)

교사 화면은 Allowlist나 마스터 목록에 있는 Google 계정만 열 수 있습니다. 목록은 `/admin`에서 관리합니다. 아래 명령은 처음 등록할 때만 쓰세요. `/admin`에서 한 번 저장한 뒤에는 `/admin`의 목록이 우선합니다.

```bash
node scripts/seed-allowlist.mjs --list
node scripts/seed-allowlist.mjs teacher1@school.kr teacher2@school.kr
node scripts/seed-allowlist.mjs --master <master-email>
```

- Functions는 Allowlist와 마스터 목록을 5분간 메모리 캐시합니다.
- 관리자 페이지에서 변경하면 캐시를 즉시 비웁니다.
- Firestore 보안 규칙은 클라이언트의 Allowlist·마스터 읽기/쓰기를 모두 거부합니다.
- Allowlist에 없는 계정은 `403 TEACHER_NOT_ALLOWED`를 받습니다.
- 마스터가 아닌 계정은 관리자 API에서 `403 ADMIN_ONLY`를 받습니다.
- `STUDIO_MASTER_EMAILS` 환경 변수로 마스터를 추가할 수 있습니다. `system/masterUsers.emails`도 함께 사용합니다.

## 환경 변수

Functions 코드가 시작할 때 다음을 설정합니다.

- `STUDIO_GOOGLE_AUTH=1` — 배포 모드 활성화 (교사 확인 코드 로그인 차단, Google 로그인 사용)
- `STUDIO_ALLOW_RESET=0` — 배포 환경에서 전체 초기화 차단

AI 모델 기본값은 `gemini-3.5-flash-lite`입니다. 교사가 연결한 Gemini API 키는 Functions가 검증한 뒤 암호화해 보관하고, 사이트 공용 AI 키는 사용하지 않습니다. `AI_MOCK=1`은 고정 응답 검증용입니다.

## 배포 후 확인

```bash
curl https://experiment-design-studio.web.app/api/health
```

```json
{
  "ok": true,
  "mode": "server",
  "ai": { "mode": "live", "configured": true },
  "auth": { "teacherMode": "google", "appCheck": true },
  "allowReset": false
}
```

App Check가 없는 요청은 다음처럼 거부됩니다.

```bash
curl -X POST https://experiment-design-studio.web.app/api/joinClass \
  -H "Content-Type: application/json" \
  -d '{"code":"LUMI-5-2","name":"테스트"}'
# {"error":{"code":"APP_CHECK_REQUIRED", ...}}
```

## 파일럿 한계

- 같은 세션을 두 인스턴스가 동시에 수정하면 마지막 쓰기가 이깁니다. 학생은 자기 세션만 수정하므로 파일럿 규모에서는 허용합니다.
- `maxInstances: 10`은 30명 파일럿을 위한 설정입니다. 더 큰 규모는 세션 단위 트랜잭션과 컬렉션별 권한이 필요합니다.
- 오프라인 기록은 브라우저 로컬 모드에 저장되며 서버와 자동 동기화되지 않습니다.
- AI 검토 지연은 p95 약 6초(30명 리허설)입니다. `docs/PILOT_REHEARSAL_RESULTS.md` 참고.

## 다음 배포 단계

1. 교사별 학급 권한과 학생 익명 Auth 연결
2. 세션 단위 Firestore 트랜잭션(동시 편집 충돌 처리)
3. Firestore 백업·보존 정책, App Check 지표 모니터링
4. 실제 학급 파일럿 후 프롬프트·비용·지연 튜닝
