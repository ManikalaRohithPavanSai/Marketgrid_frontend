import { SECURITY_LIMITS, clearClientSessionStorage } from '../utils/security';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const TOKEN_KEY = 'marketgrid_jwt';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

export function getToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    // Ensure any legacy persistent token in localStorage is wiped
    localStorage.removeItem(TOKEN_KEY);
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota/privacy mode failures
  }
}

export function decodeJwt(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function isTokenExpired(token) {
  const payload = decodeJwt(token);
  if (!payload || typeof payload.exp !== 'number') return true;
  return payload.exp * 1000 <= Date.now();
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    auth = true,
    signal,
    timeoutMs = SECURITY_LIMITS.REQUEST_TIMEOUT_MS,
  } = options;

  // Enforce relative /api/* paths only (prevents SSRF / token exfiltration to external hosts)
  if (typeof path !== 'string' || !path.startsWith('/api/')) {
    throw new ApiError('Blocked unsafe API request path.', 400);
  }

  const headers = {
    Accept: 'application/json',
    ...(options.headers || {}),
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = getToken();
    if (token) {
      if (isTokenExpired(token)) {
        clearClientSessionStorage();
        if (unauthorizedHandler) unauthorizedHandler('Session expired. Please sign in again.');
        throw new ApiError('Session expired. Please sign in again.', 401);
      }
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort('timeout'), timeoutMs);
  const onExternalAbort = () => controller.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason);
    else signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const url = `${API_BASE}${path}`;
  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      credentials: 'same-origin',
      referrerPolicy: 'strict-origin-when-cross-origin',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (controller.signal.aborted && controller.signal.reason === 'timeout') {
      throw new ApiError('The request took too long. Please try again.', 408);
    }
    if (err?.name === 'AbortError') throw err;
    throw new ApiError(
      'Unable to connect right now. Please check your connection and try again.',
      0
    );
  } finally {
    window.clearTimeout(timeoutId);
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }

  const contentType = response.headers.get('content-type') || '';
  let data = null;
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    const text = await response.text();
    data = text ? { message: text.slice(0, 300) } : null;
  }

  if (!response.ok) {
    if (response.status === 401 && auth) {
      clearClientSessionStorage();
      if (unauthorizedHandler) unauthorizedHandler('Your session expired or was rejected. Please sign in again.');
    }
    const fallbackMessage = response.status >= 500
      ? 'Something went wrong. Please try again shortly.'
      : 'Request failed. Please try again.';
    const serverMessage = response.status >= 500 ? '' : data?.message;
    const message = (typeof serverMessage === 'string' && serverMessage.slice(0, 300)) || fallbackMessage;
    throw new ApiError(message, response.status, data);
  }

  return data;
}

export function getApiDisplayBase() {
  return API_BASE || 'http://localhost:8080 (via /api proxy)';
}
