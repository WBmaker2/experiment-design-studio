import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import Landing from './pages/Landing';
import Join from './pages/Join';
import TeacherLogin from './pages/TeacherLogin';
import StudentHome from './pages/student/Home';
import Briefing from './pages/student/Briefing';
import DesignPage from './pages/student/Design';
import ReviewPage from './pages/student/Review';
import LabPage from './pages/student/Lab';
import AnalysisPage from './pages/student/Analysis';
import ReportPage from './pages/student/Report';
import Archive from './pages/student/Archive';
import TeacherDashboard from './pages/teacher/Dashboard';
import TemplateList from './pages/teacher/TemplateList';
import TemplateBuilder from './pages/teacher/TemplateBuilder';
import TeacherDesigns from './pages/teacher/Designs';
import TeacherDesignReview from './pages/teacher/DesignReview';
import TeacherApprovals from './pages/teacher/Approvals';
import TeacherPilot from './pages/teacher/Pilot';
import TeacherReportView from './pages/teacher/ReportView';
import TeacherSettings from './pages/teacher/Settings';
import AdminTeachers from './pages/admin/AdminTeachers';
import { RequireStudent, RequireTeacher, PublicHeader } from './components/ui/Shell';
import { AppFooter } from './components/ui/Footer';
import { Toast } from './components/Toast';
import { OfflineBanner } from './components/ui/OfflineBanner';
import { usePageTitle } from './components/usePageTitle';
import { buttonClass } from './components/ui/Button';
import { Icon } from './components/Icon';
import { useStudio } from './context/StudioContext';
import { Lumi } from './components/Lumi';

function ScrollManager() {
  const location = useLocation();
  useEffect(() => {
    if (location.hash) {
      const element = document.getElementById(location.hash.slice(1));
      if (element) {
        element.scrollIntoView({ block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0 });
  }, [location.hash, location.pathname]);
  return null;
}

function BootGate({ children }: { children: React.ReactNode }) {
  const { ready } = useStudio();
  if (!ready) {
    return (
      <div className="boot-screen" role="status" aria-live="polite">
        <Lumi mood="thinking" size={136} decorative />
        <span className="eyebrow">실험실 준비 중</span>
        <h1>실험실 문을 여는 중이에요.</h1>
        <p>설계 노트와 지난 실험 기록을 불러오고 있어요.</p>
        <span className="boot-screen__dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </div>
    );
  }
  return <>{children}</>;
}

function NotFound() {
  usePageTitle('찾을 수 없는 페이지');
  return (
    <div className="page">
      <PublicHeader />
      <main id="main" tabIndex={-1} className="container simple-main">
        <div className="empty-state empty-state--notfound">
          <span className="notfound-code mono">404</span>
          <span className="empty-state__icon">
            <Icon name="question" size={26} />
          </span>
          <h1>실험 노트에서 길을 잃었어요.</h1>
          <p>주소를 다시 확인하거나, 실험실 홈으로 돌아가 주세요.</p>
          <div className="empty-state__actions">
            <Link to="/" className={buttonClass({ variant: 'primary', pulse: true })}>
              스튜디오 홈
            </Link>
            <Link to="/student" className={buttonClass({ variant: 'quiet' })}>
              학생 홈
            </Link>
          </div>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}

export default function App() {
  return (
    <div className="app">
      <a href="#main" className="skip-link">
        본문으로 바로가기
      </a>
      <ScrollManager />
      <OfflineBanner />
      <BootGate>
        <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/join" element={<Join />} />
        <Route path="/login" element={<TeacherLogin />} />

        <Route
          path="/student"
          element={
            <RequireStudent>
              <StudentHome />
            </RequireStudent>
          }
        />
        <Route
          path="/student/briefing/:templateId"
          element={
            <RequireStudent>
              <Briefing />
            </RequireStudent>
          }
        />
        <Route
          path="/student/design/:id"
          element={
            <RequireStudent>
              <DesignPage />
            </RequireStudent>
          }
        />
        <Route
          path="/student/review/:id"
          element={
            <RequireStudent>
              <ReviewPage />
            </RequireStudent>
          }
        />
        <Route
          path="/student/lab/:id"
          element={
            <RequireStudent>
              <LabPage />
            </RequireStudent>
          }
        />
        <Route
          path="/student/analysis/:id"
          element={
            <RequireStudent>
              <AnalysisPage />
            </RequireStudent>
          }
        />
        <Route
          path="/student/report/:id"
          element={
            <RequireStudent>
              <ReportPage />
            </RequireStudent>
          }
        />
        <Route
          path="/student/archive"
          element={
            <RequireStudent>
              <Archive />
            </RequireStudent>
          }
        />

        <Route
          path="/admin"
          element={
            <RequireTeacher>
              <AdminTeachers />
            </RequireTeacher>
          }
        />
        <Route
          path="/teacher"
          element={
            <RequireTeacher>
              <TeacherDashboard />
            </RequireTeacher>
          }
        />
        <Route
          path="/teacher/templates"
          element={
            <RequireTeacher>
              <TemplateList />
            </RequireTeacher>
          }
        />
        <Route
          path="/teacher/templates/new"
          element={
            <RequireTeacher>
              <TemplateBuilder />
            </RequireTeacher>
          }
        />
        <Route
          path="/teacher/designs"
          element={
            <RequireTeacher>
              <TeacherDesigns />
            </RequireTeacher>
          }
        />
        <Route
          path="/teacher/designs/:id"
          element={
            <RequireTeacher>
              <TeacherDesignReview />
            </RequireTeacher>
          }
        />
        <Route
          path="/teacher/approvals"
          element={
            <RequireTeacher>
              <TeacherApprovals />
            </RequireTeacher>
          }
        />
        <Route
          path="/teacher/pilot"
          element={
            <RequireTeacher>
              <TeacherPilot />
            </RequireTeacher>
          }
        />
        <Route
          path="/teacher/reports/:id"
          element={
            <RequireTeacher>
              <TeacherReportView />
            </RequireTeacher>
          }
        />
        <Route
          path="/teacher/settings"
          element={
            <RequireTeacher>
              <TeacherSettings />
            </RequireTeacher>
          }
        />
        <Route path="*" element={<NotFound />} />
        </Routes>
      </BootGate>
      <Toast />
    </div>
  );
}
