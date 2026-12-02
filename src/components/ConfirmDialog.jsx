import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function ConfirmDialog() {
  const { confirmState, closeConfirm, dismissConfirm } = useApp();

  if (!confirmState) return null;

  const {
    title = 'Confirm Action',
    message,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    danger = false,
    onConfirm,
  } = confirmState;

  const handleConfirm = async () => {
    await onConfirm?.();
    dismissConfirm();
  };

  return (
    <div className="modal-backdrop modal-backdrop-centered" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="modal-panel modal-panel-centered" style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <div className="flex-row">
            {danger && <AlertTriangle size={20} style={{ color: 'var(--danger)' }} />}
            <h2 id="confirm-title" className="modal-title">
              {title}
            </h2>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={closeConfirm} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem', whiteSpace: 'pre-line' }}>
          {message}
        </p>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={closeConfirm}>
            {cancelText}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={handleConfirm}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
