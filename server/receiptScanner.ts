export const ALLOWED_RECEIPT_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type ReceiptMimeType = (typeof ALLOWED_RECEIPT_MIME_TYPES)[number];

export interface ReceiptScanRequest {
  imageBase64: string;
  mimeType: ReceiptMimeType;
  defaultCurrency: string;
  defaultDate: string;
}

export interface ScannedReceipt {
  merchant: string;
  amount: number;
  currency: string;
  type: 'expense' | 'income';
  categoryName: string;
  bankHint: string;
  occurredOn: string;
  confidence: 'high' | 'medium' | 'low';
}

const VALID_CURRENCIES = new Set(['USD', 'PHP', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'SGD', 'AED']);
const VALID_CATEGORIES = new Set([
  'Salary',
  'Groceries',
  'Dining Out',
  'Transportation',
  'Utilities & Bills',
  'Subscriptions',
  'Shopping',
  'Housing',
  'Healthcare',
  'Transfer',
]);
const VALID_BANKS = new Set([
  'bpi',
  'bdo',
  'gcash',
  'maya',
  'maribank',
  'gotyme',
  'unionbank',
  'metrobank',
  'chase',
  'cash',
]);

const INTERACTIONS_ENDPOINT = 'https://generativelanguage.googleapis.com/v1/interactions';

const MODEL_CANDIDATES = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', thinkingLevel: 'minimal' as const },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', thinkingLevel: 'low' as const },
];

interface InteractionContentPart {
  type?: string;
  text?: string;
}

interface InteractionStep {
  type?: string;
  content?: InteractionContentPart[];
}

interface InteractionResponse {
  output_text?: string | null;
  steps?: InteractionStep[];
}

function extractInteractionText(data: InteractionResponse): string {
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }
  if (!Array.isArray(data.steps)) return '';
  const chunks: string[] = [];
  for (let i = data.steps.length - 1; i >= 0; i -= 1) {
    const step = data.steps[i];
    if (step?.type !== 'model_output') {
      if (chunks.length > 0) break;
      continue;
    }
    const text = (step.content ?? [])
      .filter((part) => part?.type === 'text' && typeof part.text === 'string')
      .map((part) => part.text ?? '')
      .join('');
    if (text) chunks.unshift(text);
  }
  return chunks.join('').trim();
}

export function validateReceiptScanPayload(raw: unknown): ReceiptScanRequest | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;

  const rawMime = typeof input.mimeType === 'string' ? input.mimeType.toLowerCase().trim() : '';
  if (!ALLOWED_RECEIPT_MIME_TYPES.includes(rawMime as ReceiptMimeType)) return null;

  let imageBase64 = typeof input.imageBase64 === 'string' ? input.imageBase64.trim() : '';
  const dataUrlPrefix = /^data:image\/[a-z+]+;base64,/i;
  if (dataUrlPrefix.test(imageBase64)) {
    imageBase64 = imageBase64.replace(dataUrlPrefix, '');
  }
  imageBase64 = imageBase64.replace(/\s+/g, '');
  if (!imageBase64 || imageBase64.length > 6_800_000) return null;

  const rawCurrency =
    typeof input.defaultCurrency === 'string' ? input.defaultCurrency.toUpperCase().trim() : 'USD';
  const defaultCurrency = VALID_CURRENCIES.has(rawCurrency) ? rawCurrency : 'USD';

  const rawDate = typeof input.defaultDate === 'string' ? input.defaultDate.trim() : '';
  const defaultDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate
    : new Date().toISOString().slice(0, 10);

  return {
    imageBase64,
    mimeType: rawMime as ReceiptMimeType,
    defaultCurrency,
    defaultDate,
  };
}

