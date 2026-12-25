import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Package,
  Plus,
  Search,
  RefreshCw,
  Edit3,
  ShoppingCart,
  Handshake,
  AlertCircle,
  Store,
  Check,
} from 'lucide-react';
import { offerApi, productApi, vendorApi } from '../api/services';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../utils/format';
import { SECURITY_LIMITS, sanitizeText, toSafeAmount, toSafePositiveInt } from '../utils/security';
import { GlassModal } from '../components/GlassModal';
import { StatusBadge } from '../components/StatusBadge';

export function ProductsPage() {
  const { addItem, openCart } = useCart();
  const { session } = useAuth();
  const role = session?.role || 'CUSTOMER';
  const canManageProducts = role === 'ADMIN' || role === 'VENDOR';
  const isCustomer = role === 'CUSTOMER';
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [selectedVendor, setSelectedVendor] = useState(
    role === 'VENDOR' ? String(session?.vendorId ?? '') : 'ALL'
  );
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('default');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ vendorId: '', name: '', price: '', stockQuantity: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const savingRef = useRef(false);
  const [bargainProduct, setBargainProduct] = useState(null);
  const [offerPrice, setOfferPrice] = useState('');
  const [sendingOffer, setSendingOffer] = useState(false);
  const offerRef = useRef(false);

  const loadVendors = useCallback(async () => {
    try {
      const data = await vendorApi.getAll();
      if (Array.isArray(data)) setVendors(data);
    } catch {
      // Vendor dropdown gracefully falls back
    }
  }, []);

  const loadProducts = useCallback(async (vendorFilter = selectedVendor) => {
    setLoading(true);
    setError('');
    try {
      if (role === 'VENDOR' && !session?.vendorId) {
        throw new Error('Your vendor account is not linked to a store.');
      }
      const effectiveVendor = role === 'VENDOR' ? session?.vendorId : vendorFilter;
      const data =
        effectiveVendor && effectiveVendor !== 'ALL'
          ? await productApi.getByVendor(effectiveVendor)
          : await productApi.getAll();
      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [selectedVendor, role, session?.vendorId]);

  useEffect(() => {
    loadVendors();
    loadProducts(role === 'VENDOR' ? session?.vendorId : 'ALL');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const vendorMap = useMemo(() => {
    const map = {};
    vendors.forEach((v) => {
      map[v.vendorId] = v.name;
    });
    return map;
  }, [vendors]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const results = products.filter((product) => {
      const matchesSearch = !q
        || product.name?.toLowerCase().includes(q)
        || vendorMap[product.vendorId]?.toLowerCase().includes(q);
      const matchesStock = !inStockOnly || Number(product.stockQuantity) > 0;
      return matchesSearch && matchesStock;
    });

    return [...results].sort((a, b) => {
      if (sortBy === 'price-low') return Number(a.price) - Number(b.price);
      if (sortBy === 'price-high') return Number(b.price) - Number(a.price);
      if (sortBy === 'name') return String(a.name || '').localeCompare(String(b.name || ''));
      if (sortBy === 'stock') return Number(b.stockQuantity) - Number(a.stockQuantity);
      return 0;
    });
  }, [products, search, vendorMap, inStockOnly, sortBy]);

  const handleVendorChange = (value) => {
    setSelectedVendor(value);
    loadProducts(value);
  };

  const openCreateModal = () => {
    if (!canManageProducts) return;
    setEditing(null);
    setFormError('');
    setForm({
      vendorId: session?.vendorId ? String(session.vendorId) : vendors[0]?.vendorId ? String(vendors[0].vendorId) : '',
      name: '',
      price: '',
      stockQuantity: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditing(product);
    setFormError('');
    setForm({
      vendorId: String(product.vendorId ?? ''),
      name: product.name ?? '',
      price: String(product.price ?? ''),
      stockQuantity: String(product.stockQuantity ?? ''),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (savingRef.current) return;
    setFormError('');

    const cleanName = sanitizeText(form.name, SECURITY_LIMITS.PRODUCT_NAME_MAX);
    const safePrice = toSafeAmount(form.price);
    const safeStock = Number(form.stockQuantity);
    const safeVendorId = toSafePositiveInt(form.vendorId);

    if (!cleanName) {
      setFormError('Please enter a valid product name.');
      return;
    }
    if (safePrice === null) {
      setFormError('Please enter a valid positive price.');
      return;
    }
    if (!Number.isInteger(safeStock) || safeStock < 0) {
      setFormError('Stock quantity must be a non-negative whole number.');
      return;
    }
    if (!editing && !safeVendorId) {
      setFormError('Please select a valid vendor.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      if (editing) {
        await productApi.update(editing.productId, {
          name: cleanName,
          price: safePrice,
          stockQuantity: safeStock,
        });
        toast.success(`Product #${editing.productId} updated.`);
      } else {
        await productApi.create({
          vendorId: safeVendorId,
          name: cleanName,
          price: safePrice,
          stockQuantity: safeStock,
        });
        toast.success(`Product "${cleanName}" created.`);
      }
      setModalOpen(false);
      loadProducts(selectedVendor);
    } catch (err) {
      setFormError(err.message || 'Could not save product.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleAddToCart = (product) => {
    if (product.stockQuantity <= 0) {
      toast.error('This product is out of stock.');
      return;
    }
    addItem({ ...product, vendorName: vendorMap[product.vendorId] || 'Marketplace store' }, 1);
    toast.success(`Added ${product.name} to cart.`);
  };

  const openOfferModal = (product) => {
    setBargainProduct(product);
    setOfferPrice('');
  };

  const handleOfferSubmit = async (event) => {
    event.preventDefault();
    if (!bargainProduct || offerRef.current) return;
    const amount = toSafeAmount(offerPrice);
    if (amount === null || amount <= 0 || amount >= Number(bargainProduct.price)) {
      toast.error('Enter an offer below the listed price.');
      return;
    }
    offerRef.current = true;
    setSendingOffer(true);
    try {
      await offerApi.create({ productId: bargainProduct.productId, offerPrice: amount });
      setBargainProduct(null);
      toast.success('Offer sent to the seller.');
    } catch (err) {
      toast.error(err.message || 'Could not send your offer.');
    } finally {
      offerRef.current = false;
      setSendingOffer(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setSortBy('default');
    setInStockOnly(false);
    if (role !== 'VENDOR') {
      setSelectedVendor('ALL');
      loadProducts('ALL');
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>{role === 'VENDOR' ? 'Your Inventory' : role === 'ADMIN' ? 'Product catalog' : 'Find your next favorite'}</h2>
          <p>{role === 'VENDOR' ? 'Manage products listed by your store.' : role === 'ADMIN' ? 'Keep marketplace listings accurate and up to date.' : 'Shop products from independent stores, all in one place.'}</p>
        </div>
        <div className="toolbar">
          <button type="button" className="btn btn--glass" onClick={() => loadProducts(selectedVendor)}>
            <RefreshCw size={16} />
            Refresh
          </button>
          {canManageProducts && <button type="button" className="btn btn--primary" onClick={openCreateModal}>
            <Plus size={16} />
            Add Product
          </button>}
        </div>
      </div>

      <section className="glass-panel glass-card-pad">
        <div className="storefront-filters">
          <div className="field storefront-search">
            <label htmlFor="product-search">Search products and stores</label>
            <div className="input-wrap">
              <span className="input-icon" aria-hidden="true"><Search size={16} /></span>
              <input
                id="product-search"
                type="search"
                className="input input--with-left"
                placeholder="What are you looking for?"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {role !== 'VENDOR' && <div className="field">
            <label htmlFor="vendor-filter">Shop by store</label>
            <select
              id="vendor-filter"
              className="select"
              value={selectedVendor}
              onChange={(e) => handleVendorChange(e.target.value)}
            >
              <option value="ALL">All stores</option>
              {vendors.map((v) => (
                <option key={v.vendorId} value={String(v.vendorId)}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>}

          <div className="field">
            <label htmlFor="product-sort">Sort by</label>
            <select id="product-sort" className="select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="default">Default order</option>
              <option value="price-low">Price: low to high</option>
              <option value="price-high">Price: high to low</option>
              <option value="name">Name: A to Z</option>
              <option value="stock">Availability</option>
            </select>
          </div>
        </div>
        <label className="storefront-stock-filter">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
          />
          <Check size={15} aria-hidden="true" />
          Available now
        </label>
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
          <p className="small">Loading products...</p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="glass-panel empty-state">
          <Package size={40} color="#4a7ab8" />
          <p className="fw-600">{products.length ? 'No matching products' : 'No products available yet'}</p>
          <p className="small text-muted">{canManageProducts ? 'Add a product to make it available in the marketplace.' : 'Try adjusting your search or store filters.'}</p>
          {products.length > 0 && <button type="button" className="btn btn--glass btn--sm" onClick={resetFilters}>Clear filters</button>}
          {canManageProducts && !products.length && <button type="button" className="btn btn--primary btn--sm" onClick={openCreateModal}>
            <Plus size={15} />
            Create Product
          </button>}
        </div>
      ) : (
        <div className="cards-grid">
          {filteredProducts.map((product) => {
            const outOfStock = Number(product.stockQuantity) <= 0;
            const lowStock = Number(product.stockQuantity) > 0 && Number(product.stockQuantity) <= 5;
            return (
              <article key={product.productId} className="glass-panel glass-panel--interactive product-card">
                <div className="product-visual">
                  <div className="product-glyph">
                    <Package size={26} />
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ marginTop: 6 }}>
                      <StatusBadge
                        status={outOfStock ? 'Out of stock' : lowStock ? `Only ${product.stockQuantity} left` : 'In stock'}
                        showDot
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <h3 style={{ fontSize: '1.08rem' }}>{product.name}</h3>
                  <div className="product-meta" style={{ marginTop: 6 }}>
                    <span className="row-gap" style={{ gap: 5 }}>
                      <Store size={14} color="#48c9ff" />
                      {vendorMap[product.vendorId] || 'Marketplace store'}
                    </span>
                    <span className="product-price mono">{formatCurrency(product.price)}</span>
                  </div>
                </div>

                <div className="product-actions">
                  {isCustomer && (
                    <>
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        style={{ flex: 1 }}
                        disabled={outOfStock}
                        onClick={() => handleAddToCart(product)}
                      >
                        <ShoppingCart size={15} />
                        {outOfStock ? 'Unavailable' : 'Add to Cart'}
                      </button>
                      {!outOfStock && (
                        <button
                          type="button"
                          className="btn btn--glass btn--sm"
                          onClick={() => openOfferModal(product)}
                          aria-label={`Make an offer for ${product.name}`}
                          title="Make an offer"
                        >
                          <Handshake size={16} />
                        </button>
                      )}
                    </>
                  )}
                  {canManageProducts && (
                    <button
                      type="button"
                      className="btn btn--glass btn--sm"
                      onClick={() => openEditModal(product)}
                      aria-label={`Edit ${product.name}`}
                    >
                      <Edit3 size={15} />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <GlassModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Product #${editing.productId}` : 'Create Product'}
        subtitle={editing ? 'Update product information and stock.' : 'Add a product to your store.'}
      >
        <form onSubmit={handleSave}>
          <div className="dialog-body">
            {formError && (
              <div className="alert alert--danger" role="alert">
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{formError}</span>
              </div>
            )}

            {!editing && (
              <div className="field">
                <label htmlFor="prod-vendor">Store</label>
                {role === 'VENDOR' ? (
                  <div className="input" id="prod-vendor" aria-readonly="true">
                    {vendorMap[session?.vendorId] || `Store #${session?.vendorId ?? '—'}`}
                  </div>
                ) : vendors.length > 0 ? (
                  <select
                    id="prod-vendor"
                    className="select"
                    required
                    value={form.vendorId}
                    onChange={(e) => setForm((f) => ({ ...f, vendorId: e.target.value }))}
                  >
                    <option value="">Select vendor...</option>
                    {vendors.map((v) => (
                      <option key={v.vendorId} value={String(v.vendorId)}>
                        #{v.vendorId} — {v.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="prod-vendor"
                    type="number"
                    min="1"
                    className="input"
                    placeholder="e.g. 1"
                    required
                    value={form.vendorId}
                    onChange={(e) => setForm((f) => ({ ...f, vendorId: e.target.value }))}
                  />
                )}
              </div>
            )}

            <div className="field">
              <label htmlFor="prod-name">Product name</label>
              <input
                id="prod-name"
                type="text"
                className="input"
                placeholder="Aero Wireless Headphones"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>

            <div className="form-row">
              <div className="field">
                <label htmlFor="prod-price">Price (INR)</label>
                <input
                  id="prod-price"
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="input"
                  placeholder="2499.00"
                  required
                  value={form.price}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                />
              </div>

              <div className="field">
                <label htmlFor="prod-stock">Stock quantity</label>
                <input
                  id="prod-stock"
                  type="number"
                  min="0"
                  className="input"
                  placeholder="25"
                  required
                  value={form.stockQuantity}
                  onChange={(e) => setForm((f) => ({ ...f, stockQuantity: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <div className="dialog-footer">
            <button type="button" className="btn btn--glass" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Update Product' : 'Create Product'}
            </button>
          </div>
        </form>
      </GlassModal>

      <GlassModal
        open={Boolean(bargainProduct)}
        onClose={() => setBargainProduct(null)}
        title="Make an offer"
        subtitle={bargainProduct ? bargainProduct.name : ''}
      >
        <form onSubmit={handleOfferSubmit}>
          <div className="dialog-body">
            {bargainProduct && (
              <div className="row-between offer-price-summary">
                <span className="text-secondary">Listed price</span>
                <span className="mono fw-600">{formatCurrency(bargainProduct.price)}</span>
              </div>
            )}
            <div className="field">
              <label htmlFor="bargain-price">Your offer</label>
              <input
                id="bargain-price"
                className="input"
                type="number"
                min="0.01"
                max={bargainProduct ? Number(bargainProduct.price) - 0.01 : undefined}
                step="0.01"
                inputMode="decimal"
                placeholder="Enter your price"
                value={offerPrice}
                onChange={(event) => setOfferPrice(event.target.value)}
                required
                autoFocus
              />
            </div>
          </div>
          <div className="dialog-footer">
            <button type="button" className="btn btn--glass" onClick={() => setBargainProduct(null)} disabled={sendingOffer}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={sendingOffer}>
              {sendingOffer ? <><span className="spinner" aria-hidden="true" />Sending…</> : 'Send offer'}
            </button>
          </div>
        </form>
      </GlassModal>

      {filteredProducts.length > 0 && (
        <div className="row-between" style={{ marginTop: 4 }}>
          <span className="small text-muted">{filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'}</span>
          {isCustomer && <button type="button" className="btn btn--ghost btn--sm" onClick={openCart}>
            Open Cart &amp; Checkout →
          </button>}
        </div>
      )}
    </>
  );
}
