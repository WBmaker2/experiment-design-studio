# Gemini 3.5 Flash Lite BYOK 전환 계획

- 작성일: 2026-12-20
- 결정: **교사 BYOK + 학급 학생 공용 키**
- 목표: 사이트 공용 OpenCode DeepSeek 키를 제거하고, 교사가 자기 Gemini API 키를 연결해 학급 학생의 AI 멘토 호출에 사용한다.

## 1. 결정한 구조

1. 교사가 `/teacher/settings`에서 Gemini API 키를 입력한다.
2. 서버가 키를 검증한 뒤 AES-256-GCM으로 암호화해 Firestore에 저장한다.
3. 교사는 키를 사용할 학급을 선택한다.
4. 학생의 설계 검토·힌트·분석 호출은 그 학급에 연결된 교사 키로 처리한다.
5. 학생은 키를 보지 못한다. 키가 없거나 오류가 나면 기존 규칙 기반 루미로 폴백한다.
6. 교사가 연결을 해제하면 키와 학급 연결을 삭제한다.
7. 사이트 공용 OpenCode 키는 코드·Functions·로컬 환경에서 제거한다.

## 2. 데이터 모델

| 컬렉션/문서 | 내용 |
|---|---|
| `aiKeys/{teacherUid}` | 암호화된 키(`ciphertext`, `iv`, `tag`), `last4`, `provider`, `model`, `ownerEmail`, `classroomIds`, 시각 |
| `classroomAiKeys/{classroomId}` | `ownerUid`, `ownerEmail`, `updatedAt` |
| `aiUsage` | 기존 사용량 기록에 `classroomId`, `thoughtTokens`, Gemini 추정 비용 추가 |

- Firestore 보안 규칙은 클라이언트 직접 접근을 모두 거부한다.
- 키 원문은 API 응답·로그·감사 로그·브라우저 저장소에 남기지 않는다.
- 키는 연결 직후 Gemini에 최소 요청을 보내 유효성을 확인한다.

## 3. Gemini 호출

- 모델: `gemini-3.5-flash-lite`
- 엔드포인트: `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`
- 인증: `x-goog-api-key` 헤더 (URL 쿼리에 키를 넣지 않음)
- 구조화 출력: `responseMimeType: application/json`
- Thinking: 설계 검토·분석은 `LOW`, 힌트는 `MINIMAL`
- 사용량: `usageMetadata`의 입력·출력·thinking 토큰을 기록하고 목록 가격($0.30/$2.50 per 1M)으로 추정 비용 계산
- 오류: 400/403/429/5xx를 구분해 로그에 남기되 키는 남기지 않고 규칙 기반으로 폴백

## 4. 안전장치

- 학급별 일일 AI 호출 상한(기본 300회)과 학생별 기존 상한 유지
- 같은 학급을 다른 교사가 덮어쓰지 못하게 충돌 검사
- 키는 `last4`만 화면에 표시
- 연결 해제 시 `aiKeys`와 `classroomAiKeys`를 함께 삭제
- 감사 로그에는 연결·해제 사실만 기록 (키 값 없음)

## 5. OpenCode 제거

- `server/ai.ts`의 OpenCode 호출 제거 → Gemini 호출로 교체
- Functions `secrets`에서 `OPENCODE_API_KEY` 제거
- Secret Manager의 `OPENCODE_API_KEY` 삭제
- `.env.local`의 OpenCode 키 제거
- `vite.config.ts`의 OpenCode 서버 키 목록 제거
- 문서·평가 스크립트의 OpenCode 안내 갱신
- OpenCode 콘솔의 기존 사이트 키 폐기 완료 (2026-12-20)

## 6. 화면

- 교사 설정의 AI 카드에 키 연결 폼 추가
  - Gemini API 키(비밀번호 입력)
  - 사용할 학급 선택
  - 연결 상태(끝 4자리), 연결 해제
  - 무료 등급 데이터 사용 경고
- 학생 화면에는 키 입력을 노출하지 않음
- 교사 화면 상단/설정에서 AI 상태가 “내 Gemini 키 연결”인지 “규칙 기반”인지 표시

## 7. 검증

