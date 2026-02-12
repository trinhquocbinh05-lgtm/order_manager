# 🏭 Factory Management System

Hệ thống quản lý nhà máy toàn diện (All-in-one Factory Management), tích hợp quản lý đơn hàng mua sắm, bảo trì tài sản, phê duyệt và quản lý nhân sự.

---

## 📚 Tài Liệu Liên Quan

| Tài liệu | Mô tả |
|---|---|
| [DEVELOPMENT_GUIDE.md](./DEVELOPMENT_GUIDE.md) | Cấu trúc dự án, luồng chạy, kiến trúc hệ thống |
| [CHANGELOG.md](./CHANGELOG.md) | Nhật ký thay đổi, tính năng mới & bug fixes |
| [BACKEND_STRATEGY.md](./BACKEND_STRATEGY.md) | Chiến lược backend & tích hợp Supabase |

---

## 🚀 Cài Đặt & Chạy (Quick Start)

### Yêu cầu
- **Node.js** v16 trở lên
- **npm** v8 trở lên

### Bước 1: Cài đặt thư viện
```bash
npm install
```

### Bước 2: Cấu hình môi trường (Tùy chọn)
Tạo file `.env` ở thư mục gốc nếu muốn kết nối backend Supabase thật:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

> **Nếu KHÔNG tạo file `.env`**: Hệ thống tự động chạy ở **Chế Độ Demo** — toàn bộ dữ liệu xác thực sẽ dùng tài khoản giả lập (mock), không cần backend.

### Bước 3: Chạy Dev Server
```bash
npm run dev
```
Truy cập: **http://localhost:5173**

---

## 🔐 Hướng Dẫn Đăng Nhập (Login)

### Cách hệ thống xác thực hoạt động

Ứng dụng hỗ trợ **2 chế độ song song (Hybrid Auth)**:

| Chế độ | Khi nào? | Dữ liệu lưu ở đâu? |
|---|---|---|
| **Demo Mode** | Khi `.env` KHÔNG có `VITE_SUPABASE_URL` hoặc giá trị là rỗng | Phiên đăng nhập lưu **localStorage** của trình duyệt |
| **Supabase Mode** | Khi `.env` có URL & Key hợp lệ | Phiên đăng nhập quản lý bởi **Supabase Auth** (JWT token + cookie) |

### Quy trình đăng nhập chi tiết

1. Truy cập `http://localhost:5173` → Tự động chuyển về `/login`.
2. Nhập **Email** và **Mật khẩu**.
3. Hệ thống kiểm tra theo thứ tự ưu tiên:
   - **Bước A**: Kiểm tra mật khẩu tùy chỉnh (nếu Admin đã reset) trong `localStorage` → key: `custom_demo_passwords`.
   - **Bước B**: So khớp với danh sách tài khoản Demo (hardcoded trong `AuthContext.tsx`).
   - **Bước C** (nếu không phải demo): Gọi API `supabase.auth.signInWithPassword()` để xác thực qua Supabase.
4. **Thành công**: Hiển thị thông báo "Chào mừng ..." → chuyển hướng về `/dashboard`.
5. **Thất bại**: Hiển thị thông báo lỗi "Thông tin đăng nhập không chính xác".

### Tài khoản Demo có sẵn

| Email | Mật khẩu | Vai trò | Phòng ban |
|---|---|---|---|
| `admin@factory.vn` | `admin123` | **Admin** (Quản trị viên) | IT |
| `manager@factory.vn` | `manager123` | **Manager** (Quản lý) | Sản xuất |
| `operator@factory.vn` | `operator123` | **Operator** (Vận hành) | Sản xuất |
| `purchaser@factory.vn` | `purchaser123` | **Purchaser** (Mua hàng) | Mua hàng |
| `maintenance@factory.vn` | `maintenance123` | **Maintenance** (Bảo trì) | Bảo trì |

