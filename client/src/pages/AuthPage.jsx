import { useEffect, useState } from 'react';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import api from '../services/api';
import AuthFrame from '../components/AuthFrame';

const passwordRules = [
  [/.{8,}/, 'At least 8 characters'],
  [/[a-z]/, 'A lowercase letter'],
  [/[A-Z]/, 'An uppercase letter'],
  [/\d/, 'A number'],
  [/[^A-Za-z0-9]/, 'A symbol']
];

function validate(values, isSignup) {
  const errors = {};
  if (!values.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = 'Enter a valid email address.';
  if (!values.password) errors.password = 'Password is required.';
  else if (isSignup) {
    const failedRule = passwordRules.find(([rule]) => !rule.test(values.password));
    if (failedRule) errors.password = `Password needs ${failedRule[1].toLowerCase()}.`;
  }
  if (isSignup) {
    ['fullName', 'college', 'university', 'department', 'degree', 'academicYear'].forEach((field) => {
      if (!String(values[field] || '').trim()) errors[field] = 'This field is required.';
    });
  }
  return errors;
}

function PasswordInput({ value, onChange, error, id, label, placeholder, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="auth-field" htmlFor={id}>
      <span className="auth-field-label">{label}</span>
      <span className={`auth-control-wrap${error ? ' has-error' : ''}`}>
        <input id={id} className="auth-control" name="password" type={visible ? 'text' : 'password'} value={value}
          onChange={onChange} placeholder={placeholder} autoComplete={autoComplete} aria-invalid={Boolean(error)} />
        <button className="auth-password-toggle" type="button" onClick={() => setVisible((shown) => !shown)}
          aria-label={visible ? 'Hide password' : 'Show password'}>
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </span>
      {error && <span className="auth-field-error">{error}</span>}
    </label>
  );
}

export default function AuthPage({ mode }) {
  const isSignup = mode === 'signup';
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState('');
  const [errors, setErrors] = useState({});
  const [values, setValues] = useState({ fullName: '', email: '', password: '', college: '', university: '', department: '', degree: '', academicYear: '' });
  const [registered, setRegistered] = useState(false);
  const [requiresEmailVerification, setRequiresEmailVerification] = useState(false);
  const [colleges, setColleges] = useState([]);
  const [collegeLoadError, setCollegeLoadError] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  useEffect(() => {
    if (!isSignup) return undefined;
    let active = true;
    api.get('/colleges?limit=100')
      .then(({ data }) => {
        if (active) setColleges(data.colleges || []);
      })
      .catch((error) => {
        if (active) setCollegeLoadError(error.response?.data?.message || 'College suggestions could not be loaded. You can still enter your college.');
      });
    return () => { active = false; };
  }, [isSignup]);

  const setField = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setServerError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = validate(values, isSignup);
    if (isSignup && !termsAccepted) nextErrors.terms = 'Please agree to the Terms and Privacy Policy.';
    setErrors(nextErrors);
    setServerError('');
    if (Object.keys(nextErrors).length) return;
    setBusy(true);
    try {
      if (isSignup) {
        const { data } = await api.post('/auth/register', {
          ...values,
          academicYear: Number(values.academicYear),
          termsAccepted
        });
        setRequiresEmailVerification(Boolean(data.requiresEmailVerification));
        setRegistered(true);
        showToast(data.message || 'Check your email to verify your account.');
      } else {
        await login({ email: values.email, password: values.password });
        showToast('You’re signed in.');
        navigate(location.state?.from?.pathname || '/dashboard', { replace: true });
      }
    } catch (requestError) {
      const data = requestError.response?.data;
      setServerError(data?.message || 'We could not complete your request. Please try again.');
      if (Array.isArray(data?.errors)) {
        const fieldErrors = {};
        data.errors.forEach(({ path, msg }) => { if (path) fieldErrors[path] = msg; });
        setErrors(fieldErrors);
      }
    } finally {
      setBusy(false);
    }
  };

  const field = (name, label, options = {}) => (
    <label className="auth-field" htmlFor={name} key={name}>
      <span className="auth-field-label">{label}</span>
      {options.select ? (
        <select id={name} name={name} className={`auth-control${errors[name] ? ' has-error' : ''}`} value={values[name]} onChange={setField} aria-invalid={Boolean(errors[name])}>
          <option value="">Select {label.toLowerCase()}</option>
          {options.select.map((option) => <option value={option.value || option} key={option.value || option}>{option.label || option}</option>)}
        </select>
      ) : (
        <input id={name} name={name} className={`auth-control${errors[name] ? ' has-error' : ''}`} value={values[name]} onChange={setField}
          placeholder={options.placeholder || ''} type={options.type || 'text'} autoComplete={options.autoComplete}
          list={options.list} aria-invalid={Boolean(errors[name])} />
      )}
      {errors[name] && <span className="auth-field-error">{errors[name]}</span>}
    </label>
  );

  return (
    <AuthFrame>
      <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
        <button role="tab" aria-selected={!isSignup} className={!isSignup ? 'selected' : ''} type="button" onClick={() => navigate('/login')}>Login</button>
        <button role="tab" aria-selected={isSignup} className={isSignup ? 'selected' : ''} type="button" onClick={() => navigate('/register')}>Register</button>
      </div>
      {registered ? (
        <section className="auth-success-panel" role="status">
          <span className="auth-success-icon">✓</span>
          <h2>{requiresEmailVerification ? 'Check your inbox' : 'Account created'}</h2>
          <p>{requiresEmailVerification
            ? <>Your account is ready. Follow the verification link we sent to <strong>{values.email}</strong>, then come back to sign in.</>
            : 'Your account is ready. You can now sign in.'}</p>
          <button type="button" className="auth-primary-button" onClick={() => navigate('/login')}>Go to Login</button>
        </section>
      ) : (
        <>
          <header className="auth-form-heading">
            <span className="eyebrow">{isSignup ? 'Your campus community awaits' : 'Welcome back'}</span>
            <h2>{isSignup ? 'Create your student account' : 'Welcome back'}</h2>
            <p>{isSignup ? 'Connect your campus profile to share and discover resources.' : 'Sign in with your college email to continue.'}</p>
          </header>
          <form className="auth-form-fields" onSubmit={submit} noValidate>
            {isSignup ? (
              <>
                <div className="auth-field-grid">
                  {field('fullName', 'Full Name', { placeholder: 'Enter your full name', autoComplete: 'name' })}
                  {field('email', 'Email', { placeholder: 'Enter your college email', type: 'email', autoComplete: 'email' })}
                  <PasswordInput id="password" label="Password" value={values.password} onChange={setField} error={errors.password} placeholder="Min. 8 characters" autoComplete="new-password" />
                  {field('college', 'College Name', { placeholder: 'Start typing your college', list: 'college-suggestions' })}
                  <datalist id="college-suggestions">{colleges.map((college) => <option key={college._id} value={college.name} />)}</datalist>
                  {collegeLoadError && <p className="auth-field-error" role="status">{collegeLoadError}</p>}
                  {field('university', 'University Name', { placeholder: 'Enter your university' })}
                  {field('department', 'Department', { placeholder: 'Enter your department' })}
                  {field('degree', 'Degree', { placeholder: 'Enter your degree' })}
                  {field('academicYear', 'Current Academic Year', { select: [1, 2, 3, 4].map((year) => ({ value: year, label: `${year}${year === 1 ? 'st' : year === 2 ? 'nd' : year === 3 ? 'rd' : 'th'} Year` })) })}
                </div>
                <div className="auth-password-hint">Use 8+ characters with uppercase, lowercase, a number, and a symbol.</div>
                <label className="auth-terms">
                  <input type="checkbox" checked={termsAccepted} onChange={(event) => {
                    setTermsAccepted(event.target.checked);
                    setErrors((current) => ({ ...current, terms: undefined }));
                  }} />
                  <span>I agree to the <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link>.</span>
                </label>
                {errors.terms && <span className="auth-field-error">{errors.terms}</span>}
              </>
            ) : (
              <>
                {field('email', 'Email', { placeholder: 'Enter your email address', type: 'email', autoComplete: 'email' })}
                <div className="auth-password-label-row">
                  <label className="auth-field-label" htmlFor="password">Password</label>
                  <Link to="/forgot-password">Forgot password?</Link>
                </div>
                <PasswordInput id="password" label="" value={values.password} onChange={setField} error={errors.password} placeholder="Enter your password" autoComplete="current-password" />
              </>
            )}
            {serverError && <p className="auth-server-error" role="alert">{serverError}</p>}
            <button type="submit" className="auth-primary-button" disabled={busy}>
              {busy && <LoaderCircle size={17} className="auth-spinner" />}
              {busy ? 'Please wait…' : isSignup ? 'Create Account' : 'Login'}
            </button>
            {!isSignup && <p className="auth-switch-prompt">New to the community? <button type="button" onClick={() => navigate('/register')}>Create an account</button></p>}
          </form>
        </>
      )}
    </AuthFrame>
  );
}
