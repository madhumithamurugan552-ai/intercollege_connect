import { useEffect, useState } from 'react';
import { Building2, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import Loader from '../components/Loader';
import api from '../services/api';
import { formatCount } from '../utils/realData';
import { optimizedImageUrl } from '../utils/imageUrl';

function CompanyLogo({ company }) {
  const [failed, setFailed] = useState(false);
  const label = company.name === 'Others' ? 'Other Companies' : company.name;
  return (
    <span className="placement-company-logo" aria-label={`${label} logo`}>
      {company.logo && !failed
        ? <img src={optimizedImageUrl(company.logo, 200)} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
        : company.name === 'Others'
          ? <Building2 size={22} />
          : company.name.slice(0, 3).toUpperCase()}
    </span>
  );
}

export default function PlacementHubPage() {
  const [companies, setCompanies] = useState([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get('/companies', { params: debouncedSearch ? { q: debouncedSearch } : {} })
      .then(({ data }) => {
        if (active) {
          setCompanies(data.companies || []);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Companies could not be loaded. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [debouncedSearch, retry]);

  return (
    <main className="placement-page">
      <div className="placement-container">
        <header className="placement-heading">
          <div>
            <span className="explore-eyebrow">Career preparation, together</span>
            <h1>Placement Preparation Hub</h1>
            <p>Company-specific aptitude packs, coding rounds, and student interview experiences.</p>
          </div>
          <label className="placement-search">
            <Search size={19} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search companies…"
              aria-label="Search companies"
            />
          </label>
        </header>

        {error ? (
          <div className="explore-error-card" role="alert">
            <p>{error}</p>
            <button type="button" onClick={() => setRetry((current) => current + 1)}>Try again</button>
          </div>
        ) : loading ? (
          <Loader label="Loading companies" />
        ) : companies.length ? (
          <section className="placement-company-grid" aria-label="Companies">
            {companies.map((company) => {
              const label = company.name === 'Others' ? 'Other Companies' : company.name;
              return (
                <article className="placement-company-card" key={company._id}>
                  <div className="placement-company-identity">
                    <CompanyLogo company={company} />
                    <div>
                      <h2>{label}</h2>
                      <p>{formatCount(company.resourceCount)} resources</p>
                    </div>
                  </div>
                  {company.description && <p className="placement-company-description">{company.description}</p>}
                  <Link className="placement-primary-button" to={`/placements/${company.slug}`}>
                    View Preparation
                  </Link>
                </article>
              );
            })}
          </section>
        ) : (
          <div className="placement-empty">
            <EmptyState
              title={search ? 'No matching companies' : 'No companies available'}
              description={search ? 'Try another company name.' : 'Company preparation pages will appear here once they are added.'}
            />
          </div>
        )}
      </div>
    </main>
  );
}
