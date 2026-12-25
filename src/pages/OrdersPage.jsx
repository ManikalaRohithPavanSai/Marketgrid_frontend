import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ClipboardList,
  RefreshCw,
  Hash,
  CreditCard,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  ShoppingBag,
} from 'lucide-react';
import { orderApi, paymentApi } from '../api/services';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime } from '../utils/format';
import { toSafeAmount, toSafePositiveInt } from '../utils/security';
import { StatusBadge } from '../components/StatusBadge';
import { GlassModal } from '../components/GlassModal';

const ORDER_STATUSES = ['PLACED', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
const PAYMENT_METHODS = ['CARD', 'UPI', 'NETBANKING', 'WALLET'];

export function OrdersPage() {
  const { openCart } = useCart();
  const { session } = useAuth();
  const isAdmin = session?.role === 'ADMIN';
  const isCustomer = session?.role === 'CUSTOMER';
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const highlightId = searchParams.get('highlight');

  const [orders, setOrders] = useState([]);
  const [lookupId, setLookupId] = useState('');
  const [expandedId, setExpandedId] = useState(highlightId ? Number(highlightId) : null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  // Quick Pay modal
  const [payOrder, setPayOrder] = useState(null);
  const [payMethod, setPayMethod] = useState('CARD');
  const [payCurrency, setPayCurrency] = useState('INR');
  const [paying, setPaying] = useState(false);
  const payingRef = useRef(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = isAdmin ? await orderApi.getAll() : await orderApi.getMyOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Could not load orders.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleLookup = async (e) => {
    e.preventDefault();
    const id = lookupId.trim();
    if (!id) {
      loadOrders();
      return;
    }
    setLoading(true);
    setError('');
    try {
      const order = await orderApi.getById(id);
      setOrders(order ? [order] : []);
      if (order) setExpandedId(order.orderId);
      toast.info(`Loaded order #${id}`);
    } catch (err) {
      setOrders([]);
      setError(err.status === 404 ? `Order #${id} not found.` : err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (orderId, nextStatus) => {
    setUpdatingId(orderId);
    try {
      const updated = await orderApi.updateStatus(orderId, nextStatus);
      setOrders((prev) => prev.map((o) => (o.orderId === orderId ? updated : o)));
      toast.success(`Order #${orderId} status set to ${nextStatus}.`);
    } catch (err) {
      toast.error(err.message || 'Could not update order status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    if (!payOrder || payingRef.current) return;
    const safeOrderId = toSafePositiveInt(payOrder.orderId);
    const safeAmount = toSafeAmount(payOrder.totalAmount);
    if (!safeOrderId || safeAmount === null) {
      toast.error('Invalid order amount or identifier.');
      return;
    }
    payingRef.current = true;
    setPaying(true);
    try {
      const payment = await paymentApi.create({
        orderId: safeOrderId,
        amount: safeAmount,
        method: payMethod,
        currency: payCurrency,
      });
      toast.success(`Payment record #${payment.id} created for Order #${safeOrderId}.`);
      setPayOrder(null);
      navigate('/payments');
    } catch (err) {
      toast.error(err.message || 'Payment capture failed.');
    } finally {
      payingRef.current = false;
      setPaying(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Orders</h2>
          <p>{isAdmin ? 'Review marketplace orders and update fulfillment status.' : 'Review your purchases and complete payment when needed.'}</p>
        </div>
        <div className="toolbar">
          <button type="button" className="btn btn--glass" onClick={() => { setLookupId(''); loadOrders(); }}>
            <RefreshCw size={16} />
            {isAdmin ? 'All Orders' : 'My Orders'}
          </button>
          {isCustomer && <button type="button" className="btn btn--primary" onClick={openCart}>
            <ShoppingBag size={16} />
            New Order (Cart)
          </button>}
        </div>
      </div>

      <section className="glass-panel glass-card-pad">
        <form onSubmit={handleLookup} className="row-gap" style={{ alignItems: 'end' }}>
          <div className="field" style={{ flex: 1, minWidth: 220 }}>
            <label htmlFor="order-lookup">Find an order by ID</label>
            <div className="input-wrap">
              <span className="input-icon" aria-hidden="true"><Hash size={15} /></span>
              <input
                id="order-lookup"
                type="number"
                min="1"
                className="input input--with-left"
                placeholder="Enter order ID"
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="btn btn--glass">Fetch Order</button>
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
          <p className="small">Loading orders...</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="glass-panel empty-state">
          <ClipboardList size={40} color="#4a7ab8" />
          <p className="fw-600">No orders found</p>
          <p className="small text-muted">Add products to your cart and place an order to see it here.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {orders.map((order) => {
            const isExpanded = expandedId === order.orderId;
            return (
              <article key={order.orderId} className="glass-panel glass-card-pad">
                <div className="row-between">
                  <div>
                    <div className="row-gap">
                      <h3 className="mono" style={{ fontSize: '1.1rem' }}>Order #{order.orderId}</h3>
                      <StatusBadge status={order.orderStatus} />
                    </div>
                    <p className="small text-muted" style={{ marginTop: 4 }}>
                      Placed {formatDateTime(order.createdAt)} · {isAdmin && `Account #${order.userId} · `}{(order.items || []).length} item(s)
                    </p>
                  </div>

                  <div className="row-gap">
                    <span className="mono fw-600 text-cyan" style={{ fontSize: '1.22rem' }}>
                      {formatCurrency(order.totalAmount)}
                    </span>
                    {isCustomer && <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => setPayOrder(order)}
                    >
                      <CreditCard size={15} />
                      Pay Now
                    </button>}
                    <button
                      type="button"
                      className="btn btn--glass btn--sm"
                      onClick={() => setExpandedId(isExpanded ? null : order.orderId)}
                      aria-expanded={isExpanded}
                    >
                      {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      Items
                    </button>
                  </div>
                </div>

                {isAdmin && <div className="row-between" style={{ marginTop: '0.9rem', paddingTop: '0.85rem', borderTop: '1px solid rgba(110, 180, 255, 0.12)' }}>
                  <label className="row-gap small text-secondary" htmlFor={`order-status-${order.orderId}`}>
                    <span>Fulfillment status</span>
                    <select
                      id={`order-status-${order.orderId}`}
                      className="select"
                      style={{ width: 'auto', padding: '0.38rem 0.7rem', fontSize: '0.82rem' }}
                      value={order.orderStatus}
                      disabled={updatingId === order.orderId}
                      onChange={(e) => handleStatusChange(order.orderId, e.target.value)}
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  {updatingId === order.orderId && <span className="spinner" />}
                </div>}

                {isExpanded && (
                  <div className="order-items-box">
                    <div className="table-wrapper" tabIndex={0} role="region" aria-label={`Items for order ${order.orderId}`}>
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Product ID</th>
                            <th>Item</th>
                            <th>Vendor</th>
                            <th>Qty</th>
                            <th>Unit Price</th>
                            <th>Line Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(order.items || []).map((item, idx) => (
                            <tr key={`${item.productId}-${idx}`}>
                              <th>#{item.productId}</th>
                              <td data-label="Item">{item.productName}</td>
                              <td data-label="Vendor" className="mono">#{item.vendorId}</td>
                              <td data-label="Qty" className="mono">{item.quantity}</td>
                              <td data-label="Unit Price" className="mono">{formatCurrency(item.unitPrice)}</td>
                              <td data-label="Line Total" className="mono fw-600 text-cyan">{formatCurrency(item.lineTotal)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <GlassModal
        open={Boolean(payOrder)}
        onClose={() => setPayOrder(null)}
        title={payOrder ? `Pay for Order #${payOrder.orderId}` : 'Capture Payment'}
        subtitle="Payment records are pending until a payment provider confirms them."
      >
        <form onSubmit={handlePaySubmit}>
          <div className="dialog-body">
            <div className="row-between glass-card-pad" style={{ borderRadius: 14, background: 'rgba(4, 14, 34, 0.7)', border: '1px solid rgba(110, 180, 255, 0.16)' }}>
              <span className="text-secondary">Amount Due</span>
              <span className="mono fw-600 text-cyan" style={{ fontSize: '1.3rem' }}>
                {payOrder ? formatCurrency(payOrder.totalAmount, payCurrency) : '—'}
              </span>
            </div>

            <div className="form-row">
              <div className="field">
                <label htmlFor="quick-pay-method">Payment method</label>
                <select
                  id="quick-pay-method"
                  className="select"
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="quick-pay-currency">Currency</label>
                <select
                  id="quick-pay-currency"
                  className="select"
                  value={payCurrency}
                  onChange={(e) => setPayCurrency(e.target.value)}
                >
                  <option value="INR">INR</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
            </div>
          </div>

          <div className="dialog-footer">
            <button type="button" className="btn btn--glass" onClick={() => setPayOrder(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={paying}>
              {paying ? 'Saving...' : 'Save Payment Record'}
            </button>
          </div>
        </form>
      </GlassModal>
    </>
  );
}
