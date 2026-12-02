import React, { useState } from 'react';
import { Camera, Upload, Trash2, RefreshCw, ScanLine, Check, Plus, X } from 'lucide-react';
import { createWorker } from 'tesseract.js';
import { useApp } from '../context/AppContext';
import { optimizeImage } from '../utils/indexedDB';
import { parseBillText } from '../utils/ocrParser';
import { getTodayISO } from '../utils/format';
import { PAYMENT_METHODS } from '../utils/storage';

export default function ScannerPage() {
  const { categories, addTransaction, addCategory, showToast, navigateTo } = useApp();

  const [imagePreview, setImagePreview] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrDone, setOcrDone] = useState(false);
  const [ocrError, setOcrError] = useState('');

  // Extracted / editable form state
  const [type, setType] = useState('expense');
  const [shopName, setShopName] = useState('');
  const [billDate, setBillDate] = useState(getTodayISO());
  const [totalAmount, setTotalAmount] = useState('');
  const [taxAmount, setTaxAmount] = useState('');
  const [items, setItems] = useState([]);
  const [category, setCategory] = useState('Shopping');
  const [customCategory, setCustomCategory] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await optimizeImage(file, 1400, 0.85);
      setImagePreview(dataUrl);
      setOcrDone(false);
      setOcrError('');
    } catch (err) {
      showToast(err.message || 'Invalid image file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleRemoveImage = () => {
    setImagePreview(null);
    setOcrDone(false);
    setOcrError('');
    setOcrProgress(0);
  };

  const runOCR = async () => {
    if (!imagePreview) return;
    setScanning(true);
    setOcrProgress(0);
    setOcrError('');

    let worker = null;
    try {
      worker = await createWorker('eng', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });
      const { data } = await worker.recognize(imagePreview);
      const parsed = parseBillText(data?.text || '');

      setShopName(parsed.shopName || '');
      setBillDate(parsed.billDate || getTodayISO());
      setTotalAmount(parsed.totalAmount || '');
      setTaxAmount(parsed.taxAmount || '');
      setItems(parsed.items || []);
      if (parsed.shopName) {
        setDescription(parsed.shopName);
      }
      setOcrDone(true);
      showToast('Bill scanned. Review details before saving.', 'success');
    } catch (err) {
      setOcrError('Could not extract text automatically. You can still enter the details manually below.');
      setOcrDone(true);
      showToast('OCR failed, please fill details manually.', 'error');
    } finally {
      if (worker) {
        await worker.terminate().catch(() => {});
      }
      setScanning(false);
    }
  };

  const handleTypeChange = (nextType) => {
    setType(nextType);
    const list = categories[nextType] || [];
    setCategory(list[0] || 'Other');
    setCustomCategory('');
  };

  const updateItem = (idx, field, value) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  };

  const addEmptyItem = () => {
    setItems((prev) => [...prev, { name: '', price: '' }]);
  };

  const removeItem = (idx) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveTransaction = async (e) => {
    e.preventDefault();
    const num = Number(totalAmount);
    if (!totalAmount || !Number.isFinite(num) || num <= 0) {
      showToast('Please enter a valid Total Amount greater than 0.', 'error');
      return;
    }
    if (!billDate) {
      showToast('Please select a Bill Date.', 'error');
      return;
    }

    let finalCategory = category;
    if (category === 'Other' && customCategory.trim()) {
      const clean = customCategory.trim();
      const res = addCategory(type, clean);
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      finalCategory = clean;
    }

    setSaving(true);
    try {
      const cleanItems = items
        .filter((it) => it.name.trim() || it.price)
        .map((it) => ({ name: it.name.trim(), price: Number(it.price) || 0 }));

      const ok = await addTransaction(
        {
          amount: num,
          type,
          category: finalCategory,
          date: billDate,
          paymentMethod,
          description: description.trim() || shopName.trim(),
          shopName: shopName.trim(),
          taxAmount: taxAmount ? Number(taxAmount) : 0,
          items: cleanItems,
        },
        imagePreview
      );

      if (ok) {
        // Reset scanner state and navigate to History
        handleRemoveImage();
        setShopName('');
        setTotalAmount('');
        setTaxAmount('');
        setItems([]);
        setDescription('');
        navigateTo('history');
      }
    } finally {
      setSaving(false);
    }
  };

  const availableCategories = categories[type] || [];

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Smart Bill Scanner</h1>
          <p className="page-subtitle">Scan receipts with OCR and review before saving</p>
        </div>
      </header>

      {/* Step 1: Capture or Upload */}
      <section className="card mb-16">
        <h2 className="section-title">1. Select or Capture Bill</h2>

        {!imagePreview ? (
          <div className="flex-row flex-wrap">
            <label className="btn btn-primary" style={{ cursor: 'pointer' }}>
              <Camera size={18} />
              <span>Take Photo</span>
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png"
                capture="environment"
                onChange={handleFileSelected}
                hidden
              />
            </label>

            <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
              <Upload size={18} />
              <span>Upload from Gallery</span>
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png"
                onChange={handleFileSelected}
                hidden
              />
            </label>
          </div>
        ) : (
          <div>
            <img
              src={imagePreview}
              alt="Selected bill preview"
              style={{
                width: '100%',
                maxHeight: 320,
                objectFit: 'contain',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-subtle)',
                marginBottom: 14,
              }}
            />

            <div className="flex-row flex-wrap">
              <button
                type="button"
                className="btn btn-primary"
                onClick={runOCR}
                disabled={scanning}
              >
                {scanning ? <span className="spinner" /> : <ScanLine size={18} />}
                <span>{scanning ? `Scanning (${ocrProgress}%)...` : 'Extract Details (OCR)'}</span>
              </button>

              <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
                <RefreshCw size={16} />
                <span>Replace Image</span>
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png"
                  onChange={handleFileSelected}
                  hidden
                />
              </label>

              <button
                type="button"
                className="btn btn-danger"
                onClick={handleRemoveImage}
                disabled={scanning}
              >
                <Trash2 size={16} />
                <span>Remove</span>
              </button>
            </div>
          </div>
        )}

        {ocrError && (
          <p className="form-error mt-12" role="alert">
            {ocrError}
          </p>
        )}
      </section>

      {/* Step 2: Review & Edit Extracted Details */}
      {imagePreview && (
        <section className="card">
          <h2 className="section-title">
            2. {ocrDone ? 'Review & Edit Extracted Details' : 'Enter or Scan Bill Details'}
          </h2>

          <form onSubmit={handleSaveTransaction} className="form-grid" noValidate>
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
                <label htmlFor="scan-shop" className="form-label">
                  Shop / Merchant Name
                </label>
                <input
                  id="scan-shop"
                  type="text"
                  className="form-input"
                  placeholder="e.g., Fresh Mart"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="scan-date" className="form-label">
                  Bill Date *
                </label>
                <input
                  id="scan-date"
                  type="date"
                  className="form-input"
                  value={billDate}
                  onChange={(e) => setBillDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="scan-total" className="form-label">
                  Total Amount *
                </label>
                <input
                  id="scan-total"
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="form-input"
                  placeholder="0.00"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="scan-tax" className="form-label">
                  Tax Amount
                </label>
                <input
                  id="scan-tax"
                  type="number"
                  step="0.01"
                  min="0"
                  className="form-input"
                  placeholder="0.00"
                  value={taxAmount}
                  onChange={(e) => setTaxAmount(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="scan-cat" className="form-label">
                  Category *
                </label>
                <select
                  id="scan-cat"
                  className="form-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {availableCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="scan-pm" className="form-label">
                  Payment Method *
                </label>
                <select
                  id="scan-pm"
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
              </div>
            </div>

            {category === 'Other' && (
              <div className="form-field">
                <label htmlFor="scan-custom-cat" className="form-label">
                  Custom Category Name (Optional)
                </label>
                <input
                  id="scan-custom-cat"
                  type="text"
                  className="form-input"
                  placeholder="Enter new category name"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                />
              </div>
            )}

            <div className="form-field">
              <label htmlFor="scan-desc" className="form-label">
                Description (Optional)
              </label>
              <input
                id="scan-desc"
                type="text"
                className="form-input"
                placeholder="What was this transaction for?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* Purchased Items */}
            <div className="form-field">
              <div className="flex-between">
                <span className="form-label">Purchased Items</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addEmptyItem}>
                  <Plus size={14} />
                  <span>Add Item</span>
                </button>
              </div>
              {items.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
                  {items.map((item, idx) => (
                    <div key={idx} className="flex-row">
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Item name"
                        value={item.name}
                        onChange={(e) => updateItem(idx, 'name', e.target.value)}
                      />
                      <input
                        type="number"
                        step="0.01"
                        className="form-input"
                        style={{ maxWidth: 120 }}
                        placeholder="Price"
                        value={item.price}
                        onChange={(e) => updateItem(idx, 'price', e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon text-expense"
                        onClick={() => removeItem(idx)}
                        aria-label="Remove item"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex-row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
              <button type="submit" className="btn btn-primary" disabled={saving || scanning}>
                {saving ? <span className="spinner" /> : <Check size={18} />}
                <span>Save Transaction</span>
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
