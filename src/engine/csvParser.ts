import type { BucketType, TransactionType } from './types';

export interface ParsedCsvData {
  headers: string[];
  rows: string[][];
}

export interface CsvColumnMapping {
  dateCol: number;
  merchantCol: number;
  amountCol: number;
  debitCol: number;
  creditCol: number;
  typeCol: number;
}

export interface NormalizedCsvRow {
  rowIndex: number;
  occurredOn: string;
  merchant: string;
  amountCents: number;
  type: TransactionType;
  categoryName: string;
  bucket: BucketType;
  importHash: string;
  isDuplicate: boolean;
  valid: boolean;
  error?: string;
}

/**
 * RFC-4180 compliant CSV parser handling quoted fields, embedded commas, and escaped double quotes.
 */
export function parseCsvText(csvText: string): ParsedCsvData {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let field = '';
  let inQuotes = false;

  const text = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!text) return { headers: [], rows: [] };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(field.trim());
      field = '';
    } else if (ch === '\n') {
      currentRow.push(field.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      field = '';
    } else {
      field += ch;
    }
  }

  currentRow.push(field.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  if (rows.length === 0) return { headers: [], rows: [] };
  const [headers, ...bodyRows] = rows;
  return { headers, rows: bodyRows };
}

export function autoDetectCsvMapping(headers: string[]): CsvColumnMapping {
  const lower = headers.map((h) => h.toLowerCase().trim());
  const findIdx = (patterns: RegExp[]): number =>
    lower.findIndex((h) => patterns.some((re) => re.test(h)));

  return {
    dateCol: Math.max(0, findIdx([/date/, /posted/, /occurred/, /time/])),
    merchantCol: Math.max(0, findIdx([/merchant/, /description/, /payee/, /memo/, /name/, /details/])),
    amountCol: findIdx([/^amount$/, /amt/, /value/, /total/]),
    debitCol: findIdx([/debit/, /withdrawal/, /outflow/, /charge/]),
    creditCol: findIdx([/credit/, /deposit/, /inflow/]),
    typeCol: findIdx([/^type$/, /dr\/cr/, /direction/]),
  };
}

