import { CheckCircle2, X } from 'lucide-react';

export default function Toast({ message, tone = 'success', onDismiss }) {
  return (
    <div role="status" className={`toast ${tone === 'error' ? 'toast-error' : ''}`}>
      <CheckCircle2 size={18} />
      <span>{message}</span>
      <button aria-label="Dismiss notification" onClick={onDismiss}><X size={16} /></button>
    </div>
  );
}
