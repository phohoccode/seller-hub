# SellerHub

**SellerHub** là ứng dụng quản lý bán hàng gọn nhẹ, trực quan dành cho người kinh doanh sản phẩm số (tài khoản, key bản quyền, mail gốc, dịch vụ nâng slot chính chủ). Toàn bộ quy trình từ nhập kho, xuất bán, lấy mã 2FA, bảo hành, nhắc gia hạn cho đến theo dõi thu chi & lãi ròng hằng ngày đều nằm gọn trên một màn hình — dùng mượt trên cả máy tính lẫn điện thoại, hoạt động ngay cả khi mất mạng.

---

## Dành cho ai?

- **Người bán lẻ / shop cá nhân** kinh doanh tài khoản số (ChatGPT Plus, Gemini Pro/Ultra, CapCut Pro, Netflix, Spotify, VPN, acc game...) cần kiểm soát tồn kho, hạn sử dụng và lịch sử bán cho từng khách.
- **Người bán key kích hoạt & dịch vụ Add Slot (nâng cấp trên mail khách)** cần theo dõi đơn chờ bên thứ 3 xử lý, tiền vốn chi ra và tiền thu từ khách.
- **Người cần thay thế ghi chú rời rạc hoặc file Excel phức tạp** bằng một công cụ bấm chạm nhanh: chốt đơn là có sẵn tin nhắn giao khách, xem được mã 2FA 6 số ngay lập tức, tách bạch khoản khách **Chờ thanh toán** và tiền **Đã thu**.

---

## Giao diện & Tính năng chính

### 1. Tổng quan hoạt động trong ngày
Theo dõi nhanh doanh thu hôm nay, lãi bán hàng, công nợ đang chờ khách thanh toán, tồn kho sẵn sàng, danh sách mục **Cần xử lý ngay** (chờ thu tiền / sắp hết hạn) và **Top sản phẩm 7 ngày**.

![Tổng quan SellerHub](docs/screenshots/dashboard.png)

---

### 2. Quản lý Kho hàng
- Quản lý tài khoản theo nhiều định dạng khác nhau (`Email | Mật khẩu | 2FA | Mail khôi phục`, `Username | Mật khẩu`, `Key kích hoạt`, hoặc tự tùy chỉnh cột).
- Hỗ trợ **Thêm mới** từng mục (có sẵn nút **tạo mật khẩu mạnh 18 ký tự** và sao chép nhanh) hoặc **Nhập lô** hàng loạt từ danh sách copy sẵn.
- Tự động đánh dấu tài khoản có **2FA**, theo dõi hạn dùng trong kho, ngày nhập hàng, báo lỗi và đồng bộ trạng thái khóa sang các mục liên quan.

![Kho hàng SellerHub](docs/screenshots/inventory.png)

---

### 3. Kho Mail & Công cụ 2FA
- Lưu trữ mail gốc chưa sử dụng, theo dõi danh sách mail đã nâng gói đưa sang Kho hàng hoặc đã bán lẻ.
- Tích hợp sẵn bộ công cụ trong menu **Thao tác**: **Lấy mã 2FA (6 số)** trực tiếp theo thời gian thực, **Tạo mật khẩu mạnh**, **Kiểm tra nhanh danh sách Mail** và **Nhập lô Mail hàng loạt**.

![Kho Mail SellerHub](docs/screenshots/mails.png)

---

### 4. Bán nhanh & Chốt đơn trong vài giây
- Chọn sản phẩm từ kho (hoặc chuyển sang tab **Add Slot (Mail khách)**), tự tính giá vốn & lãi ước tính.
- **Gợi ý khách quen** 1 chạm giúp tự điền nhanh tên khách, Zalo/Telegram và email đã lưu.
- Hỗ trợ chọn **Chờ thanh toán** (cho khách kiểm tra tài khoản trước khi chuyển khoản) mà chưa cộng nhầm vào doanh thu cho đến khi bấm xác nhận đã thu tiền.
- Tự động ghép sẵn mẫu tin nhắn bàn giao chuyên nghiệp để sao chép gửi khách.

![Bán nhanh SellerHub](docs/screenshots/quick-sell.png)

---

### 5. Đơn hàng & Bảo hành
- Theo dõi toàn bộ đơn đang sử dụng, đơn chờ lên slot bên thứ 3, đơn chờ thanh toán và lịch sử đơn đã kết thúc.
- Lọc nhanh theo trạng thái, sản phẩm, sắp xếp **Hạn gần nhất** và hiển thị ghi chú ngay trên từng đơn.
- Thao tác nhanh ngay trên mỗi dòng đơn: **Gia hạn**, **Giao** (copy tin bàn giao), **Xem tài khoản / Mã 2FA**, **Copy tin nhắc gia hạn**, **Copy tin gửi bên thứ 3**, **Chỉnh sửa thông tin đơn**, **Đổi bảo hành / Hoàn tiền** và **Thu hồi**.

