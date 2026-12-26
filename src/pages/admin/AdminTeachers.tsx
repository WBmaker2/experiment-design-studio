import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PublicHeader, TeacherHeader } from '../../components/ui/Shell';
import { AppFooter } from '../../components/ui/Footer';
import { usePageTitle } from '../../components/usePageTitle';
import { useStudio } from '../../context/StudioContext';
import { api, ApiError } from '../../lib/api';
import type { TeacherAllowlistEntry } from '../../types';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/Icon';
import { Notice } from '../../components/ui/Feedback';
import { Dialog } from '../../components/ui/Dialog';
import { SharedPcCheckbox } from '../../components/teacher/SharedPcCheckbox';
import { isSharedPc, setSharedPc } from '../../lib/sharedPc';
import { formatDateTime } from '../../lib/utils';

interface TeacherForm {
  email: string;
  name: string;
  note: string;
}

const EMPTY_FORM: TeacherForm = { email: '', name: '', note: '' };

export default function AdminTeachers() {
  usePageTitle('마스터 관리자');
  const { isMaster, teacher, mode, loginTeacherWithGoogle, notify } = useStudio();
  const [teachers, setTeachers] = useState<TeacherAllowlistEntry[]>([]);
  const [masters, setMasters] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sharedPc, setSharedPcState] = useState(isSharedPc);
  const [error, setError] = useState('');
  const [form, setForm] = useState<TeacherForm>(EMPTY_FORM);
  const [editingEmail, setEditingEmail] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<TeacherForm>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<TeacherAllowlistEntry | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.adminTeachers();
      setTeachers(data.teachers);
      setMasters(data.masters);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : '교사 허용 목록을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode === 'server' && isMaster) void load();
  }, [isMaster, load, mode]);

  async function handleGoogleLogin() {
    setSharedPc(sharedPc);
    setBusy(true);
    try {
      const result = await loginTeacherWithGoogle(sharedPc);
      notify(result.message, result.ok ? 'success' : 'caution');
      if (result.ok && result.isMaster) await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleAdd() {
    if (!form.email.trim()) {
      notify('교사 Google 이메일을 입력해 주세요.', 'caution');
      return;
    }
    setBusy(true);
    try {
      const data = await api.adminAddTeacher({
        email: form.email,
        name: form.name,
        note: form.note,
      });
      setTeachers(data.teachers);
      setForm(EMPTY_FORM);
      notify('교사 계정을 허용 목록에 추가했어요.');
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : '교사 계정을 추가하지 못했어요.',
        'caution',
      );
    } finally {
      setBusy(false);
    }
  }

  function beginEdit(entry: TeacherAllowlistEntry) {
    setEditingEmail(entry.email);
    setEditForm({ email: entry.email, name: entry.name ?? '', note: entry.note ?? '' });
  }

  async function handleSaveEdit() {
    if (!editingEmail) return;
    setBusy(true);
    try {
      const data = await api.adminUpdateTeacher({
        email: editingEmail,
        nextEmail: editForm.email,
        name: editForm.name,
        note: editForm.note,
      });
      setTeachers(data.teachers);
      setEditingEmail(null);
      setEditForm(EMPTY_FORM);
      notify('교사 계정 정보를 수정했어요.');
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : '교사 계정 정보를 수정하지 못했어요.',
        'caution',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const data = await api.adminDeleteTeacher(deleteTarget.email);
      setTeachers(data.teachers);
      setDeleteTarget(null);
      notify(`${deleteTarget.email} 계정을 허용 목록에서 삭제했어요.`);
    } catch (caught) {
      notify(
        caught instanceof ApiError ? caught.message : '교사 계정을 삭제하지 못했어요.',
        'caution',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page page--admin">
      {teacher ? <TeacherHeader /> : <PublicHeader minimal />}
      <main id="main" tabIndex={-1} className="container teacher-main admin-main">
        <header className="teacher-head">
          <div>
            <span className="eyebrow">MASTER ADMIN</span>
            <h1>교사 Google 계정 관리</h1>
            <p>
              마스터 계정으로 로그인한 선생님만 교사 허용 목록을 추가·수정·삭제할 수
              있어요. 변경은 다음 API 요청부터 바로 적용됩니다.
            </p>
          </div>
          <div className="teacher-head__actions">
            <Link to="/teacher" className="btn btn--quiet btn--md">
              <Icon name="arrow-left" size={16} /> 교사 대시보드
            </Link>
          </div>
        </header>

        {mode !== 'server' ? (
          <Notice tone="caution" title="배포 환경에서 사용할 수 있어요">
            <p>로컬 체험 모드에서는 교사 허용 목록을 관리할 수 없어요.</p>
          </Notice>
        ) : !teacher ? (
          <section className="admin-signin panel">
            <Icon name="lock" size={28} />
            <h2>마스터 계정으로 로그인해 주세요.</h2>
            <p>Google 로그인 후 마스터 목록에 있는 계정만 관리자 페이지를 열 수 있어요.</p>
            <Button size="lg" pulse icon="user" disabled={busy} onClick={handleGoogleLogin}>
              {busy ? 'Google 로그인 확인 중…' : 'Google 마스터 로그인'}
            </Button>
            <SharedPcCheckbox checked={sharedPc} onChange={setSharedPcState} disabled={busy} />
          </section>
        ) : !isMaster ? (
          <Notice tone="danger" title="마스터 관리자만 접근할 수 있어요">
            <p>
              지금 로그인한 계정은 마스터 목록에 없어요. 마스터 계정으로 다시
              로그인하거나 학교 관리자에게 문의해 주세요.
            </p>
          </Notice>
        ) : (
          <div className="admin-layout">
            <section className="panel admin-card" aria-labelledby="admin-add-title">
              <div className="admin-card__head">
                <div>
                  <span className="eyebrow">교사 허용 목록</span>
                  <h2 id="admin-add-title">새 교사 계정 추가</h2>
                </div>
                <span className="admin-count mono">{teachers.length}명</span>
              </div>
              <div className="admin-form">
                <label className="field">
                  <span className="field__label">교사 Google 이메일</span>
                  <input
                    className="input"
                    type="email"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    placeholder="teacher@school.kr"
                    autoComplete="email"
                  />
                </label>
                <label className="field">
                  <span className="field__label">이름 (선택)</span>
                  <input
                    className="input"
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    placeholder="예: 김선생"
                    maxLength={40}
                  />
                </label>
                <label className="field field--wide">
                  <span className="field__label">메모 (선택)</span>
                  <input
                    className="input"
                    value={form.note}
                    onChange={(event) => setForm({ ...form, note: event.target.value })}
                    placeholder="예: 5학년 2반 담임"
                    maxLength={200}
                  />
                </label>
                <Button icon="plus" disabled={busy} onClick={handleAdd}>
                  교사 추가
                </Button>
              </div>
              <p className="admin-hint">
                <Icon name="info" size={15} /> Google 계정 이메일을 정확히 입력해 주세요.
                허용 목록에 없으면 교사 화면에 들어갈 수 없어요.
              </p>
            </section>

            <section className="panel admin-card" aria-labelledby="admin-list-title">
              <div className="admin-card__head">
                <div>
                  <span className="eyebrow">등록 현황</span>
                  <h2 id="admin-list-title">교사 계정</h2>
                </div>
                <div className="admin-masters">
                  <span>마스터</span>
                  {masters.map((email) => (
                    <code key={email}>{email}</code>
                  ))}
                </div>
              </div>

              {error && (
                <Notice tone="caution" title="목록을 불러오지 못했어요">
                  <p>{error}</p>
                  <Button variant="quiet" size="sm" onClick={() => void load()}>
                    다시 시도
                  </Button>
                </Notice>
              )}

              {loading ? (
                <p className="admin-empty" role="status">
                  교사 목록을 불러오는 중이에요.
                </p>
              ) : teachers.length === 0 ? (
                <p className="admin-empty">아직 등록된 교사 계정이 없어요.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <caption className="sr-only">교사 허용 목록</caption>
                    <thead>
                      <tr>
                        <th scope="col">이메일</th>
                        <th scope="col">이름</th>
                        <th scope="col">메모</th>
                        <th scope="col">등록</th>
                        <th scope="col">관리</th>
                      </tr>
                    </thead>
                    <tbody>
                      {teachers.map((entry) => {
                        const editing = editingEmail === entry.email;
                        return (
                          <tr key={entry.email} className={editing ? 'is-editing' : undefined}>
                            <td data-label="이메일">
                              {editing ? (
                                <input
                                  className="input input--sm"
                                  type="email"
                                  value={editForm.email}
                                  onChange={(event) =>
                                    setEditForm({ ...editForm, email: event.target.value })
                                  }
                                  aria-label="수정할 교사 이메일"
                                />
                              ) : (
                                <span className="admin-email">
                                  {entry.email}
                                  {masters.includes(entry.email) && (
                                    <span className="admin-badge">마스터</span>
                                  )}
                                </span>
                              )}
                            </td>
                            <td data-label="이름">
                              {editing ? (
                                <input
                                  className="input input--sm"
                                  value={editForm.name}
                                  onChange={(event) =>
                                    setEditForm({ ...editForm, name: event.target.value })
                                  }
                                  aria-label="교사 이름"
                                  maxLength={40}
                                />
                              ) : (
                                entry.name || '—'
                              )}
                            </td>
                            <td data-label="메모">
                              {editing ? (
                                <input
                                  className="input input--sm"
                                  value={editForm.note}
                                  onChange={(event) =>
                                    setEditForm({ ...editForm, note: event.target.value })
                                  }
                                  aria-label="교사 메모"
                                  maxLength={200}
                                />
                              ) : (
                                entry.note || '—'
                              )}
                            </td>
                            <td data-label="등록" className="admin-date">
                              {entry.createdAt ? formatDateTime(entry.createdAt) : '—'}
                            </td>
                            <td data-label="관리">
                              {editing ? (
                                <div className="admin-actions">
                                  <Button
                                    size="sm"
                                    icon="check"
                                    disabled={busy}
                                    onClick={handleSaveEdit}
                                  >
                                    저장
                                  </Button>
                                  <Button
                                    variant="quiet"
                                    size="sm"
                                    disabled={busy}
                                    onClick={() => setEditingEmail(null)}
                                  >
                                    취소
                                  </Button>
                                </div>
                              ) : (
                                <div className="admin-actions">
                                  <Button
                                    variant="quiet"
                                    size="sm"
                                    icon="pencil"
                                    onClick={() => beginEdit(entry)}
                                  >
                                    수정
                                  </Button>
                                  <Button
                                    variant="quiet"
                                    size="sm"
                                    icon="trash"
                                    onClick={() => setDeleteTarget(entry)}
                                  >
                                    삭제
                                  </Button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
      <AppFooter />

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="교사 계정을 삭제할까요?"
        description="삭제하면 이 Google 계정으로는 교사 화면에 들어갈 수 없어요."
        footer={
          <>
            <Button variant="quiet" onClick={() => setDeleteTarget(null)}>
              취소
            </Button>
            <Button variant="danger" icon="trash" disabled={busy} onClick={handleDelete}>
              삭제
            </Button>
          </>
        }
      >
        <p className="admin-delete-target">
          <strong>{deleteTarget?.email}</strong>
        </p>
        <p>기존에 만든 학생 기록과 세션은 삭제되지 않아요.</p>
      </Dialog>
    </div>
  );
}
