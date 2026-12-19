import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { buildAnonymizedSnapshot, deterministicCoachReply } from '../_shared/financeEngine.ts';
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
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const userId = userData.user.id;
    const body = await req.json();
    const message = String(body.message ?? '').trim();
    const conversationId = body.conversationId ? String(body.conversationId) : null;
    if (!message) {
      return new Response(JSON.stringify({ error: 'Message is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const now = new Date();
    const month = body.month ? String(body.month) : now.toISOString().slice(0, 7);
    const dayOfMonth = Number(body.dayOfMonth ?? now.getUTCDate());
    const daysInMonth = new Date(now.getUTCFullYear(), now.getUTCMonth() + 1, 0).getUTCDate();

    const [profileRes, accRes, txRes, budRes, billRes, instRes, recRes, goalRes, debtRes] =
      await Promise.all([
        supabase.from('profiles').select('currency, monthly_income_cents, coach_tone').eq('id', userId).single(),
        supabase.from('accounts').select('id, institution_name, account_type, last4, balance_cents'),
        supabase.from('transactions').select('category_id, category_name, type, amount_cents, occurred_on').order('occurred_on', { ascending: false }).limit(200),
        supabase.from('budgets').select('category_id, category_name, bucket, month, limit_cents').eq('month', month),
        supabase.from('bills').select('id, name, amount_cents, due_day, account_id, remind_days_before, is_active, last_paid_month'),
        supabase.from('installments').select('monthly_cents, paid_months, total_months, last_paid_month'),
        supabase.from('receivables').select('amount_cents, collected'),
        supabase.from('savings_goals').select('goal_type, current_cents, monthly_contribution_cents'),
        supabase.from('debts').select('name, balance_cents, apr_bps, min_payment_cents'),
      ]);

    const currency = profileRes.data?.currency ?? 'USD';
    const coachTone = profileRes.data?.coach_tone ?? 'balanced';
    const snapshot = buildAnonymizedSnapshot({
      month,
      dayOfMonth,
      daysInMonth,
      currency,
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

    const fallback = deterministicCoachReply(message, snapshot);
    const geminiResult = await callGeminiGrounded({
      systemPrompt: `You are Verdant AI Coach, a calm and precise personal finance coach. Tone: ${coachTone}. Keep answers concise and actionable.`,
      userPrompt: message,
      snapshot,
    });

    const replyContent = geminiResult?.text ?? fallback.content;
    const modelUsed = geminiResult?.modelUsed ?? 'Deterministic Finance Engine (Fallback)';

    // Persist conversation & messages when a conversationId exists or create one
    let activeConvId = conversationId;
    if (!activeConvId) {
      const { data: conv } = await supabase
        .from('ai_conversations')
        .insert({ user_id: userId, title: message.slice(0, 60) })
        .select('id')
        .single();
      activeConvId = conv?.id ?? null;
    }

    if (activeConvId) {
      await supabase.from('ai_messages').insert([
        {
          conversation_id: activeConvId,
          user_id: userId,
          role: 'user',
          content: message,
          citations_json: [],
          model_used: 'user',
        },
        {
          conversation_id: activeConvId,
          user_id: userId,
          role: 'assistant',
          content: replyContent,
          citations_json: fallback.citations,
          model_used: modelUsed,
        },
      ]);
    }

    return new Response(
      JSON.stringify({
        conversationId: activeConvId,
        reply: replyContent,
        citations: fallback.citations,
        modelUsed,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
