import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export function GlassModal({ open, onClose, title, subtitle, wide = false, children }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      if (onClose) onClose();
    };

    dialog.addEventListener('close', handleClose);

    let handleBackdropClick;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      handleBackdropClick = (event) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const isInside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!isInside) {
          dialog.close();
        }
      };
      dialog.addEventListener('click', handleBackdropClick);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (handleBackdropClick) dialog.removeEventListener('click', handleBackdropClick);
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      className={`glass-dialog ${wide ? 'glass-dialog--wide' : ''}`}
      aria-labelledby={titleId}
      {...{ closedby: 'any' }}
    >
      <div className="dialog-inner">
        <div className="dialog-header">
          <div>
            <h3 id={titleId}>{title}</h3>
            {subtitle && <p className="small text-secondary" style={{ marginTop: 2 }}>{subtitle}</p>}
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--icon"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
