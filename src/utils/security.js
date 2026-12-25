// Centralized frontend security utilities

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Strips invisible ASCII control characters and trims length without mutating
 * legitimate Unicode text (names, currencies, descriptions).
 */
export function sanitizeText(value, maxLength = 256) {
  if (typeof value !== 'string') return '';
  return value.replace(CONTROL_CHARS_RE, '').trim().slice(0, maxLength);
}

/**
 * Validates that a redirect target is a strictly relative internal route
 * (prevents open-redirect attacks via crafted location.state values).
 */
export function getSafeRedirectPath(candidate, fallback = '/') {
  if (typeof candidate !== 'string') return fallback;
  const trimmed = candidate.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    trimmed.includes('://') ||
    /^[a-z]+:/i.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}

/**
 * Ensures positive integer IDs before building URL path segments.
 */
export function toSafePositiveInt(value, fallback = null) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0 || num > Number.MAX_SAFE_INTEGER) {
    return fallback;
  }
  return num;
}

/**
 * Ensures non-negative finite decimals (prices, amounts).
 */
export function toSafeAmount(value, { min = 0.01, max = 100_000_000 } = {}) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return Math.round(num * 100) / 100;
}

/**
 * Masks sensitive strings like JWT tokens in the UI to limit shoulder-surfing
 * and accidental screenshot exposure.
 */
export function maskSecret(secret, visiblePrefix = 14, visibleSuffix = 8) {
  if (typeof secret !== 'string' || !secret) return '—';
  if (secret.length <= visiblePrefix + visibleSuffix + 4) {
    return '•'.repeat(Math.min(secret.length, 16));
  }
  return `${secret.slice(0, visiblePrefix)}••••••••••••••••${secret.slice(-visibleSuffix)}`;
}

/**
 * Validates email format conservatively (backend still performs @Email validation).
 */
export function isValidEmail(email) {
  if (typeof email !== 'string') return false;
  const clean = email.trim();
  if (clean.length < 5 || clean.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

/**
 * Safely clears all MarketGrid client state from session/local storage.
 */
export function clearClientSessionStorage() {
  try {
    sessionStorage.removeItem('marketgrid_jwt');
    sessionStorage.removeItem('marketgrid_last_active');
    sessionStorage.removeItem('marketgrid_cart');
    localStorage.removeItem('marketgrid_jwt'); // clean up any legacy token
    localStorage.removeItem('marketgrid_cart');
  } catch {
    // Ignore storage access errors in private/restricted browsers
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('marketgrid:session-cleared'));
  }
}

export const SECURITY_LIMITS = {
  NAME_MAX: 100,
  EMAIL_MAX: 254,
  PASSWORD_MIN: 6,
  PASSWORD_MAX: 128,
  PRODUCT_NAME_MAX: 140,
  VENDOR_NAME_MAX: 120,
  PHONE_MAX: 24,
  SEARCH_MAX: 100,
  REQUEST_TIMEOUT_MS: 15000,
  IDLE_TIMEOUT_MS: 30 * 60 * 1000, // 30 minutes
};
