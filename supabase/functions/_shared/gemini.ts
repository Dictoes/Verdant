import type { SnapshotContext } from './financeEngine.ts';

const GEMINI_MODEL = 'gemini-2.5-flash';

export async function callGeminiGrounded(params: {
  systemPrompt: string;
  userPrompt: string;
  snapshot: SnapshotContext;
}): Promise<{ text: string; modelUsed: string } | null> {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    return null;
  }

  // Strip any personal identifiers; only pass verified financial aggregates
  const sanitizedSnapshot = {
    month: params.snapshot.month,
    dayOfMonth: params.snapshot.dayOfMonth,
    daysInMonth: params.snapshot.daysInMonth,
    currency: params.snapshot.currency,
    liquidCashCents: params.snapshot.liquidCashCents,
    incomeCents: params.snapshot.incomeCents,
    expenseCents: params.snapshot.expenseCents,
    netCashFlowCents: params.snapshot.netCashFlowCents,
    unpaidBillsCents: params.snapshot.unpaidBillsCents,
    unpaidInstallmentsCents: params.snapshot.unpaidInstallmentsCents,
    owedToMeCents: params.snapshot.owedToMeCents,
    totalBudgetCents: params.snapshot.totalBudgetCents,
    safeToSpendCents: params.snapshot.safeToSpendCents,
    emergencyCurrentCents: params.snapshot.emergencyCurrentCents,
    emergencyRunwayMonths: Number(params.snapshot.emergencyRunwayMonths.toFixed(2)),
    endOfMonthProjectedCents: params.snapshot.endOfMonthProjectedCents,
    alerts: params.snapshot.alerts,
    budgetStatus: params.snapshot.budgetStatus,
    topDebts: params.snapshot.topDebts,
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: `${params.systemPrompt}\n\nSTRICT RULES:\n1. Cite ONLY numbers derivable from the verified JSON FinancialSnapshot provided below.\n2. Never invent transactions, balances, or APRs.\n3. Remind subtly that this is educational budgeting guidance, not licensed investment, tax, or legal advice.\n4. All amounts ending in _cents are integer cents in USD base (divide by 100 for USD).`,
            },
          ],
        },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Verified FinancialSnapshot JSON:\n${JSON.stringify(sanitizedSnapshot)}\n\nUser Question:\n${params.userPrompt}`,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 650,
        },
      }),
    });

    if (!res.ok) {
      return null;
    }
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text || typeof text !== 'string') {
      return null;
    }
    return { text: text.trim(), modelUsed: `${GEMINI_MODEL} · Grounded` };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
