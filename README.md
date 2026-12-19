# Verdant — Personal Finance & AI Coach

Verdant is a full-stack personal finance web application built with **React 19**, **TypeScript**, **Vite**, **Vanilla CSS**, and a **Supabase + Google Gemini** backend. It runs immediately out of the box in **Local Sandbox Mode** (browser `localStorage` + deterministic financial math) and upgrades seamlessly to authenticated cloud sync when Supabase credentials are configured.

## Key Features
- **Mirrored Bank & Wallet Accounts**: Track balances across **BPI**, **BDO**, **GCash**, **Maya**, **UnionBank**, **Metrobank**, **Chase**, and **Cash** with inline SVG bank logos — zero real bank passwords required.
- **Automated Monthly Bill Deadline Alerts**: Tracks overdue bills, upcoming due dates, and per-account funding gaps before bills hit.
- **Unified Cashflow Forecast & Quick Log**: Natural-language command bar (`"Starbucks 6.50"`, `"Paid Fiber Internet 79"`, `"Transfer 150 to GCash"`, `"Lent Alex 45"`) with instant Coach Impact feedback.
- **Smart CSV Statement Sync**: 3-step RFC-4180 CSV importer with auto-categorization and duplicate hash protection.
- **Budgets, Savings Goals, 0% Installments & Debt Payoff Simulator**: 50/30/20 allocation tracking, Day-of-Month burn-rate pace markers, lending receivables, and Avalanche vs. Snowball debt payoff modeling.
- **Grounded AI Financial Coach**: Affordability checks, proactive insights, and action plans backed by verifiable integer-cent audit trails.
- **Clean Daylight & Dark Slate UI**: Light-first SaaS dashboard with a persisted Dark Slate theme toggle and multi-currency formatting (`USD`, `PHP`, `EUR`, `GBP`, `CAD`, `AUD`, `JPY`, `SGD`).

## Quick Start (Local)

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

## Available Scripts

- `npm run dev` — Start Vite development server
- `npm run build` — Typecheck (`tsc -b`) and build production bundle
- `npm run typecheck` — Run TypeScript project checks
- `npm test -- --run` — Run Vitest unit tests
- `npm run lint` — Run Oxlint checks

## Optional: Live Supabase & Gemini Setup

See [`supabase/README.md`](./supabase/README.md) and [`.env.example`](./.env.example) to connect a live Supabase project (`0001_initial_schema.sql` with Row-Level Security) and deploy the `ai-coach` and `ai-insights` Gemini Edge Functions.
