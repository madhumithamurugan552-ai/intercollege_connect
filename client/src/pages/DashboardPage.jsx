import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import {
  Award, Bookmark, Briefcase, Building2, Code2, Download, FileUp, GraduationCap,
  History, Landmark, RefreshCw, UploadCloud, UserRound
} from 'lucide-react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import ResourceCard from '../components/ResourceCard';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import api from '../services/api';
import { optimizedImageUrl } from '../utils/imageUrl';
import { downloadResourceFile, getApiErrorMessage } from '../utils/resourceFiles';
import { adjustKnownCount, formatCount, numericValue } from '../utils/realData';

const feeds = [
  { id: 'recentlyUploaded', label: 'Recently Uploaded', emptyTitle: 'No resources have been uploaded yet', emptyDescription: 'Be the first to share study material with students across campuses.' },
  { id: 'trending', label: 'Trending Resources', emptyTitle: 'Nothing is trending yet', emptyDescription: 'Trending resources will appear as students view, like, and download materials.' },
  { id: 'recommended', label: 'Recommended for You', emptyTitle: 'Recommendations are not ready yet', emptyDescription: 'Add your department and academic year to your profile to find relevant resources.' }
];

function CountUp({ value }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduceMotion = useReducedMotion();
  const [count, setCount] = useState(0);

  useEffect(() => {
    const numeric = numericValue(value);
    if (!inView || numeric === null) return undefined;
    if (reduceMotion || numeric === 0) {
      setCount(numeric);
      return undefined;
    }
    let frame;
    const start = performance.now();
    const duration = 850;
    const update = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      setCount(Math.floor((1 - (1 - progress) ** 3) * numeric));
      if (progress < 1) frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduceMotion, value]);

  return <span ref={ref}>{numericValue(value) === null ? '—' : count.toLocaleString()}</span>;
}

function DashboardSection({ title, icon: Icon, action, children, className = '' }) {
  return (
    <motion.section
      className={`dashboard-panel ${className}`}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.35 }}
    >
      <header className="dashboard-panel-heading">
        <h2>{title}</h2>
        {action || (Icon && <Icon size={19} aria-hidden="true" />)}
      </header>
      {children}
    </motion.section>
  );
}

