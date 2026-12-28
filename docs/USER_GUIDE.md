# User Guide

This guide covers day-to-day workflows in **SellerHub**, from installing the PWA and resetting demo data to setting up custom account formats, managing Add-Slot service orders, and syncing across devices.

---

## 1. First Launch & Clearing Demo Data

On a fresh browser profile, SellerHub automatically loads realistic sample data (`buildDemoSeedData`) across categories, inventory, mails, and finance transactions so you can explore every screen immediately.

When ready to record real business data:
1. Open **Cài đặt** (Settings).
2. Under **Sao lưu & Dữ liệu**, click **Thao tác → Xóa sạch dữ liệu** and confirm.
3. This clears sample items, mails, orders, and transactions while preserving the default product categories so you can edit or add your own immediately.

You can reload sample data anytime via **Thao tác → Nạp lại dữ liệu mẫu**.

---

## 2. Installing as an Offline App (PWA)

SellerHub works offline once visited over HTTPS (or localhost):

- **iPhone / iPad (Safari)**:
  1. Open SellerHub in **Safari**.
  2. Tap the **Share** icon in the toolbar.
  3. Scroll down and tap **Add to Home Screen** (*Thêm vào Màn hình chính*) → **Add**.
- **Android (Chrome)**:
  1. Open SellerHub in **Chrome**.
  2. Tap **Cài app** in the top banner/settings, or open browser menu `⋮` → **Install app** / **Add to Home screen**.
- **Desktop (Chrome / Edge)**:
  1. Click the install icon at the right edge of the address bar, or open **Cài đặt → Hiển thị & Riêng tư → Cài đặt ứng dụng**.

---

## 3. Product Categories & Custom Account Formats

Under **Cài đặt → Danh mục sản phẩm**, you can create or edit categories tailored to what you sell:

1. Choose a **Format Preset**:
   - `Tài khoản Email + 2FA` (`Email | Mật khẩu | Mã 2FA | Mail khôi phục`)
   - `Username + Mật khẩu (+ 2FA / PIN / Region)` (games, VPNs, tools)
   - `Acc Share / Family / Profile` (`Email | Mật khẩu | Profile / Slot | Mã PIN`, default 5 slots)
   - `Cookie / Token / Session`
   - `Link kích hoạt / Invite / Voucher`
   - `Mã Key / License`
   - `Dịch vụ / Add Slot (Nhận mail khách)` (no pre-stocked item needed)
   - `Tự tùy chỉnh hoàn toàn` (add, reorder, and label custom fields)
2. Pick the **Import Delimiter** (`auto`, `|`, `:`, `;`, Tab, or `,`) matching how your suppliers format stock lists. Note that categories containing URLs or JSON/cookie strings default to `|` so `https://...` is never split on `:`.
3. Customize the **Delivery Message Template** (`deliveryTemplate`) using placeholders like `{{product}}`, `{{customerName}}`, `{{email}}`, `{{password}}`, `{{twoFactor}}`, `{{keyCode}}`, `{{planLabel}}`, and `{{customerExpiry}}`.

---

## 4. Inventory, Mail Vault & Built-In 2FA

### Adding Stock (`Kho hàng`)
- **Single Item (`+ Thêm mới`)**: Fill credentials manually or click the password generator button to generate an 18-character random password that avoids bulk delimiter characters.
- **Bulk Import (`Nhập lô`)**: Paste multi-line stock lists; SellerHub previews parsed columns, validates required fields, flags duplicates already in inventory or duplicated within the batch, and records the batch import cost as a `stock_import` expense if specified.
- **Faulty Sync**: Marking an item or linked mail as faulty immediately blocks it from being sold and synchronizes its faulty state across **Kho hàng** and **Kho Mail**.

### Mail Vault & Tools (`Kho Mail`)
- Track unused raw mail stock (`unused`), mails promoted into inventory products (`upgraded`), mails sold directly (`sold`), or faulty mails (`faulty`).
- Open **Thao tác** in **Kho Mail** for built-in utilities:
  - **Lấy mã 2FA (`Get2FA`)**: Paste a Base32 secret, `otpauth://` URI, or full delimited account line to view a live 6-digit TOTP code with countdown timer (works 100% offline).
  - **Kiểm tra nhanh danh sách Mail**: Paste a list of emails to verify availability/status against your local database.
  - **Nhập lô Mail**: Bulk-import raw email accounts.

---

## 5. Selling, Unpaid Checks & Add-Slot Orders

### Quick Sell (`Bán nhanh`)
- Launch **Bán nhanh** from the top bar or sell directly from a row in **Kho hàng**.
- Type a previous customer's name to trigger **repeat-customer autofill** (fills name, Zalo/Telegram/contact, and email).
- Toggle **Chờ thanh toán** (*Unpaid*) when letting a customer test login before paying. The slot/order is reserved and tracked in **Tổng quan → Cần xử lý ngay** and **Đơn hàng**, while revenue is only added to **Thu & Chi** after confirming payment.

### Add-Slot Service Orders
- Switch to **Add Slot (Mail khách)** inside **Bán nhanh** (or click **+ Tạo đơn Add Slot** in **Đơn hàng**) to accept customer-supplied emails without pre-stocked inventory.
- Record third-party supplier name and cost (`thirdPartyCost`), copy a formatted supplier order snippet directly from **Đơn hàng**, and mark the order completed once upgraded.

### Managing Orders (`Đơn hàng`)
- Filter by status (`Đang dùng`, `Chờ lên slot`, `Chờ thanh toán`, etc.), filter by category, or sort by earliest expiry.
- Quick row actions include **Gia hạn** (extend expiry), **Giao** / **Copy** delivery messages, inline **2FA code viewing**, **Copy tin nhắc gia hạn**, **Chỉnh sửa thông tin đơn**, **Đổi bảo hành / Hoàn tiền**, and **Thu hồi**.

---

## 6. Two-Way Cloud Sync Between Devices

> Requires an instance hosted on Cloudflare Pages (such as `sh.phodev.xyz`) or `wrangler pages dev`.

1. On your **first device**, open **Cài đặt → Đồng bộ giữa các thiết bị**.
2. Click **Tạo mã** to generate a secure random Sync Key (format `SH-XXXX-XXXX-XXXX-XXXX`), then click **Kích hoạt**.
3. Copy and store the Sync Key safely.
4. On your **second device** (phone or secondary computer), open **Cài đặt → Đồng bộ giữa các thiết bị**, paste the exact Sync Key, and click **Kích hoạt**.
5. Your local data encrypts in the browser before syncing and stays up to date automatically (2.5s debounce after edits, on tab focus, and every 60s when open).
6. If two offline devices edit conflicting versions before syncing, SellerHub displays a conflict prompt allowing you to keep either the Cloud version or overwrite with your local version.

---

## 7. Privacy Mode, Backups & CSV Export

- **Privacy Mode**: Click the eye icon in the top bar (or toggle in **Cài đặt**) to blur amounts and credentials; hover or tap blurred values briefly when you need to read or copy them.
- **JSON Backup & Restore**: Download full JSON backups via **Cài đặt → Sao lưu & Dữ liệu → Tải bản sao lưu**, and restore using either **Ghi đè** (replace) or **Gộp thêm** (merge).
- **CSV Export**: Export UTF-8 BOM spreadsheets (`sellerhub-kho-*.csv`, `sellerhub-mail-*.csv`, `sellerhub-thuchi-*.csv`) from **Cài đặt → Sao lưu & Dữ liệu → Thao tác**.
