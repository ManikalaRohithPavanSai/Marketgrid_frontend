import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, Store, Users } from 'lucide-react';
import { userApi, vendorApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { toSafePositiveInt } from '../utils/security';
import { formatDateTime } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

const ROLES = ['CUSTOMER', 'VENDOR', 'ADMIN'];

export function UsersPage() {
  const { session } = useAuth();
  const [users, setUsers] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [userList, vendorList] = await Promise.all([userApi.getAll(), vendorApi.getAll()]);
      setUsers(Array.isArray(userList) ? userList : []);
      setVendors(Array.isArray(vendorList) ? vendorList : []);
      setDrafts({});
    } catch (err) {
      setError(err.message || 'Could not load account access.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const changeDraft = (user, patch) => {
    setDrafts((current) => ({
      ...current,
      [user.id]: {
        role: current[user.id]?.role ?? user.role,
        vendorId: current[user.id]?.vendorId ?? String(user.vendorId ?? ''),
        ...patch,
      },
    }));
  };

  const saveRole = async (user) => {
    const draft = drafts[user.id] || { role: user.role, vendorId: String(user.vendorId ?? '') };
    const vendorId = draft.role === 'VENDOR' ? toSafePositiveInt(draft.vendorId) : null;
    if (draft.role === 'VENDOR' && !vendorId) {
      setError('Choose a store before assigning the vendor role.');
      return;
    }

    setSavingId(user.id);
    setError('');
    setMessage('');
    try {
      const updated = await userApi.updateRole(user.id, { role: draft.role, vendorId });
      setUsers((current) => current.map((entry) => (entry.id === user.id ? updated : entry)));
      setDrafts((current) => {
        const next = { ...current };
        delete next[user.id];
        return next;
      });
      setMessage(`Access updated for ${user.name}. New access applies at their next sign-in; existing sessions remain active until their tokens expire.`);
    } catch (err) {
      setError(err.message || 'Could not update account access.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>User access</h2>
          <p>Assign each account the access it needs. Vendor accounts must be linked to a store.</p>
        </div>
        <button type="button" className="btn btn--glass" onClick={loadData} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spinner' : ''} />
          Refresh
        </button>
      </div>

      {error && <div className="alert alert--danger" role="alert">{error}</div>}
      {message && <div className="alert alert--success" role="status"><ShieldCheck size={18} />{message}</div>}

      {loading ? (
        <div className="glass-panel empty-state">
          <span className="spinner" style={{ width: 28, height: 28 }} />
          <p className="small">Loading accounts...</p>
        </div>
      ) : users.length === 0 ? (
        <div className="glass-panel empty-state">
          <Users size={38} color="#4a7ab8" />
          <p className="fw-600">No accounts found</p>
        </div>
      ) : (
        <section className="glass-panel">
          <div className="table-wrapper" tabIndex={0} role="region" aria-label="Marketplace account access">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Current access</th>
                  <th>Assigned store</th>
                  <th>Member since</th>
                  <th>Update access</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const draft = drafts[user.id] || { role: user.role, vendorId: String(user.vendorId ?? '') };
                  const isSelf = String(user.id) === String(session?.userId);
                  const changed = draft.role !== user.role
                    || String(draft.vendorId || '') !== String(user.vendorId ?? '');
                  return (
                    <tr key={user.id}>
                      <th>
                        <div className="fw-600">{user.name}{isSelf ? ' (you)' : ''}</div>
                        <div className="small text-secondary">{user.email}</div>
                      </th>
                      <td data-label="Current access"><StatusBadge status={user.role} /></td>
                      <td data-label="Assigned store">
                        {user.vendorId
                          ? <span className="row-gap"><Store size={14} />{vendors.find((vendor) => String(vendor.vendorId) === String(user.vendorId))?.name || `Store #${user.vendorId}`}</span>
                          : <span className="text-secondary">—</span>}
                      </td>
                      <td data-label="Member since" className="small text-secondary">{formatDateTime(user.createdAt)}</td>
                      <td data-label="Update access">
                        {isSelf ? (
                          <span className="small text-secondary">Your access cannot be changed here.</span>
                        ) : (
                          <div className="row-gap" style={{ flexWrap: 'nowrap' }}>
                            <select
                              className="select"
                              aria-label={`Access for ${user.name}`}
                              value={draft.role}
                              onChange={(event) => changeDraft(user, { role: event.target.value })}
                            >
                              {ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
                            </select>
                            {draft.role === 'VENDOR' && (
                              <select
                                className="select"
                                aria-label={`Store for ${user.name}`}
                                value={draft.vendorId}
                                onChange={(event) => changeDraft(user, { vendorId: event.target.value })}
                              >
                                <option value="">Choose store</option>
                                {vendors.map((vendor) => (
                                  <option key={vendor.vendorId} value={String(vendor.vendorId)}>{vendor.name}</option>
                                ))}
                              </select>
                            )}
                            <button
                              type="button"
                              className="btn btn--primary btn--sm"
                              disabled={!changed || savingId === user.id || (draft.role === 'VENDOR' && !draft.vendorId)}
                              onClick={() => saveRole(user)}
                            >
                              {savingId === user.id ? 'Saving...' : 'Save'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
