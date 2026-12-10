import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import api from '../services/api';

export default function HealthStatus() {
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    let active = true;
    api.get('/health')
      .then(({ data }) => {
        if (active) setStatus(data.database === 'connected' ? 'connected' : 'degraded');
      })
      .catch(() => {
        if (active) setStatus('unavailable');
      });
    return () => { active = false; };
  }, []);

  return (
    <span className={`health-status health-${status}`} title={`API: ${status}`}>
      <Activity size={14} /> API {status}
    </span>
  );
}
