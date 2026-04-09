# BuildSwift

Lean MVP: Next.js (App Router) + Supabase (Auth, Postgres, Storage) + Stripe + OpenAI. No separate backend service—API routes and server actions handle webhooks and AI.

## Setup

1. Copy [`.env.example`](.env.example) to `.env.local` and fill values.
2. In Supabase, run the SQL in [`supabase/migrations/00001_initial.sql`](supabase/migrations/00001_initial.sql) (SQL editor or CLI).
3. Point Stripe webhook `POST` to `https://<your-domain>/api/webhooks/stripe` and set `STRIPE_WEBHOOK_SECRET`.

## Commands

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Set `NEXT_PUBLIC_APP_URL` so review links and Stripe redirects resolve correctly.
