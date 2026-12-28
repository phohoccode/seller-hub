# Security Policy

## Supported Versions

SellerHub does not currently publish versioned Git releases (`package.json` version is `1.0.0`, deployed continuously from `main` to Cloudflare Pages). Security fixes are applied on the `main` branch.

---

## Reporting a Vulnerability

If you discover a security issue in SellerHub (especially involving client-side encryption, Cloud Sync `/api/sync`, TOTP handling, or XSS/injection vectors):

1. **Do not** disclose sensitive exploit details, real Sync Keys, customer data, or Cloudflare credentials in public GitHub issues.
2. Check whether **Private Vulnerability Reporting** (GitHub Security Advisories) is enabled under the repository's **Security** tab at `https://github.com/phohoccode/seller-hub/security`.
3. If Private Vulnerability Reporting is not enabled yet, open a minimal GitHub Issue asking to coordinate a private channel with the maintainer without including exploit payloads or sensitive data.

> [!NOTE]
> No dedicated security email address or response SLA has been configured by the repository maintainer yet. Maintainers are encouraged to enable GitHub Private Vulnerability Reporting and add an official security contact here.

---

## Security Architecture & Boundaries

Understanding what SellerHub protects—and what remains outside its threat model—helps operators use it safely:

### Client-Side Cloud Sync Encryption (`src/utils/syncCrypto.ts`)
- **Key Derivation**: Sync Keys (default generated format `SH-XXXX-XXXX-XXXX-XXXX`, minimum 8 characters when entered manually) are never sent directly to the server.
  - `vaultId` = `SHA-256("sellerhub:sync:vault:v1:" + syncKey)`
  - `authToken` = `SHA-256("sellerhub:sync:auth:v1:" + syncKey)`
  - Encryption key = `PBKDF2-HMAC-SHA256` with **120,000 iterations** and a random **16-byte salt** per push.
- **Payload Encryption**: Full JSON snapshots are encrypted client-side using **AES-256-GCM** with a random **12-byte IV** per upload.
- **Server Verification (`functions/api/sync.ts`)**: The server hashes `X-Sync-Auth` with SHA-256 and compares against `stored.authHash` in constant time (`constantTimeEqual`), enforces a **10 MiB** payload limit, and supports optimistic concurrency control (`baseRevision`).

### Known Security Boundaries
1. **Unencrypted Local Storage**: IndexedDB (`SellerHubLocalDB`) and the Sync Key stored in `localStorage` (`sellerhub.cloudSync.v1`) are **not** encrypted at rest on the local device. Anyone with access to an unlocked OS session or browser profile can read local credentials and the saved Sync Key.
2. **Unencrypted Cloud Metadata**: While snapshot contents (`ciphertext`) are encrypted client-side, Cloudflare KV stores metadata (`revision`, `updatedAt`, `deviceLabel`, `byteLength`, and `authHash`) in plaintext JSON alongside the ciphertext.
3. **No Built-In Worker Rate Limiting**: `functions/api/sync.ts` does not implement per-IP rate limiting or brute-force throttling in application code. Weak user-chosen Sync Keys (`< 12` low-entropy characters) are vulnerable to offline guessing if a `vaultId` + `authHash` record were ever obtained; always prefer the built-in random `generateSyncKey()` generator.
4. **External Font CDN**: `index.html` loads `Space Grotesk` and `Google Sans Code` stylesheets from Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`), cached via Workbox when online.
5. **Baseline Security Headers (`public/_headers`)**: Static deployments set `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and `Referrer-Policy: strict-origin-when-cross-origin`. No Content Security Policy (`CSP`) header is currently configured.

---

## Operator Best Practices

- Always use the generated 16-character Sync Key (`Tạo mã`) rather than a short memorable phrase.
- Use **Privacy Mode** (`privacy-blur`) when working in public spaces or sharing your screen.
- Regularly export local JSON backups and store them in an encrypted location if managing sensitive credentials.
- Enable **Cloudflare WAF / Rate Limiting** in your Cloudflare dashboard if hosting `/api/sync` on a custom domain.
