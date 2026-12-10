import { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  Building2,
  Calculator,
  Code2,
  Compass,
  Cpu,
  DownloadCloud,
  FileText,
  FolderOpen,
  GitBranch,
  GraduationCap,
  Landmark,
  ShieldCheck,
  UploadCloud,
  Users
} from 'lucide-react';
import AnimatedCounter from '../components/AnimatedCounter';
import Reveal from '../components/Reveal';
import api from '../services/api';
import '../styles/landing.css';

const NetworkScene = lazy(() => import('../components/NetworkScene'));

const initialStats = {
  colleges: null,
  registeredStudents: null,
  resources: null,
  downloads: null
};
const statKeys = Object.keys(initialStats);

const categoryIcons = {
  'data structures': GitBranch,
  dbms: Building2,
  'operating systems': Cpu,
  aptitude: Calculator,
  'interview questions': GraduationCap,
  'coding practice': Code2
};

const steps = [
  {
    title: 'Share',
    description: 'Upload your lecture notes, lab reports, and projects so students across campuses can build on your work.',
    Icon: UploadCloud
  },
  {
    title: 'Discover',
    description: 'Browse study materials, placement roadmaps, and interview experiences shared by students.',
    Icon: Compass
  },
  {
    title: 'Grow',
    description: 'Master core technical subjects, track placement readiness, and connect with inter-college teams for hackathons and internships.',
    Icon: ArrowUpRight
  }
];

function isCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

