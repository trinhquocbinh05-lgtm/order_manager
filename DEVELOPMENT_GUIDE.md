# Hướng Dẫn Phát Triển (Development Guide)

Tài liệu này mô tả cấu trúc dự án và các luồng nghiệp vụ chính (Page Flows) trong ứng dụng **Factory Management**.
Mục tiêu: Giúp developer mới (và chính bạn trong tương lai) nhanh chóng nắm bắt cách hệ thống vận hành.

## 1. Cấu Trúc Dự Án (Project Structure)

```
src/
├── components/         # Các UI component tái sử dụng (Button, Card, ProtectedRoute...)
├── contexts/           # Global State (AuthContext, ThemeContext...)
├── layouts/            # Cấu trúc trang chung (MainLayout: Sidebar + Header + Content)
├── lib/                # Cấu hình thư viện bên thứ 3 (supabase.ts)
├── pages/              # Màn hình giao diện (Page-level components)
│   ├── auth/           # Login, ForgotPassword
│   ├── orders/         # Quản lý Đơn hàng (Mua sắm)
│   ├── maintenance/    # Quản lý Bảo trì & Tài sản
│   ├── admin/          # Trang quản trị (UserManagement...)
│   └── Dashboard.tsx   # Trang chủ
├── types/              # TypeScript Definitions (Interface, Type)
└── App.tsx             # Định tuyến luồng trang (Router Configuration)
```

## 2. Luồng Xác Thực (Authentication Flow)

Ứng dụng hỗ trợ 2 chế độ đăng nhập song song (Hybrid Mode):

1.  **Supabase Auth** (Production Mode): Kết nối với backend thật.
2.  **Demo Mode** (Development Mode): Sử dụng dữ liệu giả lập (Mock Data) khi chưa cấu hình Supabase.

**Quy trình:**
- Người dùng vào `/login`.
- Nhập Email/Password.
- Hệ thống kiểm tra:
    - Nếu là tài khoản Demo (ví dụ: `admin@factory.vn`): Kiểm tra trong `demoUsers` (file `AuthContext.tsx`).
    - Nếu là tài khoản Thường: Gọi API Supabase `signInWithPassword`.
- **Thành công**: Lưu session, chuyển hướng về `/dashboard`.
- **Thất bại**: Hiển thị thông báo lỗi.

> **Lưu ý**: Mật khẩu Demo được "giả lập" hiển thị trong trang Admin User Management để tiện test tính năng "Show Password".

## 3. Luồng Điều Hướng (Navigation & Routing)

Tất cả route được định nghĩa trong `src/App.tsx`.

### 3.1. Route Bảo Vệ (Protected Routes)
Hầu hết các trang đều nằm trong `MainLayout` và được bọc bởi `<ProtectedRoute>`.
- **Logic**: Nếu chưa đăng nhập (`!user`), tự động chuyển hướng về `/login`.
- **Phân quyền (RBAC)**: Một số trang chỉ dành cho role cụ thể.
    - Ví dụ: Trang **Quản trị người dùng** (`/admin/users`) chỉ cho phép role `admin` truy cập.

### 3.2. Các Phân Hệ Chính (Key Modules)

#### A. Tổng Quan (Dashboard)
- **Route**: `/dashboard`
- **Chức năng**: Hiển thị thống kê nhanh (Số đơn hàng, Yêu cầu bảo trì, Biểu đồ...).
- **Dữ liệu**: Lấy từ Supabase hoặc Mock Data tùy cấu hình.

#### B. Quản Lý Bảo Trì (Maintenance)
- **Danh sách yêu cầu**: `/maintenance/requests`
    - Xem danh sách các sự cố máy móc.
    - Lọc theo trạng thái (Mới, Đang xử lý, Hoàn thành).
- **Tạo yêu cầu mới**: `/maintenance/create`
    - Form nhập thông tin sự cố.

#### C. Quy Trình Phê Duyệt (Approvals)
- **Route**: `/approvals`
- **Chức năng**: Nơi Manager/Admin duyệt các yêu cầu (Mua sắm hoặc Bảo trì).
- **Luồng**:
    1. Nhân viên tạo yêu cầu -> Trạng thái "Pending".
    2. Quản lý vào trang Approvals -> Chọn "Phê duyệt" hoặc "Từ chối".
    3. Trạng thái cập nhật -> Thông báo cho nhân viên.

#### D. Quản Trị Hệ Thống (Admin)
- **Quản lý người dùng**: `/admin/users`
    - Thêm/Sửa/Xóa nhân viên.
    - Reset mật khẩu (Giả lập cập nhật LocalStorage trong chế độ Demo).

## 4. Ghi Chú Cho Developer

- **Thêm trang mới**:
    1. Tạo file component trong `src/pages/`.
    2. Khai báo route mới trong `src/App.tsx`.
    3. Thêm item vào Sidebar (file `src/layouts/MainLayout.tsx`).

- **Chế độ Demo**:
    - Để test nhanh mà không cần Backend, hãy đảm bảo `VITE_SUPABASE_URL` trong `.env` để trống hoặc set logic `isConfigured = false`.

---
*Tài liệu này được cập nhật lần cuối vào ngày 03/02/2026*
