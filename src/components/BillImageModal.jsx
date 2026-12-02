import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getBillImage } from '../utils/indexedDB';

export default function BillImageModal() {
  const { billModalId, closeBillModal } = useApp();
  const [imageUrl, setImageUrl] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!billModalId) {
      setImageUrl(null);
      return;
    }
    let mounted = true;
    setLoading(true);
    getBillImage(billModalId)
      .then((url) => {
        if (mounted) setImageUrl(url);
      })
      .catch(() => {
        if (mounted) setImageUrl(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [billModalId]);

  if (!billModalId) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Saved Bill Image" onClick={closeBillModal}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Bill Image</h2>
          <button type="button" className="btn btn-ghost btn-icon" onClick={closeBillModal} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {loading ? (
          <div className="empty-state">
            <span className="spinner" />
            <p>Loading bill image...</p>
          </div>
        ) : imageUrl ? (
          <img
            src={imageUrl}
            alt="Saved bill"
            style={{
              width: '100%',
              maxHeight: '65vh',
              objectFit: 'contain',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-color)',
            }}
          />
        ) : (
          <div className="empty-state">
            <p>Bill image could not be found.</p>
          </div>
        )}

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={closeBillModal}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
