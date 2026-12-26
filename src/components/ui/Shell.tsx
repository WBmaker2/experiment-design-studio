import { Link, NavLink, useLocation, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useStudio } from '../../context/StudioContext';
import { LogoLink } from '../Logo';
import { FontScaleControl } from './Footer';
import { Icon } from '../Icon';
import { cn } from '../../lib/utils';

export function PublicHeader({ landing = false, minimal = false }: { landing?: boolean; minimal?: boolean }) {
  const { student, teacher } = useStudio();
  return (
    <header className="site-header site-header--public">
      <div className="container header-inner">
        <LogoLink />
        {minimal ? (
          <div className="header-actions">
            <FontScaleControl idPrefix="font-minimal" />
            <Link to="/" className="btn btn--quiet btn--sm">
              홈으로
            </Link>
            <Link to="/join" className="btn btn--primary btn--sm">
              학급 코드로 입장
            </Link>
          </div>
        ) : (
          <>
        {landing && (
          <nav className="public-nav" aria-label="안내 메뉴">
            <a href="#flow">수업 흐름</a>
            <a href="#variables">변인 수업</a>
            <a href="#teachers">교사용</a>
            <a href="#safety">안전 원칙</a>
          </nav>
        )}
        <div className="header-actions">
          {landing && <FontScaleControl idPrefix="font-public" />}
          {teacher && (
            <Link to="/teacher" className="btn btn--quiet btn--sm">
              교사 대시보드
            </Link>
          )}
          {student && (
            <Link to="/student" className="btn btn--quiet btn--sm">
              이어서 하기
            </Link>
          )}
          {!teacher && (
            <Link to="/login" className="btn btn--ghost btn--sm">
              교사로 시작
            </Link>
          )}
          <Link to="/join" className={cn('btn', 'btn--primary', 'btn--sm', landing && 'btn-pulse')}>
            학급 코드로 입장
          </Link>
        </div>
          </>
        )}
      </div>
    </header>
  );
}

export function StudentHeader() {
  const { student } = useStudio();
  const initial = student?.name.slice(0, 1) ?? '연';
  return (
    <header className="site-header site-header--app">
      <div className="container header-inner">
        <LogoLink to="/student" compact />
        <span className="mode-chip">연구원 노트</span>
        <nav className="app-nav" aria-label="학생 메뉴">
          <NavLink to="/student" end>
            오늘의 실험
          </NavLink>
          <NavLink to="/student/archive">지난 실험</NavLink>
        </nav>
        <div className="header-actions">
          <FontScaleControl idPrefix="font-student" />
          {student && (
            <Link to="/student/archive" className="user-chip">
              <span className="avatar" aria-hidden="true">
                {initial}
              </span>
              <span className="user-chip__text">
                <strong>{student.name}</strong>
                <small>{student.classroomName}</small>
              </span>
              <span className="sr-only">지난 실험 열기</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

const TEACHER_NAV = [
  { to: '/teacher', label: '대시보드', end: true },
  { to: '/teacher/templates', label: '템플릿' },
  { to: '/teacher/designs', label: '설계 검토' },
  { to: '/teacher/approvals', label: '실험 승인' },
  { to: '/teacher/pilot', label: '파일럿' },
  { to: '/teacher/settings', label: '설정' },
];

export function TeacherHeader() {
  const { logoutTeacher, isMaster } = useStudio();
  return (
    <header className="site-header site-header--app site-header--teacher">
      <div className="container header-inner">
        <LogoLink to="/teacher" compact />
        <span className="mode-chip mode-chip--teacher">
          <Icon name="graduation" size={14} />
          교사 모드
        </span>
        <nav className="app-nav" aria-label="교사 메뉴">
          {TEACHER_NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}>
              {item.label}
            </NavLink>
          ))}
          {isMaster && (
            <NavLink to="/admin" className="app-nav__admin">
              관리자
            </NavLink>
          )}
        </nav>
        <div className="header-actions">
          <FontScaleControl idPrefix="font-teacher" />
          <button
            type="button"
            className="btn btn--quiet btn--sm"
            onClick={async () => {
              await logoutTeacher();
              window.location.assign('/');
            }}
          >
            나가기
          </button>
        </div>
      </div>
    </header>
  );
}

export function RequireStudent({ children }: { children: ReactNode }) {
  const { student } = useStudio();
  const location = useLocation();
  if (!student) {
    return <Navigate to="/join" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}

export function RequireTeacher({ children }: { children: ReactNode }) {
  const { teacher } = useStudio();
  const location = useLocation();
  if (!teacher) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}