> ⚠️ **Lưu ý**: Mật khẩu Demo **KHÔNG** được gửi lên server. Chúng chỉ được kiểm tra phía client (trong trình duyệt).

### Đăng nhập bằng tài khoản Demo diễn ra thế nào?

1. Bạn nhập email & mật khẩu của tài khoản Demo.
2. Hệ thống so khớp password **ở client-side** (không có API call nào).
3. Nếu đúng, lưu toàn bộ thông tin user vào `localStorage`:
   - Key `demo_user`: JSON chứa tên, email, phòng ban, mã nhân viên.
   - Key `demo_role`: Vai trò (admin/manager/operator/purchaser/maintenance).
4. Lần sau mở trình duyệt, hệ thống đọc lại từ `localStorage` → **không cần đăng nhập lại** (tự động restore phiên).

---

## 📝 Đăng Ký Tài Khoản (Sign Up)

**Hệ thống KHÔNG có trang đăng ký công khai.**

Tài khoản mới chỉ được tạo qua 2 cách:

| Cách | Ai thực hiện? | Chi tiết |
|---|---|---|
| **Trang Admin** `/admin/users` | Chỉ Admin | Admin thêm user mới bằng form trên giao diện. Dữ liệu lưu vào bảng `users` trên Supabase. |
| **Trực tiếp trên Supabase** | Developer/Admin | Tạo user qua Supabase Dashboard hoặc SQL insert. |

Khi tạo user mới qua trang Admin:
- Admin nhập: Họ tên, Email, Phòng ban, Vai trò, Mật khẩu.
- Nếu ở **Demo mode**: Mật khẩu lưu vào `localStorage` (key: `custom_demo_passwords`). User mới có thể đăng nhập ngay bằng email + mật khẩu vừa đặt.
- Nếu ở **Supabase mode**: Dữ liệu insert vào bảng `users` + tạo Auth user trên Supabase.

---

## � Đổi Tài Khoản (Chuyển User)

Để chuyển sang tài khoản khác:

1. **Đăng xuất**: Click vào nút **Đăng xuất** ở sidebar (hoặc menu góc phải).
   - Hệ thống xóa `demo_user` và `demo_role` khỏi `localStorage`.
   - Nếu đang ở Supabase mode, gọi `supabase.auth.signOut()`.
   - Chuyển hướng về `/login`.
2. **Đăng nhập lại** bằng tài khoản khác từ bảng trên.

> 💡 **Mẹo test nhanh**: Mở tab **Ẩn danh** (Incognito) để đăng nhập nhiều tài khoản cùng lúc — vì `localStorage` riêng cho mỗi tab ẩn danh.

---

## 🏠 Dashboard (Tổng Quan)

**Route**: `/dashboard`

Hiển thị tổng quan hoạt động nhà máy:
- **Số đơn chờ duyệt**: Đếm từ bảng `purchase_requests` có `approval_status = 'pending'`.
- **Thiết bị đang sửa**: Đếm `maintenance_requests` có `status = 'in_progress'` hoặc `'open'`.
- **Quá hạn bảo trì**: Đếm `maintenance_requests` có `status = 'overdue'`.
- **Top thiết bị hỏng**: Lấy từ bảng `issue_logs` sắp xếp theo `issue_count` giảm dần.
- **Yêu cầu gần đây**: 5 yêu cầu sửa chữa mới nhất kèm trạng thái.

---

## 🛒 Quản Lý Đơn Hàng (Orders)

### Danh sách đơn hàng — `/orders/list`
- Xem tất cả đơn mua sắm, lọc theo trạng thái (Chờ duyệt / Đã duyệt / Bị từ chối / Nháp).
- Tìm kiếm theo mã đơn, tên vật tư, nhà cung cấp.
- **Inline edit**: Chỉnh sửa trực tiếp ngay trên bảng (nhà cung cấp, mức ưu tiên, ngày dự kiến, danh sách vật tư).
- Thống kê: Tổng đơn, chờ duyệt, đã nhận, giá trị.

