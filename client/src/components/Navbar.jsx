import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Building2, LogOut, MapPin, Menu, Moon, ShieldCheck, Sun, UserRound, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import GradientButton from './GradientButton';
import api from '../services/api';

export default function Navbar() {
  const { user, logout, updateUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const isLanding = pathname === '/';
  const collegeName = typeof user?.college === 'object' ? user.college?.name : user?.college;

  const signOut = () => {
    logout();
    navigate('/');
  };

  const switchTheme = async () => {
    if (!user) {
      toggleTheme();
      return;
    }
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    try {
      const { data } = await api.put('/users/me', { theme: nextTheme });
      updateUser(data.user);
      toggleTheme();
    } catch (error) {
      showToast(error.response?.data?.message || 'Your theme preference could not be saved.', 'error');
    }
  };

  return (
    <header className="site-header">
      <nav className="navbar page-shell" aria-label="Main navigation">
        <Link className="brand" to="/" aria-label="InterCollege Connect home">
          <span className="brand-mark"><img className="brand-logo" src="/logo.webp" alt="" /></span>
          <span>InterCollege Connect</span>
        </Link>
        <div className={`nav-links${menuOpen ? ' nav-links-open' : ''}`} onClick={() => setMenuOpen(false)}>
          {user && <NavLink to="/dashboard">Dashboard</NavLink>}
          <NavLink to="/explore">Explore</NavLink>
          <NavLink to="/colleges">Colleges</NavLink>
          <NavLink to="/placements">Placements</NavLink>
          <NavLink to="/upload">Upload</NavLink>
        </div>
        <div className="nav-actions">
          {!isLanding && (
            <button className="icon-button theme-toggle" onClick={switchTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          )}
          {user ? (
            <div className="account-menu-wrap">
              <button className="account-avatar" type="button" aria-label="Open account menu" aria-expanded={accountMenuOpen}
                onClick={() => setAccountMenuOpen((open) => !open)}>
                {user.name?.trim()?.charAt(0).toUpperCase() || <UserRound size={17} />}
              </button>
              {accountMenuOpen && (
                <div className="account-menu" role="menu">
                  <strong className="account-menu-name">{user.name}</strong>
                  {collegeName && <span className="account-menu-detail"><Building2 size={14} />{collegeName}</span>}
                  {user.department && <span className="account-menu-detail"><MapPin size={14} />{user.department}</span>}
                  <NavLink to="/bookmarks" role="menuitem" onClick={() => setAccountMenuOpen(false)}>Saved resources</NavLink>
                  <NavLink to="/profile" role="menuitem" onClick={() => setAccountMenuOpen(false)}>Profile</NavLink>
                  {user.role === 'admin' && <NavLink to="/admin" role="menuitem" onClick={() => setAccountMenuOpen(false)}><ShieldCheck size={15} /> Admin console</NavLink>}
                  <button type="button" role="menuitem" onClick={signOut}><LogOut size={15} /> Logout</button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link className="nav-login" to="/login">Login</Link>
              <GradientButton className="nav-cta" onClick={() => navigate('/register')}>Join Now</GradientButton>
            </>
          )}
          <button className="landing-menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen}>
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </nav>
    </header>
  );
}
