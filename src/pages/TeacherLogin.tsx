import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { PublicHeader } from '../components/ui/Shell';
import { AppFooter } from '../components/ui/Footer';
import { usePageTitle } from '../components/usePageTitle';
import { useStudio } from '../context/StudioContext';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import { Notice } from '../components/ui/Feedback';
import { Icon } from '../components/Icon';
import { Lumi } from '../components/Lumi';
import { api, ApiError } from '../lib/api';

const AI_STUDIO_API_KEY_URL = 'https://aistudio.google.com/apikey';

type KeyCheckState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'ok'; model: string; latencyMs: number }
  | { status: 'error'; message: string };

function formatLatency(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}초` : `${ms}ms`;
}

function formatModelName(model: string): string {
  return model === 'gemini-3.5-flash-lite' ? 'Gemini 3.5 Flash Lite' : model;
}

export default function TeacherLogin() {
  usePageTitle('교사 로그인');
  const {
    teacher,
    isMaster,
    mode,
    authMode,
    classrooms,
    loginTeacherWithKey,
    loginDevTeacher,
    notify,
  } = useStudio();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [keyDialogOpen, setKeyDialogOpen] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [selectedClassrooms, setSelectedClassrooms] = useState<string[]>([]);
  const [dialogError, setDialogError] = useState('');
  const [keyCheck, setKeyCheck] = useState<KeyCheckState>({ status: 'idle' });
  const keyInputRef = useRef<HTMLInputElement>(null);
  const keyCheckSeq = useRef(0);
  const from = (location.state as { from?: string } | null)?.from;
  const nextPath = from && from.startsWith('/teacher') ? from : '/teacher';
  const serverReady = mode === 'server';
  const showDevLogin = import.meta.env.DEV && authMode === 'code';
  const keyReady = Boolean(apiKey.trim() && selectedClassrooms.length);
  const checking = keyCheck.status === 'checking';

  useEffect(() => {
    if (!keyDialogOpen) return;
    const timer = window.setTimeout(() => keyInputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [keyDialogOpen]);

  if (teacher) return <Navigate to={isMaster ? '/admin' : nextPath} replace />;

  function openKeyDialog() {
    keyCheckSeq.current += 1;
    setDialogError('');
    setKeyCheck({ status: 'idle' });
    setKeyDialogOpen(true);
  }

  function closeKeyDialog() {
    if (busy) return;
    keyCheckSeq.current += 1;
    setKeyDialogOpen(false);
    setApiKey('');
    setShowKey(false);
    setSelectedClassrooms([]);
    setDialogError('');
    setKeyCheck({ status: 'idle' });
  }

  function updateApiKey(value: string) {
    setApiKey(value);
    setDialogError('');
    keyCheckSeq.current += 1;
    setKeyCheck({ status: 'idle' });
  }

  async function handleCheckKey() {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      setKeyCheck({ status: 'error', message: 'Gemini API 키를 입력해 주세요.' });
      return;
    }
    const seq = keyCheckSeq.current + 1;
    keyCheckSeq.current = seq;
    setKeyCheck({ status: 'checking' });
    setDialogError('');
    try {
      const result = await api.checkGeminiKey(trimmed);
      if (seq !== keyCheckSeq.current) return;
      setKeyCheck({ status: 'ok', model: result.model, latencyMs: result.latencyMs });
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

  function toggleClassroom(classroomId: string) {
    setSelectedClassrooms((previous) =>
      previous.includes(classroomId)
        ? previous.filter((id) => id !== classroomId)
        : [...previous, classroomId],
    );
    setDialogError('');
  }

  async function handleKeyLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = apiKey.trim();
    if (!trimmed) {
      setDialogError('Gemini API 키를 입력해 주세요.');
      return;
    }
    if (!selectedClassrooms.length) {
      setDialogError('이 키를 사용할 학급을 하나 이상 골라 주세요.');
      return;
    }
    setBusy(true);
    setDialogError('');
    try {
      const result = await loginTeacherWithKey(trimmed, selectedClassrooms);
      if (!result.ok) {
        setDialogError(result.message);
        return;
      }
      keyCheckSeq.current += 1;
      setKeyDialogOpen(false);
      setApiKey('');
      setShowKey(false);
      setSelectedClassrooms([]);
      setDialogError('');
      setKeyCheck({ status: 'idle' });
      notify(result.message);
      navigate(nextPath, { replace: true });
    } finally {
      setBusy(false);
    }
  }

  async function handleDevLogin() {
    setBusy(true);
    try {
      const result = await loginDevTeacher();
      if (!result.ok) {
        notify(result.message, 'caution');
        return;
      }
      notify(result.message);
      navigate(nextPath, { replace: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page page--login">
      <PublicHeader minimal />
      <main id="main" tabIndex={-1} className="login-main">
        <div className="container login-layout">
          <section className="login-aside">
            <span className="eyebrow">교사를 위한 실험실</span>
            <h1>
              학생의 설계를 읽고,
              <br />
              실제 실험은 <span className="marker-underline">안전하게</span>.
            </h1>
            <p>
              학급을 열고 학생 설계를 검토하세요. 루미가 정리한 루브릭과 이슈를
              보고, 실제 실험만 교사가 승인하면 됩니다.
            </p>
            <div className="login-lumi-row">
              <Lumi mood="approve" size={140} />
              <div className="login-quote">
                <span>루미</span>
                <p>
                  선생님, 안전 확인이 끝나면 제가 아니라 선생님이 승인해 주세요.
                </p>
              </div>
            </div>
            <ul className="login-feature-list">
              <li>
                <Icon name="users" size={18} />
                <div>
                  <strong>학급 코드로 초대</strong>
                  <span>학생은 익명 별명으로 입장해요.</span>
                </div>
              </li>
              <li>
                <Icon name="notebook" size={18} />
                <div>
                  <strong>설계·분석 한눈에</strong>
                  <span>루브릭, 이슈, 학생 글을 함께 봐요.</span>
                </div>
              </li>
              <li>
                <Icon name="shield" size={18} />
                <div>
                  <strong>실제 실험 승인</strong>
                  <span>AI 대신 교사가 최종 확인해요.</span>
                </div>
              </li>
            </ul>
          </section>

          <div className="login-card-wrap">
            <section className="login-card" aria-labelledby="login-title">
              <span className="login-card__tape" aria-hidden="true" />
              <div className="login-card__head">
                <span className="login-card__badge">
                  <Icon name="graduation" size={15} /> 교사용
                </span>
                <span className="mono login-card__step">STEP 0</span>
              </div>
              <h2 id="login-title">선생님, 어서 오세요.</h2>
              <p className="login-card__lead">
                선생님의 Gemini API 키를 연결하면 학급 학생의 AI 멘토가 켜지고
                교사 화면을 열 수 있어요.
              </p>
              <div className="demo-login-note">
                <Icon name="info" size={17} />
                <p>
                  <strong>제미나이 API 키로 시작해요.</strong> 키는 선택한 학급의
                  AI 멘토 호출에 쓰이고 학생에게는 보이지 않아요. 점수와 승인
                  여부는 서버 규칙이 계산합니다.
                </p>
              </div>
              {!serverReady && (
                <Notice tone="caution" title="서버에 연결되어 있지 않아요">
                  <p>
                    제미나이 API 키 연결은 서버 연결이 필요해요. 인터넷 연결을
                    확인한 뒤 다시 시도해 주세요.
                  </p>
                  <Button
                    variant="quiet"
                    size="sm"
                    onClick={() => window.location.reload()}
                  >
                    다시 확인
                  </Button>
                </Notice>
              )}
              <Button
                size="lg"
                block
                pulse={serverReady}
                icon="lock"
                iconRight="arrow-right"
                disabled={busy || !serverReady}
                onClick={openKeyDialog}
              >
                제미나이 API key 입력
              </Button>
              <p className="login-card__help">
                키가 없다면 팝업 안의 <strong>AI Studio API 키 발급 페이지</strong>
                에서 만들 수 있어요. Gemini 무료 등급 키는 입력이 Google 제품
                개선에 사용될 수 있어 학생 데이터에는 유료 등급 키를 권장합니다.
              </p>
              {showDevLogin && (
                <p className="login-card__footnote login-card__footnote--dev">
                  <Icon name="info" size={14} /> 로컬 개발 서버:
                  <button
                    type="button"
                    className="text-link"
                    disabled={busy}
                    onClick={handleDevLogin}
                  >
                    개발용 체험 교사로 입장
                  </button>
                </p>
              )}
              <div className="login-card__divider">
                <span>학생이신가요?</span>
              </div>
              <Link to="/join" className="btn btn--quiet btn--block">
                학급 코드로 학생 입장
                <Icon name="arrow-right" size={17} />
              </Link>
              <p className="login-card__footnote">
                <Icon name="lock" size={14} /> 교사 승인 전에는 실제 실험을
                실행할 수 없어요.
              </p>
            </section>
            <Link to="/" className="back-link">
              <Icon name="arrow-left" size={16} /> 스튜디오 소개로 돌아가기
            </Link>
          </div>
        </div>
      </main>
      <AppFooter />

      <Dialog
        open={keyDialogOpen}
        onClose={closeKeyDialog}
        className="dialog--key-login"
        title="제미나이 API 키를 입력해 주세요"
        description="키를 확인한 뒤 선택한 학급의 AI 멘토를 켜고 교사 화면을 열어요."
        footer={
          <>
            <Button variant="quiet" onClick={closeKeyDialog} disabled={busy}>
              취소
            </Button>
            <Button
              type="submit"
              form="gemini-key-login-form"
              icon="lock"
              pulse={keyReady && !busy && !checking}
              disabled={busy || checking || !keyReady}
            >
              {busy ? '키 확인 중…' : '키 연결하고 시작하기'}
            </Button>
          </>
        }
      >
        <form
          id="gemini-key-login-form"
          className="key-login-form"
          onSubmit={handleKeyLogin}
          noValidate
        >
          <div className="key-login-guide">
            <div className="key-login-guide__head">
              <span className="key-login-guide__icon" aria-hidden="true">
                <Icon name="info" size={18} />
              </span>
              <div>
                <strong>AI Studio에서 API 키를 먼저 만들어 주세요</strong>
                <p>아래 버튼을 누르면 API 키 발급 페이지가 새 창에서 열려요.</p>
              </div>
            </div>
            <a
              href={AI_STUDIO_API_KEY_URL}
              target="_blank"
              rel="noreferrer"
              className="btn btn--accent btn--md key-login-guide__link"
            >
              <Icon name="arrow-right" size={17} />
              <span>AI Studio API 키 발급 페이지로 이동</span>
            </a>
            <ol className="key-login-steps">
              <li>Google 계정으로 로그인해요.</li>
              <li>
                <strong>API 키 만들기</strong>를 눌러 새 키를 만들고 복사해요.
              </li>
              <li>복사한 키를 아래 입력란에 붙여넣어요.</li>
            </ol>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="login-gemini-key">
              Gemini API 키
            </label>
            <div className="ai-key-input-row">
              <input
                ref={keyInputRef}
                id="login-gemini-key"
                className="input"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(event) => updateApiKey(event.target.value)}
                placeholder="AIza로 시작하는 Gemini API 키"
                autoComplete="off"
                spellCheck={false}
              />
              <Button
                variant="quiet"
                size="sm"
                onClick={() => setShowKey((previous) => !previous)}
              >
                {showKey ? '숨기기' : '보기'}
              </Button>
              <Button
                variant="quiet"
                size="sm"
                icon="check"
                disabled={busy || checking || !apiKey.trim()}
                onClick={handleCheckKey}
              >
                {checking ? '확인 중…' : '연결 확인'}
              </Button>
            </div>
            {keyCheck.status === 'checking' && (
              <p
                className="key-login-check key-login-check--checking"
                role="status"
                aria-live="polite"
              >
                <Icon name="refresh" size={15} />
                <span>키가 Gemini API에 연결되는지 확인하고 있어요…</span>
              </p>
            )}
            {keyCheck.status === 'ok' && (
              <p
                className="key-login-check key-login-check--ok"
                role="status"
                aria-live="polite"
              >
                <Icon name="check" size={15} />
                <span>
                  <strong>연결되었어요.</strong> {formatModelName(keyCheck.model)}에서 정상
                  응답을 받았어요 ({formatLatency(keyCheck.latencyMs)}).
                </span>
              </p>
            )}
            {keyCheck.status === 'error' && (
              <p className="key-login-check key-login-check--error" role="alert">
                <Icon name="alert" size={15} />
                <span>{keyCheck.message}</span>
              </p>
            )}
            <p className="field__hint">
              키를 입력한 뒤 <strong>연결 확인</strong>으로 응답을 먼저 확인할 수 있어요. 키는
              암호화해 저장하고 화면에는 끝 4자리만 표시합니다.
            </p>
          </div>

          <fieldset className="ai-key-classes">
            <legend>이 키를 사용할 학급</legend>
            {classrooms.map((classroom) => (
              <label key={classroom.id} className="ai-key-class">
                <input
                  type="checkbox"
                  checked={selectedClassrooms.includes(classroom.id)}
                  onChange={() => toggleClassroom(classroom.id)}
                />
                <span>
                  <strong>{classroom.name}</strong>
                  <small>{classroom.id}</small>
                </span>
              </label>
            ))}
          </fieldset>

          {dialogError && (
            <p className="key-login-error" role="alert">
              <Icon name="alert" size={16} /> {dialogError}
            </p>
          )}

          <Notice tone="caution" title="학생 데이터에 사용하기 전에 확인해 주세요">
            <p>
              Gemini 무료 등급 키는 입력이 Google 제품 개선에 사용될 수 있어요.
              학생 글이 전송되므로 유료 등급 키를 권장합니다.
            </p>
          </Notice>
        </form>
      </Dialog>
    </div>
  );
}
