import { Link, useLocation } from 'react-router-dom';

export default function Footer() {
  const { pathname } = useLocation();

  if (pathname === '/') {
    return (
      <footer className="site-footer landing-footer">
        <div className="page-shell landing-footer-inner">
          <p>Share What You Know. Learn What Others Know. Grow Together.</p>
          <nav aria-label="Footer navigation">
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
          </nav>
          <span>© {new Date().getFullYear()} InterCollege Connect</span>
        </div>
      </footer>
    );
  }

  return (
    <footer className="site-footer">
      <div className="page-shell footer-inner">
        <Link className="brand" to="/">
          <span className="brand-mark"><img className="brand-logo" src="/logo.webp" alt="" /></span>
          <span>intercollege<span className="brand-accent">.</span></span>
        </Link>
        <p>Built for students, shared across campuses.</p>
        <span className="footer-copy">© {new Date().getFullYear()} InterCollege Connect</span>
      </div>
    </footer>
  );
}
