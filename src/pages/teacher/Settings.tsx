import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TeacherHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { UpdateLogButton } from '../../components/ui/UpdateLogButton';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import { Button, buttonClass } from '../../components/ui/Button';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/ui/Badges';
import { Dialog } from '../../components/ui/Dialog';
import { Notice } from '../../components/ui/Feedback';
import { formatDate, formatDateTime } from '../../lib/utils';
import { currentFirebaseUser } from '../../lib/firebase';
import {
  api,
  ApiError,
  type RosterEntry,
  type TeacherAiKeyResponse,
  type UsageInfo,
} from '../../lib/api';
import type { SessionStatus } from '../../types';

type KeyCheckState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'ok'; latencyMs: number }
  | { status: 'error'; message: string };

function formatLatency(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}초` : `${ms}ms`;
}

export default function TeacherSettings() {
  usePageTitle('교사 설정');
  const {
    classrooms,
    sessions,
    fontScale,
    setFontScale,
    notify,
    resetAll,
    teacher,
    logoutTeacher,
    mode,
    authMode,
    appCheckEnabled,
    aiStatus,
    auditLogs,
    retentionDays,
    updateRetention,
    refresh,
  } = useStudio();
  const navigate = useNavigate();
  const [resetOpen, setResetOpen] = useState(false);
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [retentionValue, setRetentionValue] = useState(retentionDays);
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const [serverRoster, setServerRoster] = useState<RosterEntry[] | null>(null);
  const [aiKeyInfo, setAiKeyInfo] = useState<TeacherAiKeyResponse | null>(null);
  const [aiKeyInput, setAiKeyInput] = useState('');
  const [aiKeyClassrooms, setAiKeyClassrooms] = useState<string[]>([]);
  const [aiKeyShow, setAiKeyShow] = useState(false);
  const [aiKeyBusy, setAiKeyBusy] = useState(false);
  const [aiKeyRemoveOpen, setAiKeyRemoveOpen] = useState(false);
  const [keyCheck, setKeyCheck] = useState<KeyCheckState>({ status: 'idle' });
  const keyCheckSeq = useRef(0);
  const googleEmail = authMode === 'google' ? currentFirebaseUser()?.email : null;

  const reviewCount = sessions.reduce((sum, session) => sum + session.reviews.length, 0);
  const feedbackCount = sessions.filter((session) => session.analysis?.feedback).length;

  useEffect(() => {
    setRetentionValue(retentionDays);
  }, [retentionDays]);

  useEffect(() => {
    if (mode !== 'server') return;
    let active = true;
    api
      .usage()
      .then((info) => {
        if (active) setUsage(info);
      })
      .catch(() => {
        // Usage is supplementary; the settings page still works without it.
      });
    return () => {
      active = false;
    };
  }, [mode]);

  useEffect(() => {
    if (mode !== 'server') return;
    let active = true;
    api
      .roster()
      .then((data) => {
        if (active) setServerRoster(data.roster);
      })
      .catch(() => {
        // The derived roster remains available if the endpoint is unavailable.
      });
    return () => {
      active = false;
    };
  }, [mode, sessions.length]);

  const loadAiKey = useCallback(async () => {
    if (mode !== 'server') return;
    try {
      const info = await api.teacherAiKey();
      setAiKeyInfo(info);
      setAiKeyClassrooms(info.key.classrooms);
    } catch {
      // The AI key card is supplementary; keep the page usable without it.
    }
  }, [mode]);

  useEffect(() => {
    if (mode === 'server' && teacher) void loadAiKey();
  }, [loadAiKey, mode, teacher]);

  const aiKeyConnected = Boolean(aiKeyInfo?.key.connected);
  const aiKeyLast4 = aiKeyInfo?.key.last4 ?? aiStatus.keyLast4;
  const aiCallsToday = aiKeyInfo
    ? Object.values(aiKeyInfo.usageByClassroom).reduce((sum, value) => sum + value, 0)
    : usage?.calls ?? 0;
  const aiDailyLimit = aiKeyInfo?.dailyLimit ?? usage?.limit ?? 30;

  function toggleAiClassroom(classroomId: string) {
    setAiKeyClassrooms((previous) =>
      previous.includes(classroomId)
        ? previous.filter((id) => id !== classroomId)
        : [...previous, classroomId],
    );
  }

  function updateAiKeyInput(value: string) {
    setAiKeyInput(value);
    // A result for the previous key must not show next to the new one.
    keyCheckSeq.current += 1;
    setKeyCheck({ status: 'idle' });
  }

  async function handleCheckAiKey() {
    const seq = keyCheckSeq.current + 1;
    keyCheckSeq.current = seq;
    setKeyCheck({ status: 'checking' });
    try {
      const result = await api.checkGeminiKey(aiKeyInput.trim());
      if (seq !== keyCheckSeq.current) return;
      setKeyCheck({ status: 'ok', latencyMs: result.latencyMs });
    } catch (error) {
      if (seq !== keyCheckSeq.current) return;
      setKeyCheck({
        status: 'error',
        message:
          error instanceof ApiError
            ? error.message
            : 'Gemini API 연결을 확인하지 못했어요. 네트워크를 확인해 주세요.',
      });
    }
  }

  async function handleConnectAiKey() {
    if (!aiKeyInput.trim()) {
      notify('Gemini API 키를 입력해 주세요.', 'caution');
      return;
    }
    if (!aiKeyClassrooms.length) {
      notify('이 키를 사용할 학급을 하나 이상 골라 주세요.', 'caution');
      return;
    }
    setAiKeyBusy(true);
    try {
      const info = await api.connectTeacherAiKey(aiKeyInput.trim(), aiKeyClassrooms);
      setAiKeyInfo(info);
      updateAiKeyInput('');
      setAiKeyShow(false);
      await refresh();
      notify('Gemini API 키를 연결했어요.');
    } catch (error) {
      notify(
        error instanceof ApiError ? error.message : 'Gemini API 키를 연결하지 못했어요.',
        'caution',
      );
    } finally {
      setAiKeyBusy(false);
    }
  }

  async function handleDisconnectAiKey() {
    setAiKeyBusy(true);
    try {
      await api.disconnectTeacherAiKey();
      setAiKeyRemoveOpen(false);
      await loadAiKey();
      await refresh();
      notify('Gemini API 키 연결을 해제했어요.');
    } catch (error) {
      notify(
        error instanceof ApiError ? error.message : 'Gemini API 키 연결을 해제하지 못했어요.',
        'caution',
      );
    } finally {
      setAiKeyBusy(false);
    }
  }

  const roster = useMemo(() => {
    if (mode === 'server' && serverRoster) {
      return serverRoster.map((student) => ({
        uid: student.uid,
        label: student.name,
        classroomId: student.classroomId,
        count: student.sessionCount,
        latestStatus: student.latestStatus,
        latestUpdatedAt: student.latestUpdatedAt,
      }));
    }
    const map = new Map<
      string,
      {
        uid: string;
        label: string;
        classroomId: string;
        count: number;
        latestStatus: SessionStatus | null;
        latestUpdatedAt: string | null;
      }
    >();
    for (const session of sessions) {
      const existing = map.get(session.studentUid);
      if (!existing) {
        map.set(session.studentUid, {
          uid: session.studentUid,
          label: session.studentLabel,
          classroomId: session.classroomId,
          count: 1,
          latestStatus: session.status,
          latestUpdatedAt: session.updatedAt,
        });
      } else {
        existing.count += 1;
        if (existing.latestUpdatedAt === null || session.updatedAt > existing.latestUpdatedAt) {
          existing.latestUpdatedAt = session.updatedAt;
          existing.latestStatus = session.status;
        }
      }
    }
    return [...map.values()].sort((a, b) =>
      (b.latestUpdatedAt ?? '').localeCompare(a.latestUpdatedAt ?? ''),
    );
  }, [mode, serverRoster, sessions]);

  async function saveRetention() {
    const deleted = await updateRetention(retentionValue, false);
    if (deleted || retentionValue) {
      notify(`보존 기간을 ${retentionValue}일로 저장했어요.`);
    }
  }

  async function cleanupNow() {
    const deleted = await updateRetention(retentionValue, true);
    setCleanupOpen(false);
    notify(
      deleted
        ? `${deleted}개의 오래된 실험 기록을 정리했어요.`
        : '정리할 오래된 기록이 없었어요.',
    );
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      notify(`${code} 학급 코드를 복사했어요.`);
    } catch {
      notify(`학급 코드는 ${code}예요. 직접 복사해 주세요.`, 'info');
    }
  }

  return (
    <div className="page page--teacher">
      <TeacherHeader />
      <main id="main" tabIndex={-1} className="container teacher-main">
        <header className="teacher-head">
          <div>
            <span className="eyebrow">설정</span>
            <h1>학급과 화면을 관리하세요.</h1>
            <p>
              {mode === 'server'
                ? '스튜디오 서버에 연결되어 있어요. 학급 코드, 세션, 학생 기록이 서버에 저장되고 교사 승인·감사 로그가 함께 남습니다.'
                : '이 체험 버전은 설치 없이 브라우저에서 바로 동작해요. 학급 코드, 교사 세션, 학생 기록은 이 브라우저에 저장됩니다.'}
            </p>
          </div>
          <div className="teacher-head__actions">
            <Link to="/teacher" className={buttonClass({ variant: 'quiet', size: 'md' })}>
              대시보드로
            </Link>
          </div>
        </header>

        <div className="settings-grid">
          <section className="panel settings-card" aria-labelledby="teacher-profile-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">교사 계정</span>
                <h2 id="teacher-profile-title">
                  {mode === 'server' && authMode === 'google' ? '교사 세션' : '체험용 교사 세션'}
                </h2>
              </div>
              <span className="settings-badge">
                <Icon name="graduation" size={14} /> 교사 모드
              </span>
            </div>
            <div className="settings-profile">
              <span className="avatar avatar--lg" aria-hidden="true">
                선
              </span>
              <div>
                <strong>{authMode === 'google' ? 'Google 교사 계정' : '체험 교사'}</strong>
                <span>
                  {googleEmail ??
                    `실험설계 스튜디오 · ${mode === 'server' ? '서버 연결 계정' : '로컬 계정'}`}
                </span>
              </div>
              <span className={`settings-profile__state ${teacher ? 'is-active' : ''}`}>
                {teacher ? '로그인됨' : '로그아웃'}
              </span>
            </div>
            <p className="field__hint">
              {mode === 'server'
                ? authMode === 'google'
                  ? `관리자가 등록한 Google 계정으로 확인된 교사 세션이에요.${appCheckEnabled ? ' App Check도 켜져 있어요.' : ''}`
                  : '로컬 개발 서버에서는 개발용 체험 세션으로 확인해요.'
                : '로컬 체험 모드에서는 이 브라우저에만 교사 세션이 유지돼요.'}
            </p>
            <Button
              variant="quiet"
              size="sm"
              icon="arrow-left"
              onClick={async () => {
                await logoutTeacher();
                navigate('/');
              }}
            >
              교사 모드 나가기
            </Button>
          </section>

          <section className="panel settings-card" aria-labelledby="classes-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">학급</span>
                <h2 id="classes-title">학급 코드</h2>
              </div>
              <span className="settings-badge">{classrooms.length}개 학급</span>
            </div>
            <ul className="class-code-list">
              {classrooms.map((classroom) => (
                <li key={classroom.id}>
                  <div>
                    <strong>{classroom.name}</strong>
                    <span className="mono">{classroom.id}</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn--quiet btn--sm"
                    onClick={() => copyCode(classroom.id)}
                  >
                    <Icon name="copy" size={15} /> 복사
                  </button>
                </li>
              ))}
            </ul>
            <p className="field__hint">
              학생은 학급 코드와 별명만으로 입장해요. 실명·이메일은 받지 않아요.
            </p>
          </section>

          <section className="panel settings-card" aria-labelledby="roster-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">학급 명단</span>
                <h2 id="roster-title">참여 학생</h2>
              </div>
              <span className="settings-badge">{roster.length}명</span>
            </div>
            {roster.length ? (
              <ul className="roster-list">
                {roster.slice(0, 8).map((student) => {
                  const classroom = classrooms.find((item) => item.id === student.classroomId);
                  return (
                    <li key={student.uid}>
                      <span className="avatar avatar--sm" aria-hidden="true">
                        {student.label.slice(0, 1)}
                      </span>
                      <span className="roster-list__identity">
                        <strong>{student.label}</strong>
                        <small>
                          {classroom?.name ?? student.classroomId} · 실험 {student.count}개
                        </small>
                      </span>
                      {student.latestStatus ? (
                        <StatusBadge status={student.latestStatus} />
                      ) : (
                        <span className="settings-badge">입장함</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="panel__empty">
                아직 참여한 학생이 없어요. 학생이 학급 코드로 입장하면 명단에
                표시됩니다.
              </p>
            )}
            <p className="field__hint">
              학생은 별명으로 표시되고, 이메일·전화번호는 수집하지 않아요.
            </p>
          </section>

          <section className="panel settings-card" aria-labelledby="display-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">화면</span>
                <h2 id="display-title">글자 크기</h2>
              </div>
            </div>
            <p className="field__hint">
              학생과 교사 화면의 글자 크기를 함께 조절해요. 200% 브라우저
              확대에서도 레이아웃이 유지됩니다.
            </p>
            <div className="font-scale-options">
              {[
                { value: 100 as const, label: '기본', preview: '17px' },
                { value: 115 as const, label: '크게', preview: '19.5px' },
                { value: 130 as const, label: '아주 크게', preview: '22.1px' },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`font-scale-option ${fontScale === option.value ? 'is-selected' : ''}`}
                  aria-pressed={fontScale === option.value}
                  onClick={() => setFontScale(option.value)}
                >
                  <span className="font-scale-option__sample" aria-hidden="true">
                    가
                  </span>
                  <span>
                    <strong>{option.label}</strong>
                    <small>{option.preview}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="panel settings-card" aria-labelledby="ai-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">AI 멘토 · 교사 BYOK</span>
                <h2 id="ai-title">Gemini 3.5 Flash Lite</h2>
              </div>
              <span className={`settings-badge ${aiStatus.mode === 'local' ? 'settings-badge--local' : ''}`}>
                <Icon
                  name={aiStatus.mode === 'local' ? 'lock' : aiStatus.mode === 'mock' ? 'refresh' : 'speaker'}
                  size={13}
                />
                {aiStatus.mode === 'live'
                  ? '내 Gemini 키 연결'
                  : aiStatus.mode === 'mock'
                    ? '고정 응답 검증'
                    : '규칙 기반'}
              </span>
            </div>
            <div className="settings-ai-stats">
              <div>
                <span>설계 검토</span>
                <strong className="mono">{reviewCount}</strong>
              </div>
              <div>
                <span>분석 피드백</span>
                <strong className="mono">{feedbackCount}</strong>
              </div>
              <div>
                <span>오늘 학급 AI 호출</span>
                <strong className="mono">
                  {aiCallsToday}/{aiDailyLimit}
                </strong>
              </div>
            </div>
            <p>
              {aiStatus.mode === 'live'
                ? `선생님이 연결한 Gemini API 키${aiKeyLast4 ? `(끝 ${aiKeyLast4})` : ''}로 이 학급 학생들의 루미가 동작해요. 점수와 승인 가능 여부는 규칙이 계산합니다.`
                : aiStatus.mode === 'mock'
                  ? 'AI_MOCK 고정 응답으로 AI 키 연결 흐름을 검증하고 있어요. 점수와 안전 판정은 규칙이 계산합니다.'
                  : 'Gemini API 키를 연결하면 학생의 설계 검토·힌트·분석을 AI가 돕습니다. 연결하기 전에는 규칙 기반 루미로 동작해요.'}
            </p>

            {mode !== 'server' ? (
              <Notice tone="caution" title="서버 모드에서 연결할 수 있어요">
                <p>로컬 체험 모드에서는 Gemini API 키를 연결하지 않습니다.</p>
              </Notice>
            ) : (
              <div className="ai-key-box">
                {aiKeyConnected && (
                  <div className="ai-key-status">
                    <div>
                      <strong>연결됨</strong>
                      <span>
                        Gemini 3.5 Flash Lite · 끝 {aiKeyLast4 ?? '****'} ·{' '}
                        {aiKeyInfo?.key.updatedAt
                          ? formatDateTime(aiKeyInfo.key.updatedAt)
                          : '방금 연결'}
                      </span>
                      <span>
                        사용 학급:{' '}
                        {aiKeyInfo?.key.classrooms
                          .map(
                            (id) =>
                              classrooms.find((classroom) => classroom.id === id)?.name ?? id,
                          )
                          .join(', ') || '없음'}
                      </span>
                    </div>
                    <Button
                      variant="quiet"
                      size="sm"
                      icon="trash"
                      disabled={aiKeyBusy}
                      onClick={() => setAiKeyRemoveOpen(true)}
                    >
                      연결 해제
                    </Button>
                  </div>
                )}

                <div className="ai-key-fields">
                  <div className="field">
                    <label className="field__label" htmlFor="gemini-api-key">
                      Gemini API 키
                    </label>
                    <div className="ai-key-input-row">
                      <input
                        id="gemini-api-key"
                        className="input"
                        type={aiKeyShow ? 'text' : 'password'}
                        value={aiKeyInput}
                        onChange={(event) => updateAiKeyInput(event.target.value)}
                        placeholder="Google AI Studio에서 만든 키"
                        autoComplete="off"
                        spellCheck={false}
                      />
                      <Button
                        variant="quiet"
                        size="sm"
                        onClick={() => setAiKeyShow((previous) => !previous)}
                      >
                        {aiKeyShow ? '숨기기' : '보기'}
                      </Button>
                      <Button
                        variant="quiet"
                        size="sm"
                        icon="check"
                        disabled={aiKeyBusy || keyCheck.status === 'checking' || !aiKeyInput.trim()}
                        onClick={handleCheckAiKey}
                      >
                        {keyCheck.status === 'checking' ? '확인 중…' : '연결 확인'}
                      </Button>
                    </div>
                    {keyCheck.status === 'ok' && (
                      <p className="ai-key-check ai-key-check--ok" role="status">
                        <Icon name="check" size={15} />
                        <span>
                          <strong>연결할 수 있는 키예요.</strong> Gemini 3.5 Flash Lite가 응답했어요 (
                          {formatLatency(keyCheck.latencyMs)}). 학급을 고르고 연결해 주세요.
                        </span>
                      </p>
                    )}
                    {keyCheck.status === 'error' && (
                      <p className="ai-key-check ai-key-check--error" role="alert">
                        <Icon name="alert" size={15} />
                        <span>{keyCheck.message}</span>
                      </p>
                    )}
                    <p className="field__hint">
                      키는 암호화해 저장하고 화면에는 끝 4자리만 표시합니다.
                    </p>
                  </div>

                  <fieldset className="ai-key-classes">
                    <legend>이 키를 사용할 학급</legend>
                    {classrooms.map((classroom) => (
                      <label key={classroom.id} className="ai-key-class">
                        <input
                          type="checkbox"
                          checked={aiKeyClassrooms.includes(classroom.id)}
                          onChange={() => toggleAiClassroom(classroom.id)}
                        />
                        <span>
                          <strong>{classroom.name}</strong>
                          <small>{classroom.id}</small>
                        </span>
                      </label>
                    ))}
                  </fieldset>
                </div>

                <div className="ai-key-actions">
                  <Button
                    icon="lock"
                    disabled={aiKeyBusy}
                    onClick={handleConnectAiKey}
                  >
                    {aiKeyBusy
                      ? '키 확인 중…'
                      : aiKeyConnected
                        ? '키 다시 연결'
                        : 'Gemini 키 연결'}
                  </Button>
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="text-link"
                  >
                    Google AI Studio에서 키 만들기
                    <Icon name="arrow-right" size={14} />
                  </a>
                </div>

                <Notice tone="caution" title="학생 데이터에 사용하기 전에 확인해 주세요">
                  <p>
                    Gemini 무료 등급 키는 입력이 Google 제품 개선에 사용될 수 있어요.
                    학생 글이 전송되므로 유료 등급 키를 권장합니다.
                  </p>
                </Notice>
              </div>
            )}

            <ul className="settings-ai-points">
              <li>
                <Icon name="shield" size={14} /> AI는 실제 실험을 승인하지 않음
              </li>
              <li>
                <Icon name="refresh" size={14} /> 시뮬레이션은 결정론 코드가 계산
              </li>
              <li>
                <Icon name="lock" size={14} /> 점수는 서버 규칙으로 계산
              </li>
            </ul>
          </section>

          <section className="panel settings-card" aria-labelledby="data-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">데이터와 개인정보</span>
                <h2 id="data-title">
                  {mode === 'server' ? '서버 저장소' : '브라우저 저장소'}
                </h2>
              </div>
              <span className="settings-badge">{sessions.length}개 실험</span>
            </div>
            <dl className="settings-data-list">
              <div>
                <dt>저장 위치</dt>
                <dd>{mode === 'server' ? '스튜디오 API 서버' : '이 브라우저의 localStorage'}</dd>
              </div>
              <div>
                <dt>서버 전송</dt>
                <dd>{mode === 'server' ? '세션·설계·보고서 저장' : '없음'}</dd>
              </div>
              <div>
                <dt>보존 기간</dt>
                <dd>{retentionDays}일 · 교사가 정리 가능</dd>
              </div>
              <div>
                <dt>포함 정보</dt>
                <dd>별명, 학급 코드, 설계·분석·보고서</dd>
              </div>
            </dl>
            <p className="field__hint">
              마지막 활동: {sessions[0] ? formatDate(sessions[0].updatedAt) : '아직 없음'}
            </p>
            <div className="retention-control">
              <label htmlFor="retention-days">보존 기간</label>
              <select
                id="retention-days"
                className="select select--compact"
                value={retentionValue}
                onChange={(event) => setRetentionValue(Number(event.target.value))}
              >
                <option value={7}>7일</option>
                <option value={30}>30일</option>
                <option value={60}>60일</option>
                <option value={90}>90일</option>
              </select>
              <Button variant="quiet" size="sm" icon="check" onClick={saveRetention}>
                기간 저장
              </Button>
              <Button variant="quiet" size="sm" icon="trash" onClick={() => setCleanupOpen(true)}>
                지난 기록 정리
              </Button>
            </div>
            <div className="settings-audit">
              <h3>최근 감사 로그</h3>
              {auditLogs.length ? (
                <ul>
                  {auditLogs.slice(0, 8).map((log) => (
                    <li key={log.id}>
                      <span className="settings-audit__dot" aria-hidden="true" />
                      <span>{log.detail}</span>
                      <time dateTime={log.createdAt}>{formatDateTime(log.createdAt)}</time>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="panel__empty">
                  아직 감사 로그가 없어요. 승인·삭제·템플릿 공개 같은 주요 행동이
                  여기에 남습니다.
                </p>
              )}
            </div>
            <Button variant="danger" size="sm" icon="trash" onClick={() => setResetOpen(true)}>
              모든 체험 데이터 지우기
            </Button>
          </section>

          <section className="panel settings-card" aria-labelledby="updates-title">
            <div className="panel__head">
              <div>
                <span className="eyebrow">앱 기록</span>
                <h2 id="updates-title">업데이트 내역</h2>
              </div>
            </div>
            <p>
              앱이 만들어진 날부터 어떤 점이 바뀌었는지 날짜별로 기록해 두었어요.
              랜딩 페이지에서도 같은 기록을 볼 수 있습니다.
            </p>
            <UpdateLogButton size="md" />
            <p className="settings-version mono">v0.1.0 · 실험설계 스튜디오</p>
          </section>
        </div>

        <Dialog
          open={resetOpen}
          onClose={() => setResetOpen(false)}
          title="모든 체험 데이터를 지울까요?"
          description={mode === 'server' ? '서버에 저장된 학생 기록, 템플릿, 교사 세션이 모두 사라져요. 되돌릴 수 없습니다.' : '이 브라우저에 저장된 학생 기록, 템플릿, 교사 세션이 모두 사라져요. 되돌릴 수 없습니다.'}
          footer={
            <>
              <Button variant="quiet" onClick={() => setResetOpen(false)}>
                취소
              </Button>
              <Button
                variant="danger"
                icon="trash"
                onClick={async () => {
                  await resetAll();
                  setResetOpen(false);
                  navigate('/');
                }}
              >
                모두 지우기
              </Button>
            </>
          }
        >
          <div className="reset-warning">
            <Icon name="alert" size={22} />
            <p>
              실제 배포에서는 교사가 학급 데이터를 삭제할 때 감사 로그를 남기고,
              학생 기록 보존 기간을 따로 관리합니다.
            </p>
          </div>
        </Dialog>

        <Dialog
          open={cleanupOpen}
          onClose={() => setCleanupOpen(false)}
          title={`${retentionValue}일이 지난 기록을 정리할까요?`}
          description="보존 기간을 넘긴 실험 기록을 서버와 목록에서 삭제해요. 삭제한 기록은 되돌릴 수 없습니다."
          footer={
            <>
              <Button variant="quiet" onClick={() => setCleanupOpen(false)}>
                취소
              </Button>
              <Button variant="danger" icon="trash" onClick={cleanupNow}>
                지난 기록 정리
              </Button>
            </>
          }
        >
          <div className="reset-warning">
            <Icon name="alert" size={22} />
            <p>
              현재 보존 기간은 {retentionDays}일이에요. 정리 전에 필요한 보고서는
              CSV나 인쇄로 보관해 주세요.
            </p>
          </div>
        </Dialog>

        <Dialog
          open={aiKeyRemoveOpen}
          onClose={() => setAiKeyRemoveOpen(false)}
          title="Gemini API 키 연결을 해제할까요?"
          description="키와 학급 연결이 삭제되고, 해당 학급의 루미는 규칙 기반으로 돌아갑니다."
          footer={
            <>
              <Button variant="quiet" onClick={() => setAiKeyRemoveOpen(false)}>
                취소
              </Button>
              <Button
                variant="danger"
                icon="trash"
                disabled={aiKeyBusy}
                onClick={handleDisconnectAiKey}
              >
                연결 해제
              </Button>
            </>
          }
        >
          <div className="reset-warning">
            <Icon name="alert" size={22} />
            <p>
              저장된 암호화 키가 삭제됩니다. 이미 만들어진 학생 기록과 보고서는
              그대로 남아요.
            </p>
          </div>
        </Dialog>
      </main>
      <AppFooter />
    </div>
  );
}
