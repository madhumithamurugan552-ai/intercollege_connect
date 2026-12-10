import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, Building2, MapPin, UserRound } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import api from '../services/api';
import { optimizedImageUrl } from '../utils/imageUrl';
import { formatCount, numericValue } from '../utils/realData';

export default function PublicProfilePage() {
  const { id } = useParams();
  const [profile, setProfile] = useState(null);
  const [resourceCount, setResourceCount] = useState(null);
  const [contribution, setContribution] = useState({ rank: null, downloads: null, likes: null });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.get(`/users/${id}/public`).then(({ data }) => {
      if (active) {
        setProfile(data.user);
        setResourceCount(data.uploads ?? null);
        setContribution({ rank: data.rank, downloads: data.downloads ?? null, likes: data.likes ?? null });
      }
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'This profile could not be loaded.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [id]);

  return (
    <main className="resource-detail-page">
      <div className="resource-detail-shell public-profile-shell">
        <Link className="resource-back-link" to="/explore"><ArrowLeft size={16} /> Back to Explore</Link>
        {loading ? (
          <div className="explore-skeleton" aria-label="Loading profile" />
        ) : error || !profile ? (
          <div className="explore-error-card" role="alert">{error || 'Profile not found.'}</div>
        ) : (
          <section className="public-profile-card">
            <span className="public-profile-avatar">
              {profile.avatar ? <img src={optimizedImageUrl(profile.avatar, 256)} alt="" loading="lazy" decoding="async" /> : profile.name?.trim()?.slice(0, 1).toUpperCase() || <UserRound size={30} />}
            </span>
            <span className="explore-eyebrow">Contributor profile</span>
            <h1>{profile.name}</h1>
            <div className="public-profile-contribution">
              {profile.badge && <span>{profile.badge}</span>}
              <span>{contribution.rank ? `Rank #${contribution.rank} Global` : 'Not ranked yet'}</span>
            </div>
            <div className="public-profile-meta">
              {profile.college?.name && <span><Building2 size={16} />{profile.college.name}</span>}
              {profile.department && <span><MapPin size={16} />{profile.department}</span>}
              {profile.degree && <span><BookOpen size={16} />{profile.degree}{profile.academicYear ? ` · Year ${profile.academicYear}` : ''}</span>}
            </div>
            <div className="public-profile-stats">
              <span><strong>{formatCount(resourceCount)}</strong> uploads</span>
              <span><strong>{formatCount(contribution.downloads)}</strong> downloads</span>
              <span><strong>{formatCount(contribution.likes)}</strong> likes</span>
            </div>
            {numericValue(resourceCount) === 0 && (
              <>
                <EmptyState title="No shared resources yet" description="This contributor has not uploaded resources yet." />
                <Link className="profile-open-link" to="/explore">Explore resources</Link>
              </>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
