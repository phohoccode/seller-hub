<div align="center">

<img src="public/favicon.svg" alt="Logo SellerHub" width="72" height="72" />

# SellerHub

**Ứng dụng PWA quản lý bán hàng sản phẩm số hoạt động offline — Kho hàng, 2FA tích hợp, đơn Add Slot, bảo hành và Sổ Thu & Chi.**

[![Build & Deploy Cloudflare Pages](https://github.com/phohoccode/seller-hub/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/phohoccode/seller-hub/actions/workflows/deploy.yml)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Offline--Ready-5a0fc8)
![Cloudflare Pages](https://img.shields.io/badge/Deploy-Cloudflare%20Pages-f38020?logo=cloudflarepages&logoColor=white)

[English](README.md) | **Tiếng Việt**

[Tổng quan](#tổng-quan) · [Tính năng](#tính-năng-chính) · [Ảnh chụp màn hình](#ảnh-chụp-màn-hình) · [Kiến trúc](#tổng-quan-kiến-trúc) · [Bắt đầu nhanh](#bắt-đầu-nhanh) · [Tài liệu](#hệ-thống-tài-liệu)

</div>

---

## Tổng quan

**SellerHub** là ứng dụng web (PWA) ưu tiên lưu trữ cục bộ (*local-first*), thiết kế cho người bán cá nhân và shop nhỏ kinh doanh sản phẩm số: tài khoản riêng/dùng chung, key bản quyền, link mời/redeem, mail gốc và dịch vụ nâng cấp trực tiếp trên mail khách (*Add Slot*).

Thay vì phải mở cùng lúc file ghi chú, ứng dụng lấy mã 2FA riêng và bảng tính Excel nhiều sheet, SellerHub gom toàn bộ quy trình từ nhập kho, bán hàng, bảo hành đến theo dõi thu chi và lãi ròng vào một giao diện thống nhất — hoạt động cả khi mất mạng và hỗ trợ đồng bộ mã hóa đầu cuối giữa máy tính và điện thoại qua Cloudflare Pages Functions + Cloudflare KV.

> [!NOTE]
> **Trạng thái giấy phép:** Hiện repository chưa có tệp `LICENSE`. Vui lòng xem mục [Giấy phép](#giấy-phép) trước khi sao chép, phân phối lại hoặc sửa đổi cho mục đích khác.

---

## Dành cho ai?

- **Người bán tài khoản & key bản quyền** quản lý acc 1-1, acc share nhiều slot, key kích hoạt hoặc link redeem kèm theo dõi hạn gốc và hạn bảo hành khách.
- **Người làm dịch vụ Add Slot (nâng cấp chính chủ)** cần nhận mail khách, gửi đơn sang bên thứ 3 xử lý và tách bạch chi phí bên thứ 3 với doanh thu bán ra.
- **Người muốn thay thế ghi chú rời rạc / file Excel phức tạp** bằng công cụ chốt đơn nhanh: có sẵn mẫu tin nhắn giao khách, xem mã 2FA 6 số tại chỗ, tách riêng khoản **Chờ thanh toán** và doanh thu **Đã thu**.

---

## Tính năng chính

### Vận hành & Quản lý Kho
- **Tổng quan (`Tổng quan`)**: Theo dõi doanh thu hôm nay, lãi bán hàng & tỷ lệ lãi, công nợ chờ thanh toán, tồn kho sẵn sàng, danh sách **Cần xử lý ngay** (chờ thu tiền / sắp hết hạn) và **Top sản phẩm 7 ngày**.
- **Kho hàng linh hoạt (`Kho hàng`)**: Hỗ trợ các mẫu định dạng có sẵn (`Email + 2FA`, `Username + Mật khẩu`, `Share / Family Profile`, `Cookie / Token`, `Link / Voucher`, `Mã Key`, `Dịch vụ / Add Slot`) và cho phép tự tùy chỉnh trường dữ liệu + dấu phân cách cho từng danh mục.
- **Nhập lô & Tạo mật khẩu mạnh**: Phân tích nhanh dữ liệu nhiều dòng theo dấu phân cách (`|`, `:`, `;`, Tab, `,`) kèm phát hiện trùng lặp; tích hợp nút tạo mật khẩu ngẫu nhiên 18 ký tự an toàn (`crypto.getRandomValues`), tự tránh các ký tự phân cách dòng.
- **Kho Mail & Công cụ phụ trợ (`Kho Mail`)**: Quản lý mail gốc (`unused`, `upgraded`, `sold`, `faulty`) với liên kết hai chiều sang Kho hàng khi nâng gói, kiểm tra nhanh danh sách mail và nhập lô hàng loạt.
- **Lấy mã 2FA offline (`Get2FA`)**: Bộ tạo mã TOTP RFC 6238 / RFC 4226 viết bằng TypeScript thuần (`src/utils/totp.ts`), hỗ trợ chuỗi Base32, URI `otpauth://` và nguyên dòng tài khoản có dấu phân cách mà không cần kết nối mạng.

### Bán hàng, Bảo hành & Thu Chi
- **Bán nhanh & Gợi ý khách quen (`Bán nhanh`)**: Hỗ trợ bán hàng từ kho (đơn hoặc nhiều slot) và tạo đơn dịch vụ Add Slot, có gợi ý tự điền nhanh tên khách, liên hệ và email từ các đơn trước đó.
- **Luồng Chờ thanh toán**: Cho phép xuất thông tin để khách kiểm tra tài khoản trước khi chuyển khoản mà chưa cộng vào doanh thu cho đến khi xác nhận đã thu tiền.
- **Đơn hàng & Bảo hành (`Đơn hàng`)**: Có phân trang (`20 / 50 / 100` dòng/trang), lọc trạng thái/sản phẩm, sắp xếp hạn gần nhất và thao tác nhanh trên từng đơn: copy tin giao khách, copy tin gửi bên thứ 3, copy tin nhắc gia hạn, xem 2FA tại chỗ, chỉnh sửa thông tin đơn, gia hạn, đổi bảo hành / hoàn tiền và thu hồi.
- **Sổ Thu & Chi (`Thu & Chi`)**: Tự động hạch toán tiền bán hàng, chi nhập kho, chi bên thứ 3, hoàn bảo hành và cho phép thêm khoản thu/chi thủ công (quảng cáo, phí công cụ...) với bộ lọc Theo ngày / 7 ngày / Trong tháng / Tất cả.

### Riêng tư, Offline & Đồng bộ
- **PWA hoạt động offline**: Dữ liệu lưu cục bộ trên trình duyệt bằng IndexedDB (`SellerHubLocalDB` qua Dexie), tài nguyên được precache qua Workbox để cài như ứng dụng độc lập trên iOS, Android và máy tính.
- **Chế độ riêng tư & Giao diện**: Bật/tắt làm mờ số tiền và thông tin nhạy cảm (`privacy-blur`, chạm hoặc rê chuột để xem tạm), hỗ trợ chế độ Sáng / Tối.
- **Đồng bộ đám mây mã hóa đầu cuối (tùy chọn)**: Đồng bộ hai chiều giữa nhiều thiết bị bằng mã đồng bộ riêng (`SH-XXXX-XXXX-XXXX-XXXX`). Dữ liệu được mã hóa tại trình duyệt bằng `PBKDF2-HMAC-SHA256` (120.000 vòng) + `AES-256-GCM` trước khi gửi lên `/api/sync`, có kiểm tra xung đột phiên bản (`baseRevision`).
- **Sao lưu & Xuất dữ liệu**: Xuất/nhập tệp sao lưu JSON (chế độ ghi đè hoặc gộp thêm) và xuất CSV (UTF-8 BOM) cho Kho hàng, Kho Mail và Sổ Thu & Chi.

---

## Ảnh chụp màn hình

### Giao diện Máy tính (Desktop)

| Tổng quan (`Tổng quan`) | Kho hàng (`Kho hàng`) |
| :---: | :---: |
| ![Tổng quan SellerHub](docs/screenshots/dashboard.png) | ![Kho hàng SellerHub](docs/screenshots/inventory.png) |

| Kho Mail & Công cụ (`Kho Mail`) | Bán nhanh (`Bán nhanh`) |
| :---: | :---: |
| ![Kho Mail SellerHub](docs/screenshots/mails.png) | ![Bán nhanh SellerHub](docs/screenshots/quick-sell.png) |

| Đơn hàng & Bảo hành (`Đơn hàng`) | Sổ Thu & Chi (`Thu & Chi`) |
| :---: | :---: |
| ![Đơn hàng SellerHub](docs/screenshots/sales.png) | ![Sổ Thu và Chi SellerHub](docs/screenshots/finance.png) |

| Cài đặt & Đồng bộ (`Cài đặt`) | Giao diện Điện thoại (Mobile PWA) |
| :---: | :---: |
| ![Cài đặt SellerHub](docs/screenshots/settings.png) | <img src="docs/screenshots/mobile.png" alt="Giao diện Mobile SellerHub" width="280" /> |

---

## Tổng quan kiến trúc

```mermaid
flowchart LR
  User["Người dùng (Desktop / Mobile PWA)"] --> UI["React 19 UI + Service Worker (Workbox)"]
  UI --> Store["useSellerStore Hook"]
  Store --> DB["IndexedDB (SellerHubLocalDB / Dexie)"]
  UI --> Crypto["Web Crypto API (PBKDF2 + AES-256-GCM) & Offline TOTP"]
  Store --> SyncHook["useCloudSync Hook (Auto-debounce + Conflict Check)"]
  Crypto --> SyncHook
  SyncHook -->|"/api/sync (GET / PUT / DELETE)"| PagesFn["Cloudflare Pages Function (functions/api/sync.ts)"]
  PagesFn --> KV["Cloudflare KV (SELLERHUB_SYNC_KV)"]
```

Xem chi tiết kỹ thuật (cấu trúc bảng IndexedDB, mô hình mã hóa và giao thức đồng bộ) tại [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Bắt đầu nhanh

### Dành cho người dùng cuối (Dùng trực tiếp / Cài app)

Bạn có thể truy cập trực tiếp địa chỉ đang triển khai (ví dụ [`https://sh.phodev.xyz`](https://sh.phodev.xyz)) để dùng thử ngay với dữ liệu mẫu. Khi bắt đầu bán thật, vào **Cài đặt → Sao lưu & Dữ liệu → Thao tác → Xóa sạch dữ liệu** để làm sạch kho.

- **iPhone / iPad (Safari)**: Mở trang web bằng Safari → bấm nút **Chia sẻ** → chọn **Thêm vào Màn hình chính** (*Add to Home Screen*).
- **Android (Chrome)**: Mở bằng Chrome → bấm **Cài app** (hoặc menu `⋮` → **Thêm vào Màn hình chính**).
- **Máy tính (Chrome / Edge)**: Bấm biểu tượng cài đặt trên thanh địa chỉ hoặc vào **Cài đặt → Hiển thị & Riêng tư → Cài đặt ứng dụng**.

Xem hướng dẫn chi tiết từng bước (ghép mã đồng bộ, nhập lô, Add Slot...) tại [docs/USER_GUIDE.md](docs/USER_GUIDE.md).

### Dành cho lập trình viên (Chạy local)

#### Yêu cầu môi trường
- **Node.js 22** (đồng bộ với môi trường CI trong [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)) và **npm**

#### Chạy môi trường phát triển

```bash
# 1. Clone repository
git clone https://github.com/phohoccode/seller-hub.git
cd seller-hub

# 2. Cài đặt dependencies
npm ci

# 3. Khởi động Vite dev server (http://localhost:5188)
npm run dev
```

#### Build & Xem thử bản production

```bash
# Kiểm tra TypeScript và build thư mục dist/ kèm PWA Service Worker
npm run build

# Xem thử bản static build qua Vite
npm run preview

# Chạy thử full-stack gồm Cloudflare Pages Function /api/sync (cần cấu hình KV trên Wrangler)
npm run pages:dev
```

> [!IMPORTANT]
> **Lưu ý về Cloud Sync khi chạy local:** `npm run dev` chỉ phục vụ phần giao diện frontend trên cổng `5188`; endpoint `/api/sync` chỉ hoạt động khi chạy qua `npm run pages:dev` hoặc deploy lên Cloudflare Pages đã gắn binding `SELLERHUB_SYNC_KV`. Xem thêm tại [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) và [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

---

## Hệ thống tài liệu

| Tài liệu | Nội dung |
| :--- | :--- |
| [README.md](README.md) | Tài liệu giới thiệu chính bằng tiếng Anh |
| [docs/USER_GUIDE.md](docs/USER_GUIDE.md) | Hướng dẫn sử dụng cho người dùng cuối (cài PWA, đồng bộ, nhập lô, quy trình bán) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Kiến trúc hệ thống, schema IndexedDB, mã hóa và giao thức đồng bộ |
| [docs/CONFIGURATION.md](docs/CONFIGURATION.md) | Cấu hình Wrangler, Vite, HTTP headers và khóa lưu trữ trên trình duyệt |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Hướng dẫn chạy thử và deploy lên Cloudflare Pages / GitHub Actions |
| [CHANGELOG.md](CHANGELOG.md) | Lịch sử thay đổi đối chiếu từ lịch sử commit |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Hướng dẫn thiết lập môi trường và đóng góp mã nguồn |
| [SECURITY.md](SECURITY.md) | Phạm vi bảo mật, mô hình mã hóa và cách báo cáo lỗ hổng |
| [SUPPORT.md](SUPPORT.md) | Kênh hỗ trợ, đặt câu hỏi và báo lỗi |
| [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) | Danh sách giấy phép thư viện bên thứ ba và font chữ sử dụng |

---

## Hạn chế hiện tại

- **Giao diện chỉ có tiếng Việt**: Toàn bộ nhãn giao diện, thông báo và dữ liệu mẫu mặc định hiện sử dụng tiếng Việt (`<html lang="vi">`).
- **Chưa có bộ test tự động**: Dự án hiện kiểm tra bằng lệnh `tsc --noEmit && vite build` (`npm run build`), chưa cấu hình unit test hay E2E test runner trong `package.json`.
- **Dữ liệu cục bộ không mã hóa trên máy**: IndexedDB và khóa `sellerhub.cloudSync.v1` trong `localStorage` được lưu trực tiếp trên trình duyệt; cơ chế mã hóa AES-256-GCM chỉ áp dụng cho gói dữ liệu gửi lên Cloud Sync.
- **Chưa có rate limiting tại Worker**: Endpoint [`functions/api/sync.ts`](functions/api/sync.ts) giới hạn kích thước payload 10 MiB và kiểm tra SHA-256 dạng constant-time, nhưng chưa cài đặt cơ chế giới hạn tốc độ gọi API theo IP.

---

## Giấy phép

Repository hiện **chưa có tệp `LICENSE`** (`package.json` đang đặt `"private": true`). Cho đến khi chủ sở hữu dự án bổ sung giấy phép chính thức, mọi quyền đối với mã nguồn mặc định thuộc về chủ sở hữu và không nên mặc định coi đây là phần mềm mã nguồn mở tự do.
