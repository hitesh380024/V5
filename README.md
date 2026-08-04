# PaisaTrack — Indian Expense Tracker

A friendly, claymorphism-styled expense tracker for Indian households: monthly
totals on top, recurring bills & income, reports, an admin panel, and
jsonstorage.net cloud backup. No email verification, no server, no database to
manage.

## Tech stack

- Vite + React 19 + TypeScript
- React Router v7
- Tailwind CSS v4 + shadcn/ui
- Framer Motion (animations)
- Recharts (reports)
- **No backend.** Data lives on the device (localStorage) and syncs to your
  own jsonstorage.net item when online.

## How accounts work

- The **first user to sign up becomes the admin** — just a username + password,
  no email.
- Every other user is **created by the admin** from the Admin panel
  (username + password, no email needed).
- The admin can promote/demote admins, reset passwords, and delete users with
  all of their data.

## How data & backup work

- Everything is stored **on-device first** (localStorage) — the app works fully
  offline.
- The **admin** connects cloud backup once from the **Admin panel**: paste your
  jsonstorage.net **API key** (an Item path is optional — leave empty to
  auto-create one). All users share the same item, so data syncs across
  devices. Regular users never see or enter keys.
- After that, **every entry is backed up automatically** when online — a small
  green "✓ Backed up" tick appears, no popup notifications. When you come back
  online after being offline, the app syncs again.
- The **Admin panel** also has a **Backup file (JSON)** section: export the
  whole database (all users + entries) to a `.json` file, or restore from one.

> Note: because there's no server, the jsonstorage.net API key lives in the
> browser. This is fine for a personal/family tracker, but not for public
> multi-tenant apps.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

Creates a `dist/` folder — deploy it to any static host (Netlify, Vercel,
Cloudflare Pages, GitHub Pages). See `DEPLOYMENT.md` for step-by-step guides.

## Auth (frontend)

```ts
import { useAuth } from "@/hooks/use-auth";

const { isLoading, isAuthenticated, user, signIn, signOut } = useAuth();
```

Protected routes use `RequireAuth`, which sends signed-out users to
`/auth?returnTo=<current route>` and returns them after sign-in.

## Pages

- `/` — landing page
- `/auth` — login / first-run admin signup
- `/dashboard` — app shell: Overview, Transactions, Recurring, Reports,
  Settings, Admin (admin-only routes are guarded in-app)

## Project layout

- `src/pages` — routes
- `src/components` — shared + shadcn/ui components
- `src/lib/db.ts` — local storage, PBKDF2 password hashing, jsonstorage.net client
- `src/lib/store.tsx` — React context: auth, expense CRUD, admin actions, sync
- `src/lib/recurring.ts` — recurring math (occurrence dates, monthly cost)
