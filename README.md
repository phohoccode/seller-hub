<div align="center">

<img src="public/favicon.svg" alt="SellerHub logo" width="72" height="72" />

# SellerHub

**Offline-first workspace for digital product sellers — inventory, built-in 2FA, add-slot service orders, warranty tracking, and cashbook.**

[![Build & Deploy Cloudflare Pages](https://github.com/phohoccode/seller-hub/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/phohoccode/seller-hub/actions/workflows/deploy.yml)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Offline--Ready-5a0fc8)
![Cloudflare Pages](https://img.shields.io/badge/Deploy-Cloudflare%20Pages-f38020?logo=cloudflarepages&logoColor=white)

**English** | [Tiếng Việt](README.vi.md)

[Overview](#overview) · [Features](#key-features) · [Screenshots](#screenshots) · [Architecture](#architecture-overview) · [Quick Start](#quick-start) · [Documentation](#documentation)

</div>

---

## Overview

**SellerHub** is a local-first Progressive Web App (PWA) designed for solo sellers and small shops trading digital goods such as private/shared accounts, activation keys, redeem links, aged email stock, and on-demand account upgrade ("Add Slot") services.

Instead of juggling text notes, external TOTP authenticator apps, and multi-tab spreadsheets, SellerHub keeps the entire operational loop in a single responsive interface that works offline in browser IndexedDB and optionally syncs end-to-end encrypted snapshots across desktop and mobile devices via Cloudflare Pages Functions and Cloudflare KV.

> [!NOTE]
> **Application UI Language & License Status:** The SellerHub web interface is currently written in **Vietnamese**. In addition, **no `LICENSE` file is currently defined in this repository** — please review the [License](#license) section before redistributing or modifying the project.

---

## Who It Is For

- **Digital account & license key sellers** managing private 1-to-1 accounts, multi-slot shared/family accounts, software keys, or invitation links with expiry tracking.
- **On-demand Add-Slot service operators** collecting customer emails, forwarding upgrade orders to third-party suppliers, and tracking supplier cost vs. customer revenue.
- **Solo sellers replacing ad-hoc notes and spreadsheets** who want pre-filled delivery messages, built-in 6-digit 2FA codes, clear separation of unpaid verification holds vs. collected revenue, and mobile usability.

---

## Key Features

### Operations & Inventory
- **Dashboard (`Tổng quan`)**: Tracks daily revenue, sales profit and margin, pending unpaid receivables, available stock count, an **Action Required** queue (unpaid holds and expiring items/orders), and **Top Products (7 Days)**.
- **Flexible Inventory (`Kho hàng`)**: Supports built-in format presets (`Email + 2FA`, `Username + Password`, `Share / Family Profile`, `Cookie / Token`, `Link / Voucher`, `License Key`, `Service / Add Slot`) plus custom per-category field schemas and import delimiters.
- **Bulk Import & Safe Password Generator**: Parses pasted multi-line batches (`|`, `:`, `;`, Tab, or `,`) with duplicate detection, or adds individual items with an 18-character cryptographically random password generator designed to avoid import delimiters.
- **Mail Vault & Utilities (`Kho Mail`)**: Tracks raw mail stock (`unused`, `upgraded`, `sold`, `faulty`) with bidirectional linking to upgraded inventory items, batch status/email verification, and bulk mail import.
- **Built-In Offline 2FA (TOTP)**: Pure-TypeScript RFC 6238 / RFC 4226 TOTP generator (`src/utils/totp.ts`) supporting Base32 secrets, `otpauth://` URIs, and delimited account lines directly in the browser without external libraries.

### Sales, Warranty & Finance
- **Quick Sell & Customer Autofill (`Bán nhanh`)**: Supports direct stock sales, multi-slot assignments, and Add-Slot service orders with repeat-customer autofill suggestions (`name`, `contact`, `email`).
- **Pending Verification Flow (`Chờ thanh toán`)**: Lets customers test credentials before paying without prematurely counting unpaid amounts into revenue until confirmed.
- **Orders & Warranty (`Đơn hàng`)**: Paginated (`20 / 50 / 100` rows per page) management of active, pending-slot, unpaid, and completed orders with one-click delivery copy, renewal copy, third-party supplier forwarding, order editing, warranty replacement/refund, and slot revocation.
- **Cashbook (`Thu & Chi`)**: Automatically records sales income, stock purchases, third-party service costs, and warranty refunds alongside manual income/expense entries, with day / 7-day / month / all-time summaries.

### Privacy, Offline & Sync
- **Local-First PWA**: Stores all operational data in browser IndexedDB (`SellerHubLocalDB` via Dexie) and precaches app assets for offline use and standalone installation on iOS, Android, and desktop.
- **Privacy Mode & Themes**: Optional privacy blur (`privacy-blur`) for sensitive amounts and credentials on hover/focus, plus Light and Dark modes.
- **Optional E2E Encrypted Cloud Sync**: Two-way synchronization across devices using a shared Sync Key (`SH-XXXX-XXXX-XXXX-XXXX`). Snapshots are encrypted client-side with `PBKDF2-HMAC-SHA256` (120,000 iterations) and `AES-256-GCM` before upload to `/api/sync`, with optimistic `baseRevision` conflict detection.
- **Portable Backups & Exports**: JSON backup/restore (`replace` or `merge` modes) and UTF-8 BOM CSV exports for inventory, mail vault, and cashbook transactions.

---

## Screenshots

### Desktop Views

| Dashboard (`Tổng quan`) | Inventory (`Kho hàng`) |
| :---: | :---: |
| ![SellerHub Desktop Dashboard](docs/screenshots/dashboard.png) | ![SellerHub Inventory Management](docs/screenshots/inventory.png) |

| Mail Vault (`Kho Mail`) | Quick Sell (`Bán nhanh`) |
| :---: | :---: |
| ![SellerHub Mail Vault and Tools](docs/screenshots/mails.png) | ![SellerHub Quick Sell Modal](docs/screenshots/quick-sell.png) |

| Orders & Warranty (`Đơn hàng`) | Finance Ledger (`Thu & Chi`) |
| :---: | :---: |
| ![SellerHub Orders and Warranty](docs/screenshots/sales.png) | ![SellerHub Finance Cashbook](docs/screenshots/finance.png) |

| Settings & Cloud Sync (`Cài đặt`) | Mobile PWA Layout |
| :---: | :---: |
| ![SellerHub Settings and Cloud Sync](docs/screenshots/settings.png) | <img src="docs/screenshots/mobile.png" alt="SellerHub Mobile Layout" width="280" /> |

---

## Architecture Overview

```mermaid
flowchart LR
  User["User (Desktop / Mobile PWA)"] --> UI["React 19 UI + Service Worker (Workbox)"]
  UI --> Store["useSellerStore Hook"]
  Store --> DB["IndexedDB (SellerHubLocalDB via Dexie)"]
  UI --> Crypto["Web Crypto API (PBKDF2 + AES-256-GCM) & Offline TOTP"]
  Store --> SyncHook["useCloudSync Hook (Auto-debounce + Conflict Check)"]
  Crypto --> SyncHook
  SyncHook -->|"/api/sync (GET / PUT / DELETE)"| PagesFn["Cloudflare Pages Function (functions/api/sync.ts)"]
  PagesFn --> KV["Cloudflare KV (SELLERHUB_SYNC_KV)"]
```

For full technical details (database schema, encryption specification, and sync protocol), see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Quick Start

### For End Users (Hosted App / PWA)

You can use a deployed instance (for example, [`https://sh.phodev.xyz`](https://sh.phodev.xyz)) directly in your browser with sample demo data, then reset demo data anytime under **Cài đặt → Sao lưu & Dữ liệu → Thao tác → Xóa sạch dữ liệu**.

- **iPhone / iPad (Safari)**: Open the URL → tap **Share** → **Add to Home Screen**.
- **Android (Chrome)**: Open the URL → tap **Install app** (or `⋮` → **Add to Home screen**).
- **Desktop (Chrome / Edge)**: Click the install icon in the address bar or use **Cài đặt → Hiển thị & Riêng tư → Cài đặt ứng dụng**.

See [docs/USER_GUIDE.md](docs/USER_GUIDE.md) for Cloud Sync pairing and daily workflow instructions.

### For Developers (Local Development)

#### Prerequisites
- **Node.js 22** (matching the CI environment in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)) and **npm**

#### Run Locally

```bash
# 1. Clone the repository
git clone https://github.com/phohoccode/seller-hub.git
cd seller-hub

# 2. Install dependencies
npm ci

# 3. Start the Vite development server (http://localhost:5188)
npm run dev
```

#### Build & Preview

```bash
# Type-check and build production bundle + PWA service worker into dist/
npm run build

# Preview static production build with Vite
npm run preview

# Preview full-stack app + /api/sync Cloudflare Pages Function locally (requires Wrangler KV setup)
npm run pages:dev
```

> [!IMPORTANT]
> **Cloud Sync in local dev:** Plain `npm run dev` serves only the frontend SPA on port `5188`; requests to `/api/sync` require Cloudflare Pages Functions (`npm run pages:dev`) or a Cloudflare Pages deployment bound to `SELLERHUB_SYNC_KV`. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

---

## Documentation

| Document | Description |
| :--- | :--- |
| [README.vi.md](README.vi.md) | Full project overview and setup guide in Vietnamese |
| [docs/USER_GUIDE.md](docs/USER_GUIDE.md) | End-user guide for PWA install, Cloud Sync pairing, bulk import, and workflows |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | IndexedDB schema, cryptography model, Cloud Sync protocol, and codebase layout |
| [docs/CONFIGURATION.md](docs/CONFIGURATION.md) | Cloudflare Wrangler, Vite, caching headers, and client storage configuration |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Local Pages testing, manual Cloudflare deployment, and GitHub Actions CI |
| [CHANGELOG.md](CHANGELOG.md) | Change history grounded in repository commits |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Development setup, code conventions, and pull request workflow |
| [SECURITY.md](SECURITY.md) | Encryption design, known security boundaries, and vulnerability reporting |
| [SUPPORT.md](SUPPORT.md) | Where to ask questions and report issues |
| [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) | Direct dependency licenses and external font notices |

---

## Known Limitations

- **Single-language UI**: Application labels, validation messages, and sample seed data are currently in Vietnamese only (`<html lang="vi">`).
- **No automated test suite configured**: The repository currently validates builds via `tsc --noEmit && vite build` (`npm run build`); no unit or end-to-end test runner script is defined in `package.json`.
- **Unencrypted local browser storage**: Local IndexedDB data and the `sellerhub.cloudSync.v1` `localStorage` entry remain readable on the unlocked browser profile; encryption applies to payloads before leaving the browser for Cloud Sync.
- **No server-side rate limiting on `/api/sync`**: [`functions/api/sync.ts`](functions/api/sync.ts) enforces a 10 MiB payload limit and constant-time SHA-256 token verification, without built-in IP rate limiting in the Worker code.

---

## License

No `LICENSE` file is currently present in this repository (`package.json` specifies `"private": true`). Until the repository owner explicitly chooses and adds a license, all rights remain reserved and the software should not be assumed open-source.
