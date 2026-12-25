import { memo } from 'react';
import { getStatusVariant } from '../utils/format';

export const StatusBadge = memo(function StatusBadge({ status, showDot = true }) {
  const variant = getStatusVariant(status);
  return (
    <span className={`badge badge--${variant}`}>
      {showDot && <span className="badge-dot" aria-hidden="true" />}
      {status || 'UNKNOWN'}
    </span>
  );
});
