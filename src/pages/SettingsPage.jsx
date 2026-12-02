import React, { useState } from 'react';
import {
  User,
  Upload,
  Trash2,
  Plus,
  Pencil,
  Check,
  X,
  Download,
  FileUp,
  RotateCcw,
  Sun,
  Moon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CURRENCIES } from '../utils/storage';
import { optimizeImage } from '../utils/indexedDB';
import { applyBackupPayload, createBackupPayload, validateBackupPayload } from '../utils/backup';

export default function SettingsPage() {
  const {
    user,
    profileImage,
    categories,
    transactions,
    preferences,
    updateProfile,
    addCategory,
    editCategory,
    deleteCategory,
    updatePreferences,
    resetTransactions,
    resetAll,
    restoreFromBackup,
    requestConfirm,
    showToast,
  } = useApp();

  // A. Profile State
  const [username, setUsername] = useState(user?.username || '');
  const [email, setEmail] = useState(user?.email || '');
  const [pendingProfileImg, setPendingProfileImg] = useState(null);
  const [removeProfileImg, setRemoveProfileImg] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // B. Category State
  const [catType, setCatType] = useState('expense');
  const [newCatName, setNewCatName] = useState('');
  const [editingCat, setEditingCat] = useState(null);
  const [editingCatValue, setEditingCatValue] = useState('');
  const [catDeleteModal, setCatDeleteModal] = useState(null); // { name, count, replacement }

  // C. Backup State
  const [exporting, setExporting] = useState(false);

  const displayedProfileImg = removeProfileImg ? null : pendingProfileImg || profileImage;
  const initial = (username || user?.username || 'U').charAt(0).toUpperCase();

  const handleProfileImgUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await optimizeImage(file, 512, 0.85);
      setPendingProfileImg(dataUrl);
      setRemoveProfileImg(false);
    } catch (err) {
      showToast(err.message || 'Failed to load profile image.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const ok = await updateProfile({
        username,
        email,
        newProfileImage: pendingProfileImg,
        removeImage: removeProfileImg,
      });
      if (ok) {
        setPendingProfileImg(null);
        setRemoveProfileImg(false);
      }
    } finally {
      setSavingProfile(false);
    }
  };

  // Category Handlers
  const handleAddCategory = (e) => {
    e.preventDefault();
    const res = addCategory(catType, newCatName);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    setNewCatName('');
    showToast('Category added.', 'success');
  };

  const handleSaveEditCategory = (oldName) => {
    const res = editCategory(catType, oldName, editingCatValue);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    setEditingCat(null);
    setEditingCatValue('');
  };

  const initiateDeleteCategory = (name) => {
    if (name === 'Other') {
      showToast('The default "Other" category cannot be deleted.', 'error');
      return;
    }
    const usedCount = transactions.filter(
      (t) => t.type === catType && t.category === name
    ).length;

    if (usedCount === 0) {
      requestConfirm({
        title: 'Delete Category',
        message: `Are you sure you want to delete the "${name}" category?`,
        confirmText: 'Delete',
        danger: true,
        onConfirm: () => deleteCategory(catType, name),
      });
    } else {
      const alternatives = (categories[catType] || []).filter((c) => c !== name);
      setCatDeleteModal({
        name,
        count: usedCount,
        replacement: 'Archived',
        alternatives,
      });
    }
  };

  const confirmCategoryDeleteWithReplacement = () => {
    if (!catDeleteModal) return;
    deleteCategory(catType, catDeleteModal.name, catDeleteModal.replacement);
    setCatDeleteModal(null);
  };

  // Backup Export / Import
  const handleExportBackup = async () => {
    setExporting(true);
    try {
      const { json, byteSize, isLarge } = await createBackupPayload();
      const mb = (byteSize / (1024 * 1024)).toFixed(2);
      if (isLarge) {
        showToast(`Large backup (${mb} MB) generated. Store it safely.`, 'info', 4500);
      }
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `expense-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Backup exported successfully.', 'success');
    } catch {
      showToast('Failed to export backup.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const check = validateBackupPayload(parsed);
        if (!check.valid) {
          showToast(check.error, 'error');
          return;
        }
        requestConfirm({
          title: 'Restore Backup',
          message: `This will replace your current data with ${parsed.data.transactions.length} transactions, categories, profile, and images from this backup (${parsed.exportedAt?.slice(0, 10) || 'unknown date'}). Continue?`,
          confirmText: 'Restore Backup',
          danger: true,
          onConfirm: async () => {
            try {
              const restored = await applyBackupPayload(parsed);
              restoreFromBackup(restored);
              setUsername(restored.user?.username || '');
              setEmail(restored.user?.email || '');
            } catch (err) {
              showToast(err.message || 'Failed to restore backup.', 'error');
            }
          },
        });
      } catch {
        showToast('Invalid JSON file. Please select a valid backup file.', 'error');
      }
    };
    reader.onerror = () => showToast('Failed to read backup file.', 'error');
    reader.readAsText(file);
    e.target.value = '';
  };

  // Resets
  const handleTransactionReset = () => {
    requestConfirm({
      title: 'Reset All Transactions',
      message:
        'This will permanently delete:\n• All income and expense transactions\n• All saved bill images\n\nYour profile, categories, and preferences will be preserved.',
      confirmText: 'Reset Transactions',
      danger: true,
      onConfirm: resetTransactions,
    });
  };

  const handleFullReset = () => {
    requestConfirm({
      title: 'Full Application Reset',
      message:
        'This will permanently delete:\n• All transactions and bill images\n• All custom categories\n• Your profile image, username, and preferences\n\nYou will be returned to the initial login screen.',
      confirmText: 'Reset Everything',
      danger: true,
      onConfirm: resetAll,
    });
  };

  const activeCategoryList = categories[catType] || [];

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Manage profile, categories, backups, and preferences</p>
        </div>
      </header>

      <div className="form-grid" style={{ gap: 16 }}>
        {/* A. Profile */}
        <section className="card">
          <h2 className="section-title">Profile</h2>
          <form onSubmit={handleSaveProfile} className="form-grid">
            <div className="flex-row flex-wrap">
              <div className="avatar avatar-lg">
                {displayedProfileImg ? (
                  <img src={displayedProfileImg} alt={username} />
                ) : (
                  <User size={28} />
                )}
              </div>
              <div className="flex-row flex-wrap">
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={16} />
                  <span>{displayedProfileImg ? 'Change Photo' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/jpg,image/png"
                    onChange={handleProfileImgUpload}
                    hidden
                  />
                </label>
                {displayedProfileImg && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => {
                      setPendingProfileImg(null);
                      setRemoveProfileImg(true);
                    }}
                  >
                    <Trash2 size={16} />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </div>

            <div className="form-grid form-grid-2">
              <div className="form-field">
                <label htmlFor="set-username" className="form-label">
                  Username *
                </label>
                <input
                  id="set-username"
                  type="text"
                  className="form-input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="set-email" className="form-label">
                  Email (Optional)
                </label>
                <input
                  id="set-email"
                  type="email"
                  className="form-input"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={savingProfile}>
                <Check size={16} />
                <span>Save Profile Changes</span>
              </button>
            </div>
          </form>
        </section>

        {/* B. Category Management */}
        <section className="card">
          <h2 className="section-title">Manage Categories</h2>

          <div className="segmented-control mb-16" style={{ maxWidth: 280 }}>
            <button
              type="button"
              className={`segmented-btn ${catType === 'expense' ? 'active' : ''}`}
              onClick={() => {
                setCatType('expense');
                setEditingCat(null);
              }}
            >
              Expense
            </button>
            <button
              type="button"
              className={`segmented-btn ${catType === 'income' ? 'active' : ''}`}
              onClick={() => {
                setCatType('income');
                setEditingCat(null);
              }}
            >
              Income
            </button>
          </div>

          <form onSubmit={handleAddCategory} className="flex-row mb-16">
            <input
              type="text"
              className="form-input"
              placeholder={`New ${catType} category...`}
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              style={{ maxWidth: 320 }}
            />
            <button type="submit" className="btn btn-primary btn-sm">
              <Plus size={16} />
              <span>Add</span>
            </button>
          </form>

          <div className="tx-list">
            {activeCategoryList.map((cat) => (
              <div key={cat} className="tx-item" style={{ padding: '10px 12px' }}>
                {editingCat === cat ? (
                  <div className="flex-row" style={{ flex: 1 }}>
                    <input
                      type="text"
                      className="form-input"
                      value={editingCatValue}
                      onChange={(e) => setEditingCatValue(e.target.value)}
                      autoFocus
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-icon"
                      onClick={() => handleSaveEditCategory(cat)}
                      aria-label="Save category"
                    >
                      <Check size={16} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-icon"
                      onClick={() => setEditingCat(null)}
                      aria-label="Cancel edit"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <>
                    <span style={{ fontWeight: 500 }}>{cat}</span>
                    <div className="flex-row" style={{ gap: 6 }}>
                      {cat !== 'Other' && (
                        <>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            onClick={() => {
                              setEditingCat(cat);
                              setEditingCatValue(cat);
                            }}
                            aria-label={`Edit ${cat}`}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon text-expense"
                            onClick={() => initiateDeleteCategory(cat)}
                            aria-label={`Delete ${cat}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* C. Data Backup and Restore */}
        <section className="card">
          <h2 className="section-title">Data Backup & Restore</h2>
          <p className="page-subtitle mb-16">
            Export a complete JSON backup (including transactions, categories, profile, and bill images) or restore from an existing backup file.
          </p>
          <div className="flex-row flex-wrap">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleExportBackup}
              disabled={exporting}
            >
              <Download size={16} />
              <span>{exporting ? 'Exporting...' : 'Export JSON Backup'}</span>
            </button>

            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
              <FileUp size={16} />
              <span>Import JSON Backup</span>
              <input type="file" accept="application/json,.json" onChange={handleImportFile} hidden />
            </label>
          </div>
        </section>

        {/* D. Preferences */}
        <section className="card">
          <h2 className="section-title">Preferences</h2>
          <div className="form-grid form-grid-2">
            <div className="form-field">
              <label htmlFor="pref-currency" className="form-label">
                Currency
              </label>
              <select
                id="pref-currency"
                className="form-select"
                value={preferences.currency}
                onChange={(e) => {
                  updatePreferences({ currency: e.target.value });
                  showToast('Currency updated.', 'success');
                }}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <span className="form-label">Theme</span>
              <div className="segmented-control">
                <button
                  type="button"
                  className={`segmented-btn ${preferences.theme === 'light' ? 'active' : ''}`}
                  onClick={() => updatePreferences({ theme: 'light' })}
                >
                  <span className="flex-row" style={{ justifyContent: 'center', gap: 6 }}>
                    <Sun size={15} />
                    Light
                  </span>
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${preferences.theme === 'dark' ? 'active' : ''}`}
                  onClick={() => updatePreferences({ theme: 'dark' })}
                >
                  <span className="flex-row" style={{ justifyContent: 'center', gap: 6 }}>
                    <Moon size={15} />
                    Dark
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* E. Reset Options */}
        <section className="card">
          <h2 className="section-title">Reset Options</h2>
          <div className="flex-row flex-wrap">
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleTransactionReset}>
              <RotateCcw size={16} />
              <span>Transaction Reset</span>
            </button>

            <button type="button" className="btn btn-danger btn-sm" onClick={handleFullReset}>
              <Trash2 size={16} />
              <span>Full Application Reset</span>
            </button>
          </div>
        </section>
      </div>

      {/* Category Deletion Replacement Modal */}
      {catDeleteModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="cat-del-title">
          <div className="modal-panel" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h2 id="cat-del-title" className="modal-title">
                Delete "{catDeleteModal.name}"?
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setCatDeleteModal(null)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <p style={{ margin: '0 0 14px', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              {catDeleteModal.count}{' '}
              {catDeleteModal.count === 1 ? 'transaction uses' : 'transactions use'} this category.
              Select a replacement category or keep them under "Archived".
            </p>

            <div className="form-field">
              <label htmlFor="cat-replace-select" className="form-label">
                Reassign Transactions To
              </label>
              <select
                id="cat-replace-select"
                className="form-select"
                value={catDeleteModal.replacement}
                onChange={(e) =>
                  setCatDeleteModal((prev) => ({ ...prev, replacement: e.target.value }))
                }
              >
                <option value="Archived">Archived (Keep historical record)</option>
                {catDeleteModal.alternatives.map((alt) => (
                  <option key={alt} value={alt}>
                    {alt}
                  </option>
                ))}
              </select>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setCatDeleteModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmCategoryDeleteWithReplacement}
              >
                Delete Category
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
