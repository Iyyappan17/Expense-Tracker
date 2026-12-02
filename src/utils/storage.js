const KEYS = {
  USER: 'et_user_v1',
  TRANSACTIONS: 'et_transactions_v1',
  CATEGORIES: 'et_categories_v1',
  PREFERENCES: 'et_preferences_v1',
};

export const DEFAULT_CATEGORIES = {
  expense: [
    'Food',
    'Travel',
    'Shopping',
    'Bills',
    'Entertainment',
    'Health',
    'Education',
    'Other',
  ],
  income: [
    'Salary',
    'Business',
    'Freelance',
    'Investment',
    'Other',
  ],
};

export const DEFAULT_PREFERENCES = {
  currency: 'INR',
  theme: 'light',
};

export const CURRENCIES = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee (INR)' },
  { code: 'USD', symbol: '$', name: 'US Dollar (USD)' },
  { code: 'EUR', symbol: '€', name: 'Euro (EUR)' },
  { code: 'GBP', symbol: '£', name: 'British Pound (GBP)' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen (JPY)' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar (AUD)' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar (CAD)' },
];

export const PAYMENT_METHODS = [
  'Cash',
  'UPI',
  'Card',
  'Bank Transfer',
  'Other',
];

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    if (value === null || value === undefined) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(value));
    }
    return { ok: true };
  } catch (err) {
    if (err && (err.name === 'QuotaExceededError' || err.code === 22)) {
      return { ok: false, error: 'Storage quota exceeded. Please export a backup or remove old data.' };
    }
    return { ok: false, error: 'Failed to save data to local storage.' };
  }
}

export function loadUser() {
  return safeRead(KEYS.USER, null);
}

export function saveUser(user) {
  return safeWrite(KEYS.USER, user);
}

export function loadTransactions() {
  const data = safeRead(KEYS.TRANSACTIONS, []);
  return Array.isArray(data) ? data : [];
}

export function saveTransactions(transactions) {
  return safeWrite(KEYS.TRANSACTIONS, transactions);
}

export function loadCategories() {
  const data = safeRead(KEYS.CATEGORIES, null);
  if (!data || !Array.isArray(data.expense) || !Array.isArray(data.income)) {
    return {
      expense: [...DEFAULT_CATEGORIES.expense],
      income: [...DEFAULT_CATEGORIES.income],
    };
  }
  return data;
}

export function saveCategories(categories) {
  return safeWrite(KEYS.CATEGORIES, categories);
}

export function loadPreferences() {
  const data = safeRead(KEYS.PREFERENCES, null);
  return { ...DEFAULT_PREFERENCES, ...(data || {}) };
}

export function savePreferences(preferences) {
  return safeWrite(KEYS.PREFERENCES, preferences);
}

export function clearTransactionStorage() {
  return safeWrite(KEYS.TRANSACTIONS, []);
}

export function clearAllStorage() {
  localStorage.removeItem(KEYS.USER);
  localStorage.removeItem(KEYS.TRANSACTIONS);
  localStorage.removeItem(KEYS.CATEGORIES);
  localStorage.removeItem(KEYS.PREFERENCES);
}
