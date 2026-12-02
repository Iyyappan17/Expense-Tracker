import { getTodayISO } from './format';

const MONTH_MAP = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

function normalizeDate(raw) {
  if (!raw) return '';
  // YYYY-MM-DD or YYYY/MM/DD
  let m = raw.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (m) {
    const y = m[1];
    const mo = m[2].padStart(2, '0');
    const d = m[3].padStart(2, '0');
    if (Number(mo) <= 12 && Number(d) <= 31) return `${y}-${mo}-${d}`;
  }
  // DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY
  m = raw.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (m) {
    let d = m[1].padStart(2, '0');
    let mo = m[2].padStart(2, '0');
    let y = m[3];
    if (y.length === 2) y = `20${y}`;
    if (Number(mo) > 12 && Number(d) <= 12) {
      // swap MM/DD/YYYY
      [d, mo] = [mo, d];
    }
    if (Number(mo) <= 12 && Number(d) <= 31) return `${y}-${mo}-${d}`;
  }
  // DD Mon YYYY or Mon DD, YYYY
  m = raw.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{2,4})/);
  if (m) {
    const mo = MONTH_MAP[m[2].toLowerCase()];
    if (mo) {
      const d = m[1].padStart(2, '0');
      const y = m[3].length === 2 ? `20${m[3]}` : m[3];
      return `${y}-${mo}-${d}`;
    }
  }
  return '';
}

function parseNumber(str) {
  if (!str) return null;
  const cleaned = str.replace(/[,₹$€£\s]/g, '');
  const val = parseFloat(cleaned);
  return Number.isFinite(val) && val > 0 ? val : null;
}

/**
 * Parses raw OCR text from Tesseract.js into structured bill fields.
 */
export function parseBillText(rawText) {
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let shopName = '';
  let billDate = '';
  let totalAmount = '';
  let taxAmount = '';
  const items = [];

  // 1. Shop name: first clean alphabetical line near the top
  for (let i = 0; i < Math.min(lines.length, 5); i += 1) {
    const line = lines[i];
    if (
      line.length >= 3 &&
      /[A-Za-z]{3,}/.test(line) &&
      !/^(tax|invoice|receipt|bill|date|gst|tel|ph|phone)/i.test(line)
    ) {
      shopName = line.replace(/[^A-Za-z0-9\s&'.-]/g, '').trim();
      if (shopName.length >= 3) break;
    }
  }

  // 2. Date extraction
  for (const line of lines) {
    const found = normalizeDate(line);
    if (found) {
      billDate = found;
      break;
    }
  }
  if (!billDate) {
    billDate = getTodayISO();
  }

  // 3. Total & Tax extraction + item lines
  const totalRegex = /(?:grand\s*total|net\s*amount|amount\s*payable|total\s*amount|balance\s*due|total)\s*[:\-]?\s*[₹$€£]?\s*([\d,]+\.\d{1,2}|\d[\d,]*)/i;
  const taxRegex = /(?:cgst|sgst|igst|gst|vat|sales\s*tax|tax)\s*(?:\d+%?)?\s*[:\-]?\s*[₹$€£]?\s*([\d,]+\.\d{1,2}|\d[\d,]*)/i;
  const itemLineRegex = /^(.{2,40}?)\s+[₹$€£]?\s*(\d[\d,]*\.\d{2})\s*$/;

  let taxSum = 0;
  let foundTax = false;
  let maxCurrency = 0;

  for (const line of lines) {
    const tMatch = line.match(totalRegex);
    if (tMatch) {
      const val = parseNumber(tMatch[1]);
      if (val !== null) {
        totalAmount = String(val);
      }
      continue;
    }

    const txMatch = line.match(taxRegex);
    if (txMatch) {
      const val = parseNumber(txMatch[1]);
      if (val !== null) {
        taxSum += val;
        foundTax = true;
      }
      continue;
    }

    // Track largest decimal amount as fallback total
    const decMatches = line.match(/\d[\d,]*\.\d{2}/g);
    if (decMatches) {
      for (const m of decMatches) {
        const v = parseNumber(m);
        if (v !== null && v > maxCurrency) maxCurrency = v;
      }
    }

    // Individual item heuristic
    if (!/(subtotal|sub total|discount|change|cash|card|upi|thank|visit|gstin|round)/i.test(line)) {
      const iMatch = line.match(itemLineRegex);
      if (iMatch) {
        const name = iMatch[1].replace(/\s+\d+\s*[xX*]?\s*$/, '').trim();
        const price = parseNumber(iMatch[2]);
        if (name.length >= 2 && /[A-Za-z]/.test(name) && price !== null) {
          items.push({ name, price: String(price) });
        }
      }
    }
  }

  if (!totalAmount && maxCurrency > 0) {
    totalAmount = String(maxCurrency);
  }
  if (foundTax && taxSum > 0) {
    taxAmount = String(Number(taxSum.toFixed(2)));
  }

  return {
    shopName,
    billDate,
    totalAmount,
    taxAmount,
    items,
  };
}
