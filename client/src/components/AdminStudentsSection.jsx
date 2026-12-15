import { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CalendarDays,
  CheckCircle2,
  Download,
  Eye,
  Mail,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  Users
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import Modal from './Modal';
import Pagination from './Pagination';
import { useToast } from '../contexts/ToastContext';
import api from '../services/api';
import { formatCount } from '../utils/realData';

const pageSize = 20;
const tabLabels = {
  activity: 'Activity',
  uploads: 'Uploads',
  downloads: 'Downloads',
  comments: 'Comments',
  reports: 'Reports'
};

const dateLabel = (value) => value
  ? new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(value))
  : '—';

function StudentStat({ label, value, icon: Icon, tone = '' }) {
  return (
    <article className={`admin-card student-stat ${tone}`}>
      <div><span>{label}</span><Icon size={17} /></div>
      <strong>{formatCount(value)}</strong>
    </article>
  );
}

function StatusBadge({ children, tone }) {
  return <span className={`admin-status admin-status-${tone}`}>{children}</span>;
}

function TableSkeleton() {
  return Array.from({ length: 6 }, (_, index) => (
    <tr className="student-skeleton-row" key={index} aria-hidden="true">
      {Array.from({ length: 13 }, (_, cell) => <td key={cell}><span /></td>)}
    </tr>
  ));
}

