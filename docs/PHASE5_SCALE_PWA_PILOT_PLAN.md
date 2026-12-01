# 5단계: Firestore 분리 · 30명 리허설 · PWA/TTS · 배포 계획

- 작성일: 2026-12-02
- 기준 배포: https://experiment-design-studio.web.app
- 목표: 파일럿 병목(단일 Firestore 문서, maxInstances 1)을 제거하고, 30명 규모를 리허설하고, 오프라인 설치형 앱과 읽어 주기를 추가한 뒤 커밋·푸시·재배포한다.

## 1. 이번 단계에서 하는 것

| 순서 | 작업 | 완료 기준 |
|---|---|---|
| 1 | Firestore 컬렉션 분리 | 학생·교사·세션·토큰·템플릿·배정·감사·AI 사용량이 각각 문서로 저장되고, `maxInstances`를 1에서 올려도 다른 학생 기록을 덮어쓰지 않는다. |
| 2 | 30명 파일럿 리허설 | 30명이 동시에 입장하고 설계를 저장하며, 표본 학생은 검토·시뮬레이션·분석·보고서까지 완료한다. 교사 화면에서 30명과 지표가 보인다. |
| 3 | PWA 오프라인 | 앱을 설치할 수 있고, 비행기 모드에서 앱 껍데기가 열리며 로컬 체험 모드로 동작한다. API 응답은 캐시하지 않는다. |
| 4 | TTS 읽어 주기 | 브리핑·검토·분석·보고서에서 한국어로 읽어 주고, 일시정지·재개·중지를 할 수 있다. 지원하지 않는 브라우저에서는 버튼이 숨겨진다. |
| 5 | 커밋·푸시·배포 | GitHub 저장소에 커밋·푸시하고 Firebase에 다시 배포한다. |

### 실제 30명 수업에 대해

사람 학생 30명을 이 환경에서 모집할 수 없으므로, 이번 단계에서는 **30명 규모의 기술 리허설**을 수행한다. 실제 5~6학년 1개 학급 수업은 교사·학생이 필요하며, 리허설 결과와 체크리스트를 바탕으로 별도 실행한다.

## 2. Firestore 컬렉션 설계

기존: `system/studio` 문서 1개에 모든 데이터를 저장, Functions `maxInstances: 1`.

변경:

| 컬렉션 | 문서 ID | 내용 |
|---|---|---|
| `students` | 학생 UID | 별명·학급·입장 시각 |
| `teachers` | Firebase UID | 교사 이메일·이름·학급 |
| `tokens` | 발급 토큰 | 학생/교사 세션 토큰 |
| `designSessions` | 세션 ID | 설계·검토·실행·분석·보고서 |
| `templates` | 템플릿 ID | 교사가 만든 사용자 템플릿 |
| `assignments` | 학급 ID | 학급별 배정 템플릿 |
| `auditLogs` | 감사 로그 ID | 최근 500건 |
| `aiUsage` | 사용량 ID | 최근 1,000건 |
| `config` | `studio` | 보존 기간·생성 시각·버전 |

- `system/teacherAllowlist`는 그대로 둔다. (교사 인증 기준)
- 기존 `system/studio`는 최초 읽기에서만 폴백으로 사용하고, 새 컬렉션에 저장한 뒤에는 사용하지 않는다.
- Firestore 보안 규칙은 모든 새 컬렉션의 클라이언트 직접 접근을 거부한다. Functions의 Admin SDK만 접근한다.

### 저장 방식

- `StorageAdapter.read()`가 모든 컬렉션을 읽어 기존 `StudioDatabase` 모양으로 조립한다.
- `StorageAdapter.write()`는 직전 스냅샷과 비교해 **바뀐 문서만** batch로 쓰고, 사라진 문서만 삭제한다.
- 다른 인스턴스가 만든 문서는 내 스냅샷에 없으므로 삭제하지 않는다.
- 인스턴스 간 stale read를 줄이기 위해 Firestore 어댑터는 2초 캐시를 사용한다.
- 같은 세션을 두 곳에서 동시에 수정하는 경우는 마지막 쓰기가 이긴다. 학생은 자기 세션만 수정하므로 파일럿 규모에서는 허용하고, 문서에 한계를 남긴다.
- `maxInstances`를 10으로 올린다.

