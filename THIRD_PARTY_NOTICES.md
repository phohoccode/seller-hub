# Third-Party Notices

This document lists the direct runtime and development dependencies declared in [`package.json`](package.json) (with resolved versions and SPDX license identifiers verified from [`package-lock.json`](package-lock.json)), as well as external web resources referenced by the application.

> [!NOTE]
> The summaries below reflect direct dependencies only. Transitive dependencies installed during `npm ci` retain their respective licenses in `package-lock.json` and `node_modules/`.

## Direct Runtime Dependencies

| Package | Resolved Version | License (SPDX) | Purpose |
| :--- | :--- | :--- | :--- |
| `@ui-sdk/core` | `0.1.0-beta.13` | `Apache-2.0` | Headless UI state and interaction primitives |
| `@ui-sdk/react` | `0.1.0-beta.13` | `Apache-2.0` | Accessible React dialog, menu, select, and tabs primitives |
| `dexie` | `4.4.7` | `Apache-2.0` | IndexedDB wrapper (`SellerHubLocalDB`) |
| `lucide-react` | `0.511.0` | `ISC` | UI SVG icon set |
| `react` | `19.3.1` | `MIT` | UI rendering library |
| `react-dom` | `19.3.1` | `MIT` | React DOM bindings |

## Direct Development & Build Dependencies

| Package | Resolved Version | License (SPDX) | Purpose |
| :--- | :--- | :--- | :--- |
| `@tailwindcss/vite` | `4.3.5` | `MIT` | Tailwind CSS v4 Vite integration |
| `@types/node` | `22.20.8` | `MIT` | Node.js TypeScript type definitions |
| `@types/react` | `19.3.4` | `MIT` | React TypeScript type definitions |
| `@types/react-dom` | `19.3.0` | `MIT` | React DOM TypeScript type definitions |
| `@vitejs/plugin-react` | `4.7.0` | `MIT` | Vite React transform plugin |
| `tailwindcss` | `4.3.5` | `MIT` | Utility-first CSS framework |
| `typescript` | `5.9.3` | `Apache-2.0` | Static type checking (`tsc --noEmit`) |
| `vite` | `6.4.6` | `MIT` | Development server and bundler |
| `vite-plugin-pwa` | `2.0.0` | `MIT` | PWA Web App Manifest and Workbox Service Worker generation |
| `wrangler` | `4.172.1` | `MIT OR Apache-2.0` | Cloudflare Pages local preview and CLI deployment |

## External Web Fonts (`index.html`)

- **Space Grotesk** (`fonts.googleapis.com` / `fonts.gstatic.com`)
- **Google Sans Code** (`fonts.googleapis.com` / `fonts.gstatic.com`)

## Project Icon & Artwork

- Custom geometric `P` vault icon (`public/favicon.svg`, `public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/pwa-maskable-512x512.png`, `public/apple-touch-icon.png`) authored within this repository (`src/components/BrandLogo.tsx`).
