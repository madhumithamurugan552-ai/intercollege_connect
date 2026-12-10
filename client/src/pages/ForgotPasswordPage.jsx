import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthFrame from '../components/AuthFrame';
import { useToast } from '../contexts/ToastContext';
import api from '../services/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const { showToast } = useToast();

  const submit = async (event) => {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setSent(true);
      showToast(data.message);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'We could not send the reset link. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      <header className="auth-form-heading">
        <span className="eyebrow">Account recovery</span>
        <h2>{sent ? 'Check your inbox' : 'Forgot your password?'}</h2>
        <p>{sent ? 'If an account exists for this address, a reset link is on its way.' : 'Enter the email address linked to your account and we’ll send you a reset link.'}</p>
      </header>
      {!sent && (
        <form className="auth-form-fields" onSubmit={submit} noValidate>
          <label className="auth-field" htmlFor="forgot-email">
            <span className="auth-field-label">Email</span>
            <input id="forgot-email" className={`auth-control${error ? ' has-error' : ''}`} type="email" autoComplete="email" value={email}
              onChange={(event) => { setEmail(event.target.value); setError(''); }} placeholder="Enter your email address" aria-invalid={Boolean(error)} />
            {error && <span className="auth-field-error" role="alert">{error}</span>}
          </label>
          <button type="submit" className="auth-primary-button" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        </form>
      )}
      <p className="auth-switch-prompt"><Link to="/login">Back to Login</Link></p>
    </AuthFrame>
  );
}
