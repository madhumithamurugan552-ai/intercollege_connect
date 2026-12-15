import { GraduationCap, Landmark } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function AuthFrame({ children }) {
  return (
    <main className="auth-page auth-design page-shell">
      <aside className="auth-brand-panel">
        <Link className="auth-brand" to="/" aria-label="InterCollege Connect home">
          <span className="auth-brand-mark"><img className="brand-logo" src="/logo.webp" alt="" /></span>
          <span>InterCollege Connect</span>
        </Link>
        <div className="auth-brand-copy">
          <span className="eyebrow">A community without campus borders</span>
          <h1>Share What You Know. Learn What Others Know. <span className="gradient-text">Grow Together.</span></h1>
          <p>Connect with students across campuses to share study guides, placement roadmaps, and interview insights.</p>
        </div>
        <div className="auth-network-card" aria-label="Network connecting students and campuses">
          <svg viewBox="0 0 480 320" role="img" aria-hidden="true">
            <defs>
              <linearGradient id="authLineGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1E6BFF" /><stop offset="100%" stopColor="#22D3EE" />
              </linearGradient>
              <linearGradient id="authWarmGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#A84240" /><stop offset="100%" stopColor="#1E6BFF" />
              </linearGradient>
              <filter id="authGlow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>
            <ellipse cx="240" cy="160" rx="175" ry="102" fill="none" stroke="url(#authLineGrad)" strokeWidth="1" opacity=".3" transform="rotate(-12 240 160)" />
            <ellipse cx="240" cy="160" rx="130" ry="76" fill="none" stroke="url(#authWarmGrad)" strokeWidth="1" opacity=".26" transform="rotate(15 240 160)" />
            <path d="M240 160 96 74M240 160 384 74M240 160 96 246M240 160 384 246M96 74h288M96 246h288" fill="none" stroke="url(#authLineGrad)" strokeWidth="2" className="auth-network-line" filter="url(#authGlow)" />
            <g filter="url(#authGlow)">
              <circle cx="240" cy="160" r="24" fill="#1E6BFF" />
              <circle cx="96" cy="74" r="14" fill="var(--surface-solid)" stroke="#1E6BFF" strokeWidth="2" />
              <circle cx="384" cy="74" r="14" fill="var(--surface-solid)" stroke="#A84240" strokeWidth="2" />
              <circle cx="96" cy="246" r="14" fill="var(--surface-solid)" stroke="#A84240" strokeWidth="2" />
              <circle cx="384" cy="246" r="14" fill="var(--surface-solid)" stroke="#1E6BFF" strokeWidth="2" />
            </g>
          </svg>
          <span className="auth-network-label auth-network-label-top"><Landmark size={15} /> Campus Community</span>
          <span className="auth-network-label auth-network-label-bottom"><GraduationCap size={16} /> Career Preparation</span>
        </div>
        <p className="auth-brand-note">Built for students sharing knowledge across campuses.</p>
      </aside>
      <section className="auth-panel-wrap">
        <div className="auth-panel glass-card">{children}</div>
      </section>
    </main>
  );
}
