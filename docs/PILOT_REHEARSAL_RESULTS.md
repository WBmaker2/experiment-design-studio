# 30명 파일럿 기술 리허설 결과

> 2026-12-20: 이 문서는 교사 BYOK Gemini 전환 전 OpenCode DeepSeek 키로 측정한 기록입니다. 현재 AI는 교사가 연결한 Gemini 3.5 Flash Lite 키로 동작합니다.


- 실행 시각: 2026-12-01T22:16:54.845Z
- 대상: http://localhost:5173
- 학생: 30명 (5학년 2반)
- 전체 흐름 표본: 6명
- AI 모드: live
- 판정: **통과**

## 확인 결과

- 30명 입장: 통과
- 30개 세션 생성·저장: 통과
- 학생별 내 세션만 조회: 통과
- 다른 학생 세션 저장 차단: 403 통과
- 교사 화면 세션 수: 30개
- 교사 명단: 30명
- 파일럿 지표 학생/세션: 30명 / 30개
- 보고서 완성률: 20%
- 감사 로그: 85건
- 오류: 0건

## 지연

| API | 호출 수 | p50 | p95 | 최대 |
|---|---|---|---|---|
| /joinClass | 30 | 4ms | 8ms | 8ms |
| /design/start | 30 | 6ms | 11ms | 12ms |
| /design/save | 31 | 5ms | 6ms | 7ms |
| /design/submit | 6 | 10ms | 14ms | 14ms |
| /design/review | 6 | 4,064ms | 5,942ms | 5,942ms |
| /simulation/run | 6 | 5ms | 9ms | 9ms |
| /analysis/review | 6 | 7,117ms | 9,121ms | 9,121ms |
| /report/generate | 6 | 6ms | 7ms | 7ms |
| /teacher/roster | 1 | 1ms | 1ms | 1ms |

## AI 사용량

- 호출: 12회
- 입력 토큰: 18,199
- 출력 토큰: 5,701
- 목록 비용: $0.005699
- Go allowance: $0.003419

## 해석

- 이 결과는 **기술 리허설**입니다. 실제 5~6학년 학생 30명 수업은 아닙니다.
- 로컬 Vite API(JSON 저장소)에서 서버 로직·동시 입장·세션 소유권·교사 지표를 검증했습니다.
- 배포 환경의 Firestore 컬렉션 분리는 별도로 Firebase 배포 후 확인합니다.
- AI 표본은 실제 OpenCode 키를 사용했습니다. 호출 수와 비용은 위 표와 같습니다.

> 자동 생성 문서입니다. `node scripts/pilot-30.mjs`로 다시 실행할 수 있어요.
