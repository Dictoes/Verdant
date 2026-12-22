import { parseCurrencyToUsdBaseCents } from './currency';
import type { BankKey, CurrencyCode } from './types';

export type CoachAction =
  | {
      kind: 'deposit_account';
      bankKey: BankKey;
      amountUsdCents: number;
      originalAmount: number;
      currency: CurrencyCode;
      note: string;
    }
  | {
      kind: 'set_balance';
      bankKey: BankKey;
      amountUsdCents: number;
      originalAmount: number;
      currency: CurrencyCode;
    }
  | {
      kind: 'log_expense';
      bankKey?: BankKey;
      amountUsdCents: number;
      originalAmount: number;
      currency: CurrencyCode;
      merchant: string;
      categoryName: string;
      bucket: 'needs' | 'wants';
    }
  | {
      kind: 'transfer_accounts';
      fromBankKey: BankKey;
      toBankKey: BankKey;
      amountUsdCents: number;
      originalAmount: number;
      currency: CurrencyCode;
    }
  | {
      kind: 'create_account';
      bankKey: BankKey;
      amountUsdCents: number;
      originalAmount: number;
      currency: CurrencyCode;
    }
  | {
      kind: 'remove_account';
      bankKey: BankKey;
    }
  | {
      kind: 'set_budget';
      categoryName: string;
      bucket: 'needs' | 'wants';
      limitUsdCents: number;
      originalAmount: number;
      currency: CurrencyCode;
    }
  | {
      kind: 'schedule_bill';
      name: string;
      amountUsdCents: number;
      originalAmount: number;
      currency: CurrencyCode;
      dueDay: number;
      bankKey?: BankKey;
    }
  | {
      kind: 'add_debt';
      name: string;
      debtType: string;
      balanceUsdCents: number;
      originalAmount: number;
      currency: CurrencyCode;
      aprBps: number;
      minPaymentUsdCents: number;
    }
  | {
      kind: 'add_receivable';
      person: string;
      amountUsdCents: number;
      originalAmount: number;
      currency: CurrencyCode;
      note: string;
    }
  | {
      kind: 'collect_receivable';
      personHint: string;
    }
  | {
      kind: 'set_monthly_income';
      amountUsdCents: number;
      originalAmount: number;
      currency: CurrencyCode;
    }
  | {
      kind: 'set_currency';
      currency: CurrencyCode;
    }
  | {
      kind: 'set_theme';
      theme: 'light' | 'dark';
    };

const BANK_PATTERNS: { key: BankKey; re: RegExp }[] = [
  { key: 'maribank', re: /\b(maribank|seabank)\b/i },
  { key: 'gotyme', re: /\bgotyme\b/i },
  { key: 'unionbank', re: /\bunion\s*bank\b/i },
  { key: 'metrobank', re: /\bmetro\s*bank\b/i },
  { key: 'gcash', re: /\bgcash\b/i },
  { key: 'maya', re: /\b(paymaya|maya)\b/i },
  { key: 'bpi', re: /\bbpi\b/i },
  { key: 'bdo', re: /\bbdo\b/i },
  { key: 'chase', re: /\bchase\b/i },
  { key: 'cash', re: /\bcash(\s+wallet|\s+reserve)?\b/i },
];

const CURRENCY_CODES: CurrencyCode[] = ['USD', 'PHP', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'SGD', 'AED'];

function detectBankInText(text: string): BankKey | undefined {
  for (const entry of BANK_PATTERNS) {
    if (entry.re.test(text)) return entry.key;
  }
  return undefined;
}

function findAllBanksInOrder(text: string): BankKey[] {
  const hits: { key: BankKey; index: number }[] = [];
  for (const entry of BANK_PATTERNS) {
    const match = entry.re.exec(text);
    if (match) {
      hits.push({ key: entry.key, index: match.index });
    }
  }
  hits.sort((a, b) => a.index - b.index);
  return hits.map((h) => h.key);
}

function detectCurrency(text: string, fallback: CurrencyCode): CurrencyCode {
  if (/₱|\b(pesos?|php)\b/i.test(text)) return 'PHP';
  if (/\$|\b(dollars?|usd)\b/i.test(text)) return 'USD';
  if (/€|\b(euros?|eur)\b/i.test(text)) return 'EUR';
  if (/£|\b(pounds?|gbp)\b/i.test(text)) return 'GBP';
  if (/\bsgd\b/i.test(text)) return 'SGD';
  if (/\b(yen|jpy)\b/i.test(text)) return 'JPY';
  if (/\bcad\b/i.test(text)) return 'CAD';
  if (/\baud\b/i.test(text)) return 'AUD';
  if (/\b(?:aed|dirhams?)\b/i.test(text)) return 'AED';
  return fallback;
}