### Tạo đơn mua sắm mới — `/orders/create`
1. Nhập tiêu đề, danh mục, nhà cung cấp, ngày mong muốn.
2. Thêm **danh sách vật tư**: Tên, số lượng, đơn vị, giá ước tính.
3. Đính kèm file (nếu cần) — upload lên Supabase Storage.
4. Chọn **Lưu nháp** (draft) hoặc **Gửi duyệt** (pending):
   - **Nháp**: Lưu vào DB với `approval_status = 'draft'`, có thể chỉnh sửa sau.
   - **Gửi duyệt**: Lưu với `approval_status = 'pending'`, đơn sẽ xuất hiện trong trang Phê Duyệt cho Manager/Admin.
5. Dữ liệu lưu vào bảng `purchase_requests` trên Supabase.

### Chỉnh sửa đơn — `/orders/edit/:id`
- Cùng form như tạo mới, điền sẵn dữ liệu từ DB.
- Chỉ chỉnh sửa được đơn ở trạng thái `draft` hoặc `pending`.

---

## ✅ Phê Duyệt (Approvals)

**Route**: `/approvals`

Dành cho **Manager** và **Admin** duyệt các yêu cầu mua sắm.

### Quy trình phê duyệt
1. Nhân viên tạo đơn hàng → Trạng thái `pending`.
2. Quản lý vào trang Phê Duyệt → Thấy danh sách đơn chờ.
3. Chọn **Phê duyệt** (✅) hoặc **Từ chối** (❌), có thể ghi ghi chú.
4. Hệ thống hỗ trợ **phê duyệt 2 cấp**:
   - Cấp 1 (`approver_level1_id`): Duyệt bước đầu.
   - Cấp 2 (`approver_level2_id`): Duyệt cuối cùng (nếu cần).
5. Trạng thái cập nhật realtime trên danh sách đơn hàng.

---

## 🔧 Quản Lý Bảo Trì (Maintenance)

### Danh sách tài sản — `/maintenance/assets`
- Xem tất cả thiết bị nhà máy (máy móc, hệ thống).
- Lọc theo trạng thái: Hoạt động / Đang bảo trì / Hư hỏng / Đã thanh lý.
- Lọc theo danh mục.
- **Xem QR Code** của thiết bị → In ra nhãn dán.
- **In QR Code**: Chọn cỡ giấy (Nhỏ 50×80mm / Vừa 70×100mm / Lớn A6) → In trực tiếp.

### Danh sách yêu cầu sửa chữa — `/maintenance/requests`
- Xem tất cả yêu cầu bảo trì.
- Thống kê: Chờ xử lý, Đang xử lý, Đã hoàn thành, Đã xác nhận.
- Lọc theo trạng thái, ưu tiên.

### Tạo yêu cầu sửa chữa — `/maintenance/create`
1. Chọn **thiết bị** (từ dropdown hoặc quét QR).
2. Mô tả sự cố chi tiết.
3. Chọn mức ưu tiên: Thấp / Trung bình / Cao / Khẩn cấp.
4. Đính kèm hình ảnh (nếu có).
5. Bấm **Gửi yêu cầu** → Dữ liệu lưu vào bảng `maintenance_requests`.

### Quét QR — `/maintenance/scan`
- Mở camera để quét mã QR trên nhãn thiết bị.
- Sau khi quét:
  - Nếu đang từ form tạo yêu cầu → Điền tự động mã thiết bị vào form.
  - Nếu không → Chuyển đến trang tìm kiếm tài sản với mã vừa quét.

---

## 📊 Báo Cáo & Thống Kê (Reports)

**Route**: `/reports`

Trang tổng hợp dữ liệu vận hành:

