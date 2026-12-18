# Sankalp — JEE Competitive Focus Platform

> **"Compete with consistency. Improve with every session."**

Sankalp is a full-stack competitive study and focus platform designed specifically for **JEE Main** and **JEE Advanced** aspirants across India. Built with Next.js App Router, TypeScript, Tailwind CSS (Claymorphism design system), Supabase PostgreSQL, Supabase Auth, Supabase Realtime, Recharts, and Framer Motion.

---

## Key Features

- **Username & Password Authentication Only**: Clean account creation (`username`, `password`, `confirmPassword`) and login without any third-party OAuth providers. Internally maps usernames to non-predictable opaque identifiers via a service-role-only `auth_identities` table while keeping all password verification inside Supabase Auth. Includes rate limiting, account lockout, and one-time recovery key generation & rotation (`/recover`).
- **Server-Verified Focus Arena (`/focus`)**: Supports Stopwatch, Pomodoro (`25/5`), Deep Focus (`50/10`), Extended (`90/15`), and Custom timers mapped to Physics, Chemistry (Physical, Organic, Inorganic), and Mathematics chapters. Active sessions persist in PostgreSQL, recover automatically on refresh, calculate elapsed time from server timestamps, enforce single open sessions, and validate durations server-side.
- **Hybrid Competitive Leaderboard (`/leaderboard`)**: Configurable hybrid scoring (`40%` validated focus activity, `30%` daily goal consistency, `20%` challenge completion, `10%` PCM subject balance) across Global, India, State, JEE Main, JEE Advanced, Weekly, Monthly, and Friends views—with full opt-out privacy controls.
- **Automated Challenges & XP Engine (`/challenges`)**: Daily and weekly challenges update automatically upon session completion with idempotent XP ledger transactions (`xp_transactions`) and achievement unlocks.
- **Study Rooms (`/rooms`, `/rooms/[id]`)**: Public and invite-only private study rooms with live Supabase Realtime focus indicators, invite codes, owner moderation, and reporting.
- **Study Analytics (`/analytics`)**: Real PostgreSQL-backed Recharts visualizations for daily, weekly, monthly, subject, and chapter distributions across `7d`, `30d`, `90d`, and `All time` filters.
- **Premium Claymorphism UI**: Tactile dual-shadow clay surfaces with persisted **Dark** and **Light** themes.

---

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Framer Motion, Recharts
- **Backend**: Next.js Route Handlers & Server Components, Supabase PostgreSQL, Supabase Auth, Supabase Realtime, Zod validation
- **Testing**: Vitest

---

## Project Structure

```text
src/
  app/
    page.tsx                  # Landing page
    login/                    # Username/password login
    signup/                   # Account creation + recovery key
    recover/                  # Recovery key password reset
    onboarding/               # Post-signup JEE setup
    dashboard/                # Main student overview
    focus/                    # Server-synced focus timer
    leaderboard/              # Global, regional, exam & friends rankings
    challenges/               # Daily & weekly automated challenges
    rooms/                    # Public & private study rooms + [id] detail
    analytics/                # Recharts study analytics
    profile/                  # Personal profile & /profile/[username]
    settings/                 # Profile, privacy, recovery key & deletion
    api/                      # Validated server route handlers
  components/                 # Modular UI, layout, and feature components
  lib/
    auth/                     # Server auth context, opaque identity, recovery keys
    sessions/                 # Server-timestamp timer & completion pipeline
    xp/                       # Idempotent XP ledger, levels & achievements
    challenges/               # Automated challenge evaluation
    ranking/                  # Hybrid score engine & filtered queries
    analytics/                # Database aggregations
    rooms/                    # Room membership & invite helpers
    security/                 # Sliding-window & DB-backed rate limiter
    supabase/                 # Browser, SSR server & service-role clients
    validation/               # Zod schemas
supabase/
  migrations/
    0001_initial_schema.sql   # All 20 tables, constraints & indexes
    0002_rls_and_policies.sql # Row Level Security, RPC rate limiter & Realtime
  seed.sql                    # JEE Physics, Chemistry & Math syllabus, challenges, achievements
tests/                        # Vitest unit & security verification tests
```

---

## Local Setup Instructions

### 1. Install dependencies

```bash
npm install --legacy-peer-deps
```

### 2. Configure Supabase

1. Create a new project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase Dashboard and execute the SQL files in order:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_and_policies.sql`
   - `supabase/seed.sql`
   *(Alternatively, using the Supabase CLI: `supabase db push` and run `seed.sql`.)*
3. In **Authentication → Providers → Email**, keep **Email** enabled (Sankalp uses internal opaque identifiers with Supabase Auth; users only ever see Username & Password). Disable any external OAuth providers you don't want.

### 3. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your Supabase credentials:

```bash
cp .env.example .env.local
```

Required variables:

- `NEXT_PUBLIC_SUPABASE_URL`: Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Your Supabase anon/public key
- `SUPABASE_SERVICE_ROLE_KEY`: Your Supabase service role key (server-only, never exposed to clients)
- `AUTH_SECRET_PEPPER`: A random 32+ character secret string (e.g. `openssl rand -hex 32`)
- `NEXT_PUBLIC_APP_URL`: `http://localhost:3000` (or your production Vercel domain)

### 4. Run development server

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

---

## Verification & Testing

Run TypeScript checks, linting, tests, and production build:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

---

## Deploying to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the repository in [Vercel](https://vercel.com).
3. Add all environment variables from `.env.example` in **Project Settings → Environment Variables** (ensure `SUPABASE_SERVICE_ROLE_KEY` and `AUTH_SECRET_PEPPER` are set for Production & Preview).
4. Update `NEXT_PUBLIC_APP_URL` to your deployed `https://your-domain.vercel.app` URL.
5. Deploy. Vercel builds the Next.js App Router application automatically.
