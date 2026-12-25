import { RefreshCw, ShieldCheck, Store, UserCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

const ROLE_DETAILS = {
  CUSTOMER: 'Shop the marketplace, place orders, and review your purchases.',
  VENDOR: 'Manage products for your assigned store.',
  ADMIN: 'Manage marketplace operations and account access.',
};

export function ProfilePage() {
  const { session, profile, loadingProfile, refreshProfile } = useAuth();
  const role = profile?.role || session?.role || 'CUSTOMER';

  return (
    <section className="glass-panel glass-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
      <div className="row-between">
        <div className="row-gap">
          <UserCircle2 size={24} color="#48c9ff" />
          <h3>Account details</h3>
        </div>
        <button
          type="button"
          className="btn btn--glass btn--sm"
          onClick={() => refreshProfile()}
          disabled={loadingProfile}
        >
          <RefreshCw size={14} className={loadingProfile ? 'spinner' : ''} />
          Refresh
        </button>
      </div>

      <div style={{ display: 'grid', gap: '0.8rem', maxWidth: 620 }}>
        <div className="row-between">
          <span className="text-secondary">Name</span>
          <span className="fw-600">{profile?.name || '—'}</span>
        </div>
        <div className="row-between">
          <span className="text-secondary">Email</span>
          <span>{profile?.email || session?.email || '—'}</span>
        </div>
        <div className="row-between">
          <span className="text-secondary">Account type</span>
          <StatusBadge status={role} />
        </div>
        {role === 'VENDOR' && (
          <div className="row-between">
            <span className="text-secondary">Assigned store</span>
            <span className="row-gap">
              <Store size={15} color="#48c9ff" />
              {profile?.vendorId ?? session?.vendorId ?? 'Not assigned'}
            </span>
          </div>
        )}
        <div className="row-between">
          <span className="text-secondary">Member since</span>
          <span className="small text-secondary">{formatDateTime(profile?.createdAt)}</span>
        </div>
      </div>

      <div className="alert" role="status" style={{ maxWidth: 620 }}>
        <ShieldCheck size={18} style={{ flexShrink: 0 }} />
        <span>{ROLE_DETAILS[role] || ROLE_DETAILS.CUSTOMER}</span>
      </div>
    </section>
  );
}
