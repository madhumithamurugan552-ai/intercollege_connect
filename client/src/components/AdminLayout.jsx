import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  ChevronRight,
  FileUp,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Search,
  ShieldAlert,
  Users,
  X
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import api from '../services/api';

const navigation = [
  { key: 'overview', label: 'Overview', path: '/admin', icon: LayoutDashboard },
  { key: 'students', label: 'Students', path: '/admin/students', icon: Users },
  { key: 'audit-logs', label: 'Audit Log', path: '/admin/audit-log', icon: ListChecks },
  { key: 'colleges', label: 'Colleges', path: '/admin/colleges', icon: Building2 },
  { key: 'uploads', label: 'Uploads', path: '/admin/uploads', icon: FileUp },
  { key: 'reports', label: 'Reports', path: '/admin/reports', icon: ShieldAlert },
  { key: 'categories', label: 'Categories', path: '/admin/categories', icon: FolderKanban },
  { key: 'statistics', label: 'Statistics', path: '/admin/statistics', icon: BarChart3 }
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [pendingReports, setPendingReports] = useState(null);
  const activeSection = navigation.find(({ path }) => path === location.pathname)?.key || 'overview';
  const currentTitle = navigation.find(({ key }) => key === activeSection)?.label || 'Overview';

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setQuery(params.get('q') || '');
  }, [location.search]);

  useEffect(() => {
    let active = true;
    api.get('/admin/reports', { params: { status: 'open', limit: 1 } })
      .then(({ data }) => {
        if (active) setPendingReports(data.pagination.total);
      })
      .catch(() => {
        if (active) setPendingReports(null);
      });
    return () => { active = false; };
  }, [location.pathname]);

  const submitSearch = (event) => {
    event.preventDefault();
    const destination = activeSection === 'overview' || activeSection === 'statistics'
      ? '/admin/students'
      : navigation.find(({ key }) => key === activeSection)?.path || '/admin';
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    navigate(`${destination}${params.size ? `?${params}` : ''}`);
  };

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="admin-shell">
      {sidebarOpen && <button className="admin-sidebar-scrim" aria-label="Close admin navigation" onClick={closeSidebar} />}
      <aside className={`admin-sidebar${sidebarOpen ? ' admin-sidebar-open' : ''}`}>
        <div className="admin-brand">
          <Link to="/" className="admin-brand-link" onClick={closeSidebar}>
            <span className="admin-brand-mark"><img className="brand-logo" src="/logo.webp" alt="" /></span>
            <span>
              <strong>InterCollege</strong>
              <small>ADMIN CONSOLE</small>
            </span>
          </Link>
          <button className="admin-mobile-close" aria-label="Close navigation" onClick={closeSidebar}><X size={19} /></button>
        </div>
        <nav className="admin-nav" aria-label="Admin sections">
          {navigation.map(({ key, label, path, icon: Icon }) => (
            <NavLink
              key={key}
              end={key === 'overview'}
              to={path}
              className={({ isActive }) => `admin-nav-link${isActive ? ' admin-nav-link-active' : ''}`}
              onClick={closeSidebar}
            >
              <Icon size={17} />
              <span>{label}</span>
              {key === 'reports' && pendingReports > 0 && <span className="admin-nav-count">{pendingReports}</span>}
              <ChevronRight className="admin-nav-chevron" size={15} />
            </NavLink>
          ))}
        </nav>
        <div className="admin-sidebar-footer">
          <span className="admin-system-dot" />
          <div>
            <strong>Admin access enabled</strong>
            <small>Platform controls are restricted to administrators.</small>
          </div>
        </div>
      </aside>

      <div className="admin-workspace">
        <header className="admin-topbar">
          <div className="admin-topbar-title">
            <button className="admin-mobile-menu" aria-label="Open admin navigation" onClick={() => setSidebarOpen(true)}><Menu size={20} /></button>
            <h1>{currentTitle}</h1>
            <span className="admin-role-badge"><ShieldAlert size={14} /> Admin</span>
          </div>
          <div className="admin-topbar-actions">
            <form className={`admin-global-search${searchOpen ? ' admin-global-search-open' : ''}`} onSubmit={submitSearch}>
              <button type="button" className="admin-search-toggle" aria-label={searchOpen ? 'Close search' : 'Open search'} onClick={() => setSearchOpen((open) => !open)}>
                {searchOpen ? <X size={16} /> : <Search size={16} />}
              </button>
              <Search className="admin-search-desktop-icon" size={16} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search current admin section"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search students, colleges, uploads..."
              />
            </form>
            <button className="admin-icon-button" onClick={() => navigate('/admin/reports')} aria-label="Open reports">
              <ShieldAlert size={17} />
              {pendingReports > 0 && <span className="admin-notification-dot" />}
            </button>
            <div className="admin-account">
              <span className="admin-account-avatar">{user?.name?.trim()?.slice(0, 1).toUpperCase()}</span>
              <span className="admin-account-copy">{user?.name && <strong>{user.name}</strong>}<small>Platform administrator</small></span>
              <button className="admin-icon-button admin-logout" onClick={logout} aria-label="Log out"><LogOut size={16} /></button>
            </div>
          </div>
        </header>
        <main className="admin-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
