export function formatCurrency(amount, currency = 'INR') {
  const num = Number(amount ?? 0);
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 2,
    }).format(Number.isFinite(num) ? num : 0);
  } catch {
    return `${currency || 'INR'} ${num.toFixed(2)}`;
  }
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function getStatusVariant(status) {
  const s = String(status || '').toUpperCase();
  if (['SUCCESS', 'DELIVERED', 'CONFIRMED', 'COMPLETED', 'PAID', 'IN STOCK', 'ACCEPTED', 'REDEEMED'].includes(s)) {
    return 'success';
  }
  if (s.startsWith('ONLY ') && s.endsWith(' LEFT')) return 'warn';
  if (['PROCESSING', 'SHIPPED', 'ACTIVE', 'ADMIN'].includes(s)) {
    return 'info';
  }
  if (['PLACED', 'PENDING'].includes(s)) {
    return 'warn';
  }
  if (['FAILED', 'CANCELLED', 'CANCELED', 'DECLINED', 'OUT_OF_STOCK', 'OUT OF STOCK'].includes(s)) {
    return 'danger';
  }
  return 'neutral';
}

export function sanitizeUser(user) {
  if (!user) return null;
  // Never expose password hash from GET /api/users/{id}
  const { password: _omit, ...safe } = user;
  return safe;
}
