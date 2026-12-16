# SellerHub

Client-only web application & installable offline PWA for solo digital product sellers to manage account and license key inventory, customer orders/warranties, pending-payment account checks, and daily cashflow (**Thu & Chi**) — persisted locally in browser IndexedDB via Dexie (no backend required).

## Key Features

- **Inventory Management (`Kho hàng`)**: Manage default and custom categories (`ChatGPT Plus (Acc 1-1)`, `Gemini Pro (Acc 1-1)`, `Gemini Ultra (Acc 1-1)`, `Key nâng Gemini`) plus bulk import with delimiter parsing and duplicate detection.
- **Mail Inventory & Pro Upgrade Tracking (`Kho Mail`)**: Track raw/clean emails (`Chưa sử dụng`), emails upgraded into Pro/Plus/Ultra inventory items (`Đã lên Pro` with 2-way sync to stock & orders), and sold/direct-sold emails (`Đã bán` / `Chờ TT`), plus bulk email status lookup (`Check nhanh`), batch upgrade to Pro accounts, and built-in offline **Get2FA (TOTP)** 6-digit code generation.
- **Quick Sell & Pending Account Check (`Bán nhanh` / `Chờ TT`)**: Fast checkout with 1-click delivery template copying. Supports **Chờ thanh toán (Khách đang check)** for `account` items (holds stock without recording cash inflow until confirmed paid, with 1-click payment confirmation or stock reclaim; disabled for `key` items).
- **Orders & Warranty (`Đơn & BH`)**: Track active customers, pending-payment accounts, expiring subscriptions, replacements (carrying unpaid state seamlessly if replaced before payment), refunds, and fault marking.
- **Daily Cashflow (`Thu & Chi`)**: Track daily income, expenses, and gross profit with manual adjustments.
- **PWA Offline & Mobile-App Experience**: Installable on iOS, Android, and Desktop (`vite-plugin-pwa` with `autoUpdate` Workbox cache), Apple-inspired minimalist SVG/squircle branding, Light/Dark theme, privacy blur mode, responsive centered Dialog / iOS Bottom Sheet Drawer, and touch/trackpad zoom prevention.
- **Local Persistence & Portability**: Automatic IndexedDB storage with full JSON backup/restore and CSV export.

## Tech Stack

- React 19 + TypeScript
- Vite 6 + `vite-plugin-pwa`
- Tailwind CSS v4
- `@ui-sdk/react` + `@ui-sdk/core`
- Dexie (IndexedDB)
- Lucide React
- Cloudflare Pages (`wrangler`)

## Getting Started

```bash
npm install
npm run dev
```

## Build & Local Preview

```bash
npm run build
npm run preview
```

## Deploy to Cloudflare Pages

### Option A — Automatic Deploy via GitHub Actions (on push to `main`)
Add these two secrets in GitHub **Settings → Secrets and variables → Actions**:
- `CLOUDFLARE_API_TOKEN` (API token with **Cloudflare Pages: Edit** permission)
- `CLOUDFLARE_ACCOUNT_ID` (your Cloudflare account ID)

Every push to `main` runs [.github/workflows/deploy.yml](.github/workflows/deploy.yml) and publishes `./dist` to project `seller-hub` on Cloudflare Pages.

### Option B — Cloudflare Dashboard Git Integration
Connect `phohoccode/seller-hub` in **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**:
- **Production branch**: `main`
- **Build command**: `npm run build`
- **Build output directory**: `dist`

### Option C — Manual CLI Deploy
```bash
npx wrangler login
npm run deploy
```
