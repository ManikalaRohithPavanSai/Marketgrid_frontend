import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toSafeAmount, toSafePositiveInt } from '../utils/security';

const CartContext = createContext(null);
const CART_KEY = 'marketgrid_cart';

function loadCart() {
  try {
    const raw = sessionStorage.getItem(CART_KEY) || localStorage.getItem(CART_KEY);
    localStorage.removeItem(CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    // Validate deserialized cart items strictly
    return parsed
      .map((item) => {
        const productId = toSafePositiveInt(item?.productId);
        const price = toSafeAmount(item?.price);
        const quantity = toSafePositiveInt(item?.quantity);
        if (!productId || price === null || !quantity) return null;
        return {
          productId,
          vendorId: toSafePositiveInt(item?.vendorId, 0),
          vendorName: typeof item?.vendorName === 'string' ? item.vendorName.slice(0, 140) : 'Marketplace store',
          name: typeof item?.name === 'string' ? item.name.slice(0, 140) : `Product #${productId}`,
          price,
          stockQuantity: toSafePositiveInt(item?.stockQuantity, 999),
          quantity,
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  }, [items]);

  const addItem = useCallback((product, quantity = 1) => {
    const productId = toSafePositiveInt(product?.productId);
    const price = toSafeAmount(product?.price);
    if (!productId || price === null) return;

    setItems((prev) => {
      const idx = prev.findIndex((i) => i.productId === productId);
      const maxStock = toSafePositiveInt(product.stockQuantity, 999);
      if (idx >= 0) {
        const nextQty = Math.min(prev[idx].quantity + quantity, maxStock);
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          quantity: nextQty,
          stockQuantity: maxStock,
          price,
          vendorName: typeof product.vendorName === 'string' ? product.vendorName.slice(0, 140) : copy[idx].vendorName,
          name: typeof product.name === 'string' ? product.name.slice(0, 140) : copy[idx].name,
        };
        return copy;
      }
      return [
        ...prev,
        {
          productId,
          vendorId: toSafePositiveInt(product.vendorId, 0),
          vendorName: typeof product.vendorName === 'string' ? product.vendorName.slice(0, 140) : 'Marketplace store',
          name: typeof product.name === 'string' ? product.name.slice(0, 140) : `Product #${productId}`,
          price,
          stockQuantity: maxStock,
          quantity: Math.min(Math.max(1, quantity), maxStock),
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((productId, quantity) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const clamped = Math.min(quantity, Number(item.stockQuantity ?? 999));
          return { ...item, quantity: clamped };
        })
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((productId) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    try {
      sessionStorage.removeItem(CART_KEY);
    } catch {
      // State still clears when browser storage is unavailable.
    }
    try {
      localStorage.removeItem(CART_KEY);
    } catch {
      // State still clears when browser storage is unavailable.
    }
    setItems([]);
  }, []);
  useEffect(() => {
    const clearForNewSession = () => clearCart();
    window.addEventListener('marketgrid:session-cleared', clearForNewSession);
    return () => window.removeEventListener('marketgrid:session-cleared', clearForNewSession);
  }, [clearCart]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const count = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items]);
  const subtotal = useMemo(() => items.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0), [items]);

  const value = useMemo(
    () => ({
      items,
      count,
      subtotal,
      isOpen,
      openCart,
      closeCart,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [items, count, subtotal, isOpen, openCart, closeCart, addItem, updateQuantity, removeItem, clearCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
