import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { PublicHeader } from '../components/ui/Shell';
import { AppFooter } from '../components/ui/Footer';
import { usePageTitle } from '../components/usePageTitle';
import { useStudio } from '../context/StudioContext';
import { Button } from '../components/ui/Button';
import { Notice } from '../components/ui/Feedback';
import { Icon } from '../components/Icon';
import { Lumi } from '../components/Lumi';
import { SharedPcCheckbox } from '../components/teacher/SharedPcCheckbox';
import { isSharedPc, setSharedPc } from '../lib/sharedPc';

export default function TeacherLogin() {
  usePageTitle('교사 로그인');
  const {
    teacher,
    isMaster,
    mode,
    authMode,
    loginTeacherWithGoogle,
    loginDevTeacher,
    notify,
  } = useStudio();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [sharedPc, setSharedPcState] = useState(isSharedPc);
  const from = (location.state as { from?: string } | null)?.from;
  const nextPath = from && from.startsWith('/teacher') ? from : '/teacher';
  const serverReady = mode === 'server';
  const showDevLogin = import.meta.env.DEV && authMode === 'code';

  if (teacher) return <Navigate to={isMaster ? '/admin' : nextPath} replace />;

  async function handleGoogleLogin() {
    if (!serverReady) {
      notify('교사 로그인은 스튜디오 서버에 연결된 상태에서만 할 수 있어요.', 'caution');
      return;
    }
    setSharedPc(sharedPc);
    setBusy(true);
    try {
      const result = await loginTeacherWithGoogle(sharedPc);
      if (!result.ok) {
        notify(result.message, 'caution');
        return;
      }
      notify(result.message);
      navigate(result.isMaster ? '/admin' : nextPath, { replace: true });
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
                관리자가 등록한 Google 계정으로 로그인하면 학급을 열 수 있어요.
              </p>
              <div className="demo-login-note">
                <Icon name="info" size={17} />
                <p>
                  <strong>Google 로그인 + 교사 등록 명단</strong>으로 확인해요.
                  학교 관리자가 미리 등록한 Google 이메일만 들어갈 수 있어요.
                  AI 멘토에 쓸 Gemini API 키는 로그인한 뒤 설정에서 연결해요.
                </p>
              </div>
              {!serverReady && (
                <Notice tone="caution" title="서버에 연결되어 있지 않아요">
                  <p>
                    Google 교사 로그인은 서버 연결이 필요해요. 인터넷 연결을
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
                icon="user"
                disabled={busy || !serverReady}
                onClick={handleGoogleLogin}
              >
                {busy ? 'Google 로그인 확인 중…' : 'Google 계정으로 로그인'}
              </Button>
              <SharedPcCheckbox checked={sharedPc} onChange={setSharedPcState} disabled={busy} />
              <p className="login-card__help">
                로그인이 안 되면 본인 Google 이메일을 학교 관리자에게 알려
                주세요. 등록한 뒤에는 바로 들어올 수 있어요.
              </p>
              <p className="login-card__help">
                학교 관리자이신가요?{' '}
                <Link to="/admin" className="text-link">
                  교사 계정 등록·관리
                </Link>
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
    </div>
  );
}
