import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
} from 'react';
import {
  registerUser,
  loginUser,
  getMe,
  getStoredToken,
  setStoredToken,
  clearStoredToken,
  setUnauthorizedHandler,
} from '../services/api';

const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

function isTemporaryRestoreError(err) {
  const status = err?.response?.status;
  if (!status) {
    return true; // Network error or request timeout
  }
  return status === 408 || status === 429 || status >= 500;
}

function getRestoreErrorMessage(err) {
  if (!err?.response) {
    return 'Unable to reach the server. Please check your connection and try again.';
  }
  return 'The server is temporarily unavailable while verifying your session. Please try again.';
}

/**
 * AuthProvider manages JWT persistence and session verification.
 *
 * Only the JWT token is persisted in localStorage; the authenticated user
 * object is verified via GET /api/auth/me.
 * - 401/404/permanent client errors clear the stored token and user.
 * - Network failures and temporary 5xx errors preserve the token and expose a retry action.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));
  const [retryingSession, setRetryingSession] = useState(false);
  const [sessionError, setSessionError] = useState(null);

  // Prevent duplicate /me calls in React StrictMode double-mount and rapid retries,
  // and ignore stale responses if login/logout/another attempt supersedes them.
  const startupAttemptedRef = useRef(false);
  const activeRestoreIdRef = useRef(0);
  const inFlightRestoreIdRef = useRef(null);
  const sessionVersionRef = useRef(0);

  const clearSession = useCallback(() => {
    sessionVersionRef.current += 1;
    inFlightRestoreIdRef.current = null;
    clearStoredToken();
    setUser(null);
    setToken(null);
    setSessionError(null);
    setLoading(false);
    setRetryingSession(false);
  }, []);

  const saveSession = useCallback((userData, tokenValue) => {
    if (!userData?.id || !tokenValue) {
      throw new Error('Authentication response is missing user or token data.');
    }
    sessionVersionRef.current += 1;
    inFlightRestoreIdRef.current = null;
    setStoredToken(tokenValue);
    setUser(userData);
    setToken(tokenValue);
    setSessionError(null);
    setLoading(false);
    setRetryingSession(false);
  }, []);

  const verifySession = useCallback(
    async ({ isRetry = false } = {}) => {
      if (inFlightRestoreIdRef.current !== null) {
        return;
      }

      const savedToken = getStoredToken();
      if (!savedToken) {
        clearSession();
        return;
      }

      const restoreId = activeRestoreIdRef.current + 1;
      activeRestoreIdRef.current = restoreId;
      inFlightRestoreIdRef.current = restoreId;
      const requestVersion = sessionVersionRef.current;

      if (isRetry) {
        setRetryingSession(true);
      }

      try {
        const verifiedUser = await getMe();
        if (
          sessionVersionRef.current !== requestVersion ||
          getStoredToken() !== savedToken
        ) {
          return;
        }
        setUser(verifiedUser);
        setToken(savedToken);
        setSessionError(null);
      } catch (err) {
        if (sessionVersionRef.current !== requestVersion) {
          return;
        }

        if (isTemporaryRestoreError(err)) {
          // Preserve potentially valid token and prevent rendering protected UI until verified.
          setUser(null);
          setToken(savedToken);
          setSessionError(getRestoreErrorMessage(err));
        } else {
          // 401, 404 (deleted user), or malformed/rejected credentials clear the invalid session.
          clearSession();
        }
      } finally {
        if (inFlightRestoreIdRef.current === restoreId) {
          inFlightRestoreIdRef.current = null;
        }
        if (sessionVersionRef.current === requestVersion) {
          setLoading(false);
          setRetryingSession(false);
        }
      }
    },
    [clearSession],
  );

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    if (startupAttemptedRef.current) return;
    startupAttemptedRef.current = true;

    if (!getStoredToken()) {
      setLoading(false);
      return;
    }

    verifySession({ isRetry: false });
  }, [verifySession]);

  const retrySessionRestore = useCallback(() => {
    return verifySession({ isRetry: true });
  }, [verifySession]);

  const register = useCallback(
    async ({ name, email, password }) => {
      const { user: newUser, token: newToken } = await registerUser({
        name,
        email,
        password,
      });
      saveSession(newUser, newToken);
      return newUser;
    },
    [saveSession],
  );

  const login = useCallback(
    async ({ email, password }) => {
      const { user: authUser, token: authToken } = await loginUser({
        email,
        password,
      });
      saveSession(authUser, authToken);
      return authUser;
    },
    [saveSession],
  );

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const value = {
    user,
    token,
    loading,
    retryingSession,
    sessionError,
    isAuthenticated: Boolean(user && token),
    retrySessionRestore,
    register,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
