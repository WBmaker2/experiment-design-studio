import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PublicHeader } from '../components/ui/Shell';
import { AppFooter } from '../components/ui/Footer';
import { usePageTitle } from '../components/usePageTitle';
import { useStudio } from '../context/StudioContext';
import { CLASSROOMS } from '../data/studio';
import { Button, buttonClass } from '../components/ui/Button';
import { Icon } from '../components/Icon';
import { Lumi } from '../components/Lumi';

export default function Join() {
  usePageTitle('학급 코드로 입장');
  const { student, joinClass, leaveClass, notify, mode } = useStudio();
  const navigate = useNavigate();
  const location = useLocation();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(!student);

  const from = (location.state as { from?: string } | null)?.from;
  const nextPath = from && from.startsWith('/student') ? from : '/student';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!code.trim()) {
      setError('학급 코드를 입력해 주세요.');
      return;
    }
    if (!name.trim()) {
      setError('별명을 입력해 주세요.');
      return;
    }
    const result = await joinClass(code, name);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    notify(result.message);
    navigate(nextPath, { replace: true });
  }

  return (
    <div className="page page--join">
      <PublicHeader />
      <main id="main" tabIndex={-1} className="join-main">
        <div className="container join-layout">
          <aside className="join-aside">
            <span className="eyebrow eyebrow--tape">연구소 입장</span>
            <h1>
              오늘부터 나는
              <br />
              <span className="marker-underline">실험 연구원</span>.
            </h1>
            <p>
              학급 코드와 별명만 있으면 시작할 수 있어요. 이름, 이메일, 전화번호는
              받지 않습니다.
            </p>
            <div className="join-lumi">
              <Lumi mood="curious" size={170} />
              <div className="join-lumi__bubble">
                <strong>루미</strong>
                <p>오늘은 어떤 실험을 설계해 볼까요?</p>
              </div>
            </div>
            <ul className="join-steps">
              <li>
                <span className="join-steps__num mono">01</span>
                학급 코드로 입장
              </li>
              <li>
                <span className="join-steps__num mono">02</span>
                실험 템플릿 선택
              </li>
              <li>
                <span className="join-steps__num mono">03</span>
                6단계 설계 노트 시작
              </li>
            </ul>
            <div className="join-demo">
              <span className="join-demo__label">
                <Icon name="info" size={15} /> 체험용 학급 코드
              </span>
              <div className="join-demo__chips">
                {CLASSROOMS.map((classroom) => (
                  <button
                    key={classroom.id}
                    type="button"
                    className="chip chip--code"
                    onClick={() => {
                      setCode(classroom.id);
                      setShowForm(true);
                      setError('');
                    }}
                  >
                    {classroom.id}
                    <small>{classroom.name}</small>
                  </button>
                ))}
              </div>
            </div>
          </aside>

          <div className="join-card-wrap">
            {student && !showForm ? (
              <section className="join-card join-card--welcome" aria-labelledby="welcome-title">
                <span className="join-card__tape" aria-hidden="true" />
                <span className="join-card__eyebrow">이미 입장했어요</span>
                <h2 id="welcome-title">{student.name} 연구원님, 반가워요.</h2>
                <div className="join-profile">
                  <span className="avatar avatar--lg" aria-hidden="true">
                    {student.name.slice(0, 1)}
                  </span>
                  <div>
                    <strong>{student.name}</strong>
                    <span>{student.classroomName}</span>
                  </div>
                  <span className="join-profile__badge">연구원</span>
                </div>
                <Button size="lg" block pulse icon="arrow-right" onClick={() => navigate('/student')}>
                  이어서 실험하기
                </Button>
                <Button
                  variant="quiet"
                  size="sm"
                  onClick={() => {
                    leaveClass();
                    setName('');
                    setShowForm(true);
                  }}
                >
                  다른 별명으로 입장
                </Button>
                <p className="join-card__note">
                  이전 별명으로 만든 실험 노트는 지난 실험 기록에 그대로 남아요.
                </p>
              </section>
            ) : (
              <section className="join-card" aria-labelledby="join-title">
                <span className="join-card__tape" aria-hidden="true" />
                <div className="join-card__head">
                  <span className="join-card__eyebrow">학급 코드 입장</span>
                  <span className="join-card__seal" aria-hidden="true">
                    <Icon name="beaker" size={22} />
                  </span>
                </div>
                <h2 id="join-title">연구소 문을 열어 볼까요?</h2>
                <p className="join-card__lead">
                  선생님이 알려 준 학급 코드를 넣고, 친구들이 부르는 별명을
                  적어 주세요.
                </p>
                <form onSubmit={handleSubmit} noValidate>
                  {error && (
                    <div className="form-error" role="alert">
                      <Icon name="alert" size={17} />
                      <span>{error}</span>
                    </div>
                  )}
                  <div className="field">
                    <label htmlFor="class-code" className="field__label">
                      학급 코드
                      <span className="field__required">필수</span>
                    </label>
                    <input
                      id="class-code"
                      className="input input--code"
                      value={code}
                      onChange={(event) => setCode(event.target.value.toUpperCase())}
                      placeholder="예: LUMI-5-2"
                      autoComplete="off"
                      autoCapitalize="characters"
                      maxLength={12}
                      aria-describedby="class-code-help"
                      required
                    />
                    <p id="class-code-help" className="field__hint">
                      대소문자는 상관없어요. 체험용 코드는 위에서 골라도 돼요.
                    </p>
                  </div>
                  <div className="field">
                    <label htmlFor="student-name" className="field__label">
                      별명
                      <span className="field__required">필수</span>
                    </label>
                    <input
                      id="student-name"
                      className="input"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="예: 새싹"
                      autoComplete="nickname"
                      maxLength={12}
                      aria-describedby="student-name-help"
                      required
                    />
                    <p id="student-name-help" className="field__hint">
                      2~12자. 이름·이메일·전화번호는 쓰지 않아요.
                    </p>
                  </div>
                  <Button type="submit" size="lg" block pulse icon="arrow-right">
                    연구소 입장
                  </Button>
                </form>
                <div className="join-card__divider">
                  <span>또는</span>
                </div>
                <button
                  type="button"
                  className={buttonClass({ variant: 'quiet', size: 'sm', block: true })}
                  onClick={() => {
                    if (student) {
                      setShowForm(false);
                    } else {
                      navigate('/');
                    }
                  }}
                >
                  {student ? '이전 연구원으로 돌아가기' : '스튜디오 둘러보기'}
                </button>
                <p className="join-card__note">
                  <Icon name="shield" size={14} />{' '}
                  {mode === 'server'
                    ? '별명과 실험 노트는 스튜디오 서버에 저장돼요.'
                    : '별명과 실험 노트는 이 브라우저에만 저장돼요.'}
                </p>
              </section>
            )}
            <div className="join-side-note">
              <span className="mono">TEACHER?</span>
              <Link to="/login" className="text-link">
                교사라면 학급을 만들고 학생을 초대할 수 있어요
                <Icon name="arrow-right" size={15} />
              </Link>
            </div>
          </div>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
