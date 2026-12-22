import type { IncomingMessage } from 'node:http';

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

const INTERACTIONS_ENDPOINT = 'https://generativelanguage.googleapis.com/v1/interactions';

const MODEL_CANDIDATES = [
  { id: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal' as const },
  { id: 'gemini-4-hydrogen', thinkingLevel: 'low' as const },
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
  if (!Array.isArray(data.steps)) {
    return '';
  }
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

export interface CoachServerPayload {
  prompt: string;
  tone: 'direct' | 'balanced' | 'encouraging';
  currency: string;
  month: string;
  summary: {
    liquidCash: string;
    monthlyIncome: string;
    monthlyExpenses: string;
    netCashFlow: string;
    safeToSpend: string;
    unpaidBills: string;
    unpaidInstallments: string;
    owedToMe: string;
    emergencyRunwayMonths: number;
    endOfMonthProjected: string;
  };
  accounts: Array<{
    institution: string;
    name: string;
    type: string;
    balance: string;
    creditLimit?: string;
  }>;
  budgets: Array<{
    category: string;
    bucket: string;
    spent: string;
    limit: string;
    pctUsed: number;
    status: string;
  }>;
  bills: Array<{
    name: string;
    amount: string;
    dueDay: number;
    paid: boolean;
    account: string;
  }>;
  debts: Array<{
    name: string;
    type: string;
    balance: string;
    aprPct: number;
    minPayment: string;
  }>;
  goals: Array<{
    name: string;
    current: string;
    target: string;
    monthlyContribution: string;
  }>;
  receivables: Array<{
    person: string;
    amount: string;
    note: string;
    collected: boolean;
  }>;
  recentTransactions: Array<{
    date: string;
    merchant: string;
    category: string;
    type: string;
    amount: string;
  }>;
  alerts: Array<{
    title: string;
    detail: string;
    severity: string;
  }>;
}

export function buildCoachSystemInstruction(tone: string, currency: string): string {
  return `You are Verdant AI Coach, a calm and precise personal finance assistant built into the user's Verdant workspace. Tone: ${tone}. Display currency: ${currency}.

STRICT RULES:
1. Stay strictly scoped to the user's Verdant account, balances, spending, budgets, bills, installments, debts, savings goals, receivables, cashflow, and how to use Verdant.
2. If the user asks unrelated general-knowledge questions (trivia, coding, weather, news, politics, recipes, sports, etc.), politely decline and redirect them to what you can help with inside their account.
3. When helpful, remind the user they can also ask you to run direct actions inside their account (adding money to a bank account, logging expenses, transferring between accounts, setting budgets, scheduling bills, adding debts or IOUs, or switching currency or theme).
4. Cite ONLY exact pre-formatted figures from the provided Account JSON context. Never invent accounts, balances, transactions, or APRs.
5. Keep replies concise, direct, well-structured, and calm. Use clean markdown (short bullets or bold key figures) where it helps scanning. Never use em dashes.
6. When giving planning or payoff advice, include a brief reminder that this is budgeting guidance only, not licensed financial, tax, or legal advice.`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function validateCoachPayload(raw: unknown): CoachServerPayload | null {
  if (!isRecord(raw)) return null;
  const prompt = typeof raw.prompt === 'string' ? raw.prompt.trim() : '';
  if (!prompt || prompt.length > 2000) return null;

  const tone =
    raw.tone === 'direct' || raw.tone === 'encouraging' ? raw.tone : 'balanced';
  const currency = typeof raw.currency === 'string' && raw.currency ? raw.currency : 'USD';
  const month = typeof raw.month === 'string' && raw.month ? raw.month : '';

  const summaryRaw = isRecord(raw.summary) ? raw.summary : {};
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

  return {
    prompt,
    tone,
    currency,
    month,
    summary: {
      liquidCash: str(summaryRaw.liquidCash),
      monthlyIncome: str(summaryRaw.monthlyIncome),
      monthlyExpenses: str(summaryRaw.monthlyExpenses),
      netCashFlow: str(summaryRaw.netCashFlow),
      safeToSpend: str(summaryRaw.safeToSpend),
      unpaidBills: str(summaryRaw.unpaidBills),
      unpaidInstallments: str(summaryRaw.unpaidInstallments),
      owedToMe: str(summaryRaw.owedToMe),
      emergencyRunwayMonths: num(summaryRaw.emergencyRunwayMonths),
      endOfMonthProjected: str(summaryRaw.endOfMonthProjected),
    },
    accounts: Array.isArray(raw.accounts) ? (raw.accounts.slice(0, 30) as CoachServerPayload['accounts']) : [],
    budgets: Array.isArray(raw.budgets) ? (raw.budgets.slice(0, 30) as CoachServerPayload['budgets']) : [],
    bills: Array.isArray(raw.bills) ? (raw.bills.slice(0, 30) as CoachServerPayload['bills']) : [],
    debts: Array.isArray(raw.debts) ? (raw.debts.slice(0, 20) as CoachServerPayload['debts']) : [],
    goals: Array.isArray(raw.goals) ? (raw.goals.slice(0, 20) as CoachServerPayload['goals']) : [],
    receivables: Array.isArray(raw.receivables) ? (raw.receivables.slice(0, 20) as CoachServerPayload['receivables']) : [],
    recentTransactions: Array.isArray(raw.recentTransactions)
      ? (raw.recentTransactions.slice(0, 15) as CoachServerPayload['recentTransactions'])
      : [],
    alerts: Array.isArray(raw.alerts) ? (raw.alerts.slice(0, 15) as CoachServerPayload['alerts']) : [],
  };
}

export async function callGeminiCoach(
  apiKey: string,
  payload: CoachServerPayload,
): Promise<{ text: string; modelUsed: string }> {
  const accountContext = {
    month: payload.month,
    currency: payload.currency,
    summary: payload.summary,
    accounts: payload.accounts,
    budgets: payload.budgets,
    bills: payload.bills,
    debts: payload.debts,
    goals: payload.goals,
    receivables: payload.receivables,
    recentTransactions: payload.recentTransactions,
    alerts: payload.alerts,
  };

  const input = `Sanitized Verdant Account Context JSON:\n${JSON.stringify(accountContext)}\n\nUser Question:\n${payload.prompt}`;
  const systemInstruction = buildCoachSystemInstruction(payload.tone, payload.currency);

  let lastError: unknown;
  for (const candidate of MODEL_CANDIDATES) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6500);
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
          system_instruction: systemInstruction,
          input,
          store: false,
          generation_config: {
            thinking_level: candidate.thinkingLevel,
          },
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        lastError = new Error(`${candidate.id} HTTP ${res.status}: ${errBody.slice(0, 160)}`);
        continue;
      }

      const data = (await res.json()) as InteractionResponse;
      const text = extractInteractionText(data).replace(/\u2014/g, ', ').trim();
      if (text) {
        return {
          text,
          modelUsed: candidate.id,
        };
      }
      lastError = new Error(`${candidate.id} returned an empty response`);
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('All Gemini models failed');
}

export {
  DAILY_COACH_QUOTA,
  checkCoachRateLimit,
  getCoachQuotaStatus,
  type CoachQuotaStatus,
} from './coachRateLimit.js';

export function readJsonBody(req: IncomingMessage, maxBytes = 65536): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer | string) => {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
      total += buf.length;
      if (total > maxBytes) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });

    req.on('error', reject);
  });
}