### 검증

- `diffDatabase()` 순수 함수 단위 테스트: 추가·수정·삭제·무변경·30개 세션.
- 배포 후 Firestore 컬렉션에 실제 문서가 나뉘어 저장되는지 확인.
- 30명 리허설에서 학생별 세션이 서로 덮어쓰이지 않는지 확인.

## 3. 30명 리허설 도구

`scripts/pilot-30.mjs`:

1. 개발 서버 health 확인, 기존 데이터 초기화
2. 학생 30명을 10명씩 3파동으로 동시 입장
3. 30명 모두 예시 설계 세션 생성·저장
4. 표본 6명은 검토 → 시뮬레이션 → 분석 → 보고서까지 수행
5. 학생 A가 학생 B의 세션에 접근하면 403인지 확인
6. 교사 로그인 후 명단 30명, 파일럿 지표, 감사 로그 확인
7. 지연 p50/p95, 오류 수, AI 토큰·비용을 `docs/PILOT_REHEARSAL_RESULTS.md`에 기록

실제 AI 키를 사용하므로 표본 수는 `--ai-sample`로 조절한다. 기본 6명.

## 4. PWA 오프라인

- `vite-plugin-pwa`로 manifest와 service worker를 생성한다.
- 앱 껍데기(HTML·JS·CSS·아이콘)는 precache한다.
- `/api/**`는 `NetworkOnly`로 캐시하지 않는다.
- 오프라인 내비게이션은 캐시된 `index.html`로 폴백한다.
- 앱이 시작할 때 `/api/health`가 실패하면 기존 로컬 모드로 전환되어, 오프라인에서도 설계 노트를 이 기기에 저장할 수 있다.
- 아이콘 192/512 PNG, `theme-color`, `display: standalone`, 한국어 이름을 넣는다.
- Hosting 캐시 헤더는 `index.html` no-cache, 해시된 assets 장기 캐시를 유지한다.

## 5. TTS 읽어 주기

- Web Speech API(`speechSynthesis`)를 사용한다. 별도 서버·비용 없음.
- `ko-KR` 음성을 우선 선택하고, 없으면 브라우저 기본 음성으로 읽는다.
- 긴 글은 문장 단위로 나눠 큐에 넣어 읽는다.
- 읽기 / 일시정지 / 이어 읽기 / 그만 버튼을 제공한다.
- 한 화면에서 새로 읽기를 누르면 이전 읽기를 자동으로 멈춘다.
- 화면을 떠날 때 자동으로 멈춘다.
- 지원하지 않는 브라우저에서는 버튼을 렌더링하지 않는다.
- 적용 위치:
  - 실험 브리핑 요약·질문·안전 수칙
  - 설계 검토의 다음 행동·잘한 점·고칠 점
  - 분석 피드백
  - 완성된 보고서 요약
- 접근성: 버튼에 `aria-pressed`, 상태를 텍스트로 표시하고, 읽는 동안 아이콘과 문구를 바꾼다.

## 6. 배포·Git

1. `npm test`, `npm run build`, `npm run build:functions`, `npm run smoke:api`
2. 30명 리허설 실행 및 결과 문서 생성
3. Firebase Functions·Hosting·Firestore 재배포
4. 배포 URL에서 학생·교사·App Check·Firestore 컬렉션 확인
5. Git 저장소 초기화, `WBmaker2/experiment-design-studio` 생성·푸시
6. 업데이트 내역·README·구현 계획 갱신

## 7. 위험과 대응

