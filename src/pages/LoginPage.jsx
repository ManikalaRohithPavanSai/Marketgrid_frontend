import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Hexagon,
  AlertCircle,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SECURITY_LIMITS, getSafeRedirectPath, isValidEmail } from '../utils/security';

export function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { login, authNotice, clearAuthNotice } = useAuth();
  const toast = useToast();

  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const submittingRef = useRef(false);
  const registeredBanner = Boolean(location.state?.registered);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const cleanEmail = email.trim();
    if (!isValidEmail(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setError('');
    clearAuthNotice();
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await login(cleanEmail, password);
      toast.success('Welcome back to MarketGrid.');
      const target = getSafeRedirectPath(location.state?.from?.pathname, '/');
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid credentials. Please try again.');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="glass-panel auth-layout">
        <section className="auth-form-panel">
          <div className="auth-brand">
            <div className="brand-mark">
              <Hexagon size={22} strokeWidth={2.2} />
            </div>
            <span>MarketGrid</span>
          </div>

          <div className="auth-form-header">
            <h2>Sign In</h2>
          </div>

          {authNotice && !error && (
            <div className="alert alert--warn" role="status">
              <Info size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{authNotice}</span>
            </div>
          )}

          {registeredBanner && !error && !authNotice && (
            <div className="alert alert--success" role="status">
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>Account created successfully. Sign in below to continue.</span>
            </div>
          )}

          {error && (
            <div className="alert alert--danger" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="form-grid">
            <div className="field">
              <label htmlFor="login-email">Email address</label>
              <div className="input-wrap">
                <span className="input-icon" aria-hidden="true"><Mail size={17} /></span>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  className="input input--with-left"
                  placeholder="you@example.com"
                  autoComplete="username"
                  spellCheck={false}
                  enterKeyHint="next"
                  maxLength={SECURITY_LIMITS.EMAIL_MAX}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <div className="input-wrap">
                <span className="input-icon" aria-hidden="true"><Lock size={17} /></span>
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  className="input input--with-left input--with-right"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  enterKeyHint="done"
                  maxLength={SECURITY_LIMITS.PASSWORD_MAX}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="input-action"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn--primary btn--full"
              style={{ padding: '0.8rem 1.2rem', marginTop: '0.35rem' }}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Signing In...
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          <p className="auth-switch">
            New to MarketGrid?{' '}
            <Link to="/signup" className="fw-600">Create an account</Link>
          </p>
        </section>
      </div>
    </div>
  );
}