export default function AdminStudentsSection({ search = '', refreshKey = 0 }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const queryString = searchParams.toString();
  const queryValues = useMemo(() => new URLSearchParams(queryString), [queryString]);
  const page = Math.max(1, Number(queryValues.get('page') || 1));
  const [searchInput, setSearchInput] = useState(search || queryValues.get('q') || '');
  const [students, setStudents] = useState([]);
  const [stats, setStats] = useState(null);
  const [colleges, setColleges] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [refresh, setRefresh] = useState(0);
  const [detail, setDetail] = useState(null);
  const [detailTab, setDetailTab] = useState('activity');
  const [detailLoading, setDetailLoading] = useState(false);
  const [editor, setEditor] = useState(null);
  const [form, setForm] = useState({});
  const [dialog, setDialog] = useState(null);
  const [working, setWorking] = useState(false);

  const filters = useMemo(() => ({
    college: queryValues.get('college') || '',
    university: queryValues.get('university') || '',
    department: queryValues.get('department') || '',
    degree: queryValues.get('degree') || '',
    academicYear: queryValues.get('academicYear') || '',
    status: queryValues.get('status') || 'all',
    verified: queryValues.get('verified') || 'all',
    joinedFrom: queryValues.get('joinedFrom') || '',
    joinedTo: queryValues.get('joinedTo') || '',
    sort: queryValues.get('sort') || 'newest'
  }), [queryValues]);

  const params = useMemo(() => Object.fromEntries(queryValues.entries()), [queryValues]);

  const updateQuery = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value === '' || value === null || value === undefined || value === 'all') next.delete(key);
    else next.set(key, String(value));
    if (key !== 'page') next.delete('page');
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    setSearchInput(search || queryValues.get('q') || '');
  }, [search, queryValues]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput.trim() !== (queryValues.get('q') || '')) updateQuery('q', searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, queryValues]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get('/admin/users', { params: { ...params, limit: pageSize, page } })
      .then(({ data }) => {
        if (!active) return;
        setStudents(data.students || []);
        setPagination(data.pagination || { page: 1, pages: 0, total: 0 });
        setError('');
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Students could not be loaded.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [queryString, page, refresh, refreshKey]);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/admin/users/stats'),
      api.get('/admin/colleges', { params: { status: 'all', limit: 50 } })
    ]).then(([statsResponse, collegesResponse]) => {
      if (!active) return;
      setStats(statsResponse.data.stats);
      setColleges(collegesResponse.data.colleges || []);
    }).catch((requestError) => {
      if (active) showToast(requestError.response?.data?.message || 'Student statistics could not be loaded.', 'error');
    }).finally(() => { if (active) setStatsLoading(false); });
    return () => { active = false; };
  }, [refresh, refreshKey, showToast]);

  useEffect(() => {
    setSelectedIds([]);
  }, [queryString]);

  const reload = () => setRefresh((value) => value + 1);
  const allCurrentSelected = students.length > 0 && students.every(({ id }) => selectedIds.includes(id));
  const queryForExport = { ...params, format: 'csv' };
  delete queryForExport.page;

  const toggleCurrentPage = () => {
    setSelectedIds((current) => allCurrentSelected
      ? current.filter((id) => !students.some((student) => student.id === id))
      : [...new Set([...current, ...students.map(({ id }) => id)])]);
  };

  const toggleStudent = (id) => {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };

  const openStudent = async (student) => {
    setDetail({ id: student.id });
    setDetailLoading(true);
    setDetailTab('activity');
    try {
      const { data } = await api.get(`/admin/users/${student.id}`);
      setDetail(data.student);
    } catch (requestError) {
      setDetail(null);
      showToast(requestError.response?.data?.message || 'Student profile could not be loaded.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const openEditor = (student) => {
    setForm({
      fullName: student.name || '',
      email: student.email || '',
      collegeId: student.college?.id || '',
      university: student.university || '',
      department: student.department || '',
      degree: student.degree || '',
      academicYear: student.academicYear || ''
    });
    setEditor(student);
  };

  const saveStudent = async (event) => {
    event.preventDefault();
    if (!editor) return;
    setWorking(true);
    try {
      await api.put(`/admin/users/${editor.id}`, {
        ...form,
        academicYear: form.academicYear ? Number(form.academicYear) : undefined
      });
      setEditor(null);
      showToast('Student profile updated.');
      reload();
      if (detail?.id === editor.id) openStudent(editor);
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Student profile could not be updated.', 'error');
    } finally {
      setWorking(false);
    }
  };

  const startStatusChange = (student, status) => setDialog({
    type: 'status',
    action: status === 'suspended' ? 'suspend' : 'activate',
    student,
    reason: ''
  });

  const startBulkAction = (action) => setDialog({ type: 'bulk', action, userIds: selectedIds, reason: '' });

  const confirmDialog = async (event) => {
    event?.preventDefault();
    if (!dialog) return;
    setWorking(true);
    try {
      if (dialog.type === 'status') {
        await api.patch(`/admin/users/${dialog.student.id}/status`, {
          status: dialog.action === 'suspend' ? 'suspended' : 'active',
          ...(dialog.action === 'suspend' ? { reason: dialog.reason } : {})
        });
      } else if (dialog.type === 'delete') {
        await api.delete(`/admin/users/${dialog.student.id}`, { data: { confirmEmail: dialog.confirmEmail } });
      } else {
        await api.post('/admin/users/bulk', {
          action: dialog.action,
          userIds: dialog.userIds,
          confirmed: true,
          ...(dialog.action === 'suspend' ? { reason: dialog.reason } : {})
        });
      }
      showToast(dialog.type === 'delete'
        ? 'Student account and associated data deleted.'
        : dialog.type === 'status'
          ? dialog.action === 'suspend' ? 'Student suspended.' : 'Student activated.'
          : `Bulk ${dialog.action} completed.`);
      setDialog(null);
      setSelectedIds([]);
      if (dialog.type === 'delete' && detail?.id === dialog.student.id) setDetail(null);
      reload();
      if (dialog.type === 'status' && detail?.id === dialog.student.id) openStudent(dialog.student);
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'The action could not be completed.', 'error');
    } finally {
      setWorking(false);
    }
  };

  const verifyStudent = async (student) => {
    setWorking(true);
    try {
      const { data } = await api.post(`/admin/users/${student.id}/verify`);
      showToast(data.message || 'Student email verified.');
      reload();
      openStudent(student);
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Email verification could not be updated.', 'error');
    } finally {
      setWorking(false);
    }
  };

  const sendReset = async (student) => {
    setWorking(true);
    try {
      const { data } = await api.post(`/admin/users/${student.id}/send-reset`);
      showToast(data.message || 'Password reset email sent.');
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Password reset email could not be sent.', 'error');
    } finally {
      setWorking(false);
    }
  };

  const exportCsv = async () => {
    setWorking(true);
    try {
      const { data } = await api.get('/admin/users/export', { params: queryForExport, responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'intercollege-students.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast('Filtered student list exported.');
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'CSV export could not be created.', 'error');
    } finally {
      setWorking(false);
    }
  };

  const activeTabRows = detail && ({
    activity: detail.activity || [],
    uploads: detail.uploads || [],
    downloads: detail.downloads || [],
    comments: detail.comments || [],
    reports: [...(detail.reportsMade || []), ...(detail.reportsAgainst || [])]
  })[detailTab];

  return (
    <div className="admin-section-content students-module">
      <div className="student-stat-grid">
        <StudentStat label="Total students" value={stats?.total} icon={Users} />
        <StudentStat label="Verified" value={stats?.verified} icon={ShieldCheck} tone="student-stat-green" />
        <StudentStat label="Unverified" value={stats?.unverified} icon={Mail} tone="student-stat-amber" />
        <StudentStat label="Suspended" value={stats?.suspended} icon={Ban} tone="student-stat-red" />
        <StudentStat label="New this month" value={stats?.newThisMonth} icon={CalendarDays} tone="student-stat-blue" />
      </div>

      <div className="student-directory-layout">
        <section className="admin-card admin-table-card student-directory-card">
          <div className="student-toolbar">
            <label className="student-search">
              <Search size={16} aria-hidden="true" />
              <input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search students by name or email" aria-label="Search students" />
            </label>
            <button type="button" className="admin-button admin-button-outline" onClick={exportCsv} disabled={working}>
              <Download size={15} /> Export CSV
            </button>
          </div>

          <div className="student-filter-grid">
            <label><span>College</span><select value={filters.college} onChange={(event) => updateQuery('college', event.target.value)}>
              <option value="">All colleges</option>
              {colleges.map((college) => <option value={college.id} key={college.id}>{college.name}</option>)}
            </select></label>
            <label><span>University</span><input value={filters.university} onChange={(event) => updateQuery('university', event.target.value)} placeholder="All universities" /></label>
            <label><span>Department</span><input value={filters.department} onChange={(event) => updateQuery('department', event.target.value)} placeholder="All departments" /></label>
            <label><span>Degree</span><input value={filters.degree} onChange={(event) => updateQuery('degree', event.target.value)} placeholder="All degrees" /></label>
            <label><span>Year</span><select value={filters.academicYear} onChange={(event) => updateQuery('academicYear', event.target.value)}>
              <option value="">All years</option>{Array.from({ length: 10 }, (_, index) => <option value={index + 1} key={index + 1}>Year {index + 1}</option>)}
            </select></label>
            <label><span>Status</span><select value={filters.status} onChange={(event) => updateQuery('status', event.target.value)}>
              <option value="all">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option>
            </select></label>
            <label><span>Verification</span><select value={filters.verified} onChange={(event) => updateQuery('verified', event.target.value)}>
              <option value="all">All</option><option value="yes">Verified</option><option value="no">Unverified</option>
            </select></label>
            <label><span>Joined from</span><input type="date" value={filters.joinedFrom} onChange={(event) => updateQuery('joinedFrom', event.target.value)} /></label>
            <label><span>Joined to</span><input type="date" value={filters.joinedTo} onChange={(event) => updateQuery('joinedTo', event.target.value)} /></label>
            <label><span>Sort by</span><select value={filters.sort} onChange={(event) => updateQuery('sort', event.target.value)}>
              <option value="newest">Newest</option><option value="oldest">Oldest</option><option value="name">Name</option>
              <option value="uploads">Most uploads</option><option value="downloads">Most downloads</option><option value="lastLogin">Last login</option>
            </select></label>
          </div>

          {selectedIds.length > 0 && (
            <div className="student-bulk-bar">
              <strong>{selectedIds.length} selected</strong>
              <button type="button" onClick={() => startBulkAction('suspend')}>Suspend</button>
              <button type="button" onClick={() => startBulkAction('activate')}>Activate</button>
              <button type="button" className="student-bulk-danger" onClick={() => startBulkAction('delete')}>Delete</button>
              <button type="button" onClick={() => setSelectedIds([])}>Clear</button>
            </div>
          )}

          <div className="student-table-meta">
            <span>{formatCount(pagination.total)} registered students</span>
            <span>{statsLoading ? 'Updating totals…' : `${formatCount(stats?.newThisWeek)} joined this week`}</span>
          </div>
          {error && <div className="admin-error-banner" role="alert">{error}</div>}
          <div className="admin-table-wrap">
            <table className="admin-table student-table">
              <thead><tr>
                <th><input type="checkbox" aria-label="Select students on this page" checked={allCurrentSelected} onChange={toggleCurrentPage} /></th>
                <th>Student</th><th>Email</th><th>College</th><th>Department</th><th>Year</th><th>Status</th>
                <th>Verified</th><th>Joined</th><th>Uploads</th><th>Downloads</th><th>Last login</th><th>Actions</th>
              </tr></thead>
              <tbody>
                {loading ? <TableSkeleton /> : students.length ? students.map((student) => (
                  <tr key={student.id}>
                    <td><input type="checkbox" checked={selectedIds.includes(student.id)} onChange={() => toggleStudent(student.id)} aria-label={`Select ${student.name}`} /></td>
                    <td><div className="student-identity">
                      <span className="student-avatar">{student.avatar ? <img src={student.avatar} alt="" /> : student.name?.slice(0, 1).toUpperCase()}</span>
                      <button type="button" className="student-name-link" onClick={() => openStudent(student)}>{student.name}</button>
                    </div></td>
                    <td className="admin-mono">{student.email}</td>
                    <td>{student.college?.name || '—'}</td>
                    <td>{student.department || '—'}</td>
                    <td>{student.academicYear ? `Year ${student.academicYear}` : '—'}</td>
                    <td><StatusBadge tone={student.status === 'active' ? 'success' : 'danger'}>{student.status}</StatusBadge></td>
                    <td><StatusBadge tone={student.isVerified ? 'success' : 'warning'}>{student.isVerified ? 'Verified' : 'Unverified'}</StatusBadge></td>
                    <td>{dateLabel(student.createdAt)}</td>
                    <td className="admin-number-cell">{formatCount(student.uploadsCount)}</td>
                    <td className="admin-number-cell">{formatCount(student.totalDownloadsReceived)}</td>
                    <td>{dateLabel(student.lastLoginAt)}</td>
                    <td className="admin-actions-cell">
                      <button className="admin-action-button" type="button" onClick={() => openStudent(student)} aria-label={`View ${student.name}`}><Eye size={14} /></button>
                      <button className="admin-action-button" type="button" onClick={() => openEditor(student)} aria-label={`Edit ${student.name}`}><Pencil size={14} /></button>
                    </td>
                  </tr>
                )) : <tr><td colSpan="13" className="admin-table-empty">{error ? 'Unable to load students.' : 'No students match these filters.'}</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="student-pagination">
            <span>Page {pagination.page || page} of {pagination.pages || 1}</span>
            <Pagination page={pagination.page || page} pages={pagination.pages || 0} onChange={(nextPage) => updateQuery('page', nextPage)} />
          </div>
        </section>

        <aside className="admin-card student-college-card">
          <div className="student-college-heading"><h3>Top colleges</h3><span>Students</span></div>
          {stats?.topColleges?.length ? stats.topColleges.map((college) => (
            <button type="button" className={`student-college-row${filters.college === college.id ? ' is-selected' : ''}`} key={college.id} onClick={() => updateQuery('college', filters.college === college.id ? '' : college.id)}>
              <span><strong>{college.name}</strong><small>{college.university || 'University not listed'}</small></span><b>{formatCount(college.students)}</b>
            </button>
          )) : <p className="admin-empty-inline">{statsLoading ? 'Loading colleges…' : 'No college registrations yet.'}</p>}
        </aside>
      </div>

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title="Student profile" className="admin-modal student-detail-modal">
        {detailLoading || !detail ? <div className="admin-loading"><span className="admin-spinner" /> Loading student profile…</div> : (
          <div className="student-detail-content">
            <div className="student-detail-header">
              <span className="student-avatar student-avatar-large">{detail.avatar ? <img src={detail.avatar} alt="" /> : detail.name?.slice(0, 1).toUpperCase()}</span>
              <div><h3>{detail.name}</h3><p>{detail.email}</p><span>{detail.college?.name || 'College not listed'} · {detail.department || 'Department not listed'}</span></div>
              <div className="student-detail-badges">
                <StatusBadge tone={detail.status === 'active' ? 'success' : 'danger'}>{detail.status}</StatusBadge>
                <StatusBadge tone={detail.isVerified ? 'success' : 'warning'}>{detail.isVerified ? 'Verified' : 'Unverified'}</StatusBadge>
              </div>
            </div>
            <div className="student-detail-counts">
              {Object.entries(detail.counts || {}).map(([label, value]) => <div key={label}><strong>{formatCount(value)}</strong><span>{label.replace(/([A-Z])/g, ' $1')}</span></div>)}
            </div>
            <dl className="student-detail-fields">
              <div><dt>University</dt><dd>{detail.university || '—'}</dd></div>
              <div><dt>Degree</dt><dd>{detail.degree || '—'}</dd></div>
              <div><dt>Academic year</dt><dd>{detail.academicYear || '—'}</dd></div>
              <div><dt>Joined</dt><dd>{dateLabel(detail.createdAt)}</dd></div>
              <div><dt>Last login</dt><dd>{dateLabel(detail.lastLoginAt)}</dd></div>
              <div><dt>Login count</dt><dd>{formatCount(detail.loginCount)}</dd></div>
              {detail.suspendedReason && <div className="student-suspension-reason"><dt>Suspension reason</dt><dd>{detail.suspendedReason}</dd></div>}
            </dl>
            <div className="student-detail-actions">
              <button type="button" className="admin-button admin-button-outline" onClick={() => openEditor(detail)}><Pencil size={14} /> Edit</button>
              {detail.isVerified
                ? <StatusBadge tone="success">Email verified</StatusBadge>
                : <button type="button" className="admin-button admin-button-outline" disabled={working} onClick={() => verifyStudent(detail)}><CheckCircle2 size={14} /> Verify email</button>}
              <button type="button" className="admin-button admin-button-outline" disabled={working} onClick={() => sendReset(detail)}><Mail size={14} /> Send reset</button>
              <button type="button" className="admin-button admin-button-outline" onClick={() => startStatusChange(detail, detail.status === 'active' ? 'suspended' : 'active')}>
                {detail.status === 'active' ? <Ban size={14} /> : <CheckCircle2 size={14} />}{detail.status === 'active' ? 'Suspend' : 'Activate'}
              </button>
              <button type="button" className="admin-button admin-button-danger" onClick={() => setDialog({ type: 'delete', student: detail, confirmEmail: '' })}><Trash2 size={14} /> Delete</button>
            </div>
            <div className="student-activity-tabs" role="tablist" aria-label="Student activity">
              {Object.entries(tabLabels).map(([key, label]) => <button type="button" role="tab" aria-selected={detailTab === key} className={detailTab === key ? 'is-selected' : ''} key={key} onClick={() => setDetailTab(key)}>{label}</button>)}
            </div>
            <div className="student-activity-list">
              {activeTabRows?.length ? activeTabRows.map((item) => (
                <article key={`${item.kind || detailTab}-${item.id}`}>
                  <div><strong>{item.title || item.resource?.title || item.reason || item.body || 'Activity'}</strong>
                    <small>{item.kind || item.status || ''}{item.body && item.body !== item.title ? ` · ${item.body}` : ''}{item.reason ? ` · ${item.reason}` : ''}</small></div>
                  <time>{dateLabel(item.createdAt)}</time>
                </article>
              )) : <p className="admin-empty-inline">No {tabLabels[detailTab].toLowerCase()} activity recorded.</p>}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(editor)} onClose={() => !working && setEditor(null)} title="Edit student profile" className="admin-modal">
        {editor && <form className="student-edit-form" onSubmit={saveStudent}>
          <label><span>Full name</span><input required maxLength="100" value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} /></label>
          <label><span>Email</span><input type="email" required maxLength="254" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
          <label><span>College</span><select value={form.collegeId} onChange={(event) => setForm({ ...form, collegeId: event.target.value })}><option value="">No college selected</option>{colleges.map((college) => <option value={college.id} key={college.id}>{college.name}</option>)}</select></label>
          <label><span>University</span><input maxLength="150" value={form.university} onChange={(event) => setForm({ ...form, university: event.target.value })} /></label>
          <label><span>Department</span><input maxLength="100" value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} /></label>
          <label><span>Degree</span><input maxLength="100" value={form.degree} onChange={(event) => setForm({ ...form, degree: event.target.value })} /></label>
          <label><span>Academic year</span><select value={form.academicYear} onChange={(event) => setForm({ ...form, academicYear: event.target.value })}><option value="">Not listed</option>{Array.from({ length: 10 }, (_, index) => <option value={index + 1} key={index + 1}>Year {index + 1}</option>)}</select></label>
          <div className="admin-modal-actions"><button type="button" className="admin-button admin-button-outline" disabled={working} onClick={() => setEditor(null)}>Cancel</button><button type="submit" className="admin-button admin-button-primary" disabled={working}>{working ? 'Saving…' : 'Save changes'}</button></div>
        </form>}
      </Modal>

      <Modal open={Boolean(dialog)} onClose={() => !working && setDialog(null)} title={
        dialog?.type === 'delete' ? 'Permanently delete student?' :
          dialog?.type === 'bulk' ? `Confirm bulk ${dialog.action}` :
            dialog?.action === 'suspend' ? 'Suspend student account?' : 'Activate student account?'
      } className="admin-modal">
        {dialog && <form className="student-edit-form" onSubmit={confirmDialog}>
          <p className="admin-confirm-copy">
            {dialog.type === 'delete'
              ? `This permanently deletes ${dialog.student.name} and associated uploads and activity. Type the student's email to confirm.`
              : dialog.type === 'bulk'
                ? `${dialog.action === 'delete' ? 'Permanently delete' : `${dialog.action} accounts for`} ${dialog.userIds.length} selected students?${dialog.action === 'delete' ? ' Their uploaded files and associated activity will also be removed.' : ''}`
                : `${dialog.student.name} will ${dialog.action === 'suspend' ? 'lose access to' : 'regain access to'} InterCollege Connect.`}
          </p>
          {dialog.action === 'suspend' && <label><span>Reason for suspension</span><textarea required maxLength="1000" rows="3" value={dialog.reason || ''} onChange={(event) => setDialog({ ...dialog, reason: event.target.value })} /></label>}
          {dialog.type === 'delete' && <label><span>Student email</span><input required type="email" value={dialog.confirmEmail} onChange={(event) => setDialog({ ...dialog, confirmEmail: event.target.value })} /></label>}
          <div className="admin-modal-actions">
            <button type="button" className="admin-button admin-button-outline" onClick={() => setDialog(null)} disabled={working}>Cancel</button>
            <button type="submit" className="admin-button admin-button-danger" disabled={working || (dialog.type === 'delete' && dialog.confirmEmail.trim().toLowerCase() !== dialog.student.email.toLowerCase())}>{working ? 'Working…' : 'Confirm'}</button>
          </div>
        </form>}
      </Modal>
    </div>
  );
}
