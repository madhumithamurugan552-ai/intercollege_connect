import { useEffect, useState } from 'react';
import { FileClock } from 'lucide-react';
import Pagination from './Pagination';
import api from '../services/api';
import { formatCount } from '../utils/realData';

const dateLabel = (value) => value
  ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
  : '—';

export default function AdminAuditLogSection({ refreshKey = 0 }) {
  const [filters, setFilters] = useState({ action: '', targetUserId: '', from: '', to: '' });
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => setPage(1), [filters]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get('/admin/audit-logs', {
      params: {
        page,
        limit: 25,
        ...(filters.action ? { action: filters.action } : {}),
        ...(filters.targetUserId ? { targetUserId: filters.targetUserId } : {}),
        ...(filters.from ? { from: filters.from } : {}),
        ...(filters.to ? { to: filters.to } : {})
      }
    }).then(({ data }) => {
      if (!active) return;
      setLogs(data.auditLogs || []);
      setPagination(data.pagination || { page: 1, pages: 0, total: 0 });
      setError('');
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'Audit log could not be loaded.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filters, page, refresh, refreshKey]);

  const setField = (field, value) => setFilters((current) => ({ ...current, [field]: value }));

  return (
    <div className="admin-section-content student-audit-section">
      <div className="admin-card admin-table-card">
        <div className="student-audit-heading">
          <div><h3><FileClock size={17} /> Administrative activity</h3><p>Read-only record of student profile access and account management actions.</p></div>
          <button type="button" className="admin-button admin-button-outline" onClick={() => setRefresh((value) => value + 1)}>Refresh</button>
        </div>
        <div className="student-audit-filters">
          <label><span>Action</span><select value={filters.action} onChange={(event) => setField('action', event.target.value)}>
            <option value="">All actions</option>
            <option value="view_profile">Profile viewed</option>
            <option value="edit_profile">Profile edited</option>
            <option value="suspend">Student suspended</option>
            <option value="activate">Student activated</option>
            <option value="verify_email">Email verified</option>
            <option value="send_reset_email">Password reset sent</option>
            <option value="delete_account">Account deleted</option>
            <option value="export_users">Students exported</option>
            <option value="bulk_suspend">Bulk suspend</option>
            <option value="bulk_activate">Bulk activate</option>
            <option value="bulk_delete">Bulk delete</option>
          </select></label>
          <label><span>Target user ID</span><input value={filters.targetUserId} onChange={(event) => setField('targetUserId', event.target.value)} placeholder="Filter by UUID" /></label>
          <label><span>From</span><input type="date" value={filters.from} onChange={(event) => setField('from', event.target.value)} /></label>
          <label><span>To</span><input type="date" value={filters.to} onChange={(event) => setField('to', event.target.value)} /></label>
        </div>
        <div className="student-table-meta"><span>{formatCount(pagination.total)} audit events</span><span>Records are read-only</span></div>
        {error && <div className="admin-error-banner" role="alert">{error}</div>}
        <div className="admin-table-wrap">
          <table className="admin-table student-audit-table">
            <thead><tr><th>Time</th><th>Administrator</th><th>Action</th><th>Target user</th><th>Details</th><th>IP address</th></tr></thead>
            <tbody>
              {loading ? Array.from({ length: 5 }, (_, index) => <tr key={index}><td colSpan="6"><span className="student-skeleton-line" /></td></tr>)
                : logs.length ? logs.map((log) => (
                  <tr key={log.id}>
                    <td>{dateLabel(log.createdAt)}</td>
                    <td>{log.admin?.name || 'Former administrator'}<small className="admin-cell-subtitle">{log.admin?.email || log.adminId || '—'}</small></td>
                    <td><span className="admin-status admin-status-neutral">{log.action.replace(/_/g, ' ')}</span></td>
                    <td className="admin-mono">{log.targetUserId || '—'}</td>
                    <td className="student-audit-details">{Object.keys(log.details || {}).length ? JSON.stringify(log.details) : '—'}</td>
                    <td className="admin-mono">{log.ipAddress || '—'}</td>
                  </tr>
                )) : <tr><td colSpan="6" className="admin-table-empty">{error ? 'Unable to load audit events.' : 'No audit events match these filters.'}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="student-pagination">
          <span>Page {pagination.page || page} of {pagination.pages || 1}</span>
          <Pagination page={pagination.page || page} pages={pagination.pages || 0} onChange={setPage} />
        </div>
      </div>
    </div>
  );
}
