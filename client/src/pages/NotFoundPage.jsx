import { ArrowLeft, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState';

export default function NotFoundPage() {
  return (
    <main className="explore-page">
      <div className="explore-container">
        <section className="explore-empty-card">
          <span className="explore-eyebrow"><Search size={15} /> Page not found</span>
          <EmptyState title="This page is unavailable" description="The address may be incorrect or the page may have moved." />
          <div className="explore-card-cta">
            <Link className="explore-preview-button" to="/"><ArrowLeft size={15} /> Home</Link>
            <Link className="explore-download-button" to="/explore">Explore resources</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