| Thành phần | Mô tả | Nguồn dữ liệu |
|---|---|---|
| **Stat Cards** | Tổng đơn hàng, Yêu cầu sửa chữa, Số thiết bị, Tổng ngân sách | `purchase_requests`, `maintenance_requests`, `assets` |
| **Biểu đồ Donut** | Đơn hàng theo trạng thái (Chờ duyệt/Đã duyệt/Từ chối/Nháp) | `purchase_requests.approval_status` |
| **Biểu đồ Bar** | Yêu cầu sửa chữa theo mức ưu tiên | `maintenance_requests.priority` |
| **Biểu đồ Line** | Xu hướng theo tháng (đơn mua sắm vs yêu cầu sửa chữa) | `created_at` grouping |
| **Bảng Top** | Thiết bị hư hỏng nhiều nhất | `issue_logs` |

- Có **dropdown chọn năm** để xem xu hướng theo từng năm.

---

## 👤 Quản Trị Người Dùng (Admin)

**Route**: `/admin/users` — **Chỉ Admin mới truy cập được**.

### Chức năng
- Xem danh sách all users (từ bảng `users` trên Supabase).
- **Thêm nhân viên mới**: Nhập họ tên, email, phòng ban, vai trò, mật khẩu.
- **Sửa thông tin**: Chỉnh sửa từng nhân viên.
- **Xóa nhân viên**: Xóa khỏi hệ thống.
- **Reset mật khẩu**:
  - Demo mode: Cập nhật vào `localStorage` key `custom_demo_passwords`.
  - Supabase mode: Cập nhật Auth credentials của user.
- **Hiển thị mật khẩu**: Có nút show/hide mật khẩu demo (chỉ hoạt động ở Demo mode, dùng để test).

---

## ⚙️ Cài Đặt (Settings)

**Route**: `/settings`

3 tab chính:

| Tab | Chức năng |
|---|---|
| **Hồ sơ cá nhân** | Xem và chỉnh sửa: Họ tên, SĐT, Ảnh đại diện, Phòng ban, Mã NV (chỉ xem) |
| **Bảo mật** | Đổi mật khẩu: <br>- **Demo User**: Giả lập thành công (không lưu).<br>- **Real User**: Gọi API Supabase để cập nhật mật khẩu thật. |
| **Giao diện** | Bật/tắt **Dark Mode** — lưu vào `localStorage` key `theme` |

---

## 🔑 Quên Mật Khẩu

**Route**: `/forgot-password`

1. Nhập Email hoặc Mã nhân viên.
2. Bấm **Gửi yêu cầu**.
3. Hệ thống gọi RPC function `submit_password_reset_request` trên Supabase.
4. Hiển thị thông báo "Yêu cầu đã gửi đến quản trị viên".
5. Admin sẽ xem và xử lý yêu cầu reset qua trang Quản Trị Người Dùng.

> ⚠️ Đây KHÔNG phải reset tự động. Yêu cầu được gửi đến Admin, Admin reset thủ công.

---

## 🗂️ Cấu Trúc Dữ Liệu

### Các bảng chính trên Supabase

| Bảng | Mô tả |
|---|---|
| `users` | Danh sách nhân viên (id, email, full_name, department, role_id, employee_id, avatar_url) |
| `roles` | Vai trò hệ thống (admin, manager, operator, purchaser, maintenance) |
| `purchase_requests` | Đơn mua sắm (request_code, item_name, quantity, estimated_price, approval_status, delivery_status,...) |
| `maintenance_requests` | Yêu cầu sửa chữa (request_code, asset_id, issue_description, priority, status,...) |
| `assets` | Danh sách thiết bị (code, name, category, location, status, purchase_date,...) |
| `issue_logs` | Log lỗi thiết bị (asset_name, issue_count) — dùng cho biểu đồ |

### Dữ liệu lưu ở đâu?

| Loại dữ liệu | Lưu ở đâu |
|---|---|
| Tài khoản demo (phiên đăng nhập) | **localStorage** (`demo_user`, `demo_role`) |
| Mật khẩu custom (Admin reset) | **localStorage** (`custom_demo_passwords`) |
| Dark/Light mode | **localStorage** (`theme`) |
| Tất cả business data (đơn hàng, yêu cầu, tài sản,...) | **Supabase PostgreSQL** |
| File đính kèm | **Supabase Storage** |

