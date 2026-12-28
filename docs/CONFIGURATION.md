# Configuration Reference

SellerHub requires **no `.env` files or client-side build environment variables** to run locally as a frontend SPA. Configuration is split across build tooling, optional Cloudflare Pages KV bindings, HTTP headers, and browser storage.

---

## 1. Local & Build Configuration

| File | Setting | Purpose |
| :--- | :--- | :--- |
| [`vite.config.ts`](../vite.config.ts) | `server.port: 5188`, `server.host: true` | Exposes Vite dev server on port `5188` across localhost and LAN |
| [`vite.config.ts`](../vite.config.ts) | `resolve.alias['@'] = './src'` | Path alias matching `tsconfig.json` |
| [`vite.config.ts`](../vite.config.ts) | `VitePWA(...)` | Web App Manifest (`lang: 'vi'`, `display: 'standalone'`), asset precache, and Google Fonts runtime cache |
| [`tsconfig.json`](../tsconfig.json) | `"strict": true`, `"noEmit": true` | TypeScript compilation target (`ES2022`) checked via `npm run build` |
| [`package.json`](../package.json) | Scripts (`dev`, `build`, `preview`, `pages:dev`, `deploy`) | Standard build, preview, and Wrangler execution entry points |

---

## 2. Cloudflare Pages & KV Configuration (`wrangler.jsonc`)

The optional E2E Cloud Sync endpoint (`functions/api/sync.ts`) binds to a Cloudflare KV namespace declared in [`wrangler.jsonc`](../wrangler.jsonc):

```jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "sellerhub",
  "compatibility_date": "2026-12-17",
  "pages_build_output_dir": "./dist",
  "kv_namespaces": [
    {
      "binding": "SELLERHUB_SYNC_KV",
      "id": "<your-kv-namespace-id>"
    }
  ]
}
```

> [!IMPORTANT]
> **Self-hosting / Forking:** The `id` value in `wrangler.jsonc` belongs to the upstream Cloudflare KV namespace. When deploying your own Cloudflare Pages instance, create your own KV namespace (`npx wrangler kv namespace create SELLERHUB_SYNC_KV`) and replace `id` (and optionally `name`) with your own values.

If `SELLERHUB_SYNC_KV` is not bound, `/api/sync` responds with HTTP `503` (`kv_not_bound`).

---

## 3. GitHub Actions CI/CD Secrets (`.github/workflows/deploy.yml`)

Automated deployment on push to `main` or manual `workflow_dispatch` requires two GitHub Repository Secrets (**Settings → Secrets and variables → Actions**):

| Secret Name | Required | Description |
| :--- | :--- | :--- |
| `CLOUDFLARE_API_TOKEN` | Yes (for CI deploy) | Cloudflare API token with permissions for Cloudflare Pages edits/deployments |
| `CLOUDFLARE_ACCOUNT_ID` | Yes (for CI deploy) | Target Cloudflare account ID |

The workflow fails explicitly during the `Verify Cloudflare deployment secrets` step if either secret is missing.

---

## 4. HTTP Caching & Security Headers (`public/_headers`)

Cloudflare Pages applies [`public/_headers`](../public/_headers) automatically on deployment:

- **Revalidate immediately (`max-age=0, must-revalidate`)**: `/`, `/index.html`, `/sw.js`, `/manifest.webmanifest`, `/*.png`, `/*.svg` (ensures PWA updates and icon changes propagate without stale caches).
- **Immutable 1-year cache (`max-age=31536000, immutable`)**: `/assets/*` and `/workbox-*.js`.
- **Security headers on `/*`**:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: SAMEORIGIN`
  - `Referrer-Policy: strict-origin-when-cross-origin`

---

## 5. Browser Client Storage

SellerHub persists state in two browser storage mechanisms:

| Storage | Identifier | Contents |
| :--- | :--- | :--- |
| **IndexedDB** | `SellerHubLocalDB` | `categories`, `items`, `transactions`, `settings` (`id: 'main'`), `mails`, `serviceOrders` |
| **`localStorage`** | `sellerhub.cloudSync.v1` | Cloud Sync config (`syncKey`, `autoSync`, `lastSyncedRevision`, `lastSyncedAt`, `lastRemoteDevice`, `dirty`) |
| **Service Worker Caches** | Workbox precache + Google Fonts runtime caches | Static bundle assets and Google Fonts files (`google-fonts-stylesheets`, `google-fonts-webfonts`) |