export default function HomePage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(initialStats);
  const [statsError, setStatsError] = useState('');
  const [categories, setCategories] = useState([]);
  const [categoriesError, setCategoriesError] = useState('');
  const [colleges, setColleges] = useState([]);
  const [collegesError, setCollegesError] = useState('');

  useEffect(() => {
    let active = true;
    const controllers = new Set();
    const loadStats = async () => {
      const controller = new AbortController();
      controllers.add(controller);
      try {
        const { data } = await api.get('/stats', { signal: controller.signal });
        const nextStats = data.stats;
        if (!nextStats || !statKeys.every((key) => isCount(nextStats[key]))) {
          throw new Error('The stats endpoint returned an invalid totals payload');
        }
        if (active) {
          setStats(nextStats);
          setStatsError('');
        }
      } catch (error) {
        if (active && !controller.signal.aborted) {
          console.error('Unable to load platform statistics:', error);
          setStatsError('Live totals are temporarily unavailable.');
        }
      } finally {
        controllers.delete(controller);
      }
    };

    loadStats();
    const interval = window.setInterval(loadStats, 30000);
    const refreshOnFocus = () => {
      if (document.visibilityState === 'visible') loadStats();
    };
    document.addEventListener('visibilitychange', refreshOnFocus);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshOnFocus);
      controllers.forEach((controller) => controller.abort());
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    api.get('/categories', { params: { featured: true, limit: 6 }, signal: controller.signal })
      .then(({ data }) => {
        if (active) setCategories(data.categories);
      })
      .catch((error) => {
        if (active && !controller.signal.aborted) {
          console.error('Unable to load featured categories:', error);
          setCategoriesError('Categories could not be loaded right now.');
        }
      });

    api.get('/colleges', { params: { limit: 5 }, signal: controller.signal })
      .then(({ data }) => {
        if (active) setColleges(data.colleges);
      })
      .catch((error) => {
        if (active && !controller.signal.aborted) {
          console.error('Unable to load colleges:', error);
          setCollegesError('Colleges could not be loaded right now.');
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return (
    <main className="landing-main">
      <section className="landing-hero">
        <Reveal className="landing-hero-copy">
          <h1>
            One Campus. Thousands of Opportunities. <span>Unlimited</span> Knowledge.
          </h1>
          <p>
            Discover what students across different colleges are learning, share your knowledge, and prepare for your dream career together.
          </p>
          <div className="landing-actions">
            <button className="landing-button landing-button-primary" onClick={() => navigate('/explore')}>
              <Compass size={18} aria-hidden="true" />
              Explore Resources
            </button>
            <button className="landing-button landing-button-secondary" onClick={() => navigate('/register')}>
              Join Now
            </button>
            <button className="landing-button landing-button-secondary" onClick={() => navigate('/upload')}>
              <UploadCloud size={18} aria-hidden="true" />
              Upload Materials
            </button>
          </div>
        </Reveal>

        <Reveal className="network-shell" delay={0.08}>
          <span className="ambient-glow ambient-glow-one" aria-hidden="true" />
          <span className="ambient-glow ambient-glow-two" aria-hidden="true" />
          <Suspense fallback={<div className="network-canvas network-canvas-loading" aria-hidden="true" />}>
            <NetworkScene />
          </Suspense>
          <div className="network-hub" aria-hidden="true">
            <Compass size={31} />
            <span>HUB</span>
          </div>
          <div className="network-label network-label-campus">
            <span className="network-label-icon"><Landmark size={20} /></span>
            <span><strong>{stats.colleges === null ? '—' : stats.colleges.toLocaleString()} Campuses</strong><small>Verified Nodes</small></span>
          </div>
          <div className="network-label network-label-placement">
            <span className="network-label-icon"><GraduationCap size={20} /></span>
            <span><strong>Placements</strong><small>Alumni Prep</small></span>
          </div>
          <div className="network-label network-label-guides">
            <span className="network-label-icon"><BookOpen size={20} /></span>
            <span><strong>Study Guides</strong><small>Peer Curated</small></span>
          </div>
          <div className="network-label network-label-notes">
            <span className="network-label-icon"><FileText size={20} /></span>
            <span><strong>Lecture Notes</strong><small>Instant Access</small></span>
          </div>
        </Reveal>
      </section>

      <Reveal as="section" className="landing-stats" aria-label="Platform statistics">
        <div className="landing-stats-strip">
          <div className="landing-stat">
            <span className="landing-stat-icon"><Building2 size={23} /></span>
            <span><strong><AnimatedCounter value={stats.colleges} /></strong><small>Total Colleges</small></span>
          </div>
          <div className="landing-stat">
            <span className="landing-stat-icon"><Users size={23} /></span>
            <span><strong><AnimatedCounter value={stats.registeredStudents} /></strong><small>Registered Students</small></span>
          </div>
          <div className="landing-stat">
            <span className="landing-stat-icon"><FolderOpen size={23} /></span>
            <span><strong><AnimatedCounter value={stats.resources} /></strong><small>Shared Resources</small></span>
          </div>
          <div className="landing-stat">
            <span className="landing-stat-icon"><DownloadCloud size={23} /></span>
            <span><strong><AnimatedCounter value={stats.downloads} /></strong><small>Total Downloads</small></span>
          </div>
        </div>
        <p className="landing-data-status" role="status">{statsError}</p>
      </Reveal>

      <Reveal as="section" className="landing-section">
        <div className="landing-section-heading">
          <h2>How it works</h2>
        </div>
        <div className="landing-steps">
          {steps.map(({ title, description, Icon }, index) => (
            <Reveal key={title} as="article" className="landing-card landing-step" delay={index * 0.08}>
              <header>
                <h3>{title}</h3>
                <span className="landing-card-icon"><Icon size={21} /></span>
              </header>
              <p>{description}</p>
            </Reveal>
          ))}
        </div>
      </Reveal>

      <Reveal as="section" className="landing-section" id="explore">
        <div className="landing-section-heading">
          <h2>Featured categories</h2>
        </div>
        {categoriesError ? (
          <p className="landing-data-status" role="status">{categoriesError}</p>
        ) : categories.length ? (
          <div className="landing-categories">
            {categories.map((category, index) => {
              const CategoryIcon = categoryIcons[category.name.toLowerCase()] || FolderOpen;
              return (
                <Reveal key={category._id} as="div" delay={index * 0.045}>
                  <button
                    className="landing-card landing-category"
                    onClick={() => navigate(`/explore?category=${encodeURIComponent(category._id)}`)}
                  >
                    <span className="landing-card-icon"><CategoryIcon size={21} /></span>
                    <span className="landing-category-copy">
                      <strong>{category.name}</strong>
                      <small>{category.resourceCount.toLocaleString()} resources</small>
                    </span>
                    <ArrowUpRight className="category-arrow" size={19} aria-hidden="true" />
                  </button>
                </Reveal>
              );
            })}
          </div>
        ) : (
          <p className="landing-empty">{categoriesError || 'Categories will appear here once they are available.'}</p>
        )}
      </Reveal>

      <Reveal as="section" className="landing-section landing-colleges">
        <div className="landing-section-heading">
          <h2>Colleges on the platform</h2>
        </div>
        {collegesError ? (
          <p className="landing-data-status" role="status">{collegesError}</p>
        ) : colleges.length ? (
          <div className="landing-college-row">
            {colleges.map((college, index) => (
              <Reveal key={college._id} as="article" className="landing-card landing-college" delay={index * 0.05}>
                <span className="landing-college-icon"><ShieldCheck size={20} /></span>
                <span><strong>{college.name}</strong><small>{college.studentCount.toLocaleString()} students</small></span>
              </Reveal>
            ))}
          </div>
        ) : (
          <p className="landing-empty">{collegesError || 'Colleges will appear here once they are available.'}</p>
        )}
      </Reveal>
    </main>
  );
}
