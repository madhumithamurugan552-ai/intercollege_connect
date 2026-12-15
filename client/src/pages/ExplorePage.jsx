import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  BookOpen, Search, SlidersHorizontal
} from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import ResourceCard from '../components/ResourceCard';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import api from '../services/api';
import { downloadResourceFile, getApiErrorMessage } from '../utils/resourceFiles';
import { adjustKnownCount } from '../utils/realData';

const sortLabels = {
  newest: 'Newest',
  trending: 'Trending',
  mostDownloaded: 'Most Downloaded',
  topRated: 'Top Rated'
};
function ResourceSkeleton() {
  return (
    <div className="explore-skeleton" aria-hidden="true">
      <span /><span /><span /><span />
    </div>
  );
}

export default function ExplorePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryString = searchParams.toString();
  const params = useMemo(() => new URLSearchParams(queryString), [queryString]);
  const type = params.get('type') || 'academic';
  const [searchInput, setSearchInput] = useState(params.get('q') || '');
  const [resources, setResources] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [categories, setCategories] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [metadataError, setMetadataError] = useState('');
  const [pageError, setPageError] = useState('');
  const [metadataLoading, setMetadataLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState('');
  const [retry, setRetry] = useState(0);

  const updateQuery = useCallback((updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === '' || value === null || value === undefined) next.delete(key);
      else next.set(key, String(value));
    });
    if (!Object.prototype.hasOwnProperty.call(updates, 'page')) next.delete('page');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    setSearchInput(params.get('q') || '');
  }, [params]);

  useEffect(() => {
    const currentQuery = params.get('q') || '';
    if (searchInput === currentQuery) return undefined;
    const timer = window.setTimeout(() => updateQuery({ q: searchInput }), 350);
    return () => window.clearTimeout(timer);
  }, [searchInput, params, updateQuery]);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/categories?limit=30'),
      api.get('/colleges?limit=100')
    ]).then(([categoryResponse, collegeResponse]) => {
      if (!active) return;
      setCategories(categoryResponse.data.categories || []);
      setColleges(collegeResponse.data.colleges || []);
      setMetadataError('');
    }).catch((error) => {
      if (active) setMetadataError(error.response?.data?.message || 'Filters could not be loaded. Please try again.');
    }).finally(() => {
      if (active) setMetadataLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const requestParams = new URLSearchParams(queryString);
    if (!requestParams.has('type')) requestParams.set('type', type);
    api.get(`/resources?${requestParams.toString()}`).then(({ data }) => {
      if (!active) return;
      setResources(data.resources || []);
      setPagination(data.pagination || { page: 1, pages: 0, total: 0 });
      setPageError('');
    }).catch((error) => {
      if (active) setPageError(error.response?.data?.message || 'Resources could not be loaded. Please try again.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [queryString, retry, type]);

  const visibleCategories = categories.filter((category) => category.type === type);
  const universities = [...new Set(colleges.map(({ university }) => university).filter(Boolean))].sort();
  const selectedCategory = params.get('category') || '';

  const promptLogin = (message) => {
    showToast(message, 'error');
    navigate('/login', { state: { from: location } });
  };

  const toggleResource = async (resource, kind) => {
    if (!user) {
      promptLogin(`Sign in to ${kind === 'like' ? 'like' : 'bookmark'} resources.`);
      return;
    }
    const field = kind === 'like' ? 'likedByMe' : 'bookmarkedByMe';
    const endpoint = `/resources/${resource._id}/${kind}`;
    const wasActive = Boolean(resource[field]);
    setResources((current) => current.map((item) => item._id === resource._id
      ? { ...item, [field]: !wasActive, ...(kind === 'like' ? { likesCount: adjustKnownCount(item.likesCount, wasActive ? -1 : 1) } : {}) }
      : item));
    try {
      await api.request({ method: wasActive ? 'delete' : 'post', url: endpoint });
    } catch (error) {
      setResources((current) => current.map((item) => item._id === resource._id
        ? { ...item, [field]: wasActive, ...(kind === 'like' ? { likesCount: resource.likesCount } : {}) }
        : item));
      showToast(error.response?.data?.message || `Could not update ${kind}.`, 'error');
    }
  };

  const handleDownload = async (resource) => {
    if (!user) {
      promptLogin('Sign in to download this resource.');
      return;
    }
    setDownloadingId(resource._id);
    try {
      await downloadResourceFile(api, resource);
      setResources((current) => current.map((item) => item._id === resource._id
        ? { ...item, downloadCount: adjustKnownCount(item.downloadCount, 1) }
        : item));
      showToast('Your download is ready.');
    } catch (error) {
      showToast(await getApiErrorMessage(error, 'The resource could not be downloaded.'), 'error');
    } finally {
      setDownloadingId('');
    }
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams({ type }), { replace: true });
  };

  return (
    <main className="explore-page">
      <div className="explore-container">
        <section className="explore-heading-block">
          <div className="explore-title-row">
            <div>
              <span className="explore-eyebrow"><BookOpen size={15} /> Knowledge, shared across campuses</span>
              <h1>Explore Resources</h1>
              <p>Discover notes, guides, and opportunities contributed by students like you.</p>
            </div>
            <div className="explore-mode-switch" role="tablist" aria-label="Resource track">
              {['academic', 'placement'].map((mode) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={type === mode}
                  className={type === mode ? 'is-selected' : ''}
                  key={mode}
                  onClick={() => updateQuery({ type: mode, category: '' })}
                >{mode === 'academic' ? 'Academic' : 'Placement'}</button>
              ))}
            </div>
          </div>

          <label className="explore-search">
            <Search size={20} aria-hidden="true" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by title, subject, college, or contributor…"
              aria-label="Search resources"
            />
            {searchInput && <button type="button" onClick={() => setSearchInput('')} aria-label="Clear search">×</button>}
          </label>

          <div className="explore-category-chips" aria-label={`${type} categories`}>
            <button type="button" className={!selectedCategory ? 'is-selected' : ''} onClick={() => updateQuery({ category: '' })}>
              All {type === 'academic' ? 'Academic' : 'Placement'}
            </button>
            {visibleCategories.map((category) => (
              <button
                type="button"
                key={category._id}
                className={selectedCategory === category._id ? 'is-selected' : ''}
                onClick={() => updateQuery({ category: selectedCategory === category._id ? '' : category._id })}
              >{category.name}</button>
            ))}
            {!metadataLoading && !visibleCategories.length && <span className="explore-muted">No categories available</span>}
          </div>
        </section>

        {metadataError && <p className="explore-inline-error" role="alert">{metadataError}</p>}

        <div className="explore-workspace">
          <aside className="explore-filters" aria-label="Resource filters">
            <div className="explore-filter-heading">
              <h2><SlidersHorizontal size={17} /> Filters</h2>
              <button type="button" onClick={clearFilters}>Clear filters</button>
            </div>

            <label className="explore-field">
              <span>College</span>
              <select value={params.get('college') || ''} onChange={(event) => updateQuery({ college: event.target.value })}>
                <option value="">All colleges</option>
                {colleges.map((college) => <option value={college._id} key={college._id}>{college.name}</option>)}
              </select>
            </label>
            <label className="explore-field">
              <span>University</span>
              <select value={params.get('university') || ''} onChange={(event) => updateQuery({ university: event.target.value })}>
                <option value="">All universities</option>
                {universities.map((university) => <option value={university} key={university}>{university}</option>)}
              </select>
            </label>
            <label className="explore-field">
              <span>Department</span>
              <input value={params.get('department') || ''} onChange={(event) => updateQuery({ department: event.target.value })} placeholder="Enter department" />
            </label>
            <fieldset className="explore-filter-group">
              <legend>Academic year</legend>
              {[1, 2, 3, 4].map((year) => (
                <label key={year}>
                  <input
                    type="radio"
                    name="academicYear"
                    checked={params.get('academicYear') === String(year)}
                    onChange={() => updateQuery({ academicYear: params.get('academicYear') === String(year) ? '' : year })}
                    onClick={(event) => {
                      if (params.get('academicYear') === String(year)) {
                        event.preventDefault();
                        updateQuery({ academicYear: '' });
                      }
                    }}
                  />
                  <span>{year}{year === 1 ? 'st' : year === 2 ? 'nd' : year === 3 ? 'rd' : 'th'} year</span>
                </label>
              ))}
            </fieldset>
            <label className="explore-field">
              <span>Subject</span>
              <input value={params.get('subject') || ''} onChange={(event) => updateQuery({ subject: event.target.value })} placeholder="Enter subject" />
            </label>
            <label className="explore-field">
              <span>Category</span>
              <select value={selectedCategory} onChange={(event) => updateQuery({ category: event.target.value })}>
                <option value="">All categories</option>
                {visibleCategories.map((category) => <option value={category._id} key={category._id}>{category.name}</option>)}
              </select>
            </label>
            <label className="explore-field">
              <span>Company</span>
              <input value={params.get('company') || ''} onChange={(event) => updateQuery({ company: event.target.value })} placeholder="Enter company name" />
            </label>
          </aside>

          <section className="explore-results" aria-label="Resources">
            <div className="explore-results-heading">
              <p>
                Showing <strong>{loading ? '—' : resources.length}</strong> of <strong>{loading ? '—' : pagination.total.toLocaleString()}</strong> resources
              </p>
              <label className="explore-sort">
                <span>Sort by</span>
                <select value={params.get('sort') || 'newest'} onChange={(event) => updateQuery({ sort: event.target.value })}>
                  {Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>

            {pageError ? (
              <div className="explore-error-card" role="alert">
                <p>{pageError}</p>
                <button type="button" onClick={() => setRetry((current) => current + 1)}>Try again</button>
              </div>
            ) : loading ? (
              <div className="explore-grid" aria-busy="true">
                {Array.from({ length: 6 }, (_, index) => <ResourceSkeleton key={index} />)}
              </div>
            ) : resources.length ? (
              <AnimatePresence mode="popLayout">
                <div className="explore-grid">
                  {resources.map((resource) => (
                    <ResourceCard
                      key={resource._id}
                      resource={resource}
                      onToggle={toggleResource}
                      onDownload={handleDownload}
                      downloading={downloadingId === resource._id}
                      showContributorAvatar={false}
                    />
                  ))}
                </div>
              </AnimatePresence>
            ) : (
              <div className="explore-empty-card">
                <EmptyState title="No resources found" description="Try changing your search or filters to find what you need." />
              </div>
            )}
            {!pageError && <Pagination page={pagination.page || 1} pages={pagination.pages || 0} onChange={(page) => updateQuery({ page })} />}
          </section>
        </div>
      </div>
    </main>
  );
}
