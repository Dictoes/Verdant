# Verdant Supabase Backend Setup & Deployment Guide

Verdant runs out of the box in **Local Sandbox Mode** when Supabase environment variables are not configured. When you are ready to connect your live **Supabase** project and **Google Gemini API** key, follow these steps:

## 1. Prerequisites
- [Supabase CLI](https://supabase.com/docs/guides/cli) installed (`npm i -g supabase`)
- A Supabase project created at [supabase.com](https://supabase.com)
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/)

## 2. Link Your Project & Push the Database Schema
```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```
This applies `supabase/migrations/0001_initial_schema.sql`, creating all 15 tables with integer-cent constraints, `handle_new_user()` profile auto-provisioning, default categories, and strict Row Level Security (`auth.uid() = user_id`).

## 3. Configure Server-Side Gemini Secret & Deploy Edge Functions
Never put `GEMINI_API_KEY` in `.env` or frontend code. Set it strictly inside Supabase Edge Function secrets:

```bash
supabase secrets set GEMINI_API_KEY=your_google_gemini_api_key
supabase functions deploy ai-coach
supabase functions deploy ai-insights
```

## 4. Connect the React Frontend
Copy `.env.example` to `.env` in `/home/antigravity/verdant-finance` and fill in your Supabase project URL and anon key:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Restart `npm run dev` — Verdant will automatically switch from Local Sandbox Mode to Live Supabase Auth, RLS Postgres persistence, and Gemini Edge Functions.
