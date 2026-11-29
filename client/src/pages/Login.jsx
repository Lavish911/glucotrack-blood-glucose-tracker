import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import AuthLayout from '../components/AuthLayout';
import FormField from '../components/FormField';
import {
  validateLoginFields,
  extractApiErrorMessage,
} from '../utils/validation';
import { getSafeRedirectTarget } from '../utils/routing';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirectTarget = getSafeRedirectTarget(location.state);

  function clearFieldError(field) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    setApiError('');
    const errors = validateLoginFields({ email, password });
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401) {
        setApiError('Invalid email or password.');
      } else {
        setApiError(
          extractApiErrorMessage(err, 'Unable to sign in. Please try again.'),
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to track your daily blood glucose readings."
      error={apiError}
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="font-semibold text-forest hover:underline"
          >
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormField
          id="email"
          label="Email address"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            clearFieldError('email');
          }}
          placeholder="you@example.com"
          error={fieldErrors.email}
          disabled={submitting}
        />

        <FormField
          id="password"
          label="Password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            clearFieldError('password');
          }}
          placeholder="Enter your password"
          autoComplete="current-password"
          error={fieldErrors.password}
          showToggle
          isRevealed={showPassword}
          onToggleReveal={() => setShowPassword((prev) => !prev)}
          disabled={submitting}
        />

        <button
          type="submit"
          disabled={submitting}
          className="mt-2 w-full rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-warm-white transition-colors hover:bg-forest-hover focus:outline-none focus:ring-2 focus:ring-forest/40 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  );
}
