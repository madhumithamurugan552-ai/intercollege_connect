import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';
import AuthFrame from '../components/AuthFrame';
import { useToast } from '../contexts/ToastContext';
import api from '../services/api';

const isStrongPassword = (password) => password.length >= 8 && /[a-z]/.test(password)
  && /[A-Z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9]/.test(password);

export default function ResetPasswordPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!isStrongPassword(password)) {
      setError('Use at least 8 characters with uppercase, lowercase, a number, and a symbol.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post(`/auth/reset-password/${encodeURIComponent(token)}`, { password });
      showToast(data.message);
      navigate('/login', { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'This reset link could not be used. Please request another one.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      <header className="auth-form-heading">
        <span className="eyebrow">Account recovery</span>
        <h2>Choose a new password</h2>
        <p>Make sure it’s strong and one you haven’t used before.</p>
      </header>
      <form className="auth-form-fields" onSubmit={submit} noValidate>
        <label className="auth-field" htmlFor="new-password">
          <span className="auth-field-label">New password</span>
          <span className="auth-control-wrap">
            <input id="new-password" className="auth-control" type={visible ? 'text' : 'password'} value={password}
              onChange={(event) => { setPassword(event.target.value); setError(''); }} autoComplete="new-password" />
            <button type="button" className="auth-password-toggle" onClick={() => setVisible((shown) => !shown)} aria-label={visible ? 'Hide password' : 'Show password'}>
              {visible ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </label>
        <label className="auth-field" htmlFor="confirm-password">
          <span className="auth-field-label">Confirm new password</span>
          <input id="confirm-password" className="auth-control" type={visible ? 'text' : 'password'} value={confirm}
            onChange={(event) => { setConfirm(event.target.value); setError(''); }} autoComplete="new-password" />
        </label>
        {error && <p className="auth-server-error" role="alert">{error}</p>}
        <button type="submit" className="auth-primary-button" disabled={busy}>
          {busy && <LoaderCircle size={17} className="auth-spinner" />}
          {busy ? 'Updating…' : 'Reset password'}
        </button>
      </form>
      <p className="auth-switch-prompt"><Link to="/login">Back to Login</Link></p>
    </AuthFrame>
  );
}