export function normalizeDateString(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // ISO YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(trimmed);
  if (isoMatch) {
    const y = isoMatch[1];
    const m = isoMatch[2].padStart(2, '0');
    const d = isoMatch[3].padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // MM/DD/YYYY or DD/MM/YYYY (treat >12 first part as DD/MM/YYYY, else US MM/DD/YYYY)
  const slashMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(trimmed);
  if (slashMatch) {
    const p1 = Number.parseInt(slashMatch[1], 10);
    const p2 = Number.parseInt(slashMatch[2], 10);
    let y = slashMatch[3];
    if (y.length === 2) y = `20${y}`;
    const month = p1 > 12 ? p2 : p1;
    const day = p1 > 12 ? p1 : p2;
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

export function autoCategorizeMerchant(
  merchant: string,
  type: TransactionType,
): { categoryName: string; bucket: BucketType } {
  if (type === 'income') {
    return { categoryName: 'Salary', bucket: 'income' };
  }
  const lower = merchant.toLowerCase();
  if (/rent|apartment|condo|hoa|mortgage|property/.test(lower)) {
    return { categoryName: 'Housing', bucket: 'needs' };
  }
  if (/whole foods|trader joe|grocery|supermarket|market|aldi|kroger|puregold|sm super/.test(lower)) {
    return { categoryName: 'Groceries', bucket: 'needs' };
  }
  if (/electric|water|internet|fiber|meralco|pldt|globe|smart|utility|insurance|clinic/.test(lower)) {
    return { categoryName: 'Utilities & Bills', bucket: 'needs' };
  }
  if (/uber|grab|lyft|transit|metro|gas|fuel|shell|petron|airline|train/.test(lower)) {
    return { categoryName: 'Transportation', bucket: 'needs' };
  }
  if (/netflix|spotify|icloud|gym|hulu|youtube|subscription|adobe/.test(lower)) {
    return { categoryName: 'Subscriptions', bucket: 'wants' };
  }
  if (/coffee|starbucks|blue bottle|cafe|restaurant|osteria|ramen|sweetgreen|lunch|dinner|dining|pizza/.test(lower)) {
    return { categoryName: 'Dining Out', bucket: 'wants' };
  }
  return { categoryName: 'Shopping', bucket: 'wants' };
}

export function computeImportHash(
  occurredOn: string,
  merchant: string,
  amountCents: number,
  type: TransactionType,
): string {
  const canonical = `${occurredOn}|${merchant.toLowerCase().replace(/\s+/g, ' ').trim()}|${amountCents}|${type}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < canonical.length; i++) {
    const c = canonical.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `imp_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function parseMonetaryCell(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const isParenNeg = /^\(.*\)$/.test(trimmed);
  const cleaned = trimmed.replace(/[^0-9.-]/g, '');
  const val = Number.parseFloat(cleaned);
  if (!Number.isFinite(val)) return null;
  const signed = isParenNeg ? -Math.abs(val) : val;
  return Math.round(signed * 100);
}

export function normalizeCsvRows(
  data: ParsedCsvData,
  mapping: CsvColumnMapping,
  existingHashes: Set<string>,
): NormalizedCsvRow[] {
  const seenInBatch = new Set<string>();

  return data.rows.map((cells, rowIndex) => {
    const rawDate = cells[mapping.dateCol] ?? '';
    const occurredOn = normalizeDateString(rawDate);
    const merchant = (cells[mapping.merchantCol] ?? '').trim() || 'Imported Entry';

    let amountCents = 0;
    let type: TransactionType = 'expense';

    if (mapping.debitCol >= 0 || mapping.creditCol >= 0) {
      const debit = parseMonetaryCell(cells[mapping.debitCol]);
      const credit = parseMonetaryCell(cells[mapping.creditCol]);
      if (credit && Math.abs(credit) > 0) {
        amountCents = Math.abs(credit);
        type = 'income';
      } else if (debit && Math.abs(debit) > 0) {
        amountCents = Math.abs(debit);
        type = 'expense';
      }
    } else if (mapping.amountCol >= 0) {
      const signed = parseMonetaryCell(cells[mapping.amountCol]);
      if (signed !== null) {
        amountCents = Math.abs(signed);
        const typeCell = (cells[mapping.typeCol] ?? '').toLowerCase();
        if (typeCell.includes('debit') || typeCell.includes('expense') || signed < 0) {
          type = 'expense';
        } else {
          type = 'income';
        }
      }
    }

    if (!occurredOn || amountCents <= 0) {
      return {
        rowIndex,
        occurredOn: occurredOn ?? rawDate,
        merchant,
        amountCents,
        type,
        categoryName: 'Shopping',
        bucket: 'wants',
        importHash: '',
        isDuplicate: false,
        valid: false,
        error: !occurredOn ? 'Invalid date' : 'Missing or zero amount',
      };
    }

    const { categoryName, bucket } = autoCategorizeMerchant(merchant, type);
    const importHash = computeImportHash(occurredOn, merchant, amountCents, type);
    const isDuplicate = existingHashes.has(importHash) || seenInBatch.has(importHash);
    seenInBatch.add(importHash);

    return {
      rowIndex,
      occurredOn,
      merchant,
      amountCents,
      type,
      categoryName,
      bucket,
      importHash,
      isDuplicate,
      valid: true,
    };
  });
}

export const SAMPLE_BANK_CSV = `Date,Description,Amount
2026-12-14,"Whole Foods Market #102",-84.20
2026-12-12,Blue Bottle Coffee,-12.75
2026-12-08,Netflix Premium,-22.99
2026-12-11,Freelance Design Retainer,420.00`;
