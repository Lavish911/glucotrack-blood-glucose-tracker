import axios from 'axios';

const TOKEN_STORAGE_KEY = 'sweety_token';
const PUBLIC_AUTH_PATHS = new Set(['/auth/login', '/auth/register']);

let onUnauthorized = null;

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota/privacy-mode errors cleanly
  }
}

export function clearStoredToken() {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly
  }
}

/**
 * Registers a callback from AuthContext so a 401 on any protected API call
 * clears in-memory session state without causing hard reloads or loops.
 */
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

function isPublicAuthRequest(url) {
  if (typeof url !== 'string') return false;
  const pathOnly = url.split('?')[0].replace(/\/+$/, '');
  return PUBLIC_AUTH_PATHS.has(pathOnly);
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Attach Bearer token for authenticated endpoints when a token exists.
api.interceptors.request.use((config) => {
  if (!isPublicAuthRequest(config.url)) {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Clear invalid/expired JWT on 401 from protected routes without redirect loops.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status === 401 && !isPublicAuthRequest(error.config?.url)) {
      clearStoredToken();
      if (typeof onUnauthorized === 'function') {
        onUnauthorized();
      }
    }
    return Promise.reject(error);
  },
);

// Backend returns { success: true, message, user, token } for auth mutations
// and { success: true, user } for GET /api/auth/me.
function parseAuthPayload(data, { requireToken }) {
  if (!data || data.success !== true || !data.user?.id) {
    throw new Error('Unexpected authentication response from server.');
  }
  if (requireToken && !data.token) {
    throw new Error('Authentication response is missing a token.');
  }
  return {
    user: data.user,
    token: data.token ?? null,
  };
}

export async function registerUser({ name, email, password }) {
  const res = await api.post('/auth/register', { name, email, password });
  return parseAuthPayload(res.data, { requireToken: true });
}

export async function loginUser({ email, password }) {
  const res = await api.post('/auth/login', { email, password });
  return parseAuthPayload(res.data, { requireToken: true });
}

export async function getMe() {
  const res = await api.get('/auth/me');
  const { user } = parseAuthPayload(res.data, { requireToken: false });
  return user;
}

export function isRequestCanceled(err) {
  return axios.isCancel(err) || err?.code === 'ERR_CANCELED';
}

/* ── Readings CRUD ── */

export async function createReading({ date, slot, glucoseLevel }) {
  const res = await api.post('/readings', {
    date,
    slot,
    glucoseLevel: Number(glucoseLevel),
  });
  return res.data.reading;
}

export async function listReadings(filters = {}, config = {}) {
  const params = {};
  if (filters.date) {
    params.date = filters.date;
  } else if (filters.month) {
    params.month = filters.month;
  }

  const res = await api.get('/readings', {
    ...config,
    params,
  });
  return res.data.readings;
}

export async function getReadingById(id, config = {}) {
  const res = await api.get(`/readings/${encodeURIComponent(id)}`, config);
  return res.data.reading;
}

export async function updateReading(id, { date, slot, glucoseLevel }) {
  const payload = {};
  if (date !== undefined) payload.date = date;
  if (slot !== undefined) payload.slot = slot;
  if (glucoseLevel !== undefined) payload.glucoseLevel = Number(glucoseLevel);

  const res = await api.patch(`/readings/${encodeURIComponent(id)}`, payload);
  return res.data.reading;
}

export async function deleteReading(id) {
  await api.delete(`/readings/${encodeURIComponent(id)}`);
}

/* ── Reports ── */

function parseReportPayload(data) {
  if (!data || data.success !== true || !data.summary || !data.period) {
    throw new Error('Unexpected report response from server.');
  }
  return {
    period: data.period,
    summary: data.summary,
    readings: Array.isArray(data.readings) ? data.readings : [],
    dailyBreakdown: Array.isArray(data.dailyBreakdown) ? data.dailyBreakdown : [],
  };
}

async function fetchReport(endpoint, filters = {}, config = {}) {
  const params = {};
  if (filters.date) {
    params.date = filters.date;
  }

  const res = await api.get(endpoint, {
    ...config,
    params,
  });
  return parseReportPayload(res.data);
}

export function getDailyReport(filters = {}, config = {}) {
  return fetchReport('/reports/daily', filters, config);
}

export function getMonthToDateReport(filters = {}, config = {}) {
  return fetchReport('/reports/month-to-date', filters, config);
}

export function getPreviousMonthReport(filters = {}, config = {}) {
  return fetchReport('/reports/previous-month', filters, config);
}

export default api;