| 위험 | 대응 |
|---|---|
| 컬렉션 분리 후 기존 데이터 유실 | `system/studio` 폴백 읽기, 새 컬렉션에 저장 후 legacy 무시 |
| 다중 인스턴스 동시 수정 | 문서 단위 저장, 2초 캐시, 같은 세션은 마지막 쓰기 우선임을 문서화 |
| Firestore 읽기 비용 증가 | 2초 캐시, 필요한 컬렉션만 제한된 개수로 읽기 |
| Service Worker가 오래된 앱을 보여 줌 | `registerType: 'autoUpdate'`, index.html no-cache, API NetworkOnly |
| TTS 음성 품질·속도 차이 | `ko-KR` 우선, rate 0.95, 일시정지·중지 제공 |
| 30명 리허설이 실제 수업과 다름 | 기술 리허설로 명시, 실제 수업 체크리스트는 `docs/PILOT_GUIDE.md`에 추가 |
| GitHub 저장소 공개 범위 | 기존 교육 앱과 같이 공개 저장소로 만들고 비밀 값이 없는지 커밋 전 확인 |

## 8. 이번 단계에서 하지 않는 것

- 실제 학생 30명을 모집한 수업 (사람 필요)
- Firestore 실시간 리스너 기반 동기화
- 서버 TTS 음성 합성 (브라우저 Web Speech API만 사용)
- 오프라인 기록의 서버 자동 동기화 (오프라인은 로컬 저장, 온라인 복귀 후 새 기록으로 저장)

## 9. 실행 결과 (2026-12-02)

### Firestore 컬렉션 분리

- `functions/src/firestoreStore.ts` + `functions/src/firestoreDiff.ts` 구현
- `students`, `teachers`, `tokens`, `designSessions`, `templates`, `assignments`, `auditLogs`, `aiUsage`, `config/studio` 생성 확인
- 기존 `system/studio` 1개 문서는 최초 읽기 폴백으로 마이그레이션한 뒤 삭제
- `maxInstances` 1 → 10
- 2초 캐시와 문서 단위 diff로 바뀐 문서만 저장
- 배포 후 실제 확인:
  - `students` 2, `tokens` 2, `designSessions` 1, `auditLogs` 6, `aiUsage` 1, `teachers` 1, `config` 1
  - 학생 세션 1건이 `designSessions` 문서로 저장됨
  - 교사 계정 1명이 `teachers` 문서로 저장됨
- 배포 중 발견해 고친 문제:
  1. `previous`와 작업 본문이 같은 객체를 공유해 diff가 0으로 나오던 문제 → deep clone
  2. legacy 폴백 시 config/교사 문서가 빠지던 문제 → 첫 저장은 전체 마이그레이션
  3. `undefined` 필드 저장 실패 → 문서별 JSON 정리

### 30명 리허설

- 결과 문서: `docs/PILOT_REHEARSAL_RESULTS.md`
- 30명 입장·30세션 생성·저장: 통과
- 학생별 내 세션만 조회: 통과
- 다른 학생 세션 저장: 403
- 교사 명단 30명, 세션 30개, 보고서 완성률 20%
- 오류 0건
- AI 표본 6명: 호출 12회, 입력 18,199 / 출력 5,701 토큰, 목록 비용 $0.005699
- 설계 검토 p95 5.9초, 분석 p95 9.1초

### PWA·TTS

- `vite-plugin-pwa`로 `manifest.webmanifest`, `sw.js`, `registerSW.js` 생성
- precache 15개(약 992KB), `/api/**` NetworkOnly
- Service Worker 활성화·controller·캐시 생성 확인
- `Page.getInstallabilityErrors` 결과 없음(설치 가능)
- API 차단 후 앱 껍데기가 열리고 **로컬 모드**로 전환되는 것 확인
- 오프라인 로컬 입장 후 학생 화면 진입 확인
- TTS: `ko-KR`, rate 0.95, 읽기/일시정지/이어 읽기/그만, 화면 이동 시 정지
- 브리핑·검토·분석·보고서에 읽어 주기 버튼 추가
- 스파이 테스트로 `speechSynthesis.speak` 호출, `aria-pressed`, 중지 버튼 표시 확인

### 남은 것

- 실제 5~6학년 30명 수업 (사람 필요)
- Firestore 실시간 리스너 기반 동기화
- 오프라인 기록의 서버 자동 동기화
