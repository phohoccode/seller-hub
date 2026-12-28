# Architecture Overview

**SellerHub** is a client-side Single-Page Application (SPA) and Progressive Web App (PWA) backed by browser IndexedDB, with an optional stateless-encrypting Cloud Sync endpoint running on Cloudflare Pages Functions + Cloudflare KV.

---

## High-Level System Architecture

```mermaid
flowchart TB
  subgraph Browser["Browser / Installed PWA"]
    UI["React 19 Views & Modals"]
    Store["useSellerStore (State & Domain Mutations)"]
    DB[("IndexedDB: SellerHubLocalDB (Dexie v3)")]
    TOTP["Offline TOTP & Password Utils"]
    Crypto["syncCrypto (PBKDF2 + AES-256-GCM)"]
    SyncCtrl["useCloudSync Controller"]
    SW["Workbox Service Worker"]

    UI --> Store
    UI --> TOTP
    Store <--> DB
    Store --> SyncCtrl
    SyncCtrl <--> Crypto
  end

  subgraph Edge["Optional Cloudflare Pages Backend"]
    Fn["Pages Function: /api/sync (functions/api/sync.ts)"]
    KV[("Cloudflare KV: SELLERHUB_SYNC_KV")]
    Fn <--> KV
  end

  SyncCtrl <-->|"HTTPS JSON (GET / PUT / DELETE)"| Fn
```

---

## Repository Structure

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/         # Bug report & feature request forms
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/deploy.yml    # GitHub Actions build & Cloudflare Pages deployment
├── docs/
│   ├── ARCHITECTURE.md         # System design, schema, cryptography, sync protocol
│   ├── CONFIGURATION.md        # Build, Wrangler, headers, and local storage keys
│   ├── DEPLOYMENT.md           # Cloudflare Pages deployment & local full-stack preview
│   ├── USER_GUIDE.md           # End-user workflows & PWA instructions
│   └── screenshots/            # Desktop & mobile UI captures
├── functions/
│   └── api/sync.ts             # Cloudflare Pages Function for E2E encrypted sync
├── public/                     # Static icons, PWA icons, and Cloudflare _headers
├── src/
│   ├── components/             # TopBar, BrandLogo, 6 tab views, modals/, ui/
│   ├── db/database.ts          # Dexie schema & demo seed data builder
│   ├── hooks/                  # useSellerStore, useCloudSync, useLiveTotp, usePwaInstall
│   ├── types/seller.ts         # Core TypeScript domain models & BackupPayload
│   ├── utils/                  # TOTP, password gen, bulk parser, account formats, crypto, CSV
│   ├── App.tsx                 # Top-level view router & modal state orchestration
│   ├── index.css               # Tailwind CSS v4 theme & privacy blur rules
│   └── main.tsx                # Zoom prevention, Service Worker registration, React mount
├── index.html                  # App shell, metadata, and Google Fonts links
├── package.json                # Dependencies & scripts
├── tsconfig.json               # Strict TypeScript config with @/ path alias
├── vite.config.ts              # Vite + Tailwind v4 + VitePWA Workbox configuration
└── wrangler.jsonc              # Cloudflare Pages project & KV binding configuration
```

---

## Client Data Layer (`src/db/database.ts`)

All operational records persist locally inside IndexedDB database **`SellerHubLocalDB`** managed by **Dexie**:

| Table | Schema Version | Indexed Fields | Purpose |
| :--- | :--- | :--- | :--- |
| `categories` | v1 | `id, kind, name` | Product categories, defaults, field schemas, and delivery message templates |
| `items` | v1 | `id, categoryId, kind, status, originExpiry, createdAt` | Inventory accounts, license keys, redeem links, and embedded `assignments` |
| `transactions` | v1 | `id, type, category, date, timestamp` | Income/expense ledger rows (`sale`, `stock_import`, `refund`, `ads`, `tool_fee`, `service`, `other`) |
| `settings` | v1 | `id` | App preferences (`theme`, `wallpaper`, `privacyMode`, `expiryWarningDays`, `shopName`, `lastBackupAt`, `isDemoSeeded`) |
| `mails` | v2 | `id, email, provider, status, linkedItemId, linkedCategoryId, createdAt` | Aged/raw email stock (`unused`, `upgraded`, `sold`, `faulty`) with two-way links to `items` |
| `serviceOrders` | v3 | `id, categoryId, status, paymentStatus, saleDate, createdAt` | On-demand Add-Slot customer orders with third-party supplier tracking |

### Domain Coupling (`src/hooks/useSellerStore.ts`)
- **Inventory ↔ Mail Vault sync**: Promoting an email into an inventory item sets `linkedItemId` and `linkedCategoryId`. Marking either side as `faulty` propagates the `faulty` status and reason to the linked record and blocks further sales until cleared.
- **Unpaid Verification Deferral**: Selling an item, mail, or Add-Slot order with `paymentStatus: 'unpaid'` records the assignment/order without writing an income `CashTransaction` until payment is explicitly confirmed.
- **Pagination (`src/components/ui/Pagination.tsx`)**: Inventory, Mail Vault, Orders, and Finance views paginate client-side (`20 / 50 / 100` rows per page, default `20`).

---

## Custom Account Formats & Bulk Parsing

- [`src/utils/accountFormats.ts`](../src/utils/accountFormats.ts) provides 8 format presets: `mail_2fa`, `username_pass`, `share_profile`, `token_cookie`, `link_redeem`, `key_license`, `service_add_slot`, and `custom`.
- Categories can customize field definitions (`text`, `secret`, `2fa`, `url`, `multiline`), primary display field (`isPrimary`), and bulk import delimiters (`auto`, `|`, `:`, `;`, `\t`, `,`).
- [`src/utils/bulkParser.ts`](../src/utils/bulkParser.ts) splits pasted batch lines against active field schemas, validates required fields, and flags existing-inventory and in-batch duplicates.

---

## Offline Cryptography & Security Primitives

### Offline TOTP (`src/utils/totp.ts`)
- Implements **RFC 6238 / RFC 4226** TOTP using pure-TypeScript **FIPS 180-4 SHA-1** and HMAC-SHA1 so 2FA generation works offline without external libraries or Web Crypto SHA-1 constraints.
- Parses raw Base32 secrets, `otpauth://totp/...` URIs (supporting custom `digits` 6–8 and `period` 10–120s), and delimited account lines (such as `email|password|2fa_secret|recovery`).

