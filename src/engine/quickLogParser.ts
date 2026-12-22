import type { QuickLogAction } from './types';

/**
 * Parses natural-language financial commands like:
 * - "Starbucks 6.50"
 * - "Salary 2900" or "Freelance 15k"
 * - "Paid Fiber Internet 79"
 * - "Transfer 150 to GCash"
 * - "Lent Alex 45"
 */
export function parseQuickLogInput(rawInput: string): QuickLogAction | null {
  const text = rawInput.trim();
  if (!text) return null;

  const amtMatch = /(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(k)?/i.exec(text);
  if (!amtMatch) return null;

  let numeric = Number.parseFloat(amtMatch[1].replace(/,/g, ''));
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  if (amtMatch[2]?.toLowerCase() === 'k') {
    numeric *= 1000;
  }
  const amountCents = Math.round(numeric * 100);
  const lower = text.toLowerCase();

  // 0. Affordability check ("afford 3500 shoes", "can I afford 12k laptop?")
  if (/^(?:can\s+i\s+)?afford\b|^check\s+afford(?:ability)?\b/i.test(lower)) {
    const cleanedLabel = text
      .replace(/^(?:can\s+i\s+)?afford\b|^check\s+afford(?:ability)?\b/i, '')
      .replace(amtMatch[0], '')
      .replace(/\b(?:a|an|for|this|the|pesos?|php|usd|aed|dirhams?|dollars?|euros?|eur|pounds?|gbp|sgd|jpy|yen|cad|aud)\b/gi, ' ')
      .replace(/[?!.,]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const label = cleanedLabel
      ? cleanedLabel.charAt(0).toUpperCase() + cleanedLabel.slice(1)
      : 'This purchase';
    return {
      kind: 'affordability',
      amountCents,
      label,
    };
  }

  // 1. Account Transfer ("Transfer 150 to GCash")
  if (lower.startsWith('transfer')) {
    const toMatch = /\bto\s+([a-z0-9\s]+)$/i.exec(text);
    return {
      kind: 'transfer',
      amountCents,
      toAccountHint: toMatch ? toMatch[1].trim() : 'gcash',
    };
  }

  // 2. Lending / IOU ("Lent Alex 45")
  if (lower.startsWith('lent ') || lower.startsWith('loaned ')) {
    const withoutAmt = text.replace(amtMatch[0], '').trim();
    const parts = withoutAmt.split(/\s+/);
    const person = parts[1] ?? 'Contact';
    return {
      kind: 'lending',
      amountCents,
      person,
    };
  }

  // 3. Bill Settlement ("Paid Fiber Internet 79")
  if (lower.startsWith('paid ')) {
    const hint = text
      .replace(/^paid\s+/i, '')
      .replace(amtMatch[0], '')
      .trim();
    return {
      kind: 'bill_settlement',
      amountCents,
      billHint: hint || 'bill',
    };
  }

  // 4. Income vs. Expense
  const isIncome = /\b(salary|payroll|freelance|bonus|income|dividend|refund)\b/i.test(lower);
  let categoryName = isIncome ? 'Salary' : 'Shopping';
  if (!isIncome) {
    if (/coffee|starbucks|cafe|lunch|dinner|ramen|restaurant|food|breakfast/.test(lower)) {
      categoryName = 'Dining Out';
    } else if (/grocer|market|trader|whole foods|supermarket/.test(lower)) {
      categoryName = 'Groceries';
    } else if (/grab|uber|gas|transit|train|commute|fuel/.test(lower)) {
      categoryName = 'Transportation';
    } else if (/electric|water|internet|fiber|meralco|bill|rent|utility/.test(lower)) {
      categoryName = 'Utilities & Bills';
    } else if (/netflix|spotify|gym|icloud|subscription/.test(lower)) {
      categoryName = 'Subscriptions';
    }
  }

  // Extract optional account hint at end or anywhere in string
  let accountHint: string | undefined;
  for (const hint of ['bpi', 'bdo', 'gcash', 'maya', 'maribank', 'gotyme', 'unionbank', 'metrobank', 'chase', 'cash']) {
    if (new RegExp(`\\b${hint}\\b`, 'i').test(lower)) {
      accountHint = hint;
      break;
    }
  }

  const cleanedMerchant = text
    .replace(amtMatch[0], '')
    .replace(/\b(on|via|from|to)\s+(bpi|bdo|gcash|maya|maribank|gotyme|unionbank|metrobank|chase|cash)\b/gi, '')
    .trim();

  const merchant = cleanedMerchant
    ? cleanedMerchant.charAt(0).toUpperCase() + cleanedMerchant.slice(1)
    : categoryName;

  return {
    kind: 'transaction',
    type: isIncome ? 'income' : 'expense',
    amountCents,
    merchant,
    categoryName,
    accountHint,
  };
}