---

## 🔒 Phân Quyền (RBAC)

| Tính năng | Admin | Manager | Operator | Purchaser | Maintenance |
|---|:---:|:---:|:---:|:---:|:---:|
| Dashboard | ✅ | ✅ | ✅ | ✅ | ✅ |
| Xem đơn hàng | ✅ | ✅ | ✅ | ✅ | ✅ |
| Tạo đơn hàng | ✅ | ✅ | ✅ | ✅ | ❌ |
| Phê duyệt đơn | ✅ | ✅ | ❌ | ❌ | ❌ |
| Xem tài sản | ✅ | ✅ | ✅ | ✅ | ✅ |
| Tạo yêu cầu sửa chữa | ✅ | ✅ | ✅ | ❌ | ✅ |
| Quét QR | ✅ | ✅ | ✅ | ❌ | ✅ |
| Báo cáo | ✅ | ✅ | ✅ | ✅ | ✅ |
| Quản lý người dùng | ✅ | ❌ | ❌ | ❌ | ❌ |
| Cài đặt cá nhân | ✅ | ✅ | ✅ | ✅ | ✅ |

> Phân quyền trang Admin dùng `ProtectedRoute` với `allowedRoles={['admin']}`. Các route khác mặc định cho phép mọi role đã đăng nhập.

---

## 🛠 Công Nghệ Sử Dụng (Tech Stack)

| Layer | Công nghệ |
|---|---|
| **Framework** | React 18, TypeScript, Vite |
| **UI Library** | Ant Design 5 |
| **Styling** | Tailwind CSS + Custom CSS |
| **Charts** | Recharts |
| **Backend/DB** | Supabase (PostgreSQL + Auth + Storage) |
| **State** | React Context API (`AuthContext`) |
| **QR Code** | qrcode.react (tạo) + html5-qrcode (quét) |
| **Routing** | React Router v6 |
| **Date** | Day.js |

---

## 📁 Cấu Trúc Thư Mục

```
src/
├── components/         # Component tái sử dụng (ProtectedRoute, ...)
├── contexts/           # Auth Context (quản lý phiên đăng nhập)
├── layouts/            # MainLayout (Sidebar + Header + Content Area)
├── lib/                # Supabase client config
├── pages/
│   ├── auth/           # Login, ForgotPassword
│   ├── orders/         # OrderList, CreateOrder
│   ├── maintenance/    # AssetList, RequestList, CreateRequest, ScanAsset
│   ├── admin/          # UserManagement
│   ├── Dashboard.tsx
│   ├── Approvals.tsx
│   ├── Reports.tsx
│   └── Settings.tsx
├── types/              # TypeScript interfaces & types
└── App.tsx             # Route configuration
```

---

## 🐛 Debug & Troubleshooting

| Vấn đề | Giải pháp |
|---|---|
| Không đăng nhập được | Kiểm tra email/password demo ở bảng trên. Xóa localStorage (`Ctrl+Shift+J` → Application → Local Storage → Clear) rồi thử lại. |
| Trang trắng sau đăng nhập | Kiểm tra console (F12) xem có lỗi không. Chạy `npm run dev` lại. |
| Dữ liệu không tải | Kiểm tra `.env` có đúng URL Supabase không. Nếu ở Demo mode, dữ liệu chỉ có mock cho auth, business data cần Supabase. |
| Dark mode bị reset | Kiểm tra `localStorage.getItem('theme')` — phải là `'dark'` hoặc `'light'`. |
| Quét QR không hoạt động | Cần cho phép quyền Camera trong trình duyệt. Chỉ hoạt động trên HTTPS hoặc localhost. |

---

*Cập nhật lần cuối: 11/02/2026*