### Password Generator (`src/utils/password.ts`)
- `generateStrongPassword(18)` uses `crypto.getRandomValues` with rejection sampling and Fisher-Yates shuffling.
- Guarantees uppercase, lowercase, digits, and safe symbols (`@!#$%&*`), intentionally excluding delimiter characters (`|`, `:`, `;`, Tab, `,`) that would break bulk import parsing.

### Cloud Sync Cryptography (`src/utils/syncCrypto.ts`)
- **Sync Key**: Default keys follow `SH-XXXX-XXXX-XXXX-XXXX` (16 characters chosen from a 32-character alphabet via `crypto.getRandomValues`, ~80 bits of entropy); manual keys must be at least 8 characters.
- **Credential Derivation**:
  - `vaultId = SHA-256("sellerhub:sync:vault:v1:" + key)`
  - `authToken = SHA-256("sellerhub:sync:auth:v1:" + key)`
  - Encryption key derived per upload with **PBKDF2-HMAC-SHA256** (`120,000` iterations) and a fresh 16-byte random salt.
- **Payload Cipher**: JSON `BackupPayload` (v3) is encrypted client-side with **AES-256-GCM** using a fresh 12-byte random IV.

---

## Two-Way Cloud Sync Protocol

[`src/hooks/useCloudSync.ts`](../src/hooks/useCloudSync.ts) communicates with [`functions/api/sync.ts`](../functions/api/sync.ts) at `/api/sync`:

```mermaid
sequenceDiagram
  participant Client as Browser (useCloudSync)
  participant API as Pages Function (/api/sync)
  participant KV as Cloudflare KV (SELLERHUB_SYNC_KV)

  Note over Client: Local mutation debounced 2500ms<br/>or tab visibility / 60s poll
  Client->>API: GET /api/sync?meta=1 (X-Sync-Vault, X-Sync-Auth)
  API->>KV: get("vault:" + vaultId)
  KV-->>API: StoredVaultRecord or null
  API-->>Client: exists, revision, updatedAt, deviceLabel

  alt Remote revision > local revision & local clean
    Client->>API: GET /api/sync
    API-->>Client: Encrypted payload (ciphertext, iv, salt)
    Client->>Client: Decrypt AES-GCM & applyCloudSnapshot()
  else Local dirty & remote matches baseRevision
    Client->>Client: Encrypt BackupPayload (PBKDF2 + AES-GCM)
    Client->>API: PUT /api/sync (baseRevision, ciphertext, iv, salt)
    alt Server revision changed concurrently
      API-->>Client: 409 Conflict (serverRevision, serverDeviceLabel)
    else Revision matches
      API->>KV: put("vault:" + vaultId, nextRevision)
      API-->>Client: 200 OK (revision, updatedAt)
    end
  end
```

### API Surface (`functions/api/sync.ts`)
- `GET /api/sync?meta=1`: Lightweight metadata check (`exists`, `revision`, `updatedAt`, `deviceLabel`, `byteLength`).
- `GET /api/sync`: Returns encrypted vault record (`ciphertext`, `iv`, `salt`, `version`, `revision`, `updatedAt`, `deviceLabel`).
- `PUT /api/sync`: Validates 64-char hex headers, enforces a **10 MiB** payload limit, verifies `SHA-256(authToken)` in constant time (`constantTimeEqual`), checks `baseRevision` unless `force: true`, increments `revision`, and stores in KV.
- `DELETE /api/sync`: Authenticates vault headers and deletes the KV entry (`vault:<vaultId>`).

---

## PWA & Caching Strategy

- [`vite.config.ts`](../vite.config.ts) uses `vite-plugin-pwa` (`registerType: 'autoUpdate'`, `clientsClaim: true`, `skipWaiting: true`) to precache JS, CSS, HTML, icons, and manifests while excluding `/api/*` from navigation fallback (`navigateFallbackDenylist: [/^\/api\//]`).
- Google Fonts stylesheets (`fonts.googleapis.com`) use `StaleWhileRevalidate`, and font files (`fonts.gstatic.com`) use `CacheFirst` (365-day expiration).
- [`public/_headers`](../public/_headers) instructs browsers and CDNs to always revalidate `/`, `/index.html`, `/sw.js`, `/manifest.webmanifest`, `/*.png`, and `/*.svg`, while caching hashed `/assets/*` and `/workbox-*.js` immutably for 1 year.