function parseReceiptJson(
  text: string,
  defaultCurrency: string,
  defaultDate: string,
): ScannedReceipt | null {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const jsonMatch = /\{[\s\S]*\}/.exec(cleaned);
  if (!jsonMatch) return null;

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
  } catch {
    return null;
  }

  const rawAmount = Number(
    typeof parsed.amount === 'string' ? parsed.amount.replace(/[^0-9.-]/g, '') : parsed.amount,
  );
  if (!Number.isFinite(rawAmount) || rawAmount <= 0) return null;

  const merchant =
    typeof parsed.merchant === 'string' && parsed.merchant.trim()
      ? parsed.merchant.replace(/\u2014/g, ', ').trim().slice(0, 80)
      : 'Scanned Receipt';

  const rawCurr =
    typeof parsed.currency === 'string' ? parsed.currency.toUpperCase().trim() : defaultCurrency;
  const currency = VALID_CURRENCIES.has(rawCurr) ? rawCurr : defaultCurrency;

  const type = parsed.type === 'income' ? 'income' : 'expense';

  const rawCat = typeof parsed.categoryName === 'string' ? parsed.categoryName.trim() : '';
  const categoryName = VALID_CATEGORIES.has(rawCat)
    ? rawCat
    : type === 'income'
      ? 'Salary'
      : 'Shopping';

  const rawBank = typeof parsed.bankHint === 'string' ? parsed.bankHint.toLowerCase().trim() : '';
  const bankHint = VALID_BANKS.has(rawBank) ? rawBank : '';

  const rawDate = typeof parsed.occurredOn === 'string' ? parsed.occurredOn.trim() : '';
  const occurredOn = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : defaultDate;

  const confidence =
    parsed.confidence === 'high' || parsed.confidence === 'medium' || parsed.confidence === 'low'
      ? parsed.confidence
      : 'medium';

  return {
    merchant,
    amount: Math.round(rawAmount * 100) / 100,
    currency,
    type,
    categoryName,
    bankHint,
    occurredOn,
    confidence,
  };
}

export async function scanReceiptImage(
  apiKey: string,
  payload: ReceiptScanRequest,
): Promise<{ receipt: ScannedReceipt; modelUsed: string }> {
  const prompt = `Extract transaction details from this receipt, invoice, or mobile banking transfer screenshot (such as GCash, Maya, BPI, BDO, MariBank, GoTyme, UnionBank, Metrobank, Chase, or bank alert).

Return ONLY a valid raw JSON object with no markdown fences and no extra commentary:
{
  "merchant": "Short clean merchant or recipient name",
  "amount": 123.45,
  "currency": "One of USD, PHP, EUR, GBP, CAD, AUD, JPY, SGD, AED (default ${payload.defaultCurrency})",
  "type": "expense or income",
  "categoryName": "One of Salary, Groceries, Dining Out, Transportation, Utilities & Bills, Subscriptions, Shopping, Housing, Healthcare",
  "bankHint": "One of bpi, bdo, gcash, maya, maribank, gotyme, unionbank, metrobank, chase, cash, or empty string",
  "occurredOn": "YYYY-MM-DD (default ${payload.defaultDate})",
  "confidence": "high, medium, or low"
}

Rules:
- amount must be the final total paid or received as a positive number.
- If the image clearly shows received money, deposit, or incoming transfer, set type to "income".
- If a date is unreadable or missing, use ${payload.defaultDate}.
- If currency is unclear, use ${payload.defaultCurrency}.`;

  let lastError: unknown;
  for (const candidate of MODEL_CANDIDATES) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await fetch(INTERACTIONS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
          'Api-Revision': '2026-05-20',
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: candidate.id,
          input: [
            {
              type: 'image',
              mime_type: payload.mimeType,
              data: payload.imageBase64,
            },
            {
              type: 'text',
              text: prompt,
            },
          ],
          store: false,
          generation_config: {
            thinking_level: candidate.thinkingLevel,
          },
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        lastError = new Error(`${candidate.id} HTTP ${res.status}: ${errBody.slice(0, 140)}`);
        continue;
      }

      const data = (await res.json()) as InteractionResponse;
      const text = extractInteractionText(data);
      const receipt = parseReceiptJson(text, payload.defaultCurrency, payload.defaultDate);
      if (receipt) {
        return { receipt, modelUsed: candidate.label };
      }
      lastError = new Error(`${candidate.id} did not return a readable transaction amount`);
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Could not read receipt image.');
}
