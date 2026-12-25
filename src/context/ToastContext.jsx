import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback((message, variant = 'info', duration = 4200) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const safeMsg = typeof message === 'string' ? message.slice(0, 280) : 'Notification';
    setToasts((prev) => [...prev.slice(-3), { id, message: safeMsg, variant }]);
    if (duration > 0) {
      window.setTimeout(() => remove(id), duration);
    }
  }, [remove]);

  const toast = useMemo(
    () => ({
      success: (msg) => push(msg, 'success'),
      error: (msg) => push(msg, 'error', 5600),
      info: (msg) => push(msg, 'info'),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.variant}`}>
            {t.variant === 'success' && <CheckCircle2 size={18} color="#5ef2d6" style={{ flexShrink: 0, marginTop: 1 }} />}
            {t.variant === 'error' && <AlertCircle size={18} color="#ff8aa1" style={{ flexShrink: 0, marginTop: 1 }} />}
            {t.variant === 'info' && <Info size={18} color="#7dc5ff" style={{ flexShrink: 0, marginTop: 1 }} />}
            <span style={{ flex: 1 }}>{t.message}</span>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => remove(t.id)}
              aria-label="Dismiss notification"
              style={{ padding: 2 }}
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
