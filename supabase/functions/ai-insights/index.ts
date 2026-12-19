import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { buildAnonymizedSnapshot } from '../_shared/financeEngine.ts';
import { callGeminiGrounded } from '../_shared/gemini.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const userId = userData.user.id;
    const body = await req.json();
    const action = String(body.action ?? 'refresh_insights');
    const now = new Date();
    const month = body.month ? String(body.month) : now.toISOString().slice(0, 7);
    const dayOfMonth = Number(body.dayOfMonth ?? now.getUTCDate());
    const daysInMonth = new Date(now.getUTCFullYear(), now.getUTCMonth() + 1, 0).getUTCDate();

    const [profileRes, accRes, txRes, budRes, billRes, instRes, recRes, goalRes, debtRes] =
      await Promise.all([
        supabase.from('profiles').select('currency, monthly_income_cents').eq('id', userId).single(),
        supabase.from('accounts').select('id, institution_name, account_type, last4, balance_cents'),
        supabase.from('transactions').select('category_id, category_name, type, amount_cents, occurred_on').limit(200),
        supabase.from('budgets').select('category_id, category_name, bucket, month, limit_cents').eq('month', month),
        supabase.from('bills').select('id, name, amount_cents, due_day, account_id, remind_days_before, is_active, last_paid_month'),
        supabase.from('installments').select('monthly_cents, paid_months, total_months, last_paid_month'),
        supabase.from('receivables').select('amount_cents, collected'),
        supabase.from('savings_goals').select('goal_type, current_cents, monthly_contribution_cents'),
        supabase.from('debts').select('name, balance_cents, apr_bps, min_payment_cents'),
      ]);

    const snapshot = buildAnonymizedSnapshot({
      month,
      dayOfMonth,
      daysInMonth,
      currency: profileRes.data?.currency ?? 'USD',
      monthlyIncomeFallbackCents: Number(profileRes.data?.monthly_income_cents ?? 0),
      accounts: accRes.data ?? [],
      transactions: txRes.data ?? [],
      budgets: budRes.data ?? [],
      bills: billRes.data ?? [],
      installments: instRes.data ?? [],
      receivables: recRes.data ?? [],
      goals: goalRes.data ?? [],
      debts: debtRes.data ?? [],
    });

    if (action === 'generate_plan') {
      const planType = String(body.planType ?? 'budget_builder');
      const proposedBudgets = snapshot.budgetStatus.map((b) => ({
        categoryId: b.categoryId,
        categoryName: b.categoryName,
        limitCents:
          b.status === 'over' || b.status === 'pacing_high'
            ? Math.max(5000, Math.round((b.limitCents * 0.88) / 500) * 500)
            : b.limitCents,
      }));

      const geminiNote = await callGeminiGrounded({
        systemPrompt: 'Summarize a concise 1-sentence rationale for this financial action plan using verified snapshot data.',
        userPrompt: `Create a 1-sentence subtitle for a ${planType} action plan.`,
        snapshot,
      });

      const title =
        planType === 'budget_builder'
          ? 'Monthly Cashflow Discipline Plan'
          : planType === 'emergency_fund'
            ? '6-Month Safety Cushion Roadmap'
            : 'Avalanche Debt Elimination Plan';

      const subtitle =
        geminiNote?.text ??
        `Tailored ${planType.replace('_', ' ')} grounded in your live account balances and monthly spending.`;

      const steps =
        planType === 'budget_builder'
          ? [
              { id: 's1', text: 'Apply proposed budget ceilings to high-pace categories', done: false },
              { id: 's2', text: 'Cover upcoming bill deadlines before due dates', done: snapshot.alerts.length === 0 },
              { id: 's3', text: 'Automate monthly savings transfer on payday', done: snapshot.emergencyRunwayMonths >= 3 },
            ]
          : [
              { id: 's1', text: 'Review essential monthly baseline', done: true },
              { id: 's2', text: 'Allocate monthly surplus toward target milestone', done: false },
            ];

      const { data: savedPlan } = await supabase
        .from('ai_action_plans')
        .insert({
          user_id: userId,
          plan_type: planType,
          title,
          subtitle,
          plan_payload: { proposedBudgets },
          steps_json: steps,
          status: 'active',
        })
        .select('*')
        .single();

      return new Response(JSON.stringify({ plan: savedPlan, proposedBudgets, steps, title, subtitle }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // action === 'refresh_insights'
    const rows: Array<Record<string, unknown>> = [];
    for (const alert of snapshot.alerts.slice(0, 2)) {
      rows.push({
        user_id: userId,
        insight_type: alert.alertType === 'funding_gap' ? 'coverage' : 'overspend',
        severity: alert.severity,
        title: alert.title,
        summary: `Upcoming obligation impact of ${(alert.amountCents / 100).toFixed(2)} USD base.`,
        impact_cents: alert.amountCents,
        metrics_json: alert,
        status: 'active',
        fingerprint: alert.id,
      });
    }

    for (const cat of snapshot.budgetStatus.filter((b) => b.status !== 'healthy').slice(0, 2)) {
      rows.push({
        user_id: userId,
        insight_type: 'overspend',
        severity: 'warning',
        title: `${cat.categoryName} pacing ${Math.round(cat.pct * 100)}% of budget`,
        summary: `Projected month-end spend is ${(cat.projectedCents / 100).toFixed(2)} USD base vs. ${(cat.limitCents / 100).toFixed(2)} limit.`,
        impact_cents: Math.max(0, cat.projectedCents - cat.limitCents),
        metrics_json: cat,
        status: 'active',
        fingerprint: `pace:${cat.categoryId}:${snapshot.month}`,
      });
    }

    if (rows.length > 0) {
      await supabase.from('ai_insights').upsert(rows, { onConflict: 'user_id,fingerprint' });
    }

    const { data: persisted } = await supabase
      .from('ai_insights')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    return new Response(JSON.stringify({ insights: persisted ?? [] }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
