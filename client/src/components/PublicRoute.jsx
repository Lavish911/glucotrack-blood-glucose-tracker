import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getSafeRedirectTarget } from '../utils/routing';
import LoadingScreen from './LoadingScreen';

/**
 * PublicRoute — keeps authenticated users out of /login and /register,
 * preserving the intended protected destination when returning from a guard redirect.
 */
export default function PublicRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingScreen />;
  }

  if (isAuthenticated) {
    const redirectTarget = getSafeRedirectTarget(location.state);
    return <Navigate to={redirectTarget} replace />;
  }

  return children;
}
