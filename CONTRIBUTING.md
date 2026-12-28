# Contributing to SellerHub

Thank you for your interest in contributing to **SellerHub**.
Because SellerHub is a focused client-side React + TypeScript application with an optional Cloudflare Pages Function, the contribution workflow is intentionally lightweight.

---

## Development Setup

### Prerequisites
- **Node.js 22** (aligned with [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml))
- **npm** (uses `package-lock.json`)
- Optional: **Cloudflare Wrangler CLI** (included in `devDependencies`) if modifying `functions/api/sync.ts`

### Install & Run

```bash
git clone https://github.com/phohoccode/seller-hub.git
cd seller-hub
npm ci
npm run dev
```

The Vite development server starts on `http://localhost:5188` by default.

---

## Verification Before Opening a Pull Request

At present, the repository does not include a separate linter or automated unit/E2E test runner. Every pull request must pass the TypeScript compiler check and Vite production bundle:

```bash
npm run build
```

`npm run build` executes `tsc --noEmit && vite build` and regenerates the PWA Service Worker artifacts in `dist/` (which is gitignored).

If you modify `functions/api/sync.ts` or Cloud Sync client logic, verify both the build and local Pages execution:

```bash
npm run pages:dev
```

---

## Code & Style Conventions

- **TypeScript**: Strict mode is enabled in [`tsconfig.json`](tsconfig.json). Avoid `any`; reuse shared types from [`src/types/seller.ts`](src/types/seller.ts).
- **Path Aliases**: Use `@/` imports mapped to `./src/*`.
- **Styling & UI Primitives**: Use Tailwind CSS v4 utility classes and existing UI primitives under [`src/components/ui/`](src/components/ui/index.ts) (built around `@ui-sdk/react` and `lucide-react`) rather than introducing duplicate UI components.
- **Cryptography & Browser APIs**: Keep offline tools (such as TOTP generation and password generation) self-contained and compatible with browser Web Crypto / offline PWA execution.
- **Sensitive Data Hygiene**: Never commit `.env` files, personal Sync Keys, Cloudflare API tokens, or real customer credentials in code, tests, or screenshots. Keep seed data synthetic.
- **UI Language**: Existing user-facing interface copy is in **Vietnamese**; documentation files (`README.md`, `docs/`) are maintained in **English** (with Vietnamese parity in `README.vi.md`).

---

## Commit & Pull Request Workflow

1. Fork the repository and create a descriptive branch from `main` (for example: `fix/totp-padding`, `feat/csv-filter`, or `docs/update-guide`).
2. Follow the repository's Conventional Commits prefix style where practical (`feat:`, `fix:`, `style:`, `refactor:`, `docs:`, `chore:`, `ci:`).
3. Keep changes focused and scoped; avoid unrelated changes to `wrangler.jsonc` KV binding IDs or `.github/workflows/deploy.yml` unless the PR specifically targets deployment configuration.
4. Open a pull request against `main` using [the PR template](.github/PULL_REQUEST_TEMPLATE.md), summarizing what changed, why, and how you verified it (`npm run build` output and affected desktop/mobile viewports).

---

## Reporting Bugs & Suggesting Features

- **Bugs**: Use the [Bug Report template](.github/ISSUE_TEMPLATE/bug_report.yml). Never include real passwords, 2FA secrets, backup JSON files with customer data, or active Cloud Sync keys.
- **Feature Requests**: Use the [Feature Request template](.github/ISSUE_TEMPLATE/feature_request.yml).
- **Documentation**: Typos, clarifications, and translation improvements to `README.md`, `README.vi.md`, or `docs/` are always welcome.
