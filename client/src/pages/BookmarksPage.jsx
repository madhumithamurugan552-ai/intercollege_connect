import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Bookmark } from 'lucide-react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import Loader from '../components/Loader';
import ResourceCard from '../components/ResourceCard';
import { useToast } from '../contexts/ToastContext';
import api from '../services/api';
import { downloadResourceFile, getApiErrorMessage } from '../utils/resourceFiles';
import { adjustKnownCount } from '../utils/realData';

export default function BookmarksPage() {
  const { showToast } = useToast();
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [downloadingId, setDownloadingId] = useState('');

  const loadBookmarks = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/users/me/bookmarks');
      setResources(data.resources || []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Saved resources could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookmarks();
  }, [loadBookmarks, retry]);

  const toggleResource = async (resource, kind) => {
    const field = kind === 'like' ? 'likedByMe' : 'bookmarkedByMe';
    const wasActive = Boolean(resource[field]);
    try {
      await api.request({
        method: wasActive ? 'delete' : 'post',
        url: `/resources/${resource._id}/${kind}`
      });
      if (kind === 'bookmark' && wasActive) {
        setResources((current) => current.filter((item) => String(item._id) !== String(resource._id)));
      } else {
        setResources((current) => current.map((item) => String(item._id) === String(resource._id)
          ? {
            ...item,
            [field]: !wasActive,
            ...(kind === 'like' ? { likesCount: adjustKnownCount(item.likesCount, wasActive ? -1 : 1) } : {})
          }
          : item));
      }
    } catch (requestError) {
      showToast(requestError.response?.data?.message || `Could not update ${kind}.`, 'error');
    }
  };

  const handleDownload = async (resource) => {
    setDownloadingId(resource._id);
    try {
      await downloadResourceFile(api, resource);
      setResources((current) => current.map((item) => String(item._id) === String(resource._id)
        ? { ...item, downloadCount: adjustKnownCount(item.downloadCount, 1) }
        : item));
      showToast('Your download is ready.');
    } catch (requestError) {
      showToast(await getApiErrorMessage(requestError, 'The resource could not be downloaded.'), 'error');
    } finally {
      setDownloadingId('');
    }
  };

  return (
    <main className="explore-page">
      <div className="explore-container">
        <section className="explore-heading-block">
          <div className="explore-title-row">
            <div>
              <span className="explore-eyebrow"><Bookmark size={15} /> Your library</span>
              <h1>Saved Resources</h1>
              <p>Resources you bookmarked are available here.</p>
            </div>
          </div>
        </section>

        {loading ? <Loader label="Loading saved resources" /> : error ? (
          <div className="explore-error-card" role="alert">
            <p>{error}</p>
            <button type="button" onClick={() => setRetry((current) => current + 1)}>Try again</button>
          </div>
        ) : resources.length ? (
          <div className="profile-resource-grid">
            {resources.map((resource) => (
              <ResourceCard
                key={resource._id}
                resource={resource}
                onToggle={toggleResource}
                onDownload={handleDownload}
                downloading={downloadingId === resource._id}
              />
            ))}
          </div>
        ) : (
          <div className="explore-empty-card">
            <EmptyState title="No saved resources yet" description="Bookmark a resource while exploring to keep it here." />
            <Link className="profile-open-link" to="/explore">Explore resources <ArrowUpRight size={14} /></Link>
          </div>
        )}
      </div>
    </main>
  );
}
