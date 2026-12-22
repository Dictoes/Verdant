export type ParsedCurrency = 'USD' | 'PHP' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'JPY' | 'SGD';

export interface ParsedExpenseEmail {
  merchant: string;
  amountCents: number;
  currency: ParsedCurrency | null;
  occurredOn: string;
  categoryName: 'Subscriptions' | 'Shopping';
  bankKey: string | null;
  last4: string | null;
  confidence: number;
}

export interface ExpenseEmailInput {
  subject: string;
  from: string;
  snippet: string;
  bodyText: string;
  internalDate: string;
}

const CURRENCY_CODES: ParsedCurrency[] = ['USD', 'PHP', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'SGD'];

const BANKS: Array<[string, RegExp]> = [
  ['bpi', /\bbpi\b/i],
  ['bdo', /\bbdo\b/i],
  ['gcash', /\bg\s?cash\b/i],
  ['maya', /\bmaya\b/i],
  ['maribank', /\bmari\s?bank\b/i],
  ['gotyme', /\bgo\s?tyme\b/i],
  ['unionbank', /\bunion\s?bank\b/i],
  ['metrobank', /\bmetro\s?bank\b/i],
  ['chase', /\bchase\b/i],
];

function decodeAmount(text: string): { cents: number; currency: ParsedCurrency | null } | null {
  const withCurrency = text.match(
    /(USD|PHP|EUR|GBP|CAD|AUD|JPY|SGD|CA\$|A\$|S\$|US\$|[$€£¥₱])\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
  );
  const withoutCurrency = withCurrency
    ? null
    : text.match(/\b(?:total|charged|paid|amount)\b[^0-9]{0,16}([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  const valueString = withCurrency?.[2] ?? withoutCurrency?.[1];
  if (!valueString) return null;
  const value = Number(valueString.replace(/,/g, ''));
  if (!Number.isFinite(value) || value <= 0 || value > 100_000_000) return null;
  const cents = Math.round(value * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0) return null;

  const prefix = withCurrency?.[1].toUpperCase();
  const codeCurrency = CURRENCY_CODES.find((code) => code === prefix) ?? null;
  const symbolCurrency: ParsedCurrency | null =
    prefix === '₱' ? 'PHP' :
      prefix === '€' ? 'EUR' :
        prefix === '£' ? 'GBP' :
          prefix === '¥' ? 'JPY' :
            prefix === 'CA$' ? 'CAD' :
              prefix === 'A$' ? 'AUD' :
                prefix === 'S$' ? 'SGD' :
                  prefix === 'US$' ? 'USD' : null;
  const amountIndex = withoutCurrency?.index ?? 0;
  const nearbyText = withoutCurrency
    ? text.slice(Math.max(0, amountIndex - 24), amountIndex + withoutCurrency[0].length + 24)
    : '';
  const nearbyCurrency = CURRENCY_CODES.find((code) =>
    new RegExp(`\\b${code}\\b`, 'i').test(nearbyText),
  ) ?? null;
  const currency = codeCurrency ?? symbolCurrency ?? nearbyCurrency;
  return { cents, currency };
}

function messageDate(input: ExpenseEmailInput): string {
  const timestamp = Number(input.internalDate);
  const date = Number.isFinite(timestamp) && timestamp > 0
    ? new Date(timestamp)
    : new Date(Number.NaN);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}

function merchantName(from: string, text: string): string {
  const senderName = from.match(/^"?([^"<]+)"?\s*</)?.[1]?.trim();
  const transactionName = text.match(
    /\b(?:merchant|purchase at|charged at|payment at|transaction at|used at)\s*[:=-]?\s*([A-Z][A-Za-z0-9&'. -]{1,39})/i,
  )?.[1]?.split(/\s+(?:for|on|with|using|card|account)\b/i)[0]?.trim();
  const candidate = transactionName || senderName || from.match(/@([^>\s]+)/)?.[1]?.split('.')[0] || '';
  const cleaned = candidate
    .replace(/\b(no[\s-]?reply|noreply|notifications?|receipts?|billing|support|team)\b/gi, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 2 ? cleaned.slice(0, 80) : '';
}

export function parseExpenseEmail(input: ExpenseEmailInput): ParsedExpenseEmail | null {
  const text = `${input.subject}\n${input.from}\n${input.snippet}\n${input.bodyText}`.slice(0, 40_000);
  const lower = text.toLowerCase();
  const isFinancialMessage =
    /\b(subscription|renewal|receipt|purchase|order|payment|charged|charge|transaction|invoice)\b/i.test(text);
  const confirmsCharge =
    /\b(charged|charge(?:d)? to|payment (?:of|received|confirmed|successful)|paid|purchase (?:of|confirmed)|receipt for|renewal (?:payment|charged|receipt)|debit(?:ed)? (?:alert|transaction|of|for))\b/i.test(text) ||
    /\b(?:card|account)\b.{0,40}\b(?:used|debited|charged|purchase)\b/i.test(text);
  if (!isFinancialMessage || !confirmsCharge) return null;

  const amount = decodeAmount(text);
  const date = messageDate(input);
  const merchant = merchantName(input.from, text);
  if (!amount || !date || !merchant) return null;

  const last4Match =
    text.match(/\b(?:card|account)\b(?:[^\d]{0,18})(?:ending\s*(?:in|with)\s*)?(?:\*{2,4}|x{2,4}|•{2,4}|…)?\s*(\d{4})\b/i) ??
    text.match(/\bending\s+(?:in\s+)?(\d{4})\b/i);
  const bank = BANKS.find(([, pattern]) => pattern.test(text));
  const categoryName = /\b(subscription|renewal|membership|monthly plan)\b/i.test(lower)
    ? 'Subscriptions'
    : 'Shopping';

  let confidence = 35;
  confidence += /\b(?:USD|PHP|EUR|GBP|CAD|AUD|JPY|SGD)\b|(?:CA\$|A\$|S\$|US\$|[€£¥₱])/i.test(text) ? 25 : 10;
  confidence += merchant.length >= 3 ? 15 : 0;
  confidence += last4Match ? 15 : 0;
  confidence += bank ? 10 : 0;
  if (amount.currency === null) confidence -= 15;

  return {
    merchant,
    amountCents: amount.cents,
    currency: amount.currency,
    occurredOn: date,
    categoryName,
    bankKey: bank?.[0] ?? null,
    last4: last4Match?.[1] ?? null,
    confidence: Math.min(100, confidence),
  };
}

export function canonicalUsdCents(amountCents: number, currency: ParsedCurrency): number {
  const usdRates: Record<ParsedCurrency, number> = {
    USD: 1,
    PHP: 56,
    EUR: 0.92,
    GBP: 0.79,
    CAD: 1.38,
    AUD: 1.52,
    JPY: 152,
    SGD: 1.34,
  };
  return Math.round(amountCents / usdRates[currency]);
}
