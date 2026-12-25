import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Store,
  Plus,
  RefreshCw,
  Mail,
  Phone,
  Edit3,
  Package,
  Hash,
  AlertCircle,
  Calendar,
} from 'lucide-react';
import { productApi, vendorApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime } from '../utils/format';
import { SECURITY_LIMITS, isValidEmail, sanitizeText } from '../utils/security';
import { GlassModal } from '../components/GlassModal';

export function VendorsPage() {
  const { session } = useAuth();
  const canManageVendors = session?.role === 'ADMIN';
  const toast = useToast();

  const [vendors, setVendors] = useState([]);
  const [lookupId, setLookupId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create / Edit vendor modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', contactNumber: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const savingRef = useRef(false);

  // Vendor products drawer modal
  const [activeVendor, setActiveVendor] = useState(null);
  const [vendorProducts, setVendorProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const loadVendors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await vendorApi.getAll();
      setVendors(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Could not fetch vendors.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVendors();
  }, [loadVendors]);

  const handleLookup = async (e) => {
    e.preventDefault();
    const id = lookupId.trim();
    if (!id) {
      loadVendors();
      return;
    }
    setLoading(true);
    setError('');
    try {
      const vendor = await vendorApi.getById(id);
      setVendors(vendor ? [vendor] : []);
      toast.info(`Loaded vendor #${id}`);
    } catch (err) {
      setVendors([]);
      setError(err.status === 404 ? `Vendor #${id} not found.` : err.message);
    } finally {
      setLoading(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setFormError('');
    setForm({ name: '', email: '', contactNumber: '' });
    setModalOpen(true);
  };

  const openEdit = (vendor) => {
    setEditing(vendor);
    setFormError('');
    setForm({
      name: vendor.name || '',
      email: vendor.email || '',
      contactNumber: vendor.contactNumber || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (savingRef.current) return;
    setFormError('');

    const cleanName = sanitizeText(form.name, SECURITY_LIMITS.VENDOR_NAME_MAX);
    const cleanPhone = sanitizeText(form.contactNumber, SECURITY_LIMITS.PHONE_MAX);
    const cleanEmail = form.email.trim();

    if (!cleanName) {
      setFormError('Please enter a valid vendor name.');
      return;
    }
    if (!editing && !isValidEmail(cleanEmail)) {
      setFormError('Please enter a valid business email address.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      if (editing) {
        await vendorApi.update(editing.vendorId, {
          name: cleanName,
          contactNumber: cleanPhone,
        });
        toast.success(`Vendor #${editing.vendorId} updated.`);
      } else {
        await vendorApi.create({
          name: cleanName,
          email: cleanEmail,
          contactNumber: cleanPhone,
        });
        toast.success(`Vendor "${cleanName}" registered.`);
      }
      setModalOpen(false);
      loadVendors();
    } catch (err) {
      setFormError(err.message || 'Could not save vendor.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const viewVendorProducts = async (vendor) => {
    setActiveVendor(vendor);
    setVendorProducts([]);
    setLoadingProducts(true);
    try {
      const list = await productApi.getByVendor(vendor.vendorId);
      setVendorProducts(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(err.message || 'Failed to load vendor products.');
    } finally {
      setLoadingProducts(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Stores</h2>
          <p>Browse participating stores and explore their products.</p>
        </div>
        <div className="toolbar">
          <button type="button" className="btn btn--glass" onClick={() => { setLookupId(''); loadVendors(); }}>
            <RefreshCw size={16} />
            Refresh
          </button>
          {canManageVendors && <button type="button" className="btn btn--primary" onClick={openCreate}>
            <Plus size={16} />
            New Vendor
          </button>}
        </div>
      </div>

      <section className="glass-panel glass-card-pad">
        <form onSubmit={handleLookup} className="row-gap" style={{ alignItems: 'end' }}>
          <div className="field" style={{ flex: 1, minWidth: 220 }}>
            <label htmlFor="vendor-lookup">Find a store by ID</label>
            <div className="input-wrap">
              <span className="input-icon" aria-hidden="true"><Hash size={15} /></span>
              <input
                id="vendor-lookup"
                type="number"
                min="1"
                className="input input--with-left"
                placeholder="Enter vendor ID"
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
              />
            </div>
          </div>
          <button type="submit" className="btn btn--glass">Fetch Vendor</button>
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
          <p className="small">Loading stores...</p>
        </div>
      ) : vendors.length === 0 ? (
        <div className="glass-panel empty-state">
          <Store size={40} color="#4a7ab8" />
          <p className="fw-600">No vendors found</p>
          <p className="small text-muted">{canManageVendors ? 'Create a store before assigning a vendor account.' : 'Try another search or check back later.'}</p>
          {canManageVendors && <button type="button" className="btn btn--primary btn--sm" onClick={openCreate}>
            <Plus size={15} />
            Create Vendor
          </button>}
        </div>
      ) : (
        <div className="cards-grid">
          {vendors.map((v) => (
            <article key={v.vendorId} className="glass-panel glass-panel--interactive vendor-card">
              <div className="vendor-head">
                <div className="brand-mark" style={{ width: 44, height: 44 }}>
                  <Store size={20} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ fontSize: '1.08rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {v.name}
                  </h3>
                  <span className="mono small text-cyan">Vendor #{v.vendorId}</span>
                </div>
              </div>

              <div className="vendor-info-line">
                <Mail size={15} color="#48c9ff" />
                <span>{v.email}</span>
              </div>
              <div className="vendor-info-line">
                <Phone size={15} color="#48c9ff" />
                <span>{v.contactNumber || 'No contact number'}</span>
              </div>
              <div className="vendor-info-line">
                <Calendar size={15} color="#7690b3" />
                <span className="text-muted small">Joined {formatDateTime(v.createdAt)}</span>
              </div>

              <div className="product-actions" style={{ paddingTop: 4 }}>
                <button
                  type="button"
                  className="btn btn--glass btn--sm"
                  style={{ flex: 1 }}
                  onClick={() => viewVendorProducts(v)}
                >
                  <Package size={15} />
                  Products
                </button>
                {canManageVendors && <button
                  type="button"
                  className="btn btn--glass btn--sm"
                  onClick={() => openEdit(v)}
                  aria-label={`Edit ${v.name}`}
                >
                  <Edit3 size={15} />
                  Edit
                </button>}
              </div>
            </article>
          ))}
        </div>
      )}

      <GlassModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Vendor #${editing.vendorId}` : 'Register Vendor'}
        subtitle={editing ? 'Update store contact details.' : 'Add a store to the marketplace.'}
      >
        <form onSubmit={handleSave}>
          <div className="dialog-body">
            {formError && (
              <div className="alert alert--danger" role="alert">
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{formError}</span>
              </div>
            )}

            <div className="field">
              <label htmlFor="vendor-name">Vendor name</label>
              <input
                id="vendor-name"
                type="text"
                className="input"
                placeholder="Nova Electronics"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>

            {!editing && (
              <div className="field">
                <label htmlFor="vendor-email">Business email</label>
                <input
                  id="vendor-email"
                  type="email"
                  className="input"
                  placeholder="ops@novaelectronics.example"
                  required
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="vendor-phone">Contact number</label>
              <input
                id="vendor-phone"
                type="tel"
                className="input"
                placeholder="+91 98765 43210"
                value={form.contactNumber}
                onChange={(e) => setForm((f) => ({ ...f, contactNumber: e.target.value }))}
              />
            </div>
          </div>

          <div className="dialog-footer">
            <button type="button" className="btn btn--glass" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Update Vendor' : 'Create Vendor'}
            </button>
          </div>
        </form>
      </GlassModal>

      <GlassModal
        open={Boolean(activeVendor)}
        onClose={() => setActiveVendor(null)}
        title={activeVendor ? `${activeVendor.name} — Inventory` : 'Vendor Inventory'}
        subtitle={activeVendor ? 'Products available from this store.' : ''}
        wide
      >
        <div className="dialog-body">
          {loadingProducts ? (
            <div className="empty-state">
              <span className="spinner" style={{ width: 24, height: 24 }} />
              <span className="small">Loading vendor products...</span>
            </div>
          ) : vendorProducts.length === 0 ? (
            <div className="empty-state">
              <Package size={32} color="#4a7ab8" />
              <p className="small">No products listed for this vendor yet.</p>
            </div>
          ) : (
            <div className="table-wrapper" tabIndex={0} role="region" aria-label="Vendor products">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Price</th>
                    <th>Stock</th>
                  </tr>
                </thead>
                <tbody>
                  {vendorProducts.map((p) => (
                    <tr key={p.productId}>
                      <th>#{p.productId}</th>
                      <td data-label="Name">{p.name}</td>
                      <td data-label="Price" className="mono">{formatCurrency(p.price)}</td>
                      <td data-label="Stock" className="mono">{p.stockQuantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="dialog-footer">
          <button type="button" className="btn btn--glass" onClick={() => setActiveVendor(null)}>
            Close
          </button>
        </div>
      </GlassModal>
    </>
  );
}
