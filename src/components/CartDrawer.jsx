import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight, ArrowLeft } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { orderApi } from '../api/services';
import { formatCurrency } from '../utils/format';
import { toSafePositiveInt } from '../utils/security';

export function CartDrawer() {
  const { items, count, subtotal, isOpen, closeCart, updateQuantity, removeItem, clearCart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [placing, setPlacing] = useState(false);
  const submittingRef = useRef(false);

  if (!isOpen) return null;

  const handleCheckout = async () => {
    if (items.length === 0 || submittingRef.current) return;
    const payloadItems = items
      .map((i) => ({
        productId: toSafePositiveInt(i.productId),
        quantity: toSafePositiveInt(i.quantity),
      }))
      .filter((i) => i.productId && i.quantity);

    if (payloadItems.length === 0) {
      toast.error('Your cart contains no valid items.');
      return;
    }

    submittingRef.current = true;
    setPlacing(true);
    try {
      const order = await orderApi.place(payloadItems);
      clearCart();
      closeCart();
      toast.success(`Order #${order.orderId} placed and stock updated.`);
      navigate(`/orders?highlight=${encodeURIComponent(order.orderId)}`);
    } catch (err) {
      toast.error(err.message || 'Could not place order.');
    } finally {
      submittingRef.current = false;
      setPlacing(false);
    }
  };

  return (
    <div
      className="drawer-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeCart();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
    >
      <div className="glass-panel drawer-panel">
        <div className="dialog-header">
          <div className="row-gap">
            <ShoppingBag size={20} color="#48c9ff" />
            <h3>Your Cart <span className="small text-secondary">({count})</span></h3>
          </div>
          <button type="button" className="btn btn--ghost btn--icon" onClick={closeCart} aria-label="Close cart">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-items">
          {items.length === 0 ? (
            <div className="empty-state">
              <ShoppingBag size={40} color="#4a7ab8" />
              <p className="fw-600">Your cart is empty</p>
              <p className="small text-muted">Browse the marketplace and add something you love.</p>
              <button type="button" className="btn btn--primary btn--sm" onClick={() => { closeCart(); navigate('/products'); }}>
                <ArrowLeft size={15} />
                Continue shopping
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.productId} className="cart-item">
                <div className="row-between">
                  <div>
                    <div className="fw-600">{item.name}</div>
                    <div className="small text-muted">{item.vendorName || 'Marketplace store'}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => removeItem(item.productId)}
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <div className="row-between">
                  <div className="qty-control">
                    <button
                      type="button"
                      className="qty-btn"
                      onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                      aria-label="Decrease quantity"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="mono" style={{ minWidth: 26, textAlign: 'center', fontSize: '0.86rem' }}>
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      className="qty-btn"
                      onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                      disabled={item.quantity >= item.stockQuantity}
                      aria-label="Increase quantity"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="mono fw-600 text-cyan">
                      {formatCurrency(item.price * item.quantity)}
                    </div>
                    <div className="small text-muted">{formatCurrency(item.price)} each</div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="dialog-footer" style={{ flexDirection: 'column', gap: '0.8rem' }}>
          <div className="row-between" style={{ width: '100%' }}>
            <span className="text-secondary">Order total</span>
            <span className="mono fw-600" style={{ fontSize: '1.2rem' }}>{formatCurrency(subtotal)}</span>
          </div>
          <div className="row-gap" style={{ width: '100%' }}>
            {items.length > 0 && (
              <button type="button" className="btn btn--glass" onClick={clearCart} disabled={placing}>
                Clear cart
              </button>
            )}
            <button
              type="button"
              className="btn btn--primary"
              style={{ flex: 1 }}
              onClick={handleCheckout}
              disabled={items.length === 0 || placing}
            >
              {placing ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Reserving stock...
                </>
              ) : (
                <>
                  Place Order
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
