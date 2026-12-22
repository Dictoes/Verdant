# Verdant — Personal Finance & AI Coach

Verdant is a personal-finance web application built with React, TypeScript, and Vite. Its default Local Sandbox Mode stores data in browser `localStorage`; cloud mode uses Neon Postgres, Better Auth, Vercel Functions, and Resend.

## Features

- Mirrored bank and wallet account balances, transactions, bills, budgets, goals, installments, receivables, and debts.
- CSV importing, duplicate detection, cashflow forecasts, and deterministic financial calculations using integer cents.
- Optional Gmail read-only sync to detect receipts and payment alerts. Email matches are candidates for Verdant's ledger only; Verdant never initiates bank transfers or charges.
- AI financial coaching through a server-side Gemini endpoint, with a deterministic local fallback.
- Responsive light and dark themes with multi-currency formatting.

## Local Sandbox

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`). Without cloud configuration, the app remains in Local Sandbox Mode.

## Neon Cloud Setup

1. Create a Neon Postgres project and copy its pooled `DATABASE_URL`.
2. Copy `.env.example` to `.env.local`; fill in `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, and `APP_ORIGIN`. Do not put secrets in `VITE_` variables or commit `.env.local`.
3. In the Neon SQL Editor, run [`neon/migrations/0001_initial.sql`](./neon/migrations/0001_initial.sql).
4. Email verification is disabled. Resend is optional and is only needed for password-reset emails.
5. Set `VITE_NEON_AUTH_ENABLED=true`, then start Vite again. The local Vite middleware serves the `/api` endpoints during development.
6. For Vercel, add the same server environment variables in the project settings. Set `BETTER_AUTH_URL` and `APP_ORIGIN` to the deployed origin, then deploy the project.

## Optional Gmail Read-Only Sync

Configure these server environment variables: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GMAIL_OAUTH_REDIRECT_URL`, and a unique `GMAIL_TOKEN_ENCRYPTION_KEY`. In Google Cloud, enable the Gmail API, configure the OAuth consent screen, and add this exact authorized redirect URI:

```text
https://YOUR_DEPLOYED_HOST/api/gmail/callback
```

For local development, use `http://localhost:5173/api/gmail/callback` and configure the local values in `.env.local`. Google access is read-only. Refresh tokens are encrypted server-side; raw email bodies are not retained.

On Vercel, configure a strong `CRON_SECRET` to enable the daily scheduled sync in `vercel.json`. The app also checks for new email while an authenticated user has Verdant open.

## Existing Data and Account Caveats

- The first Neon sign-in imports one matching browser-local finance snapshot by email. The original local snapshot is kept in the browser as a backup.
- Data that exists only in a remote Supabase project is not automatically transferred. Export it separately before closing or changing that project.
- Existing Supabase passwords cannot be carried over; users create a new Better Auth password.
- Better Auth and Gmail endpoints require configured server-side secrets and a reachable Neon database; these live integrations cannot be validated with placeholder values.

## Scripts

- `npm run dev` — Start the Vite development server.
- `npm run build` — Typecheck and create the production bundle.
- `npm run typecheck` — Run TypeScript project checks.
- `npm test -- --run` — Run Vitest.
- `npm run lint` — Run Oxlint.