function parseFirstAmount(
  text: string,
  fallbackCurrency: CurrencyCode,
): { amount: number; currency: CurrencyCode; amountUsdCents: number } | null {
  const currency = detectCurrency(text, fallbackCurrency);
  const match =
    /(?:[$₱€£]|php|usd|eur|gbp|sgd|jpy|cad|aud|aed)?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)(?:\s*(?:pesos?|php|dollars?|usd|euros?|eur|pounds?|gbp|sgd|yen|jpy|cad|aud|dirhams?|aed))?/i.exec(
      text,
    );
  if (!match?.[1]) return null;
  const amount = Number.parseFloat(match[1].replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const amountUsdCents = parseCurrencyToUsdBaseCents(amount, currency);
  if (amountUsdCents <= 0) return null;
  return { amount, currency, amountUsdCents };
}

function inferCategory(label: string): { categoryName: string; bucket: 'needs' | 'wants' } {
  const s = label.toLowerCase();
  if (/(food|grocery|groceries|market|palengke|supermarket)/.test(s)) {
    return { categoryName: titleCase(label), bucket: 'needs' };
  }
  if (/(rent|housing|condo|dorm|mortgage|hoa)/.test(s)) {
    return { categoryName: titleCase(label), bucket: 'needs' };
  }
  if (/(internet|wifi|electric|meralco|water|utility|utilities|bill|phone|load|mobile)/.test(s)) {
    return { categoryName: titleCase(label), bucket: 'needs' };
  }
  if (/(commute|transit|transport|gas|fuel|grab|angkas|mrt|lrt|jeep|fare|tuition|school)/.test(s)) {
    return { categoryName: titleCase(label), bucket: 'needs' };
  }
  if (/(debt|loan|credit)/.test(s)) {
    return { categoryName: titleCase(label), bucket: 'needs' };
  }
  if (/(coffee|dining|eating|lunch|dinner|snacks|starbucks|jollibee|mcdo)/.test(s)) {
    return { categoryName: titleCase(label), bucket: 'wants' };
  }
  if (/(netflix|spotify|subscription|sub)/.test(s)) {
    return { categoryName: titleCase(label), bucket: 'wants' };
  }
  return { categoryName: titleCase(label), bucket: 'wants' };
}

