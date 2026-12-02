import {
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
} from './storage';
import {
  clearBillImages,
  deleteProfileImage,
  getAllBillImages,
  getProfileImage,
  saveBillImage,
  saveProfileImage,
} from './indexedDB';

export const BACKUP_VERSION = 1;
const LARGE_BACKUP_BYTES = 8 * 1024 * 1024; // 8 MB warning threshold

export async function createBackupPayload() {
  const user = loadUser();
  const preferences = loadPreferences();
  const categories = loadCategories();
  const transactions = loadTransactions();
  const billImages = await getAllBillImages();
  const profileImage = await getProfileImage();

  const payload = {
    app: 'ExpenseTracker',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      user,
      preferences,
      categories,
      transactions,
      profileImage,
      billImages,
    },
  };

  const json = JSON.stringify(payload, null, 2);
  const byteSize = new Blob([json]).size;

  return {
    json,
    byteSize,
    isLarge: byteSize > LARGE_BACKUP_BYTES,
  };
}

export function validateBackupPayload(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Backup file is not a valid JSON object.' };
  }
  if (parsed.app !== 'ExpenseTracker' || typeof parsed.version !== 'number') {
    return { valid: false, error: 'Unrecognized backup format or missing version metadata.' };
  }
  if (parsed.version > BACKUP_VERSION) {
    return { valid: false, error: `Backup version ${parsed.version} is newer than supported version ${BACKUP_VERSION}.` };
  }
  const { data } = parsed;
  if (!data || typeof data !== 'object') {
    return { valid: false, error: 'Backup file is missing the data section.' };
  }
  if (!Array.isArray(data.transactions)) {
    return { valid: false, error: 'Backup file has invalid or missing transactions.' };
  }
  if (!data.categories || !Array.isArray(data.categories.expense) || !Array.isArray(data.categories.income)) {
    return { valid: false, error: 'Backup file has invalid or missing categories.' };
  }
  if (data.billImages && typeof data.billImages !== 'object') {
    return { valid: false, error: 'Backup file has invalid billImages data.' };
  }
  return { valid: true };
}

export async function applyBackupPayload(parsed) {
  const { data } = parsed;

  const user = data.user && data.user.username ? data.user : null;
  const preferences = { ...DEFAULT_PREFERENCES, ...(data.preferences || {}) };
  const categories = {
    expense: data.categories?.expense?.length ? data.categories.expense : [...DEFAULT_CATEGORIES.expense],
    income: data.categories?.income?.length ? data.categories.income : [...DEFAULT_CATEGORIES.income],
  };
  const transactions = Array.isArray(data.transactions) ? data.transactions : [];

  const r1 = saveUser(user);
  const r2 = savePreferences(preferences);
  const r3 = saveCategories(categories);
  const r4 = saveTransactions(transactions);

  const failed = [r1, r2, r3, r4].find((r) => !r.ok);
  if (failed) {
    throw new Error(failed.error || 'Failed to restore data into LocalStorage.');
  }

  await clearBillImages();
  if (data.billImages && typeof data.billImages === 'object') {
    for (const [id, dataUrl] of Object.entries(data.billImages)) {
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
        await saveBillImage(id, dataUrl);
      }
    }
  }

  if (typeof data.profileImage === 'string' && data.profileImage.startsWith('data:image/')) {
    await saveProfileImage(data.profileImage);
  } else {
    await deleteProfileImage();
  }

  return {
    user,
    preferences,
    categories,
    transactions,
    profileImage: data.profileImage || null,
  };
}
