import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import LoadingScreen from './LoadingScreen';

/**
 * ProtectedRoute — guards authenticated routes, prevents rendering protected
 * content before verification, and offers retry on temporary restoration failures.
 */
export default function ProtectedRoute({ children }) {
  const {
    isAuthenticated,
    loading,
    retryingSession,
    sessionError,
    retrySessionRestore,
    logout,
  } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingScreen />;
  }

  if (sessionError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-soft-neutral px-4 py-10">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-border-subtle bg-warm-white p-6 text-center shadow-xs sm:p-8"
        >
          <h1 className="font-heading text-xl font-semibold text-ink">
            Unable to verify your session
          </h1>
          <p className="mt-2 text-sm text-ink-muted">{sessionError}</p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={retrySessionRestore}
              disabled={retryingSession}
              className="rounded-lg bg-forest px-5 py-2.5 text-sm font-semibold text-warm-white transition-colors hover:bg-forest-hover focus:outline-none focus:ring-2 focus:ring-forest/40 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {retryingSession ? 'Retrying…' : 'Retry'}
            </button>
            <button
              type="button"
              onClick={logout}
              disabled={retryingSession}
              className="rounded-lg border border-border-subtle bg-warm-white px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-soft-neutral focus:outline-none focus:ring-2 focus:ring-forest/25 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Sign in again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
