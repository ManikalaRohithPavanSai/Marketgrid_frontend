import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Store,
  ClipboardList,
  CreditCard,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  Wallet,
} from 'lucide-react';
import { orderApi, paymentApi, productApi, vendorApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDateTime } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

export function DashboardPage() {
  const { profile, session } = useAuth();
  const role = session?.role || 'CUSTOMER';
  const [products, setProducts] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const results = await Promise.allSettled([
        role === 'VENDOR'
          ? session?.vendorId
            ? productApi.getByVendor(session.vendorId)
            : Promise.reject(new Error('Your vendor account is not linked to a store.'))
          : productApi.getAll(),
        vendorApi.getAll(),
        role === 'ADMIN' ? orderApi.getAll() : role === 'CUSTOMER' ? orderApi.getMyOrders() : Promise.resolve([]),
        role === 'ADMIN' ? paymentApi.getAll() : role === 'CUSTOMER' ? paymentApi.getMyPayments() : Promise.resolve([]),
      ]);

      const [pRes, vRes, oRes, payRes] = results;
      if (pRes.status === 'fulfilled' && Array.isArray(pRes.value)) setProducts(pRes.value);
      if (vRes.status === 'fulfilled' && Array.isArray(vRes.value)) setVendors(vRes.value);
      if (oRes.status === 'fulfilled' && Array.isArray(oRes.value)) setOrders(oRes.value);
      if (payRes.status === 'fulfilled' && Array.isArray(payRes.value)) setPayments(payRes.value);

      const firstErr = results.find((r) => r.status === 'rejected');
      if (firstErr) {
        setError(firstErr.reason?.message || 'Some marketplace information could not be loaded.');
      }
    } finally {
      setLoading(false);
    }
  }, [role, session?.vendorId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const totalSpent = payments
    .filter((p) => String(p.status).toUpperCase() === 'SUCCESS')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const greetingName = profile?.name || session?.email?.split('@')[0] || 'there';
  const vendorStore = vendors.find((vendor) => String(vendor.vendorId) === String(session?.vendorId));

  return (
    <>
      <div className="glass-panel glass-card-pad row-between">
        <div>
          <h2 style={{ fontSize: '1.5rem' }}>Welcome back, {greetingName}</h2>
          <p className="text-secondary small" style={{ marginTop: 4 }}>
            {role === 'VENDOR'
              ? 'A clear view of your store and inventory.'
              : role === 'ADMIN'
                ? 'Manage the marketplace and keep operations moving.'
                : 'Keep track of stores, orders, and purchases.'}
          </p>
        </div>
        <div className="row-gap">
          <button type="button" className="btn btn--glass" onClick={loadAll} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spinner' : ''} />
            Refresh
          </button>
          <Link to="/products" className="btn btn--primary">
            {role === 'VENDOR' ? 'Manage Inventory' : 'Browse Products'}
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert alert--warn" role="alert">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      <section className="stats-grid" aria-label="Marketplace statistics">
        {role === 'VENDOR' ? (
          <>
            <div className="glass-panel glass-panel--interactive stat-card">
              <div className="stat-top"><span className="stat-label">Store Products</span><span className="stat-icon"><Package size={18} /></span></div>
              <div className="stat-value">{loading ? '—' : products.length}</div>
              <div className="stat-sub">Listed in your store</div>
            </div>
            <div className="glass-panel glass-panel--interactive stat-card">
              <div className="stat-top"><span className="stat-label">Units in Stock</span><span className="stat-icon"><Package size={18} /></span></div>
              <div className="stat-value">{loading ? '—' : products.reduce((sum, product) => sum + Number(product.stockQuantity || 0), 0)}</div>
              <div className="stat-sub">Across all products</div>
            </div>
            <div className="glass-panel glass-panel--interactive stat-card">
              <div className="stat-top"><span className="stat-label">Running Low</span><span className="stat-icon"><AlertTriangle size={18} /></span></div>
              <div className="stat-value">{loading ? '—' : products.filter((product) => Number(product.stockQuantity) <= 5).length}</div>
              <div className="stat-sub">Products with five or fewer units</div>
            </div>
            <div className="glass-panel glass-panel--interactive stat-card">
              <div className="stat-top"><span className="stat-label">Assigned Store</span><span className="stat-icon"><Store size={18} /></span></div>
              <div className="stat-value" style={{ fontSize: '1.1rem' }}>{vendorStore?.name || '—'}</div>
              <div className="stat-sub">Your marketplace storefront</div>
            </div>
          </>
        ) : (
          <>
        <div className="glass-panel glass-panel--interactive stat-card">
          <div className="stat-top">
            <span className="stat-label">Catalog Products</span>
            <span className="stat-icon"><Package size={18} /></span>
          </div>
          <div className="stat-value">{loading ? '—' : products.length}</div>
          <div className="stat-sub">{role === 'VENDOR' ? 'In your store' : 'Available to browse'}</div>
        </div>

        <div className="glass-panel glass-panel--interactive stat-card">
          <div className="stat-top">
            <span className="stat-label">Registered Vendors</span>
            <span className="stat-icon"><Store size={18} /></span>
          </div>
          <div className="stat-value">{loading ? '—' : vendors.length}</div>
          <div className="stat-sub">On the marketplace</div>
        </div>

        <div className="glass-panel glass-panel--interactive stat-card">
          <div className="stat-top">
            <span className="stat-label">{role === 'ADMIN' ? 'All Orders' : 'My Orders'}</span>
            <span className="stat-icon"><ClipboardList size={18} /></span>
          </div>
          <div className="stat-value">{loading ? '—' : orders.length}</div>
          <div className="stat-sub">{role === 'ADMIN' ? 'Across the marketplace' : 'Placed by you'}</div>
        </div>

        <div className="glass-panel glass-panel--interactive stat-card">
          <div className="stat-top">
            <span className="stat-label">{role === 'ADMIN' ? 'Payments Settled' : 'Your Payments'}</span>
            <span className="stat-icon"><Wallet size={18} /></span>
          </div>
          <div className="stat-value">{loading ? '—' : formatCurrency(totalSpent)}</div>
          <div className="stat-sub">{payments.length} {role === 'ADMIN' ? 'transactions in total' : 'transactions'}</div>
        </div>
          </>
        )}
      </section>

      <div className="split-grid">
        {role !== 'VENDOR' && <section className="glass-panel">
          <div className="dialog-header">
            <h3>Recent Orders</h3>
            <Link to="/orders" className="btn btn--ghost btn--sm">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {orders.length === 0 ? (
            <div className="empty-state">
              <ClipboardList size={32} color="#4a7ab8" />
              <p className="small">No orders placed yet. Add items from Marketplace to create your first order.</p>
            </div>
          ) : (
            <div className="table-wrapper" tabIndex={0} role="region" aria-label="Recent orders">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.slice(0, 5).map((o) => (
                    <tr key={o.orderId}>
                      <th>#{o.orderId}</th>
                      <td data-label="Total" className="mono">{formatCurrency(o.totalAmount)}</td>
                      <td data-label="Status"><StatusBadge status={o.orderStatus} /></td>
                      <td data-label="Date" className="small text-secondary">{formatDateTime(o.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>}

        {role !== 'VENDOR' && <section className="glass-panel">
          <div className="dialog-header">
            <h3>Recent Payments</h3>
            <Link to="/payments" className="btn btn--ghost btn--sm">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {payments.length === 0 ? (
            <div className="empty-state">
              <CreditCard size={32} color="#4a7ab8" />
              <p className="small">No payments recorded yet. Capture a payment after placing an order.</p>
            </div>
          ) : (
            <div className="table-wrapper" tabIndex={0} role="region" aria-label="Recent payments">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Order</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.slice(0, 5).map((p) => (
                    <tr key={p.id}>
                      <th>#{p.id}</th>
                      <td data-label="Order" className="mono">#{p.orderId}</td>
                      <td data-label="Amount" className="mono">{formatCurrency(p.amount, p.currency)}</td>
                      <td data-label="Status"><StatusBadge status={p.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>}
        {role === 'VENDOR' && (
          <section className="glass-panel glass-card-pad">
            <h3>Store operations</h3>
            <p className="small text-secondary" style={{ marginTop: 8 }}>
              Keep product details and stock levels current so customers can shop with confidence.
            </p>
            <Link to="/products" className="btn btn--primary" style={{ marginTop: 16 }}>
              Manage inventory <ArrowRight size={16} />
            </Link>
          </section>
        )}
      </div>
    </>
  );
}