function formatRelativeDate(date) {
  if (!date) return '';
  const elapsed = Math.max(0, Date.now() - new Date(date).getTime());
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function CompactResourceList({ resources, emptyTitle, emptyDescription, onRemove }) {
  if (!resources.length) {
    return (
      <div className="dashboard-empty compact">
        <EmptyState title={emptyTitle} description={emptyDescription} />
        <Link to="/explore">Explore resources</Link>
      </div>
    );
  }
  return (
    <ul className="dashboard-compact-list">
      {resources.map((resource) => (
        <li key={resource._id}>
          <div className="dashboard-compact-copy">
            <Link to={`/resources/${resource._id}`}>{resource.title}</Link>
            <span>{[resource.category?.name, resource.college?.name].filter(Boolean).join(' · ') || resource.department}</span>
          </div>
          {onRemove
            ? <button type="button" aria-label={`Remove ${resource.title} from saved resources`} onClick={() => onRemove(resource)}><Bookmark size={16} fill="currentColor" /></button>
            : <Link className="dashboard-chevron" to={`/resources/${resource._id}`} aria-label={`Open ${resource.title}`}>›</Link>}
        </li>
      ))}
    </ul>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [dashboard, setDashboard] = useState(null);
  const [activeFeed, setActiveFeed] = useState('recentlyUploaded');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState('');
  const [retry, setRetry] = useState(0);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/dashboard');
      setDashboard(data);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Your dashboard could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [retry]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const currentFeed = useMemo(() => feeds.find(({ id }) => id === activeFeed) || feeds[0], [activeFeed]);

  const updateResourceEverywhere = useCallback((resourceId, update) => {
    setDashboard((current) => {
      if (!current) return current;
      const next = { ...current };
      ['recentlyUploaded', 'trending', 'recommended', 'savedResources'].forEach((key) => {
        next[key] = (current[key] || []).map((resource) => String(resource._id) === String(resourceId)
          ? { ...resource, ...update(resource) }
          : resource);
      });
      next.recentlyViewed = (current.recentlyViewed || []).map((item) => String(item.resource?._id) === String(resourceId)
        ? { ...item, resource: { ...item.resource, ...update(item.resource) } }
        : item);
      return next;
    });
  }, []);

  const toggleResource = async (resource, kind) => {
    const field = kind === 'like' ? 'likedByMe' : 'bookmarkedByMe';
    const wasActive = Boolean(resource[field]);
    try {
      await api.request({
        method: wasActive ? 'delete' : 'post',
        url: `/resources/${resource._id}/${kind}`
      });
      updateResourceEverywhere(resource._id, (item) => ({
        [field]: !wasActive,
        ...(kind === 'like' ? { likesCount: adjustKnownCount(item.likesCount, wasActive ? -1 : 1) } : {})
      }));
      if (kind === 'bookmark') {
        setDashboard((current) => current && ({
          ...current,
          stats: { ...current.stats, savedResources: Math.max(0, current.stats.savedResources + (wasActive ? -1 : 1)) },
          savedResources: wasActive
            ? current.savedResources.filter((item) => String(item._id) !== String(resource._id))
            : [{ ...resource, bookmarkedByMe: true }, ...current.savedResources].slice(0, 5)
        }));
      }
    } catch (requestError) {
      showToast(requestError.response?.data?.message || `Could not update ${kind}.`, 'error');
    }
  };

  const handleDownload = async (resource) => {
    setDownloadingId(resource._id);
    try {
      await downloadResourceFile(api, resource);
      updateResourceEverywhere(resource._id, (item) => ({ downloadCount: adjustKnownCount(item.downloadCount, 1) }));
      if (String(resource.uploader?._id) === String(dashboard?.profile?._id)) {
        setDashboard((current) => current && ({
          ...current,
          stats: { ...current.stats, downloadsReceived: current.stats.downloadsReceived + 1 }
        }));
      }
      showToast('Your download is ready.');
    } catch (requestError) {
      showToast(await getApiErrorMessage(requestError, 'The resource could not be downloaded.'), 'error');
    } finally {
      setDownloadingId('');
    }
  };

  const removeSavedResource = (resource) => toggleResource(resource, 'bookmark');
  const profile = dashboard?.profile || user;
  const collegeName = typeof profile?.college === 'object' ? profile.college?.name : profile?.college;
  const activeResources = dashboard?.[currentFeed.id] || [];
  const placementUpdates = (dashboard?.placementUpdates || []).filter((update) => (
    update.type === 'resource' ? Boolean(update.resource?.title) : Boolean(update.experience?.role)
  ));
  const initials = (profile?.name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  if (loading && !dashboard) {
    return <main className="dashboard-page"><div className="dashboard-container"><div className="dashboard-loading" role="status"><span />Loading your dashboard…</div></div></main>;
  }

  return (
    <main className="dashboard-page">
      <div className="dashboard-container">
        <motion.section
          className="dashboard-welcome"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          aria-label="Student welcome"
        >
          <div className="dashboard-profile">
            <div className="dashboard-avatar" aria-hidden="true">
              {profile?.avatar ? <img src={optimizedImageUrl(profile.avatar, 128)} alt="" loading="lazy" decoding="async" /> : initials || <UserRound size={25} />}
            </div>
            <div className="dashboard-welcome-copy">
              <div className="dashboard-name-line">
                <h1>{profile?.name ? `Welcome back, ${profile.name}` : 'Welcome back'}</h1>
                {profile?.badge && <span className="dashboard-badge"><Award size={14} />{profile.badge}</span>}
              </div>
              <div className="dashboard-profile-meta">
                {collegeName && <span><Landmark size={15} />{collegeName}</span>}
                {profile?.department && <span><Code2 size={15} />{profile.department}</span>}
                {profile?.academicYear && <span><GraduationCap size={15} />Year {profile.academicYear}</span>}
              </div>
            </div>
          </div>
          <Link className="dashboard-upload-button" to="/upload"><UploadCloud size={18} />Quick Upload</Link>
        </motion.section>

        {error && (
          <div className="dashboard-error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => setRetry((count) => count + 1)}><RefreshCw size={15} />Try again</button>
          </div>
        )}

        <section className="dashboard-stats" aria-label="Your contribution metrics">
          {[
            { label: 'Uploaded Resources', value: dashboard?.stats?.uploadedResources ?? null, icon: FileUp, accent: 'blue' },
            { label: 'Downloads Received', value: dashboard?.stats?.downloadsReceived ?? null, icon: Download, accent: 'red' },
            { label: 'Saved Resources', value: dashboard?.stats?.savedResources ?? null, icon: Bookmark, accent: 'blue' }
          ].map(({ label, value, icon: Icon, accent }) => (
            <motion.article className="dashboard-stat-card" key={label} whileHover={{ y: -3 }}>
              <span className={`dashboard-stat-icon ${accent}`}><Icon size={22} /></span>
              <div><p>{label}</p><strong><CountUp value={value} /></strong></div>
            </motion.article>
          ))}
        </section>

        <div className="dashboard-columns">
          <section className="dashboard-feed-column">
            <div className="dashboard-feed-tabs" role="tablist" aria-label="Resource feeds">
              {feeds.map((feed) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeFeed === feed.id}
                  className={activeFeed === feed.id ? 'is-selected' : ''}
                  key={feed.id}
                  onClick={() => setActiveFeed(feed.id)}
                >{feed.label}</button>
              ))}
            </div>
            <div role="tabpanel" aria-label={currentFeed.label} className="dashboard-feed-panel">
              {loading && dashboard
                ? <div className="dashboard-loading"><span />Refreshing feed…</div>
                : activeResources.length
                  ? <AnimatePresence mode="popLayout">
                    {activeResources.map((resource) => (
                      <ResourceCard
                        key={resource._id}
                        resource={resource}
                        onToggle={toggleResource}
                        onDownload={handleDownload}
                        downloading={downloadingId === resource._id}
                      />
                    ))}
                  </AnimatePresence>
                  : <div className="dashboard-empty">
                    <EmptyState title={currentFeed.emptyTitle} description={currentFeed.emptyDescription} />
                    <Link to="/explore">Explore resources</Link>
                  </div>}
            </div>
          </section>

          <aside className="dashboard-side-column">
            <DashboardSection title="Latest Placement Updates" icon={Briefcase}>
              {placementUpdates.length
                ? <ul className="dashboard-updates">
                  {placementUpdates.map((update, index) => {
                    const title = update.type === 'resource'
                      ? update.resource?.title
                      : update.experience?.role;
                    const companyName = update.company?.name;
                    const target = update.type === 'resource' && update.resource?._id
                      ? `/resources/${update.resource._id}`
                      : update.company?.slug ? `/placements/${update.company.slug}` : null;
                    const label = [companyName, title].filter(Boolean).join(' · ');
                    return (
                      <li key={`${update.type}-${update.resource?._id || update.experience?._id || index}`}>
                        <span className="dashboard-company-mark">{companyName ? companyName.slice(0, 2).toUpperCase() : <Building2 size={16} />}</span>
                        <div>{target ? <Link to={target}>{label}</Link> : <strong>{label}</strong>}<span>{formatRelativeDate(update.createdAt)}</span></div>
                      </li>
                    );
                  })}
                </ul>
                : <div className="dashboard-empty compact"><EmptyState title="No placement updates yet" description="New company materials and interview experiences will show here." /><Link to="/placements">Explore companies</Link></div>}
            </DashboardSection>

            <DashboardSection title="Saved Resources" icon={Bookmark}>
              <CompactResourceList
                resources={dashboard?.savedResources || []}
                emptyTitle="Nothing saved yet"
                emptyDescription="Bookmark useful resources and they will be collected here."
                onRemove={removeSavedResource}
              />
              <Link className="dashboard-section-link" to="/explore">Explore more resources</Link>
            </DashboardSection>

            <DashboardSection title="Recently Viewed" icon={History}>
              {dashboard?.recentlyViewed?.length
                ? <ul className="dashboard-history-list">
                  {dashboard.recentlyViewed.map(({ resource, viewedAt }) => (
                    <li key={resource._id}>
                      <Link to={`/resources/${resource._id}`}>{resource.title}</Link>
                      <span>{formatRelativeDate(viewedAt)}</span>
                    </li>
                  ))}
                </ul>
                : <div className="dashboard-empty compact"><EmptyState title="Your history is clear" description="Resources you open will appear here for quick access." /><Link to="/explore">Find a resource</Link></div>}
            </DashboardSection>
          </aside>
        </div>
      </div>
    </main>
  );
}