function titleCase(str: string): string {
  return str
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function isQuestion(prompt: string): boolean {
  const trimmed = prompt.trim().toLowerCase();
  if (trimmed.endsWith('?')) return true;
  if (/^(how|what|whats|what's|where|when|why|who|which|can i|should i|do i|is my|are my|show|list|check|tell me|give me)\b/.test(trimmed)) {
    return true;
  }
  return false;
}

export function parseCoachAction(prompt: string, activeCurrency: CurrencyCode): CoachAction | null {
  const trimmed = prompt.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();

  // Never trigger mutating actions on questions
  if (isQuestion(trimmed)) return null;

  // 1. Switch theme
  if (/\b(dark\s*mode|dark\s*theme)\b/i.test(lower) && /\b(switch|turn|enable|set|use|change|go)\b/i.test(lower)) {
    return { kind: 'set_theme', theme: 'dark' };
  }
  if (/\b(light\s*mode|light\s*theme|day\s*mode)\b/i.test(lower) && /\b(switch|turn|enable|set|use|change|go)\b/i.test(lower)) {
    return { kind: 'set_theme', theme: 'light' };
  }

  // 2. Switch currency
  if (/\b(currency|display currency)\b/i.test(lower) && /\b(switch|change|set|use|make|convert)\b/i.test(lower)) {
    for (const code of CURRENCY_CODES) {
      if (new RegExp(`\\b${code}\\b`, 'i').test(trimmed)) {
        return { kind: 'set_currency', currency: code };
      }
    }
    if (/\bpesos?\b/i.test(lower)) return { kind: 'set_currency', currency: 'PHP' };
    if (/\bdollars?\b/i.test(lower)) return { kind: 'set_currency', currency: 'USD' };
  }

  // 3. Collect receivable
  const collectMatch = /\bcollect(?:\s+(?:from|money\s+from|iou\s+from))?\s+([a-z][a-z\s]{1,30})$/i.exec(trimmed);
  if (collectMatch?.[1]) {
    return { kind: 'collect_receivable', personHint: collectMatch[1].trim() };
  }

  // 4. Add receivable / lent money
  const lentMatch = /\b(?:lent|loaned)\s+([a-z][a-z\s]{1,24}?)\s+(?:[$₱€£]?\s*\d)/i.exec(trimmed);
  const owesMatch = /\b([a-z][a-z\s]{1,24}?)\s+owes\s+me\b/i.exec(trimmed);
  if (lentMatch?.[1] || owesMatch?.[1]) {
    const money = parseFirstAmount(trimmed, activeCurrency);
    const person = titleCase((lentMatch?.[1] ?? owesMatch?.[1] ?? '').trim());
    if (money && person) {
      return {
        kind: 'add_receivable',
        person,
        amountUsdCents: money.amountUsdCents,
        originalAmount: money.amount,
        currency: money.currency,
        note: 'Logged via AI Coach',
      };
    }
  }

  // 5. Remove bank account / card
  if (/\b(remove|delete)\b/i.test(lower) && /\b(account|card|bank|wallet)\b/i.test(lower)) {
    const bankKey = detectBankInText(trimmed);
    if (bankKey) {
      return { kind: 'remove_account', bankKey };
    }
  }

  // 6. Set monthly income baseline
  if (/\b(monthly\s+income|salary\s+baseline|income\s+baseline)\b/i.test(lower) && /\b(set|update|change|make)\b/i.test(lower)) {
    const money = parseFirstAmount(trimmed, activeCurrency);
    if (money) {
      return {
        kind: 'set_monthly_income',
        amountUsdCents: money.amountUsdCents,
        originalAmount: money.amount,
        currency: money.currency,
      };
    }
  }

  // 7. Transfer between accounts
  if (/\b(transfer|move|send)\b/i.test(lower) && /\bto\b/i.test(lower)) {
    const banks = findAllBanksInOrder(trimmed);
    const money = parseFirstAmount(trimmed, activeCurrency);
    if (banks.length >= 2 && money && banks[0] !== banks[1]) {
      return {
        kind: 'transfer_accounts',
        fromBankKey: banks[0],
        toBankKey: banks[1],
        amountUsdCents: money.amountUsdCents,
        originalAmount: money.amount,
        currency: money.currency,
      };
    }
  }

  // 8. Set / add budget
  if (/\bbudget\b/i.test(lower) && /\b(set|add|create|make|update|limit)?\b/i.test(lower)) {
    const money = parseFirstAmount(trimmed, activeCurrency);
    const catMatch =
      /\b(?:for|on)\s+([a-z][a-z\s&]{1,28}?)(?:\s+(?:budget|limit|per\s+month|monthly)|$)/i.exec(trimmed) ??
      /\bbudget\s+(?:\d[\d,.\s]*(?:pesos?|php|dollars?|usd)?\s+)?(?:for\s+)?([a-z][a-z\s&]{1,28})$/i.exec(trimmed);
    const rawCat = catMatch?.[1]?.replace(/\b(a|an|my|the|month|monthly|per|needs|wants)\b/gi, '').trim();
    if (money && rawCat && rawCat.length >= 2) {
      const cat = inferCategory(rawCat);
      return {
        kind: 'set_budget',
        categoryName: cat.categoryName,
        bucket: /\bwants?\b/i.test(lower) ? 'wants' : /\bneeds?\b/i.test(lower) ? 'needs' : cat.bucket,
        limitUsdCents: money.amountUsdCents,
        originalAmount: money.amount,
        currency: money.currency,
      };
    }
  }

  // 9. Schedule monthly bill
  if (/\bbill\b/i.test(lower) && /\b(schedule|add|create|set|remind)\b/i.test(lower)) {
    const money = parseFirstAmount(trimmed, activeCurrency);
    const dueMatch = /\b(?:due(?:\s+day|\s+on)?|every|day)\s*(\d{1,2})(?:st|nd|rd|th)?\b/i.exec(trimmed);
    const dueDay = dueMatch ? Math.max(1, Math.min(31, Number.parseInt(dueMatch[1], 10))) : 15;
    const bankKey = detectBankInText(trimmed);
    const nameMatch =
      /\b(?:schedule|add|create|set)\s+(?:a|an|my)?\s*(?:[$₱€£]?\s*\d[\d,]*(?:\.\d{1,2})?\s*(?:pesos?|php|dollars?|usd)?\s+)?([a-z][a-z\s]{1,28}?)\s+bill\b/i.exec(trimmed) ??
      /\bbill\s+(?:for\s+)?([a-z][a-z\s]{1,28}?)(?:\s+\d|\s+due|\s+every|\s+on|\s+via|$)/i.exec(trimmed);
    const rawName = (nameMatch?.[1] ?? 'Monthly Bill').trim();
    if (money) {
      return {
        kind: 'schedule_bill',
        name: titleCase(rawName),
        amountUsdCents: money.amountUsdCents,
        originalAmount: money.amount,
        currency: money.currency,
        dueDay,
        bankKey,
      };
    }
  }

  // 10. Add debt
  if (/\bdebt\b/i.test(lower) && /\b(add|create|track|log)\b/i.test(lower)) {
    const money = parseFirstAmount(trimmed, activeCurrency);
    if (money) {
      const aprMatch = /(\d{1,2}(?:\.\d{1,2})?)\s*%/i.exec(trimmed);
      const aprBps = aprMatch ? Math.round(Number.parseFloat(aprMatch[1]) * 100) : 0;
      const minMatch = /\bmin(?:imum)?\s*[$₱€£]?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)/i.exec(trimmed);
      const minRaw = minMatch ? Number.parseFloat(minMatch[1].replace(/,/g, '')) : Math.max(100, money.amount * 0.05);
      const minPaymentUsdCents = parseCurrencyToUsdBaseCents(minRaw, money.currency);
      const nameMatch = /\bdebt\s+(?:for\s+)?([a-z0-9][a-z0-9\s]{1,28}?)(?=\s+\d|\s+at\s|\s+min|\s*$)/i.exec(trimmed);
      const debtName = titleCase((nameMatch?.[1] ?? 'Debt Account').trim());
      return {
        kind: 'add_debt',
        name: debtName,
        debtType: /card/i.test(trimmed) ? 'Credit Card' : /car/i.test(trimmed) ? 'Car Loan' : /student/i.test(trimmed) ? 'Student Loan' : 'Personal Loan',
        balanceUsdCents: money.amountUsdCents,
        originalAmount: money.amount,
        currency: money.currency,
        aprBps,
        minPaymentUsdCents: Math.max(100, minPaymentUsdCents),
      };
    }
  }

  // 11. Set exact account balance
  if (/\bbalance\b/i.test(lower) && /\b(set|update|change|make)\b/i.test(lower)) {
    const bankKey = detectBankInText(trimmed);
    const money = parseFirstAmount(trimmed, activeCurrency);
    if (bankKey && money) {
      return {
        kind: 'set_balance',
        bankKey,
        amountUsdCents: money.amountUsdCents,
        originalAmount: money.amount,
        currency: money.currency,
      };
    }
  }

  // 12. Create / connect a bank account
  if (/\b(connect|create|open)\b/i.test(lower) || (/\badd\b/i.test(lower) && /\b(account|card|wallet)\b/i.test(lower) && !/\b(to|on|in|into)\s+(my\s+)?(gcash|maya|bpi|bdo|maribank|seabank|gotyme|unionbank|metrobank|chase|cash)\b/i.test(lower))) {
    const bankKey = detectBankInText(trimmed);
    if (bankKey) {
      const money = parseFirstAmount(trimmed, activeCurrency);
      return {
        kind: 'create_account',
        bankKey,
        amountUsdCents: money?.amountUsdCents ?? 0,
        originalAmount: money?.amount ?? 0,
        currency: money?.currency ?? activeCurrency,
      };
    }
  }

  // 13. Add / deposit money into an account ("add 1,500 pesos on my gcash")
  if (/\b(add|deposit|top\s*up|put|credit|fund|load)\b/i.test(lower)) {
    const bankKey = detectBankInText(trimmed);
    const money = parseFirstAmount(trimmed, activeCurrency);
    if (bankKey && money) {
      return {
        kind: 'deposit_account',
        bankKey,
        amountUsdCents: money.amountUsdCents,
        originalAmount: money.amount,
        currency: money.currency,
        note: 'Added via AI Coach',
      };
    }
  }

  // 14. Deduct / spend / pay expense
  if (/\b(deduct|subtract|minus|withdraw|spent|spend|paid|pay|bought|log|record)\b/i.test(lower)) {
    const money = parseFirstAmount(trimmed, activeCurrency);
    if (money) {
      const bankKey = detectBankInText(trimmed);
      const merchantMatch =
        /\b(?:on|for|at)\s+([a-z0-9][a-z0-9\s&]{1,28}?)(?=\s+(?:from|via|using|on\s+my|in\s+my|gcash|maya|bpi|bdo|maribank|seabank|gotyme|unionbank|metrobank|chase|cash)|$)/i.exec(
          trimmed,
        );
      const rawMerchant = merchantMatch?.[1]?.replace(/\b(my|the|a|an)\b/gi, '').trim() ?? '';
      const merchant =
        rawMerchant && rawMerchant.length >= 2
          ? titleCase(rawMerchant)
          : bankKey
            ? `${bankKey.toUpperCase()} Expense`
            : 'Expense';
      const cat = inferCategory(merchant);
      return {
        kind: 'log_expense',
        bankKey,
        amountUsdCents: money.amountUsdCents,
        originalAmount: money.amount,
        currency: money.currency,
        merchant,
        categoryName: cat.categoryName,
        bucket: cat.bucket,
      };
    }
  }

  return null;
}
