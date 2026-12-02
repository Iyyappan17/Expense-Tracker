const DB_NAME = 'expense_tracker_db';
const DB_VERSION = 1;
const BILL_STORE = 'billImages';
const PROFILE_STORE = 'profileImages';
const PROFILE_KEY = 'current_profile';

function openDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(BILL_STORE)) {
        db.createObjectStore(BILL_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(PROFILE_STORE)) {
        db.createObjectStore(PROFILE_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB.'));
  });
}

function runTx(storeName, mode, operation) {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = operation(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB operation failed.'));
        tx.oncomplete = () => db.close();
      })
  );
}

export async function saveBillImage(id, dataUrl) {
  if (!id || !dataUrl) return;
  await runTx(BILL_STORE, 'readwrite', (store) =>
    store.put({ id, dataUrl, updatedAt: Date.now() })
  );
}

export async function getBillImage(id) {
  if (!id) return null;
  const record = await runTx(BILL_STORE, 'readonly', (store) => store.get(id));
  return record ? record.dataUrl : null;
}

export async function deleteBillImage(id) {
  if (!id) return;
  await runTx(BILL_STORE, 'readwrite', (store) => store.delete(id));
}

export async function getAllBillImages() {
  const records = await runTx(BILL_STORE, 'readonly', (store) => store.getAll());
  const map = {};
  if (Array.isArray(records)) {
    for (const r of records) {
      if (r && r.id && r.dataUrl) {
        map[r.id] = r.dataUrl;
      }
    }
  }
  return map;
}

export async function clearBillImages() {
  await runTx(BILL_STORE, 'readwrite', (store) => store.clear());
}

export async function saveProfileImage(dataUrl) {
  if (!dataUrl) return;
  await runTx(PROFILE_STORE, 'readwrite', (store) =>
    store.put({ id: PROFILE_KEY, dataUrl, updatedAt: Date.now() })
  );
}

export async function getProfileImage() {
  const record = await runTx(PROFILE_STORE, 'readonly', (store) => store.get(PROFILE_KEY));
  return record ? record.dataUrl : null;
}

export async function deleteProfileImage() {
  await runTx(PROFILE_STORE, 'readwrite', (store) => store.delete(PROFILE_KEY));
}

/**
 * Compresses and resizes an uploaded image file to a lightweight JPEG/PNG DataURL.
 */
export function optimizeImage(file, maxDimension = 1280, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!validTypes.includes(file.type)) {
      reject(new Error('Unsupported file format. Please select a JPG, JPEG, or PNG image.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to load image for processing.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(outputType, quality);
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
