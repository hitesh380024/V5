# Deploying PaisaTrack (self-hosting)

PaisaTrack is now a **100% frontend app — no server, no database, no email
verification.** Everything is stored:

1. **On the device** (localStorage) — works fully offline.
2. **In your own jsonstorage.net item** — a free cloud backup shared by everyone
   who uses the app, synced automatically whenever you're online.

This means hosting is *trivial*: you only need to serve a few static files.
Any static host works — Netlify, Vercel, Cloudflare Pages, GitHub Pages, even
the Freebuff-published link itself.

---

## 1. What you need (all free)

| Tool | Why | Where |
|---|---|---|
| Node.js (v20+) | To build the app once | nodejs.org |
| A jsonstorage.net API key | The cloud backup (the admin enters it once) | jsonstorage.net (free tier) |
| Netlify / Vercel / Cloudflare | Serves the app pages | free tiers |

**No Convex, no database, no `.env` variables.** There is nothing to configure
at build time — you can't misconfigure it.

## 2. Build the app

```bash
npm install
npm run build
```

This creates a `dist/` folder — the entire app, ready to upload.

## 3. Upload `dist/` to any static host

> Doing this from a phone? Connect your code to a **GitHub** repo, then import
> that repo in **Cloudflare Pages** or **Vercel** — both free and phone-friendly.
> Framework: **Vite** · Build command: `npm run build` · Output: `dist`.

- **Netlify** — netlify.com → Add new site → **Deploy manually** → drag `dist/`.
  SPA routes work because `public/_redirects` (`/* /index.html 200`) is included.
- **Cloudflare Pages** — dash.cloudflare.com → Workers & Pages → Connect to Git
  → build command `npm run build`, output `dist`. SPA routing handled for you.
- **Vercel** — vercel.com → New Project → import repo. Vite auto-detected.
- **GitHub Pages** — copy `index.html` to `public/404.html` first (SPA fallback
  trick), then publish `dist/` to `gh-pages`.

## 4. First run

1. Open your link → **Get Started**.
2. On the first device ever: create the **admin account** (username + password).
3. In the **Admin panel → Cloud backup (jsonstorage.net)**, paste your
   **API key** (an **Item path** is optional; leave empty to auto-create one).
   This is done **once** — the same item backs up everyone's data everywhere.
4. In the **Admin panel**, create usernames & passwords for everyone else.
5. On each new device: log in → data syncs automatically. No key needed.

> **Security note (important):** because the app has no server, the
> jsonstorage.net API key lives in the browser (entered by the admin). Anyone
> using the app could technically read the shared item's contents. For a
> personal/family expense tracker this is fine — for public multi-tenant apps
> you'd need a backend instead.

## 5. Day-to-day behaviour

- **Offline:** everything still works — entries are saved on the device and
  pushed to the cloud the moment you're back online.
- **Auto-backup:** after every entry, a small green "✓ Backed up" tick appears
  (no popups). The admin can also tap **Back up now** or use **Backup file
  (JSON)** to export/import a full `.json` copy anytime.
- **Conflicts:** if two devices edit at the same time, the newest full copy
  wins. Avoid heavy simultaneous editing.
- **Logins:** sessions are per-device. The admin resets forgotten passwords.

## Troubleshooting

| Problem | Fix |
|---|---|
| "can't connect" / login fails | The device hasn't been given the cloud item ID + API key yet — the admin connects it in the Admin panel. |
| New user can't log in | Their account must be created by the admin first. |
| Data missing on another device | Make sure the admin set up the cloud backup, then tap **Back up now** on either device. |
| Old version showing | Hard-refresh, or clear the site's service worker. |
