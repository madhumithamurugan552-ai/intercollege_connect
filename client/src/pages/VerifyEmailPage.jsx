import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import AuthFrame from '../components/AuthFrame';
import api from '../services/api';

export default function VerifyEmailPage() {
  const { token } = useParams();
  const [state, setState] = useState({ status: 'loading', message: 'Verifying your email address…' });

  useEffect(() => {
    let active = true;
    api.get(`/auth/verify/${encodeURIComponent(token)}`)
      .then(({ data }) => { if (active) setState({ status: 'success', message: data.message }); })
      .catch((error) => {
        if (active) setState({
          status: 'error',
          message: error.response?.data?.message || 'We could not verify this email address.'
        });
      });
    return () => { active = false; };
  }, [token]);

  return (
    <AuthFrame>
      <section className={`auth-result-panel auth-result-${state.status}`} aria-live="polite">
        {state.status === 'loading' ? <LoaderCircle size={27} className="auth-spinner" /> : <span className="auth-success-icon">{state.status === 'success' ? '✓' : '!'}</span>}
        <h2>{state.status === 'loading' ? 'Verifying your email' : state.status === 'success' ? 'Email verified' : 'Verification unsuccessful'}</h2>
        <p>{state.message}</p>
        {state.status !== 'loading' && <Link className="auth-primary-button" to="/login">Continue to Login</Link>}
      </section>
    </AuthFrame>
  );
}
