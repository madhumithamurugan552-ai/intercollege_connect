import { FolderOpen } from 'lucide-react';

export default function EmptyState({ title = 'Nothing here yet', description = 'There is no data to display right now.' }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><FolderOpen size={24} /></span>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}
