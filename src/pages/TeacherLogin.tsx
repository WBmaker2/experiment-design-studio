import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { PublicHeader } from '../components/ui/Shell';
import { AppFooter } from '../components/ui/Footer';
import { usePageTitle } from '../components/usePageTitle';
import { useStudio } from '../context/StudioContext';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/Icon';
import { Lumi } from '../components/Lumi';

export default function TeacherLogin() {
  usePageTitle('교사 로그인');
  const { teacher, isMaster, authMode, loginTeacher, loginTeacherWithGoogle, notify } = useStudio();
  const navigate = useNavigate();
  const location = useLocation();
  const [teacherCode, setTeacherCode] = useState(import.meta.env.DEV ? 'LUMI-TEACHER' : '');
  const [busy, setBusy] = useState(false);
  const from = (location.state as { from?: string } | null)?.from;
  const nextPath = from && from.startsWith('/teacher') ? from : '/teacher';
  const googleMode = authMode === 'google';

  if (teacher) return <Navigate to={isMaster ? '/admin' : nextPath} replace />;

  async function handleGoogleLogin() {
    setBusy(true);
    try {
      const result = await loginTeacherWithGoogle();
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

  async function handleCodeLogin() {
    setBusy(true);
    try {
      const result = await loginTeacher(teacherCode);
      if (!result.ok) {
        notify(result.message, 'caution');
        return;
      }
      notify('교사 모드로 들어왔어요. 학급을 확인해 보세요.');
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
                {googleMode
                  ? '학교에서 등록한 Google 계정으로 로그인하면 학급을 열 수 있어요.'
                  : '승인된 교사만 학급을 만들 수 있어요. 체험 버전에서는 로컬 교사 세션으로 바로 둘러볼 수 있습니다.'}
              </p>
              <div className="demo-login-note">
                <Icon name="info" size={17} />
                <p>
                  {googleMode ? (
                    <>
                      <strong>Google 로그인 + 교사 Allowlist</strong>로 보호되고
                      있어요. 허용 목록에 없는 계정은 교사 화면에 들어갈 수
                      없습니다.
                    </>
                  ) : (
                    <>
                      지금은 이 브라우저에만 교사 세션이 저장됩니다. 배포
                      환경에서는 <strong>Google 로그인 + 교사 Allowlist</strong>를
                      사용해요.
                    </>
                  )}
                </p>
              </div>
              {googleMode ? (
                <>
                  <Button
                    size="lg"
                    block
                    pulse
                    icon="user"
                    disabled={busy}
                    onClick={handleGoogleLogin}
                  >
                    {busy ? 'Google 로그인 확인 중…' : 'Google 계정으로 로그인'}
                  </Button>
                  <p className="login-card__help">
                    학교 관리자가 교사 Allowlist에 등록한 이메일만 들어갈 수
                    있어요. 로그인이 안 되면 본인 Google 이메일을 학교 관리자에게
                    알려 주세요.
                  </p>
                </>
              ) : (
                <>
                  <div className="field">
                    <label className="field__label" htmlFor="teacher-code">
                      교사 확인 코드
                    </label>
                    <input
                      id="teacher-code"
                      className="input input--code"
                      type="password"
                      value={teacherCode}
                      onChange={(event) => setTeacherCode(event.target.value)}
                      placeholder="교사 안내에서 확인한 코드"
                      autoComplete="current-password"
                    />
                    <p className="field__hint">
                      {import.meta.env.DEV
                        ? '체험용 코드는 LUMI-TEACHER예요. 실제 파일럿에서는 STUDIO_TEACHER_CODE를 꼭 바꿔 주세요.'
                        : '교사 확인 코드는 학교 관리자 또는 배포 담당자에게 받아 주세요.'}
                    </p>
                  </div>
                  <Button
                    size="lg"
                    block
                    pulse
                    icon="user"
                    disabled={busy}
                    onClick={handleCodeLogin}
                  >
                    교사 계정으로 입장
                  </Button>
                  <p className="login-card__help">
                    체험용 교사 계정은 비밀번호 없이 열려요. 실제 학생 데이터는
                    들어 있지 않습니다.
                  </p>
                </>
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
