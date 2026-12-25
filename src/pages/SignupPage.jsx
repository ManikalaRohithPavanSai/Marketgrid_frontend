import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Hexagon,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SECURITY_LIMITS, isValidEmail, sanitizeText } from '../utils/security';

function getPasswordScore(pw) {
  if (!pw) return { scale: 0, label: '', color: 'transparent' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { scale: 0.25, label: 'Weak', color: '#ff6b8b' };
  if (score === 2) return { scale: 0.5, label: 'Fair', color: '#ffd07a' };
  if (score === 3) return { scale: 0.75, label: 'Good', color: '#48c9ff' };
  return { scale: 1, label: 'Strong', color: '#5ef2d6' };
}

export function SignupPage() {
  const { register, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [autoSignIn, setAutoSignIn] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const submittingRef = useRef(false);

  const strength = useMemo(() => getPasswordScore(password), [password]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    setError('');
    const trimmedName = sanitizeText(name, SECURITY_LIMITS.NAME_MAX);
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidEmail(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < SECURITY_LIMITS.PASSWORD_MIN) {
      setError(`Password must be at least ${SECURITY_LIMITS.PASSWORD_MIN} characters.`);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await register(trimmedName, trimmedEmail, password);
      if (autoSignIn) {
        await login(trimmedEmail, password);
        toast.success(`Account created! Welcome, ${trimmedName}.`);
        navigate('/', { replace: true });
      } else {
        toast.success('Account registered! Please sign in.');
        navigate('/login', { replace: true, state: { registered: true, email: trimmedEmail } });
      }
    } catch (err) {
      setError(err.message || 'Could not register account.');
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
            <h2>Create Account</h2>
          </div>

          {error && (
            <div className="alert alert--danger" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="form-grid">
            <div className="field">
              <label htmlFor="signup-name">Full name</label>
              <div className="input-wrap">
                <span className="input-icon" aria-hidden="true"><User size={17} /></span>
                <input
                  id="signup-name"
                  name="name"
                  type="text"
                  className="input input--with-left"
                  placeholder="Aarav Sharma"
                  autoComplete="name"
                  enterKeyHint="next"
                  maxLength={SECURITY_LIMITS.NAME_MAX}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="signup-email">Email address</label>
              <div className="input-wrap">
                <span className="input-icon" aria-hidden="true"><Mail size={17} /></span>
                <input
                  id="signup-email"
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
              <label htmlFor="signup-password">Password</label>
              <div className="input-wrap">
                <span className="input-icon" aria-hidden="true"><Lock size={17} /></span>
                <input
                  id="signup-password"
                  name="new-password"
                  type={showPassword ? 'text' : 'password'}
                  className="input input--with-left input--with-right"
                  placeholder="Create a strong password"
                  autoComplete="new-password"
                  enterKeyHint="done"
                  minLength={SECURITY_LIMITS.PASSWORD_MIN}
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
              {password && (
                <>
                  <div className="strength-meter" aria-hidden="true">
                    <div
                      className="strength-bar"
                      style={{
                        transform: `scaleX(${strength.scale})`,
                        backgroundColor: strength.color,
                      }}
                    />
                  </div>
                  <span className="field-hint">
                    Password strength: <strong style={{ color: strength.color }}>{strength.label}</strong>
                  </span>
                </>
              )}
            </div>

            <label
              htmlFor="signup-autosignin"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.55rem',
                fontSize: '0.86rem',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
              }}
            >
              <input
                id="signup-autosignin"
                type="checkbox"
                checked={autoSignIn}
                onChange={(e) => setAutoSignIn(e.target.checked)}
                style={{ accentColor: '#2a8aff', width: 16, height: 16 }}
              />
              Sign in after registration
            </label>

            <button
              type="submit"
              className="btn btn--primary btn--full"
              style={{ padding: '0.8rem 1.2rem', marginTop: '0.2rem' }}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Creating Account...
                </>
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account?{' '}
            <Link to="/login" className="fw-600">Sign in</Link>
          </p>
        </section>
      </div>
    </div>
  );
}
