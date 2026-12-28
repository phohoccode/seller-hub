# Deployment Guide

SellerHub builds to static assets (`dist/`) paired with a single Cloudflare Pages Function (`functions/api/sync.ts`). You can host the static frontend anywhere, or deploy the full application (including Cloud Sync) on **Cloudflare Pages**.

---

## Option A: Full-Stack Local Preview (Frontend + `/api/sync`)

Use Wrangler Pages local mode to test both the React PWA and `/api/sync` together:

```bash
# 1. Authenticate Wrangler (if testing against remote KV) or use local Wrangler KV persistence
npx wrangler login

# 2. Build production dist/ and start Wrangler Pages dev server
npm run pages:dev
```

`npm run pages:dev` runs `npm run build && wrangler pages dev dist`.

---

## Option B: Manual Deploy to Cloudflare Pages

### 1. Create Your KV Namespace
Create a Cloudflare KV namespace for encrypted sync vaults:

```bash
npx wrangler kv namespace create SELLERHUB_SYNC_KV
```

Update [`wrangler.jsonc`](../wrangler.jsonc) with the generated namespace `id` and your Cloudflare Pages project `name` if deploying under your own account.

### 2. Deploy via Wrangler

```bash
npm run deploy
```

`npm run deploy` runs `npm run build && wrangler pages deploy` using [`wrangler.jsonc`](../wrangler.jsonc). Make sure the `SELLERHUB_SYNC_KV` binding is also attached in the Cloudflare Pages project settings (**Settings → Bindings**) for both Production and Preview environments if needed.

---

## Option C: Automated GitHub Actions Deployment

[`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) automatically builds and deploys whenever commits are pushed to `main` (or when triggered manually via `workflow_dispatch`).

### Setup Checklist
1. Ensure a Cloudflare Pages project matching `--project-name=sellerhub` (or your customized name) exists in your Cloudflare account with the `SELLERHUB_SYNC_KV` KV binding configured.
2. Add the following repository secrets in GitHub (**Settings → Secrets and variables → Actions**):
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
3. Push to `main` or run **Actions → Build & Deploy Cloudflare Pages → Run workflow**.

> [!NOTE]
> The workflow uses Node.js `22`, installs exact dependencies with `npm ci`, builds via `npm run build`, verifies secrets, and executes `wrangler-action@v3` with `pages deploy dist --project-name=sellerhub --branch=main`.

---

## Option D: Static-Only Hosting (Without Cloud Sync)

Because SellerHub is a client-first IndexedDB PWA, running `npm run build` outputs a standalone static site in `dist/` that works on any static host (Vercel, Netlify, GitHub Pages, Nginx, Caddy).

- Inventory, Mail Vault, 2FA TOTP, Orders, Finance Cashbook, JSON Backup/Restore, and CSV exports all work offline without a backend.
- The **Cloud Sync** feature in **Cài đặt** will report an error if `/api/sync` is unavailable because static hosts do not execute `functions/api/sync.ts`.
