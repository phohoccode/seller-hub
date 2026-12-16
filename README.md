# SellerHub

Client-only web application for solo digital product sellers to manage account and license key inventory, customer orders/warranties, and daily cashflow (**Thu & Chi**) — with all data stored locally in browser IndexedDB via Dexie (no backend required).

## Key Features

- **Inventory Management (`Kho hàng`)**: Manage default and custom categories (`ChatGPT Plus (Acc 1-1)`, `Gemini Pro (Acc 1-1)`, `Gemini Ultra (Acc 1-1)`, `Key nâng Gemini`) plus bulk import with delimiter parsing and duplicate detection.
- **Quick Sell (`Bán nhanh`)**: Fast checkout flow with 1-click customer delivery template copying.
- **Orders & Warranty (`Đơn & BH`)**: Track active warranties, expiring items, faulty accounts/keys, warranty replacements, and refunds.
- **Daily Cashflow (`Thu & Chi`)**: Track daily income, expenses, and gross profit with manual adjustments.
- **Apple-inspired Responsive UI**: Built with `@ui-sdk/react` and Tailwind CSS v4, featuring centered dialogs on desktop and touch-friendly iOS-style bottom sheet drawers on mobile, Light/Dark themes, and privacy blur mode.
- **Local Persistence & Portability**: Automatic local IndexedDB storage with full JSON backup/restore and CSV export.

## Tech Stack

- React 19 + TypeScript
- Vite 6
- Tailwind CSS v4
- `@ui-sdk/react` + `@ui-sdk/core`
- Dexie (IndexedDB)
- Lucide React

## Getting Started

```bash
npm install
npm run dev
```

## Build & Preview

```bash
npm run build
npm run preview
```