1. 키 없음 → 규칙 기반 폴백
2. 잘못된 키 → 연결 거부 + 키 미저장
3. 정상 키 → 연결, 학생 AI 호출이 그 키로 처리
4. 학급 충돌 → 다른 교사 연결 거부
5. 연결 해제 → 키·학급 연결 삭제, 다음 호출은 규칙 기반
6. 키 원문이 API 응답·감사 로그·Firestore 평문에 없는지 확인
7. `AI_MOCK=1`로 전체 흐름 테스트
8. 실제 Gemini 키가 있으면 품질·비용·지연 실측

## 8. 구현 결과 (2026-12-20)

- `server/ai.ts`: OpenCode 호출 제거, Gemini `generateContent` 호출로 교체
- `server/aiKeys.ts` + `functions/src/firestoreAiKeys.ts`: 교사 키 연결·암호화·학급 연결
- `/api/teacher/ai-key` GET/POST/DELETE와 감사 로그 추가
- 학생 AI 호출은 학급에 연결된 교사 키를 Functions에서만 복호화해 사용
- 교사 설정에 Gemini API 키 연결 UI 추가
- OpenCode 관련 환경 변수·Functions secret 제거
- Gemini 키가 없으면 규칙 기반으로 폴백
- `AI_MOCK=1`로 연결·검증·학급 사용·해제 흐름 확인
- 테스트 39개 통과 (`tests/aiKeys.test.ts`, `tests/api.test.ts` 포함)

## 8.1 Gemini API 키 교사 로그인 (2026-12-20 추가, 2026-12-26 폐지)

- 교사 로그인 화면의 Google 로그인을 제거하고 **제미나이 API key 입력** 버튼을 배치했습니다.
- 버튼을 누르면 오버레이 팝업이 열리고, 키 발급 안내와 함께 **AI Studio API 키 발급 페이지로 이동** 링크(`https://aistudio.google.com/apikey`, 새 창)를 제공합니다.
- 팝업의 **연결 확인** 버튼은 `POST /api/teacherKeyCheck`로 키를 Gemini API에 검증해 연결 여부·모델·응답 시간을 보여줍니다. 저장이나 로그인은 하지 않습니다.
- 팝업에서 Gemini API 키와 사용할 학급을 고르면 `POST /api/teacherLoginWithKey`가 키를 Gemini API로 검증하고 교사 토큰을 발급합니다.
- 키 지문(SHA-256)으로 같은 키를 쓰는 교사를 다시 찾습니다. 설정에서 키를 바꿔 연결한 뒤 새 키로 로그인하면 같은 교사 계정과 학급 연결이 유지되고, 교체된 이전 키로는 로그인할 수 없습니다.
- 교사 API 인증은 `x-teacher-token`을 우선 사용합니다. Firebase Google 로그인은 `/admin` 마스터 관리자 페이지에만 남아 있습니다.
- 키를 다시 로그인해도 기존에 연결한 학급은 유지되며, 학급 변경·해제는 `설정`에서 합니다.
- `AI_MOCK=1`에서 연결 확인·로그인·재로그인·키 교체 후 재로그인·학급 충돌·잘못된 키 안내를 확인했고, 테스트 45개가 통과합니다.

## 8.2 교사 Google 로그인 (2026-12-26 변경)

- 교사 로그인을 관리자가 등록한 Google 계정으로 되돌리고, `POST /api/teacherLoginWithKey`를 없앴습니다. 배포 환경은 예전에 발급한 교사 토큰을 받지 않습니다.
- 교사는 로그인한 뒤 `설정`에서 자기 Gemini API 키를 연결합니다. 모델은 `gemini-3.5-flash-lite`입니다.
- `POST /api/teacherKeyCheck`(연결 확인)는 로그인한 교사만 쓸 수 있고, 버튼은 `설정`으로 옮겼습니다.
- 로그인 화면에 **공용 PC예요** 체크를 넣었습니다(기본 해제). 체크하면 탭이나 창을 닫을 때 로그아웃됩니다.

### 실제 Gemini 키 검증 결과

- 실제 Gemini API 키를 교사 BYOK로 연결해 7개 설계 검토 + 분석 1회 + 힌트 1회를 실행했습니다.
- 품질: AI 서술 병합 7/7, 한국어 7/7, 서버 점수 유지, 힌트 55자
- 지연: 설계 검토 평균 981ms, p95 1,117ms, 분석 1,014ms, 힌트 967ms
- 비용: 9회 목록 비용 $0.006724, 30명 1회 설계 검토 추정 $0.0288
- 상세 결과: `docs/AI_EVAL_RESULTS.md`
