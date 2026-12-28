# Changelog

All notable changes to **SellerHub** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Because no Git release tags have been created yet (current manifest version in `package.json` is `1.0.0`), all recorded repository history is grouped under `[Unreleased]`.

## [Unreleased]

### Added
- **Initial SellerHub Web App** (`2026-12-17`): Local-first IndexedDB storage (`SellerHubLocalDB` via Dexie v3) with Dashboard, Inventory, Orders & Warranty, Finance Cashbook, Settings, delivery message templates, JSON backup/restore, and CSV exports.
- **PWA & Cloudflare Pages Deployment** (`2026-12-17`): Offline precaching with `vite-plugin-pwa`, mobile zoom prevention helper, custom `P` vault SVG icon/PNG PWA assets, and Wrangler/GitHub Actions deployment configuration.
- **Mail Vault & Utilities** (`2026-12-17`): Dedicated `Kho Mail` workflow supporting unused mail inventory, direct mail sales, two-way linking when promoting mails into product stock, and batch email checking.
- **Built-In Offline 2FA (TOTP)** (`2026-12-17`): Pure-TypeScript RFC 6238 / RFC 4226 TOTP generator (`src/utils/totp.ts`) accepting Base32 secrets, `otpauth://` URIs, and delimited account strings.
- **Unpaid Account Check Workflow** (`2026-12-17`): Deferred `unpaid` assignment status allowing customers to verify accounts before revenue is recognized.
- **Confirmation Dialogs** (`2026-12-17` – `2026-12-25`): Consistent confirmation prompts across destructive actions, deletes, resets, warranty replacements, and state transitions.
- **End-to-End Encrypted Cloud Sync** (`2026-12-17`): Two-way sync via `/api/sync` Cloudflare Pages Function + Cloudflare KV using client-side PBKDF2-HMAC-SHA256 + AES-256-GCM encryption and `baseRevision` conflict handling.
- **Import & Sale Date Tracking** (`2026-12-21`): Explicit import dates (`importDate`) and sale dates (`saleDate`) included in UI forms, tables, and CSV exports.
- **Custom Account Format Schemas** (`2026-12-23`): Format presets (`mail_2fa`, `username_pass`, `share_profile`, `token_cookie`, `link_redeem`, `key_license`, `service_add_slot`, `custom`) and per-category field & delimiter customization.
- **Add-Slot On-Demand Service Workflow** (`2026-12-25`): `ServiceOrder` records for customer-supplied emails with third-party supplier forwarding messages and separate supplier cost / customer revenue tracking.
- **Order Editing & Strong Password Generator** (`2026-12-27`): In-place modal to edit order metadata, 18-character cryptographic password generator safe for import delimiters, and mobile iOS input focus/scroll fixes.
- **Sales Management Enhancements** (`2026-12-27`): Inline 2FA inspection on orders, renewal and supplier copy templates, product filtering, order notes display, and repeat-customer quick suggestions.
- **Pagination** (`2026-12-27`): Client-side pagination (`20 / 50 / 100` items per page) across Inventory, Mail Vault, Orders, and Finance views.

### Changed
- **UI Streamlining & Design Polish** (`2026-12-17` – `2026-12-27`): Consolidated secondary toolbars into `@ui-sdk/react` dropdown menus, refined Dashboard into 4 KPI cards + focused action columns + 7-day top products, switched typography to `Space Grotesk` and `Google Sans Code`, normalized mobile vertical card layouts, arranged mobile filters into compact 2-column grids, and refined KPI sign coloring.
- **Brand Monogram & Icon Cache Busting** (`2026-12-25`): Updated brand mark and PWA manifest icon references to the geometric `P` vault icon (`?v=2`).
- **End-User README & UI Screenshots** (`2026-12-27`): Captured 8 desktop and mobile screenshots under `docs/screenshots/`.

### Fixed
- **Faulty State Synchronization** (`2026-12-21`): Synchronized faulty account status bidirectionally between `InventoryItem` and linked `MailEntry` records and blocked selling faulty stock.
- **UI Overflow & Input Alignment** (`2026-12-21` – `2026-12-25`): Fixed text overflow in credential popovers, widened popovers with 2FA badges, and aligned modal grid inputs across desktop and mobile viewports.
- **Counter Baseline Alignment** (`2026-12-27`): Replaced stacked vertical `RollingDigit` CSS strip transforms with `requestAnimationFrame` numeric interpolation in `Counter.tsx` to eliminate subpixel digit staggering.
