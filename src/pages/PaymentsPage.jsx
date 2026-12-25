import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CreditCard,
  Plus,
  RefreshCw,
  Hash,
  AlertCircle,
} from 'lucide-react';
import { orderApi, paymentApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime } from '../utils/format';
import { toSafeAmount, toSafePositiveInt } from '../utils/security';
import { StatusBadge } from '../components/StatusBadge';
import { GlassModal } from '../components/GlassModal';

const PAYMENT_STATUSES = ['SUCCESS', 'PENDING', 'FAILED', 'REFUNDED'];
const PAYMENT_METHODS = ['CARD', 'UPI', 'NETBANKING', 'WALLET'];

export function PaymentsPage() {
  const { session } = useAuth();
  const isAdmin = session?.role === 'ADMIN';
  const toast = useToast();

  const [payments, setPayments] = useState([]);
  const [orders, setOrders] = useState([]);
  const [lookupId, setLookupId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  // Create payment modal
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ orderId: '', amount: '', method: 'CARD', currency: 'INR' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const savingRef = useRef(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [payRes, orderRes] = await Promise.allSettled([
        isAdmin ? paymentApi.getAll() : paymentApi.getMyPayments(),
        isAdmin ? orderApi.getAll() : orderApi.getMyOrders(),
      ]);
      if (payRes.status === 'fulfilled' && Array.isArray(payRes.value)) {
        setPayments(payRes.value);
      } else if (payRes.status === 'rejected') {
        setError(payRes.reason?.message || 'Could not load payments.');
      }
      if (orderRes.status === 'fulfilled' && Array.isArray(orderRes.value)) {
        setOrders(orderRes.value);
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLookup = async (e) => {
    e.preventDefault();
    const id = lookupId.trim();
    if (!id) {
      loadData();
      return;
    }
    setLoading(true);
    setError('');
    try {
      const payment = await paymentApi.getById(id);
      setPayments(payment ? [payment] : []);
      toast.info(`Loaded payment #${id}`);
    } catch (err) {
      setPayments([]);
      setError(err.status === 404 ? `Payment #${id} not found.` : err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOrderSelect = (orderId) => {
    const match = orders.find((o) => String(o.orderId) === String(orderId));
    setForm((f) => ({
      ...f,
      orderId,
      amount: match ? String(match.totalAmount) : f.amount,
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (savingRef.current) return;
    setFormError('');
    const safeOrderId = toSafePositiveInt(form.orderId);
    const safeAmount = toSafeAmount(form.amount);
    if (!safeOrderId) {
      setFormError('Please enter a valid positive Order ID.');
      return;
    }
    if (safeAmount === null) {
      setFormError('Please enter a valid positive payment amount.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const created = await paymentApi.create({
        orderId: safeOrderId,
        amount: safeAmount,
        method: form.method,
        currency: form.currency,
      });
      toast.success(`Payment record #${created.id} added.`);
      setModalOpen(false);
      setForm({ orderId: '', amount: '', method: 'CARD', currency: 'INR' });
      loadData();
    } catch (err) {
      setFormError(err.message || 'Could not capture payment.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleStatusChange = async (paymentId, status) => {
    setUpdatingId(paymentId);
    try {
      const updated = await paymentApi.updateStatus(paymentId, status);
      setPayments((prev) => prev.map((p) => (p.id === paymentId ? updated : p)));
      toast.success(`Payment #${paymentId} status updated to ${status}.`);
    } catch (err) {
      toast.error(err.message || 'Could not update payment status.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Payments</h2>
          <p>{isAdmin ? 'Review payment records across the marketplace.' : 'Review payment records for your orders. New records remain pending until confirmed.'}</p>
        </div>
        <div className="toolbar">
          <button type="button" className="btn btn--glass" onClick={() => { setLookupId(''); loadData(); }}>
            <RefreshCw size={16} />
            {isAdmin ? 'All Payments' : 'My Payments'}
          </button>
          <button type="button" className="btn btn--primary" onClick={() => { setFormError(''); setModalOpen(true); }}>
            <Plus size={16} />
            Add Payment Record
          </button>
        </div>
      </div>

      <section className="glass-panel glass-card-pad">
        <form onSubmit={handleLookup} className="row-gap" style={{ alignItems: 'end' }}>
          <div className="field" style={{ flex: 1, minWidth: 220 }}>
            <label htmlFor="payment-lookup">Find a payment by ID</label>
            <div className="input-wrap">
              <span className="input-icon" aria-hidden="true"><Hash size={15} /></span>
              <input
                id="payment-lookup"
                type="number"
                min="1"
                className="input input--with-left"
                placeholder="Enter payment ID"
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="btn btn--glass">Fetch Payment</button>
        </form>
      </section>

      {error && (
        <div className="alert alert--danger" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="glass-panel empty-state">
          <span className="spinner" style={{ width: 28, height: 28 }} />
          <p className="small">Loading payments...</p>
        </div>
      ) : payments.length === 0 ? (
        <div className="glass-panel empty-state">
          <CreditCard size={40} color="#4a7ab8" />
          <p className="fw-600">No payments recorded</p>
          <p className="small text-muted">Payment records will appear here once created for an order.</p>
        </div>
      ) : (
        <section className="glass-panel">
          <div className="table-wrapper" tabIndex={0} role="region" aria-label="Payments ledger">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Payment ID</th>
                  <th>Order ID</th>
                  <th>Method</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Date</th>
                  {isAdmin && <th>Update Status</th>}
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <th>#{p.id}</th>
                    <td data-label="Order ID" className="mono">#{p.orderId}</td>
                    <td data-label="Method"><span className="badge badge--info">{p.method}</span></td>
                    <td data-label="Amount" className="mono fw-600 text-cyan">
                      {formatCurrency(p.amount, p.currency)}
                    </td>
                    <td data-label="Status"><StatusBadge status={p.status} /></td>
                    <td data-label="Date" className="small text-secondary">{formatDateTime(p.createdAt)}</td>
                    {isAdmin && <td data-label="Update Status">
                      <select
                        className="select"
                        aria-label={`Status for payment ${p.id}`}
                        style={{ width: 'auto', padding: '0.35rem 0.65rem', fontSize: '0.8rem' }}
                        value={p.status}
                        disabled={updatingId === p.id}
                        onChange={(e) => handleStatusChange(p.id, e.target.value)}
                      >
                        {PAYMENT_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <GlassModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Payment Record"
        subtitle="Add a payment record to an order."
      >
        <form onSubmit={handleCreate}>
          <div className="dialog-body">
            {formError && (
              <div className="alert alert--danger" role="alert">
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{formError}</span>
              </div>
            )}

            {orders.length > 0 && (
              <div className="field">
                <label htmlFor="pay-order-pick">Quick-fill from my orders</label>
                <select
                  id="pay-order-pick"
                  className="select"
                  value={form.orderId}
                  onChange={(e) => handleOrderSelect(e.target.value)}
                >
                  <option value="">Choose an order...</option>
                  {orders.map((o) => (
                    <option key={o.orderId} value={String(o.orderId)}>
                      Order #{o.orderId} — {formatCurrency(o.totalAmount)} ({o.orderStatus})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-row">
              <div className="field">
                <label htmlFor="pay-order-id">Order ID</label>
                <input
                  id="pay-order-id"
                  type="number"
                  min="1"
                  className="input"
                  placeholder="1"
                  required
                  value={form.orderId}
                  onChange={(e) => setForm((f) => ({ ...f, orderId: e.target.value }))}
                />
              </div>

              <div className="field">
                <label htmlFor="pay-amount">Amount</label>
                <input
                  id="pay-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="input"
                  placeholder="1999.00"
                  required
                  value={form.amount}
                  onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="field">
                <label htmlFor="pay-method">Method</label>
                <select
                  id="pay-method"
                  className="select"
                  value={form.method}
                  onChange={(e) => setForm((f) => ({ ...f, method: e.target.value }))}
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="pay-currency">Currency</label>
                <select
                  id="pay-currency"
                  className="select"
                  value={form.currency}
                  onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                >
                  <option value="INR">INR</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
            </div>
          </div>

          <div className="dialog-footer">
            <button type="button" className="btn btn--glass" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Recording...' : 'Capture Payment'}
            </button>
          </div>
        </form>
      </GlassModal>
    </>
  );
}
