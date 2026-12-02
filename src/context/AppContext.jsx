import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearAllStorage,
  clearTransactionStorage,
  DEFAULT_CATEGORIES,
  DEFAULT_PREFERENCES,
  loadCategories,
  loadPreferences,
  loadTransactions,
  loadUser,
  saveCategories,
  savePreferences,
  saveTransactions,
  saveUser,
} from '../utils/storage';
import {
  clearBillImages,
  deleteBillImage,
  deleteProfileImage,
  getProfileImage,
  saveBillImage,
  saveProfileImage,
} from '../utils/indexedDB';
import { generateId } from '../utils/format';

const AppContext = createContext(null);

export const NAV_ITEMS = ['home', 'history', 'scanner', 'report', 'settings'];

export function AppProvider({ children }) {
  const [user, setUser] = useState(() => loadUser());
  const [profileImage, setProfileImage] = useState(null);
  const [transactions, setTransactions] = useState(() => loadTransactions());
  const [categories, setCategories] = useState(() => loadCategories());
  const [preferences, setPreferences] = useState(() => loadPreferences());

  const [activeTab, setActiveTab] = useState('home');
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);

  // Modal state for TransactionForm & BillImageModal
  const [txModal, setTxModal] = useState({ open: false, transaction: null });
  const [billModalId, setBillModalId] = useState(null);

  const exitingRef = useRef(false);
  const depthRef = useRef(0);
  const returningToHomeRef = useRef(false);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const confirmStateRef = useRef(confirmState);
  confirmStateRef.current = confirmState;
  const isLoggedIn = Boolean(user);

  // Apply theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', preferences.theme || 'light');
  }, [preferences.theme]);

  // Load profile image from IndexedDB on mount
  useEffect(() => {
    let mounted = true;
    getProfileImage()
      .then((img) => {
        if (mounted && img) setProfileImage(img);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const showToast = useCallback((message, type = 'info', duration = 3000) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const seedHomeHistory = useCallback(() => {
    if (!window.history.state?.isGuard && !window.history.state?.isExitRoot) {
      window.history.replaceState({ tab: 'home', isExitRoot: true, depth: 0 }, '', '#home');
      window.history.pushState({ tab: 'home', isGuard: true, depth: 0 }, '', '#home');
      depthRef.current = 0;
    } else if (window.history.state?.isExitRoot) {
      window.history.pushState({ tab: 'home', isGuard: true, depth: 0 }, '', '#home');
      depthRef.current = 0;
    }
  }, []);

  // Navigation with browser history & Home exit confirmation
  const navigateTo = useCallback((tab) => {
    if (!NAV_ITEMS.includes(tab)) return;
    if (tab === activeTabRef.current) return;
    exitingRef.current = false;

    if (tab === 'home' && depthRef.current > 0) {
      returningToHomeRef.current = true;
      setActiveTab('home');
      window.history.go(-depthRef.current);
      return;
    }

    const nextDepth = depthRef.current + 1;
    depthRef.current = nextDepth;
    setActiveTab(tab);
    window.history.pushState({ tab, depth: nextDepth }, '', `#${tab}`);
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return undefined;

    seedHomeHistory();

    const handlePopState = (event) => {
      if (returningToHomeRef.current) {
        returningToHomeRef.current = false;
        depthRef.current = 0;
        exitingRef.current = false;
        setActiveTab('home');
        return;
      }

      const nextTab = event.state?.tab;

      // Pressing Back while on Home always triggers exit confirmation (never revisits child pages)
      if (activeTabRef.current === 'home') {
        if (exitingRef.current) {
          return;
        }
        if (confirmStateRef.current) {
          return;
        }

        setConfirmState({
          title: 'Are you sure you want to exit?',
          message: 'Do you really want to leave the application?',
          confirmText: 'Exit',
          cancelText: 'Cancel',
          danger: true,
          onCancel: () => {
            depthRef.current = 0;
            window.history.pushState({ tab: 'home', isGuard: true, depth: 0 }, '', '#home');
          },
          onConfirm: () => {
            exitingRef.current = true;
            const isStandalone =
              window.matchMedia('(display-mode: standalone)').matches ||
              window.navigator.standalone === true;

            if (isStandalone) {
              window.close();
              window.history.back();
            } else {
              showToast('To exit, please close this browser tab or window.', 'info', 5000);
            }
          },
        });
        return;
      }

      if (nextTab && NAV_ITEMS.includes(nextTab)) {
        exitingRef.current = false;
        depthRef.current = typeof event.state?.depth === 'number' ? event.state.depth : 0;
        setActiveTab(nextTab);
      } else {
        depthRef.current = 0;
        setActiveTab('home');
        window.history.replaceState({ tab: 'home', isExitRoot: true, depth: 0 }, '', '#home');
        window.history.pushState({ tab: 'home', isGuard: true, depth: 0 }, '', '#home');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isLoggedIn, seedHomeHistory, showToast]);

  // Auth / Profile
  const login = useCallback((username) => {
    const clean = username.trim();
    if (!clean) return false;
    const newUser = { username: clean, email: '', createdAt: new Date().toISOString() };
    const res = saveUser(newUser);
    if (!res.ok) {
      showToast(res.error, 'error');
      return false;
    }
    setUser(newUser);
    setActiveTab('home');
    exitingRef.current = false;
    depthRef.current = 0;
    window.history.replaceState({ tab: 'home', isExitRoot: true, depth: 0 }, '', '#home');
    window.history.pushState({ tab: 'home', isGuard: true, depth: 0 }, '', '#home');
    showToast(`Welcome, ${clean}!`, 'success');
    return true;
  }, [showToast]);

  const updateProfile = useCallback(async ({ username, email, newProfileImage, removeImage }) => {
    const cleanName = username.trim();
    if (!cleanName) {
      showToast('Username cannot be empty.', 'error');
      return false;
    }
    const updatedUser = {
      ...(user || {}),
      username: cleanName,
      email: (email || '').trim(),
      updatedAt: new Date().toISOString(),
    };
    const res = saveUser(updatedUser);
    if (!res.ok) {
      showToast(res.error, 'error');
      return false;
    }
    setUser(updatedUser);

    try {
      if (removeImage) {
        await deleteProfileImage();
        setProfileImage(null);
      } else if (newProfileImage) {
        await saveProfileImage(newProfileImage);
        setProfileImage(newProfileImage);
      }
    } catch {
      showToast('Profile saved, but failed to update profile image.', 'error');
      return false;
    }

    showToast('Profile updated successfully.', 'success');
    return true;
  }, [user, showToast]);

  // Transactions
  const addTransaction = useCallback(async (txData, billImageDataUrl = null) => {
    const id = generateId('tx');
    let billImageId = txData.billImageId || null;

    if (billImageDataUrl) {
      billImageId = generateId('bill');
      try {
        await saveBillImage(billImageId, billImageDataUrl);
      } catch {
        showToast('Failed to save bill image to IndexedDB.', 'error');
        return false;
      }
    }

    const newTx = {
      ...txData,
      id,
      amount: Number(txData.amount),
      description: (txData.description || '').trim(),
      billImageId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const next = [newTx, ...transactions];
    const res = saveTransactions(next);
    if (!res.ok) {
      if (billImageId && billImageDataUrl) {
        await deleteBillImage(billImageId).catch(() => {});
      }
      showToast(res.error, 'error');
      return false;
    }
    setTransactions(next);
    showToast('Transaction saved.', 'success');
    return true;
  }, [transactions, showToast]);

  const updateTransaction = useCallback(async (id, txData, billImageAction = {}) => {
    const existing = transactions.find((t) => t.id === id);
    if (!existing) {
      showToast('Transaction not found.', 'error');
      return false;
    }

    let billImageId = existing.billImageId || null;
    try {
      if (billImageAction.remove && billImageId) {
        await deleteBillImage(billImageId);
        billImageId = null;
      } else if (billImageAction.newDataUrl) {
        if (!billImageId) billImageId = generateId('bill');
        await saveBillImage(billImageId, billImageAction.newDataUrl);
      }
    } catch {
      showToast('Failed to update bill image.', 'error');
      return false;
    }

    const updatedTx = {
      ...existing,
      ...txData,
      id,
      amount: Number(txData.amount),
      description: (txData.description || '').trim(),
      billImageId,
      updatedAt: new Date().toISOString(),
    };

    const next = transactions.map((t) => (t.id === id ? updatedTx : t));
    const res = saveTransactions(next);
    if (!res.ok) {
      showToast(res.error, 'error');
      return false;
    }
    setTransactions(next);
    showToast('Transaction updated.', 'success');
    return true;
  }, [transactions, showToast]);

  const deleteTransaction = useCallback(async (id) => {
    const existing = transactions.find((t) => t.id === id);
    if (!existing) return;
    if (existing.billImageId) {
      await deleteBillImage(existing.billImageId).catch(() => {});
    }
    const next = transactions.filter((t) => t.id !== id);
    const res = saveTransactions(next);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    setTransactions(next);
    showToast('Transaction deleted.', 'success');
  }, [transactions, showToast]);

  // Categories
  const addCategory = useCallback((type, name) => {
    const clean = name.trim();
    if (!clean) return { ok: false, error: 'Category name is required.' };
    const list = categories[type] || [];
    const exists = list.some((c) => c.toLowerCase() === clean.toLowerCase());
    if (exists) {
      return { ok: false, error: `Category "${clean}" already exists.` };
    }
    const nextList = [...list];
    const otherIdx = nextList.indexOf('Other');
    if (otherIdx !== -1) {
      nextList.splice(otherIdx, 0, clean);
    } else {
      nextList.push(clean);
    }
    const next = { ...categories, [type]: nextList };
    const res = saveCategories(next);
    if (!res.ok) return res;
    setCategories(next);
    return { ok: true };
  }, [categories]);

  const editCategory = useCallback((type, oldName, newName) => {
    const clean = newName.trim();
    if (!clean) return { ok: false, error: 'Category name cannot be empty.' };
    const list = categories[type] || [];
    const duplicate = list.some(
      (c) => c.toLowerCase() === clean.toLowerCase() && c.toLowerCase() !== oldName.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: `Category "${clean}" already exists.` };
    }
    const nextList = list.map((c) => (c === oldName ? clean : c));
    const nextCats = { ...categories, [type]: nextList };
    const resCats = saveCategories(nextCats);
    if (!resCats.ok) return resCats;

    // Update existing transactions referencing oldName
    const nextTxs = transactions.map((t) =>
      t.type === type && t.category === oldName ? { ...t, category: clean } : t
    );
    saveTransactions(nextTxs);

    setCategories(nextCats);
    setTransactions(nextTxs);
    showToast(`Category renamed to "${clean}".`, 'success');
    return { ok: true };
  }, [categories, transactions, showToast]);

  const deleteCategory = useCallback((type, name, replacementCategory = 'Archived') => {
    const list = categories[type] || [];
    const nextList = list.filter((c) => c !== name);
    const nextCats = { ...categories, [type]: nextList };
    const resCats = saveCategories(nextCats);
    if (!resCats.ok) {
      showToast(resCats.error, 'error');
      return false;
    }

    // Reassign associated transactions without deleting them
    const nextTxs = transactions.map((t) =>
      t.type === type && t.category === name ? { ...t, category: replacementCategory } : t
    );
    saveTransactions(nextTxs);

    setCategories(nextCats);
    setTransactions(nextTxs);
    showToast(`Category "${name}" deleted.`, 'success');
    return true;
  }, [categories, transactions, showToast]);

  // Preferences
  const updatePreferences = useCallback((partial) => {
    const next = { ...preferences, ...partial };
    const res = savePreferences(next);
    if (!res.ok) {
      showToast(res.error, 'error');
      return false;
    }
    setPreferences(next);
    return true;
  }, [preferences, showToast]);

  // Resets & Backup Restore
  const resetTransactions = useCallback(async () => {
    clearTransactionStorage();
    await clearBillImages().catch(() => {});
    setTransactions([]);
    showToast('All transactions and bill images have been reset.', 'success');
  }, [showToast]);

  const resetAll = useCallback(async () => {
    clearAllStorage();
    await clearBillImages().catch(() => {});
    await deleteProfileImage().catch(() => {});
    setUser(null);
    setProfileImage(null);
    setTransactions([]);
    setCategories({
      expense: [...DEFAULT_CATEGORIES.expense],
      income: [...DEFAULT_CATEGORIES.income],
    });
    setPreferences({ ...DEFAULT_PREFERENCES });
    setActiveTab('home');
    showToast('Application has been completely reset.', 'success');
  }, [showToast]);

  const restoreFromBackup = useCallback((restored) => {
    setUser(restored.user);
    setPreferences(restored.preferences);
    setCategories(restored.categories);
    setTransactions(restored.transactions);
    setProfileImage(restored.profileImage || null);
    showToast('Backup restored successfully.', 'success');
  }, [showToast]);

  // Confirm Dialog helper
  const requestConfirm = useCallback((options) => {
    setConfirmState(options);
  }, []);

  const closeConfirm = useCallback(() => {
    const current = confirmStateRef.current;
    setConfirmState(null);
    current?.onCancel?.();
  }, []);

  const dismissConfirm = useCallback(() => {
    setConfirmState(null);
  }, []);

  // Financial summaries
  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'income') income += amt;
      else expense += amt;
    }
    return {
      income,
      expense,
      balance: income - expense,
    };
  }, [transactions]);

  const value = {
    user,
    profileImage,
    transactions,
    categories,
    preferences,
    totals,
    activeTab,
    navigateTo,
    toasts,
    showToast,
    confirmState,
    requestConfirm,
    closeConfirm,
    dismissConfirm,
    txModal,
    openAddTx: () => setTxModal({ open: true, transaction: null }),
    openEditTx: (transaction) => setTxModal({ open: true, transaction }),
    closeTxModal: () => setTxModal({ open: false, transaction: null }),
    billModalId,
    openBillModal: (id) => setBillModalId(id),
    closeBillModal: () => setBillModalId(null),
    login,
    updateProfile,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addCategory,
    editCategory,
    deleteCategory,
    updatePreferences,
    resetTransactions,
    resetAll,
    restoreFromBackup,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
