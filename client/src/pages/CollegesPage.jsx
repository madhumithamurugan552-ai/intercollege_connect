import { useEffect, useState } from 'react';
import { ArrowUpRight, Building2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import Loader from '../components/Loader';
import api from '../services/api';
import { formatCount } from '../utils/realData';

export default function CollegesPage() {
  const [colleges, setColleges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get('/colleges?limit=100').then(({ data }) => {
      if (active) {
        setColleges(data.colleges || []);
        setError('');
      }
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'Colleges could not be loaded.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [retry]);

  return (
    <main className="explore-page">
      <div className="explore-container">
        <section className="explore-heading-block">
          <div className="explore-title-row">
            <div>
              <span className="explore-eyebrow"><Building2 size={15} /> Campus directory</span>
              <h1>Colleges</h1>
              <p>Explore campuses represented by the community.</p>
            </div>
          </div>
        </section>

        {loading ? <Loader label="Loading colleges" /> : error ? (
          <div className="explore-error-card" role="alert">
            <p>{error}</p>
            <button type="button" onClick={() => setRetry((current) => current + 1)}>Try again</button>
          </div>
        ) : colleges.length ? (
          <div className="profile-resource-grid">
            {colleges.map((college) => {
              const id = college._id || college.id;
              return (
                <article className="profile-panel" key={id}>
                  <h2>{college.name}</h2>
                  {college.university && <p>{college.university}</p>}
                  {college.location && <p>{college.location}</p>}
                  {college.studentCount !== undefined && college.studentCount !== null && <p>{formatCount(college.studentCount)} students</p>}
                  {id && <Link className="profile-open-link" to={`/explore?college=${encodeURIComponent(id)}`}>
                    Explore resources <ArrowUpRight size={14} />
                  </Link>}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="explore-empty-card">
            <EmptyState title="No colleges available" description="There are no colleges to display yet. Explore the resources already shared by students." />
            <Link className="profile-open-link" to="/explore">Explore resources <ArrowUpRight size={14} /></Link>
          </div>
        )}
      </div>
    </main>
  );
}
