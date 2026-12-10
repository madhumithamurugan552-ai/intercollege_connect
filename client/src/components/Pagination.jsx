import { ArrowLeft, ArrowRight } from 'lucide-react';

export default function Pagination({ page, pages, onChange }) {
  if (!pages || pages <= 1) return null;
  return (
    <nav className="pagination" aria-label="Pagination">
      <button className="icon-button" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ArrowLeft size={17} /></button>
      <span>Page <strong>{page}</strong> of {pages}</span>
      <button className="icon-button" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page"><ArrowRight size={17} /></button>
    </nav>
  );
}
