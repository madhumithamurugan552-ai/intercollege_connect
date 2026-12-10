import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  Building2,
  Check,
  Download,
  FileText,
  Flag,
  FolderKanban,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserRound,
  Users
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import { useToast } from '../contexts/ToastContext';
import api from '../services/api';
import { formatCount, numericValue } from '../utils/realData';

const sectionTitles = {
  overview: 'Platform overview',
  students: 'Students directory',
  colleges: 'Colleges & universities',
  uploads: 'Uploads monitor',
  reports: 'Reports moderation queue',
  categories: 'Categories manager',
  statistics: 'Download statistics'
};

const defaultStatuses = {
  students: 'all',
  colleges: 'active',
  categories: 'active',
  uploads: 'active',
  reports: 'open'
};

const formatNumber = formatCount;
const formatDate = (value) => value
  ? new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(value))
  : '—';

function timeAgo(value) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 30 ? `${days}d ago` : formatDate(value);
}

function errorMessage(error) {
  return error.response?.data?.message || 'The request could not be completed. Please try again.';
}

function StatusBadge({ children, tone = 'neutral' }) {
  return <span className={`admin-status admin-status-${tone}`}>{children}</span>;
}

function SectionHeader({ eyebrow, title, description, action }) {
  return (
    <div className="admin-section-header">
      <div>
        {eyebrow && <span className="admin-eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

function StatCard({ label, value, icon: Icon, hint, tone = 'red' }) {
  return (
    <article className="admin-card admin-stat-card">
      <div className="admin-stat-top">
        <span>{label}</span>
        <span className={`admin-stat-icon admin-stat-icon-${tone}`}><Icon size={19} /></span>
      </div>
      <div className="admin-stat-bottom">
        <strong>{formatNumber(value)}</strong>
        {hint && <small>{hint}</small>}
      </div>
    </article>
  );
}

function LineChart({ rows = [] }) {
  const points = rows.map((row, index) => {
    const max = Math.max(1, ...rows.map(({ downloads }) => Number(downloads)));
    const x = rows.length <= 1 ? 330 : 42 + (index * 560) / (rows.length - 1);
    const y = 184 - (Number(row.downloads) / max) * 142;
    return { x, y, value: Number(row.downloads), day: row.day };
  });
  const path = points.map(({ x, y }, index) => `${index ? 'L' : 'M'}${x},${y}`).join(' ');
  const area = points.length ? `${path} L${points[points.length - 1].x},190 L${points[0].x},190 Z` : '';
  const labels = points.length ? [points[0], points[Math.floor((points.length - 1) / 2)], points[points.length - 1]] : [];
  const max = Math.max(1, ...points.map(({ value }) => value));

  return (
    <div className="admin-chart-wrap">
      <svg className="admin-line-chart" viewBox="0 0 640 230" role="img" aria-label="Daily downloads over the last 30 days">
        <defs>
          <linearGradient id="admin-line-gradient" x1="0" x2="1">
            <stop offset="0%" stopColor="#C87C79" />
            <stop offset="60%" stopColor="#A84240" />
            <stop offset="100%" stopColor="#8D4C49" />
          </linearGradient>
          <linearGradient id="admin-area-gradient" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#A84240" stopOpacity=".18" />
            <stop offset="100%" stopColor="#FFF5F4" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[42, 89, 136, 183].map((y) => <line key={y} x1="42" y1={y} x2="610" y2={y} className="admin-chart-gridline" />)}
        {[0, 0.5, 1].map((fraction) => (
          <text key={fraction} x="2" y={187 - fraction * 142} className="admin-chart-label">
            {formatNumber(Math.round(max * fraction))}
          </text>
        ))}
        {points.length > 1 && <path d={area} fill="url(#admin-area-gradient)" />}
        {points.length > 1 && <path d={path} fill="none" stroke="url(#admin-line-gradient)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
        {points.map(({ x, y, value }, index) => (
          <circle key={`${x}-${index}`} cx={x} cy={y} r={index === points.length - 1 ? 4.5 : 3} className="admin-chart-point">
            <title>{`${formatDate(points[index].day)}: ${formatNumber(value)} downloads`}</title>
          </circle>
        ))}
        {labels.map((point, index) => (
          <text key={`${point.day}-${index}`} x={point.x} y="216" textAnchor={index === 0 ? 'start' : index === labels.length - 1 ? 'end' : 'middle'} className="admin-chart-label">
            {formatDate(point.day)}
          </text>
        ))}
      </svg>
      {!rows.length && <div className="admin-chart-empty">No download activity yet.</div>}
    </div>
  );
}

function CategoryBars({ rows = [], maxRows = 6 }) {
  const visible = rows.slice(0, maxRows);
  const values = visible.map(({ uploads }) => numericValue(uploads)).filter((value) => value !== null);
  const max = Math.max(1, ...values);
  if (!visible.length) return <p className="admin-empty-inline">No active categories to chart.</p>;
  return (
    <div className="admin-category-bars">
      {visible.map((row) => {
        const value = numericValue(row.uploads);
        return (
          <div className="admin-category-bar" key={row.id}>
            <div className="admin-category-bar-label">
              <span>{row.name}</span>
              <strong>{formatNumber(row.uploads)}</strong>
            </div>
            <div className="admin-bar-track"><span style={{ width: `${value === null ? 0 : Math.max(0, value) / max * 100}%` }} /></div>
          </div>
        );
      })}
    </div>
  );
}

function FormatBars({ rows = [] }) {
  const labels = {
    'application/pdf': 'PDF',
    'application/vnd.ms-powerpoint': 'PPT',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PPTX',
    'application/msword': 'DOC',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
    'text/plain': 'TXT'
  };
  const values = rows.map(({ downloads }) => numericValue(downloads)).filter((value) => value !== null);
  const max = Math.max(1, ...values);
  if (!rows.length) return <p className="admin-empty-inline">No downloads have been recorded.</p>;
  return (
    <div className="admin-format-bars">
      {rows.map((row) => {
        const value = numericValue(row.downloads);
        return (
          <div className="admin-format-bar" key={row.fileType}>
            <span>{labels[row.fileType] || row.fileType}</span>
            <div className="admin-bar-track"><span style={{ width: `${value === null ? 0 : Math.max(0, value) / max * 100}%` }} /></div>
            <strong>{formatNumber(row.downloads)}</strong>
          </div>
        );
      })}
    </div>
  );
}

function EmptyTable({ columns, message = 'No records found.' }) {
  return <tr><td colSpan={columns} className="admin-table-empty">{message}</td></tr>;
}

export default function AdminPage({ section }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const search = searchParams.get('q') || '';
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(defaultStatuses);
  const [editor, setEditor] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [working, setWorking] = useState(false);

  const status = filters[section] || defaultStatuses[section] || 'all';

  useEffect(() => {
    setPage(1);
  }, [section, search, status]);

  const reload = useCallback(() => setRefreshKey((key) => key + 1), []);

  useEffect(() => {
    const endpoints = {
      overview: '/admin/overview',
      statistics: '/admin/statistics',
      activity: '/admin/activity',
      students: '/admin/students',
      colleges: '/admin/colleges',
      uploads: '/admin/uploads',
      reports: '/admin/reports',
      categories: '/admin/categories'
    };
    const params = {
      page,
      limit: 20,
      ...(search ? { q: search } : {}),
      ...(defaultStatuses[section] ? { status } : {})
    };
    setLoading(true);
    setData(null);
    setError('');
    api.get(endpoints[section] || endpoints.overview, {
      params: section === 'overview' || section === 'statistics' || section === 'activity' ? undefined : params
    })
      .then(({ data: response }) => setData(response))
      .catch((requestError) => setError(errorMessage(requestError)))
      .finally(() => setLoading(false));
  }, [section, search, status, page, refreshKey]);

  const perform = async (action, successMessage) => {
    setWorking(true);
    try {
      await action();
      showToast(successMessage);
      setConfirmation(null);
      reload();
    } catch (requestError) {
      showToast(errorMessage(requestError), 'error');
    } finally {
      setWorking(false);
    }
  };

  const openEditor = (kind, record = null) => {
    setEditor({ kind, record });
    setForm(kind === 'college'
      ? { name: record?.name || '', university: record?.university || '', location: record?.location || '', website: record?.website || '' }
      : { name: record?.name || '', type: record?.type || 'academic', description: record?.description || '', isFeatured: record?.isFeatured || false });
  };

  const saveEditor = async (event) => {
    event.preventDefault();
    if (!editor) return;
    setSaving(true);
    try {
      const base = `/admin/${editor.kind === 'college' ? 'colleges' : 'categories'}`;
      if (editor.record?.id) await api.put(`${base}/${editor.record.id}`, form);
      else await api.post(base, form);
      setEditor(null);
      showToast(`${editor.kind === 'college' ? 'College' : 'Category'} saved.`);
      reload();
    } catch (requestError) {
      showToast(errorMessage(requestError), 'error');
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = (nextStatus) => setFilters((current) => ({ ...current, [section]: nextStatus }));
  const pageInfo = data?.pagination || { page: 1, pages: 0 };
  const setRecordPage = (nextPage) => setPage(nextPage);

  const confirm = (title, description, action, successMessage) => {
    setConfirmation({ title, description, action, successMessage });
  };

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">INTERCOLLEGE CONNECT / ADMIN</span>
          <h2>{sectionTitles[section] || 'Platform overview'}</h2>
          <p>Manage the platform using current student, resource and moderation data.</p>
        </div>
        <button className="admin-button admin-button-outline" onClick={reload} disabled={loading}>
          <RefreshCw size={15} className={loading ? 'admin-spin' : ''} /> Refresh
        </button>
      </div>

      {error && <div className="admin-error-banner" role="alert"><AlertTriangle size={17} />{error}</div>}
      {loading && !data ? <div className="admin-loading"><span className="admin-spinner" /> Loading platform data…</div> : null}

      {section === 'overview' && data && <Overview data={data} onNavigate={navigate} />}
      {section === 'statistics' && data && <Statistics data={data} />}
      {section === 'students' && data && (
        <StudentsSection
          data={data}
          status={status}
          onStatusChange={changeStatus}
          onPageChange={setRecordPage}
          onSuspend={(student, next) => confirm(
            next === 'suspended' ? 'Suspend student account?' : 'Activate student account?',
            `${student.name} will ${next === 'suspended' ? 'lose access to' : 'regain access to'} InterCollege Connect.`,
            () => api.patch(`/admin/students/${student.id}/status`, { status: next }),
            next === 'suspended' ? 'Student suspended.' : 'Student activated.'
          )}
          onRemove={(student) => confirm(
            'Remove student account?',
            `This permanently deletes ${student.name}'s account and associated uploads. This action cannot be undone.`,
            () => api.delete(`/admin/students/${student.id}`),
            'Student account and associated data removed.'
          )}
        />
      )}
      {section === 'colleges' && data && (
        <CollegesSection
          data={data}
          status={status}
          onStatusChange={changeStatus}
          onPageChange={setRecordPage}
          onCreate={() => openEditor('college')}
          onEdit={(college) => openEditor('college', college)}
          onToggle={(college, active) => confirm(
            active ? 'Reactivate college?' : 'Deactivate college?',
            active
              ? `${college.name} will be available in student forms again.`
              : `${college.name} will be hidden from student-facing lists. Existing resources remain intact.`,
            () => api.put(`/admin/colleges/${college.id}`, { isActive: active }),
            active ? 'College reactivated.' : 'College deactivated.'
          )}
        />
      )}
      {section === 'categories' && data && (
        <CategoriesSection
          data={data}
          status={status}
          onStatusChange={changeStatus}
          onPageChange={setRecordPage}
          onCreate={() => openEditor('category')}
          onEdit={(category) => openEditor('category', category)}
          onToggle={(category, active) => confirm(
            active ? 'Reactivate category?' : 'Deactivate category?',
            active
              ? `${category.name} will be available in resource forms again.`
              : `${category.name} will be hidden from active category lists. Existing resources remain intact.`,
            () => api.put(`/admin/categories/${category.id}`, { isActive: active }),
            active ? 'Category reactivated.' : 'Category deactivated.'
          )}
        />
      )}
      {section === 'uploads' && data && (
        <UploadsSection
          data={data}
          status={status}
          onStatusChange={changeStatus}
          onPageChange={setRecordPage}
          onRemove={(resource) => confirm(
            'Remove this upload?',
            `"${resource.title}" will be removed from student-facing results and its stored file deleted.`,
            () => api.delete(`/admin/uploads/${resource.id}`),
            'Upload removed from the catalog.'
          )}
        />
      )}
      {section === 'reports' && data && (
        <ReportsSection
          data={data}
          status={status}
          onStatusChange={changeStatus}
          onPageChange={setRecordPage}
          onDismiss={(report) => confirm(
            'Dismiss this report?',
            `The report for “${report.resource?.title || 'this resource'}” will be closed and the resource will remain available.`,
            () => api.patch(`/admin/reports/${report.id}/dismiss`),
            'Report dismissed; resource remains available.'
          )}
          onRemove={(report) => confirm(
            'Remove reported resource?',
            `“${report.resource?.title || 'This resource'}” will be removed and its uploader will be notified by email.`,
            () => api.patch(`/admin/reports/${report.id}/remove-resource`),
            'Resource removed and uploader notified.'
          )}
        />
      )}

      {data?.pagination && (
        <Pagination page={pageInfo.page} pages={pageInfo.pages} onChange={setRecordPage} />
      )}

      <Modal
        open={Boolean(editor)}
        onClose={() => !saving && setEditor(null)}
        title={`${editor?.record ? 'Edit' : 'Add'} ${editor?.kind === 'college' ? 'college' : 'category'}`}
        className="admin-modal"
      >
        {editor && (
          <form className="admin-editor-form" onSubmit={saveEditor}>
            <label>
              <span>Name</span>
              <input required maxLength={editor.kind === 'college' ? 150 : 100} value={form.name || ''} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </label>
            {editor.kind === 'college' ? (
              <>
                <label><span>University</span><input maxLength="150" value={form.university || ''} onChange={(event) => setForm({ ...form, university: event.target.value })} /></label>
                <label><span>Location</span><input maxLength="150" value={form.location || ''} onChange={(event) => setForm({ ...form, location: event.target.value })} /></label>
                <label><span>Website</span><input type="url" maxLength="300" placeholder="Enter website URL" value={form.website || ''} onChange={(event) => setForm({ ...form, website: event.target.value })} /></label>
              </>
            ) : (
              <>
                <label><span>Type</span><select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}><option value="academic">Academic</option><option value="placement">Placement</option></select></label>
                <label><span>Description</span><textarea rows="3" maxLength="1000" value={form.description || ''} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
                <label className="admin-checkbox-label"><input type="checkbox" checked={Boolean(form.isFeatured)} onChange={(event) => setForm({ ...form, isFeatured: event.target.checked })} /><span>Feature on the platform</span></label>
              </>
            )}
            <div className="admin-modal-actions">
              <button type="button" className="admin-button admin-button-outline" onClick={() => setEditor(null)} disabled={saving}>Cancel</button>
              <button type="submit" className="admin-button admin-button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(confirmation)}
        onClose={() => !working && setConfirmation(null)}
        title={confirmation?.title || 'Confirm action'}
        className="admin-modal"
      >
        <p className="admin-confirm-copy">{confirmation?.description}</p>
        <div className="admin-modal-actions">
          <button className="admin-button admin-button-outline" onClick={() => setConfirmation(null)} disabled={working}>Cancel</button>
          <button
            className="admin-button admin-button-danger"
            disabled={working}
            onClick={() => confirmation && perform(confirmation.action, confirmation.successMessage)}
          >
            {working ? 'Working…' : 'Confirm'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function Overview({ data, onNavigate }) {
  const stats = data.stats || {};
  const categories = data.uploadsByCategory || [];
  const activity = data.activity || [];
  return (
    <div className="admin-section-content">
      <div className="admin-stats-grid">
        <StatCard label="Total students" value={stats.students} icon={Users} hint={`${formatNumber(stats.suspendedStudents)} suspended`} tone="red" />
        <StatCard label="Total colleges" value={stats.colleges} icon={Building2} hint="Active colleges" tone="blue" />
        <StatCard label="Total uploads" value={stats.resources} icon={FileText} hint="Active resources" tone="violet" />
        <StatCard label="Total downloads" value={stats.downloads} icon={Download} hint="Recorded downloads" tone="green" />
      </div>
      <div className="admin-chart-grid">
        <section className="admin-card admin-chart-card admin-downloads-card">
          <div className="admin-card-heading">
            <div><h3>Downloads over time</h3><p>Daily downloads across the last 30 days</p></div>
            <span className="admin-trend-badge"><ArrowDownToLine size={14} /> 30 days</span>
          </div>
          <LineChart rows={data.downloadsByDay} />
        </section>
        <section className="admin-card admin-chart-card">
          <div className="admin-card-heading">
            <div><h3>Uploads by category</h3><p>Active resources grouped by category</p></div>
          </div>
          <CategoryBars rows={categories} />
        </section>
      </div>
      <section className="admin-card admin-activity-card">
        <div className="admin-card-heading">
          <div><h3>Recent platform activity</h3><p>New students, uploads and reports</p></div>
          <div className="admin-activity-tools">
            <span className="admin-open-reports"><ShieldAlert size={14} /> {formatNumber(stats.openReports)} open reports</span>
            <button className="admin-text-button" onClick={() => onNavigate('/admin/reports')}>Review queue</button>
          </div>
        </div>
        {activity.length ? (
          <div className="admin-activity-list">
            {activity.map((item) => {
              const Icon = item.kind === 'report' ? Flag : item.kind === 'student' ? UserRound : FileText;
              return (
                <div className="admin-activity-row" key={item.id}>
                  <span className={`admin-activity-icon admin-activity-${item.kind}`}><Icon size={16} /></span>
                  <div className="admin-activity-copy"><strong>{item.title}</strong><small>{item.detail}</small></div>
                  <time>{timeAgo(item.createdAt)}</time>
                </div>
              );
            })}
          </div>
        ) : <p className="admin-empty-inline">No activity recorded yet.</p>}
      </section>
    </div>
  );
}

function Statistics({ data }) {
  const totals = useMemo(() => (data.downloadsByFormat || []).reduce((sum, item) => sum + Number(item.downloads), 0), [data.downloadsByFormat]);
  return (
    <div className="admin-section-content">
      <section className="admin-card admin-statistics-chart">
        <div className="admin-card-heading">
          <div><h3>Downloads over time</h3><p>Every recorded download from the last 30 days</p></div>
          <span className="admin-total-label">{formatNumber(totals)} total file downloads</span>
        </div>
        <LineChart rows={data.downloadsByDay} />
      </section>
      <div className="admin-chart-grid admin-statistics-grid">
        <section className="admin-card admin-chart-card">
          <div className="admin-card-heading"><div><h3>Downloads by file format</h3><p>Lifetime downloads for active resources</p></div></div>
          <FormatBars rows={data.downloadsByFormat} />
        </section>
        <section className="admin-card admin-chart-card">
          <div className="admin-card-heading"><div><h3>Uploads by category</h3><p>Current active resource catalog</p></div></div>
          <CategoryBars rows={data.uploadsByCategory} maxRows={10} />
        </section>
      </div>
      <section className="admin-card admin-table-card">
        <div className="admin-card-heading"><div><h3>Top downloaded resources</h3><p>Ranked by real download counts</p></div></div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Resource</th><th>Category</th><th>College</th><th>Uploader</th><th>Downloads</th></tr></thead>
            <tbody>
              {(data.topResources || []).length ? data.topResources.map((resource, index) => (
                <tr key={resource.resourceId}>
                  <td><span className="admin-rank">{index + 1}</span><strong>{resource.title}</strong></td>
                  <td>{resource.categoryName}</td>
                  <td>{resource.collegeName}</td>
                  <td>{resource.uploaderName}</td>
                  <td className="admin-number-cell">{formatNumber(resource.downloads)}</td>
                </tr>
              )) : <EmptyTable columns={5} message="No downloads have been recorded yet." />}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function FilterBar({ status, statuses, onStatusChange, label = 'Filter status' }) {
  return (
    <label className="admin-filter">
      <span>{label}</span>
      <select value={status} onChange={(event) => onStatusChange(event.target.value)}>
        {statuses.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}
      </select>
    </label>
  );
}

function StudentsSection({ data, status, onStatusChange, onPageChange, onSuspend, onRemove }) {
  const students = data.students || [];
  return (
    <div className="admin-section-content">
      <SectionHeader title="Students directory" description="Search student profiles, manage access, or remove accounts and associated data." />
      <div className="admin-card admin-table-card">
        <div className="admin-table-toolbar">
          <span>{formatNumber(data.pagination?.total)} students</span>
          <FilterBar status={status} onStatusChange={onStatusChange} statuses={[
            { value: 'all', label: 'All statuses' },
            { value: 'active', label: 'Active' },
            { value: 'suspended', label: 'Suspended' }
          ]} />
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Student</th><th>College</th><th>Email</th><th>Joined</th><th>Uploads / downloads</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {students.length ? students.map((student) => (
                <tr key={student.id}>
                  <td><strong>{student.name}</strong><small className="admin-cell-subtitle">{student.department || 'Department not listed'}</small></td>
                  <td>{student.college?.name || '—'}</td>
                  <td className="admin-mono">{student.email}</td>
                  <td>{formatDate(student.createdAt)}</td>
                  <td>{formatNumber(student.uploads)} · {formatNumber(student.downloads)}</td>
                  <td><StatusBadge tone={student.status === 'active' ? 'success' : 'warning'}>{student.status}</StatusBadge></td>
                  <td className="admin-actions-cell">
                    <button className={`admin-action-button ${student.status === 'active' ? 'admin-action-warning' : 'admin-action-success'}`} onClick={() => onSuspend(student, student.status === 'active' ? 'suspended' : 'active')}>
                      {student.status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                    <button className="admin-action-button admin-action-danger" onClick={() => onRemove(student)} aria-label={`Remove ${student.name}`}><Trash2 size={14} /> Remove</button>
                  </td>
                </tr>
              )) : <EmptyTable columns={7} message="No students match this search." />}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function CollegesSection({ data, status, onStatusChange, onPageChange, onCreate, onEdit, onToggle }) {
  const colleges = data.colleges || [];
  return (
    <div className="admin-section-content">
      <SectionHeader
        title="Colleges & universities"
        description="Manage college records used by student profiles and resource submissions."
        action={<button className="admin-button admin-button-primary" onClick={onCreate}><Plus size={16} /> Add college</button>}
      />
      <div className="admin-card admin-table-card">
        <div className="admin-table-toolbar">
          <span>{formatNumber(data.pagination?.total)} colleges</span>
          <FilterBar status={status} onStatusChange={onStatusChange} statuses={[
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
            { value: 'all', label: 'All colleges' }
          ]} />
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>College</th><th>University</th><th>Location</th><th>Students</th><th>Uploads</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {colleges.length ? colleges.map((college) => (
                <tr key={college.id}>
                  <td><strong>{college.name}</strong></td><td>{college.university || '—'}</td><td>{college.location || '—'}</td>
                  <td>{formatNumber(college.studentCount)}</td><td>{formatNumber(college.resourceCount)}</td>
                  <td><StatusBadge tone={college.isActive ? 'success' : 'neutral'}>{college.isActive ? 'Active' : 'Inactive'}</StatusBadge></td>
                  <td className="admin-actions-cell">
                    <button className="admin-action-button" onClick={() => onEdit(college)}>Edit</button>
                    <button className={`admin-action-button ${college.isActive ? 'admin-action-danger' : 'admin-action-success'}`} onClick={() => onToggle(college, !college.isActive)}>{college.isActive ? 'Deactivate' : 'Reactivate'}</button>
                  </td>
                </tr>
              )) : <EmptyTable columns={7} message="No colleges match this search." />}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function CategoriesSection({ data, status, onStatusChange, onPageChange, onCreate, onEdit, onToggle }) {
  const categories = data.categories || [];
  return (
    <div className="admin-section-content">
      <SectionHeader
        title="Categories manager"
        description="Organize academic and placement resource categories across the platform."
        action={<button className="admin-button admin-button-primary" onClick={onCreate}><Plus size={16} /> Add category</button>}
      />
      <div className="admin-list-toolbar">
        <span>{formatNumber(data.pagination?.total)} categories</span>
        <FilterBar status={status} onStatusChange={onStatusChange} statuses={[
          { value: 'active', label: 'Active' },
          { value: 'inactive', label: 'Inactive' },
          { value: 'all', label: 'All categories' }
        ]} />
      </div>
      {categories.length ? (
        <div className="admin-category-grid">
          {categories.map((category) => (
            <article className="admin-card admin-category-card" key={category.id}>
              <div className="admin-category-card-top">
                <span className="admin-eyebrow">{category.type}</span>
                <StatusBadge tone={category.isActive ? 'success' : 'neutral'}>{category.isActive ? 'Active' : 'Inactive'}</StatusBadge>
              </div>
              <h3>{category.name}</h3>
              <p>{category.description || 'No description provided.'}</p>
              <div className="admin-category-card-meta"><span><FileText size={14} /> {formatNumber(category.resourceCount)} active resources</span>{category.isFeatured && <span className="admin-featured-tag">Featured</span>}</div>
              <div className="admin-card-actions">
                <button className="admin-action-button" onClick={() => onEdit(category)}>Edit</button>
                <button className={`admin-action-button ${category.isActive ? 'admin-action-danger' : 'admin-action-success'}`} onClick={() => onToggle(category, !category.isActive)}>{category.isActive ? 'Deactivate' : 'Reactivate'}</button>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="admin-card admin-empty-state"><FolderKanban size={27} /><strong>No categories found</strong><span>Try a different search or add a new category.</span></div>}
    </div>
  );
}

function UploadsSection({ data, status, onStatusChange, onPageChange, onRemove }) {
  const uploads = data.uploads || [];
  const types = {
    'application/pdf': 'PDF',
    'application/vnd.ms-powerpoint': 'PPT',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PPTX',
    'application/msword': 'DOC',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
    'text/plain': 'TXT'
  };
  return (
    <div className="admin-section-content">
      <SectionHeader title="Uploads monitor" description="Audit student uploads and remove invalid or policy-violating materials." />
      <div className="admin-card admin-table-card">
        <div className="admin-table-toolbar">
          <span>{formatNumber(data.pagination?.total)} uploads</span>
          <FilterBar status={status} onStatusChange={onStatusChange} statuses={[
            { value: 'active', label: 'Active uploads' },
            { value: 'removed', label: 'Removed uploads' },
            { value: 'all', label: 'All uploads' }
          ]} />
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Resource</th><th>Uploader</th><th>Category / college</th><th>Format</th><th>Downloads</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {uploads.length ? uploads.map((resource) => (
                <tr key={resource.id}>
                  <td><strong>{resource.title}</strong><small className="admin-cell-subtitle">{formatDate(resource.createdAt)}</small></td>
                  <td>{resource.uploader?.name || '—'}<small className="admin-cell-subtitle">{resource.uploader?.college?.name || ''}</small></td>
                  <td>{resource.category?.name || '—'}<small className="admin-cell-subtitle">{resource.college?.name || ''}</small></td>
                  <td><span className="admin-file-type">{types[resource.fileType] || 'FILE'}</span></td>
                  <td className="admin-number-cell">{formatNumber(resource.downloadCount)}</td>
                  <td><StatusBadge tone={resource.status === 'active' ? 'success' : 'neutral'}>{resource.status}</StatusBadge></td>
                  <td>{resource.status === 'active' && <button className="admin-action-button admin-action-danger" onClick={() => onRemove(resource)}><Trash2 size={14} /> Remove</button>}</td>
                </tr>
              )) : <EmptyTable columns={7} message="No uploads match this search." />}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ReportsSection({ data, status, onStatusChange, onPageChange, onDismiss, onRemove }) {
  const reports = data.reports || [];
  return (
    <div className="admin-section-content">
      <SectionHeader title="Reports moderation queue" description="Review flagged resources, dismiss invalid reports, or remove content that violates platform policies." />
      <div className="admin-list-toolbar">
        <span>{formatNumber(data.pagination?.total)} reports</span>
        <FilterBar status={status} onStatusChange={onStatusChange} statuses={[
          { value: 'open', label: 'Open reports' },
          { value: 'reviewed', label: 'Resource removed' },
          { value: 'dismissed', label: 'Dismissed' },
          { value: 'all', label: 'All reports' }
        ]} />
      </div>
      {reports.length ? (
        <div className="admin-report-list">
          {reports.map((report) => (
            <article className="admin-card admin-report-card" key={report.id}>
              <div className="admin-report-content">
                <div className="admin-report-meta">
                  <StatusBadge tone={report.status === 'open' ? 'danger' : report.status === 'dismissed' ? 'neutral' : 'success'}>{report.status === 'reviewed' ? 'Resource removed' : report.status}</StatusBadge>
                  <time>{formatDate(report.createdAt)}</time>
                </div>
                <h3>{report.resource?.title || 'Resource details unavailable'}</h3>
                <p><strong>Reason:</strong> {report.reason}{report.details ? ` — ${report.details}` : ''}</p>
                <small>
                  {report.reporter?.name && <>Reporter: {report.reporter.name}</>}
                  {report.reporter?.college?.name && ` (${report.reporter.college.name})`}
                  {report.resource?.uploader?.name ? ` · Uploader: ${report.resource.uploader.name}` : ''}
                </small>
              </div>
              {report.status === 'open' && (
                <div className="admin-report-actions">
                  <button className="admin-button admin-button-success" onClick={() => onDismiss(report)}><Check size={15} /> Dismiss report</button>
                  <button className="admin-button admin-button-danger" onClick={() => onRemove(report)}><Trash2 size={15} /> Remove & notify</button>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : <div className="admin-card admin-empty-state"><Flag size={27} /><strong>No reports in this queue</strong><span>There are no reports matching the selected filter.</span></div>}
    </div>
  );
}
