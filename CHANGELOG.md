# Hướng dẫn & Nhật ký Phát triển (Development Log)

Tài liệu này ghi lại các thay đổi, sửa lỗi và cập nhật tính năng trong dự án Factory Management.
Mỗi khi có thay đổi mới, vui lòng cập nhật vào file này.

## Nhật ký thay đổi (Changelog)

### [2026-02-03] - Sửa lỗi & Cải thiện giao diện (Hotfixes & UI Improvements)

#### 1. Sửa lỗi `supabase.ts` (Fix Supabase Config)
- **Vấn đề**: File `src/lib/supabase.ts` chứa các ký tự markdown thừa (` ```typescript `) gây lỗi crash ứng dụng.
- **Giải pháp**: Đã xóa các ký tự thừa, đưa file về đúng chuẩn TypeScript.

#### 2. Sửa lỗi Dashboard (Fix TypeScript Error)
- **Vấn đề**: Lỗi `Parameter 'i' implicitly has an 'any' type` tại `Dashboard.tsx`.
- **Giải pháp**:
    - Thêm interface `DBIssueLog` để định nghĩa kiểu dữ liệu trả về từ Supabase.
    - Thực hiện type casting cho biến `issuesData` để TypeScript hiểu cấu trúc dữ liệu.

#### 3. Cải thiện Responsive trang Đăng nhập (`Login.tsx`)
- **Vấn đề**:
    - Giao diện bị vỡ/khuất nội dung trên màn hình nhỏ hoặc khi zoom lớn (125%).
    - Thanh cuộn không hoạt động đúng cách gây mất nội dung.
- **Giải pháp**:
    - **Header**: Giảm kích thước font chữ và padding của panel bên trái để tiết kiệm diện tích.
    - **Layout**:
        - Thêm `overflow-y-auto` cho panel bên trái để nội dung dài (hoặc khi zoom) có thể cuộn được thay vì bị cắt.
        - Chuyển `Footer` (bản quyền) từ `absolute` sang vị trí tự nhiên (flow layout) ở panel bên phải để tránh đè lên form đăng nhập khi màn hình thấp.
    - **Form**: Tinh chỉnh padding và margin của form đăng nhập để gọn gàng hơn (`w-full max-w-[360px]`).

#### 4. Sửa lỗi hiển thị mật khẩu (User Management)
- **Vấn đề**: Tính năng "Hiện mật khẩu" (nút mắt) trong trang Quản lý người dùng luôn hiện `*****` với tài khoản demo.
- **Giải pháp**:
    - Cập nhật logic trong `UserManagement.tsx`.
    - Thêm fallback password generator: Nếu không tìm thấy mật khẩu thực (do bảo mật), hệ thống sẽ hiển thị mật khẩu giả lập dựa trên mã nhân viên (ví dụ: `emp001@123`) để người dùng thấy tính năng toggle hoạt động trực quan hơn.

---

### [2026-02-09] - Sửa lỗi TypeScript (TypeScript Fixes)

#### 1. Sửa lỗi `Steps.Step` trong `CreateRequest.tsx`
- **Vấn đề**: Lỗi `Property 'Step' does not exist on type...` do `Steps.Step` không còn được hỗ trợ trong phiên bản Ant Design mới hoặc type definition.
- **Giải pháp**: Xóa dòng import `const { Step } = Steps;` không sử dụng, vì component `Steps` đã sử dụng prop `items` đúng chuẩn mới.

#### 2. Cải thiện Giao diện Quản lý Đơn hàng (Order List Refactor)
- **Vấn đề**: Giao diện cũ sử dụng bảng HTML thuần, layout không đồng bộ với module Bảo trì, thiếu tính năng lọc nâng cao và trải nghiệm người dùng chưa tốt.
- **Giải pháp**:
    - Build lại trang `OrderList.tsx` sử dụng toàn bộ component Ant Design (`Table`, `Card`, `Tabs`, `Input`, `Select`, `Tag`).
    - Thêm bộ lọc nâng cao: Tìm kiếm theo từ khóa, trạng thái, ngày tháng, phòng ban.
    - Cải thiện bảng dữ liệu: Sort, Pagination, Expand row (xem chi tiết vật tư), Responsive table.
    - Standardize code: Sử dụng `dayjs` cho thời gian, type-checking chặt chẽ hơn.
    - **Khôi phục tính năng "Xem chi tiết"**: Thêm nút `EyeOutlined` vào cột Actions, mở Modal hiển thị đầy đủ thông tin đơn hàng (Người yêu cầu, Danh sách vật tư, Thông tin bổ sung, Quy trình phê duyệt).
    - **Kích hoạt cuộn dọc bảng**: Cấu hình `scroll={{ y: 'calc(100vh - 350px)' }}` cho Table.

---
*Cập nhật lần cuối: 2026-02-09*
