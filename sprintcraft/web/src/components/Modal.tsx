import React from "react";

type Props = {
  open: boolean;
  title?: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function Modal({ open, title, description, confirmText = "Confirm", cancelText = "Cancel", onConfirm, onCancel }: Props) {
  if (!open) return null;
  return (
    <div aria-modal className="modal" role="dialog" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.35)', display: 'grid', placeItems: 'center', zIndex: 50 }}>
      <div className="card" style={{ width: '100%', maxWidth: 420, padding: 16 }}>
        {title && <h3 className="section-title" style={{ marginTop: 0 }}>{title}</h3>}
        {description && <p className="muted" style={{ marginTop: 8 }}>{description}</p>}
        <div className="form-inline" style={{ marginTop: 16, justifyContent: 'flex-end' }}>
          <button className="btn btn--outline" onClick={onCancel}>{cancelText}</button>
          <button className="btn btn--danger" onClick={onConfirm} style={{ borderColor: '#fecaca' }}>{confirmText}</button>
        </div>
      </div>
    </div>
  );
}

