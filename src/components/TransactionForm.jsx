import React, { useEffect, useState } from 'react';
import { X, Upload, Trash2, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PAYMENT_METHODS } from '../utils/storage';
import { getTodayISO } from '../utils/format';
import { getBillImage, optimizeImage } from '../utils/indexedDB';

const DRAFT_KEY = 'et_tx_draft_v1';

export default function TransactionForm() {
  const {
    txModal,
    closeTxModal,
    categories,
    addTransaction,
    updateTransaction,
    addCategory,
    showToast,
  } = useApp();

  const isEdit = Boolean(txModal.transaction);
  const existing = txModal.transaction;

  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [customCategory, setCustomCategory] = useState('');
  const [saveCustomCat, setSaveCustomCat] = useState(true);
  const [date, setDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [description, setDescription] = useState('');

  const [billPreview, setBillPreview] = useState(null);
  const [billChanged, setBillChanged] = useState(false);
  const [billRemoved, setBillRemoved] = useState(false);

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Initialize form state when modal opens
  useEffect(() => {
    if (!txModal.open) return;

    if (existing) {
      setType(existing.type || 'expense');
      setAmount(String(existing.amount || ''));
      setCategory(existing.category || (categories[existing.type || 'expense']?.[0] || 'Other'));
      setCustomCategory('');
      setDate(existing.date || getTodayISO());
      setPaymentMethod(existing.paymentMethod || 'UPI');
      setDescription(existing.description || '');
      setBillPreview(null);
      setBillChanged(false);
      setBillRemoved(false);
      setErrors({});

      if (existing.billImageId) {
        getBillImage(existing.billImageId)
          .then((img) => {
            if (img) setBillPreview(img);
          })
          .catch(() => {});
      }
    } else {
      // Restore draft if available for new transactions
      try {
        const raw = sessionStorage.getItem(DRAFT_KEY);
        if (raw) {
          const d = JSON.parse(raw);
          setType(d.type || 'expense');
          setAmount(d.amount || '');
          setCategory(d.category || (categories[d.type || 'expense']?.[0] || 'Food'));
          setCustomCategory(d.customCategory || '');
          setDate(d.date || getTodayISO());
          setPaymentMethod(d.paymentMethod || 'UPI');
          setDescription(d.description || '');
        } else {
          setType('expense');
          setAmount('');
          setCategory(categories.expense?.[0] || 'Food');
          setCustomCategory('');
          setDate(getTodayISO());
          setPaymentMethod('UPI');
          setDescription('');
        }
      } catch {
        setType('expense');
        setAmount('');
        setCategory(categories.expense?.[0] || 'Food');
        setDate(getTodayISO());
        setPaymentMethod('UPI');
        setDescription('');
      }
      setBillPreview(null);
      setBillChanged(false);
      setBillRemoved(false);
      setErrors({});
    }
  }, [txModal.open, existing, categories]);

  // Save draft for new transaction while typing
  useEffect(() => {
    if (!txModal.open || isEdit) return;
    try {
      sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ type, amount, category, customCategory, date, paymentMethod, description })
      );
    } catch {
      // ignore
    }
  }, [txModal.open, isEdit, type, amount, category, customCategory, date, paymentMethod, description]);

  if (!txModal.open) return null;

  const availableCategories = categories[type] || [];
  // Ensure existing transaction's category (e.g. Archived) stays selectable when editing
  const categoryOptions =
    category && !availableCategories.includes(category)
      ? [category, ...availableCategories]
      : availableCategories;

  const handleTypeChange = (nextType) => {
    setType(nextType);
    const list = categories[nextType] || [];
    setCategory(list[0] || 'Other');
    setCustomCategory('');
    setErrors((prev) => ({ ...prev, category: undefined }));
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await optimizeImage(file, 1280, 0.8);
      setBillPreview(dataUrl);
      setBillChanged(true);
      setBillRemoved(false);
    } catch (err) {
      showToast(err.message || 'Failed to process image.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleRemoveImage = () => {
    setBillPreview(null);
    setBillChanged(false);
    setBillRemoved(true);
  };

  const validate = () => {
    const nextErrors = {};
    const num = Number(amount);
    if (!amount || !Number.isFinite(num) || num <= 0) {
      nextErrors.amount = 'Enter a valid amount greater than 0.';
    }
    if (!type) {
      nextErrors.type = 'Transaction type is required.';
    }
    if (!category) {
      nextErrors.category = 'Category is required.';
    }
    if (category === 'Other' && customCategory.trim()) {
      const clean = customCategory.trim();
      const dup = (categories[type] || []).some((c) => c.toLowerCase() === clean.toLowerCase());
      if (dup && saveCustomCat) {
        nextErrors.customCategory = `Category "${clean}" already exists. Select it from the list.`;
      }
    }
    if (!date) {
      nextErrors.date = 'Date is required.';
    }
    if (!paymentMethod) {
      nextErrors.paymentMethod = 'Payment method is required.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      let finalCategory = category;
      if (category === 'Other' && customCategory.trim()) {
        const cleanCustom = customCategory.trim();
        if (saveCustomCat) {
          const res = addCategory(type, cleanCustom);
          if (!res.ok) {
            setErrors((prev) => ({ ...prev, customCategory: res.error }));
            setSubmitting(false);
            return;
          }
        }
        finalCategory = cleanCustom;
      }

      const payload = {
        amount: Number(amount),
        type,
        category: finalCategory,
        date,
        paymentMethod,
        description, // Optional!
      };

      let ok = false;
      if (isEdit) {
        ok = await updateTransaction(existing.id, payload, {
          remove: billRemoved,
          newDataUrl: billChanged ? billPreview : null,
        });
      } else {
        ok = await addTransaction(payload, billChanged ? billPreview : null);
      }

      if (ok) {
        if (!isEdit) {
          sessionStorage.removeItem(DRAFT_KEY);
        }
        closeTxModal();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="tx-modal-title">
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="tx-modal-title" className="modal-title">
            {isEdit ? 'Edit Transaction' : 'Add Transaction'}
          </h2>
          <button type="button" className="btn btn-ghost btn-icon" onClick={closeTxModal} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-grid" noValidate>
          <div className="form-field">
            <span className="form-label">Transaction Type *</span>
            <div className="segmented-control">
              <button
                type="button"
                className={`segmented-btn ${type === 'expense' ? 'active' : ''}`}
                onClick={() => handleTypeChange('expense')}
              >
                Expense
              </button>
              <button
                type="button"
                className={`segmented-btn ${type === 'income' ? 'active' : ''}`}
                onClick={() => handleTypeChange('income')}
              >
                Income
              </button>
            </div>
          </div>

          <div className="form-grid form-grid-2">
            <div className="form-field">
              <label htmlFor="tx-amount" className="form-label">
                Amount *
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                className="form-input"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              {errors.amount && <span className="form-error">{errors.amount}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="tx-date" className="form-label">
                Date *
              </label>
              <input
                id="tx-date"
                type="date"
                className="form-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
              {errors.date && <span className="form-error">{errors.date}</span>}
            </div>
          </div>

          <div className="form-grid form-grid-2">
            <div className="form-field">
              <label htmlFor="tx-category" className="form-label">
                Category *
              </label>
              <select
                id="tx-category"
                className="form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {errors.category && <span className="form-error">{errors.category}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="tx-payment" className="form-label">
                Payment Method *
              </label>
              <select
                id="tx-payment"
                className="form-select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
              {errors.paymentMethod && <span className="form-error">{errors.paymentMethod}</span>}
            </div>
          </div>

          {category === 'Other' && (
            <div className="card" style={{ padding: '12px', background: 'var(--bg-subtle)' }}>
              <div className="form-field">
                <label htmlFor="tx-custom-cat" className="form-label">
                  Custom Category Name (Optional)
                </label>
                <input
                  id="tx-custom-cat"
                  type="text"
                  className="form-input"
                  placeholder="e.g., Pet Care, Subscriptions"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                />
                {errors.customCategory && <span className="form-error">{errors.customCategory}</span>}
              </div>
              {customCategory.trim() && (
                <label className="flex-row mt-12" style={{ fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={saveCustomCat}
                    onChange={(e) => setSaveCustomCat(e.target.checked)}
                  />
                  <span>Save "{customCategory.trim()}" to {type} categories</span>
                </label>
              )}
            </div>
          )}

          <div className="form-field">
            <label htmlFor="tx-desc" className="form-label">
              Description (Optional)
            </label>
            <textarea
              id="tx-desc"
              className="form-textarea"
              placeholder="What was this transaction for?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="form-field">
            <span className="form-label">Bill Image (Optional)</span>
            {billPreview ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <img
                  src={billPreview}
                  alt="Bill preview"
                  style={{
                    maxHeight: 180,
                    objectFit: 'contain',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-color)',
                  }}
                />
                <div className="flex-row">
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                    <Upload size={16} />
                    <span>Replace</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/jpg,image/png"
                      onChange={handleImageUpload}
                      hidden
                    />
                  </label>
                  <button type="button" className="btn btn-danger btn-sm" onClick={handleRemoveImage}>
                    <Trash2 size={16} />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            ) : (
              <label className="btn btn-secondary" style={{ cursor: 'pointer', width: 'fit-content' }}>
                <Upload size={16} />
                <span>Attach Bill Image</span>
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png"
                  onChange={handleImageUpload}
                  hidden
                />
              </label>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={closeTxModal} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? <span className="spinner" /> : <Check size={18} />}
              <span>{isEdit ? 'Save Changes' : 'Save Transaction'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