![Đơn hàng và Bảo hành SellerHub](docs/screenshots/sales.png)

---

### 6. Sổ Thu & Chi
- Tự động ghi nhận doanh thu, chi nhập kho, chi bên thứ 3 và tiền hoàn bảo hành; cho phép ghi thêm các khoản thu/chi thủ công (quảng cáo, chi phí công cụ...).
- Tổng hợp rõ **Tổng Thu**, **Tổng Chi**, **Chênh lệch Thu – Chi** và **Lãi bán hàng** theo ngày, 7 ngày, trong tháng hoặc toàn bộ lịch sử.

![Sổ Thu và Chi SellerHub](docs/screenshots/finance.png)

---

### 7. Cài đặt, Tùy chỉnh Sản phẩm & Đồng bộ đa thiết bị
- Tự tạo và tùy chỉnh danh mục sản phẩm (giá nhập/bán mặc định, hạn bảo hành, định dạng tài khoản và mẫu tin nhắn giao khách riêng cho từng sản phẩm).
- Bật/tắt **Giao diện tối**, **Chế độ riêng tư** (làm mờ số tiền & mật khẩu khi đứng cạnh người khác), chỉnh ngưỡng cảnh báo sắp hết hạn.
- Hỗ trợ **Đồng bộ giữa máy tính và điện thoại** bằng mã bảo mật riêng, kèm **Tải bản sao lưu** và **Xuất bảng tính (CSV)**.

![Cài đặt SellerHub](docs/screenshots/settings.png)

---

### 8. Tối ưu cho Điện thoại (Mobile)
Giao diện tự động sắp xếp thành dạng thẻ dọc gọn gàng, thanh điều hướng nằm dưới đáy dễ bấm bằng một tay và bộ lọc 2 cột gọn gàng trên màn hình nhỏ.

<p align="center">
  <img src="docs/screenshots/mobile.png" alt="Giao diện Mobile SellerHub" width="360" />
</p>

---

## Cách cài đặt & sử dụng

Bạn có thể sử dụng SellerHub ngay mà **không cần đăng ký tài khoản** bằng một trong các cách sau:

### Cách 1: Dùng trực tiếp trên trình duyệt
1. Mở trình duyệt (Chrome, Safari, Edge...) trên máy tính hoặc điện thoại và truy cập địa chỉ trang web của bạn (ví dụ: **`https://sh.phodev.xyz`**).
2. Chọn vào màn hình và bắt đầu nhập sản phẩm hoặc dùng thử ngay với bộ dữ liệu mẫu có sẵn (có thể xóa sạch dữ liệu mẫu trong **Cài đặt → Sao lưu & Dữ liệu → Thao tác → Xóa sạch dữ liệu** khi bắt đầu bán thật).

### Cách 2: Cài thành ứng dụng trên Điện thoại & Máy tính (Dùng cả khi mất mạng)
- **Trên iPhone / iPad (Safari)**:
  1. Mở trang web bằng **Safari**.
  2. Bấm biểu tượng **Chia sẻ** (hình ô vuông có mũi tên hướng lên ở thanh dưới cùng).
  3. Cuộn xuống chọn **Thêm vào Màn hình chính** (*Add to Home Screen*) → bấm **Thêm**.
- **Trên Android (Chrome)**:
  1. Mở trang web bằng **Chrome**.
  2. Bấm nút **Cài app** ở góc trên bên phải (hoặc bấm nút menu `⋮` → chọn **Cài đặt ứng dụng** / **Thêm vào Màn hình chính**).
- **Trên Máy tính (Chrome / Edge)**:
  1. Mở trang web, bấm biểu tượng **Cài đặt** ở cuối thanh địa chỉ (hoặc vào mục **Cài đặt → Hiển thị & Riêng tư → Cài đặt ứng dụng**).
  2. Ứng dụng sẽ xuất hiện ngoài màn hình Desktop/Start Menu để mở độc lập như một phần mềm riêng.

### Cách đồng bộ dữ liệu giữa Máy tính và Điện thoại
1. Trên thiết bị đầu tiên, vào **Cài đặt → Đồng bộ giữa các thiết bị**.
2. Bấm **Tạo mã** rồi bấm **Kích hoạt**, sau đó bấm nút **Copy mã đồng bộ** để lưu lại.
3. Trên thiết bị còn lại (điện thoại hoặc máy tính khác), cũng vào **Cài đặt → Đồng bộ giữa các thiết bị**, dán đúng mã vừa lưu vào ô nhập mã rồi bấm **Kích hoạt** — toàn bộ kho hàng, mail, đơn hàng và thu chi sẽ tự động tải về và đồng bộ hai chiều.
