# TutorConnect

Ứng dụng web tiếng Việt cho học viên, phụ huynh và gia sư. Hai vai trò dùng chung dữ liệu SQLite. Học viên tìm gia sư, gửi yêu cầu theo giờ trống và theo dõi phản hồi. Gia sư quản lý lịch rảnh và xác nhận hoặc từ chối yêu cầu.

## Chạy local

Dùng Node.js 24 và npm. Môi trường đã kiểm tra là Windows, Node.js 24.20.0 và npm 11.19.0. SQLite đi kèm Node qua `node:sqlite`.

```powershell
npm ci
npm run dev
```

Mở [TutorConnect trên máy local](http://127.0.0.1:5173). Một tiến trình Express phục vụ cả API và frontend Vite. Lần chạy đầu tạo `data/tutor.sqlite` và dữ liệu demo. Khi mở lại, ứng dụng tiếp tục dùng cùng tệp. Dừng bằng Ctrl+C trong cửa sổ chạy lệnh.

## Tài khoản dùng thử

Từ trang chủ, chọn **Mở bản đồ gia sư**, hoặc mở mục **Tìm gia sư**. Bấm ghim có số để xem các gia sư tại điểm đó, dùng **Bật GPS** hoặc **Đổi vị trí** để chọn tâm tìm kiếm. Tại **Tài khoản**, chọn **Chọn địa chỉ trên bản đồ** để lưu địa chỉ riêng. Gia sư có thể xác nhận địa điểm công khai trong **Hồ sơ gia sư**. [Mở bản đồ local](http://127.0.0.1:5173/nearby).

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Học viên Lê Minh Anh | hocvien@demo.vn | TutorDemo123! |
| Gia sư Hoàng Thị Mai | giasu@demo.vn | TutorDemo123! |

Tại trang đăng nhập, nút **Học viên** hoặc **Gia sư** điền tài khoản tương ứng. Bấm **Đăng nhập ngay** để vào ứng dụng. Có thể dùng email hoặc số điện thoại của tài khoản. Hai gia sư mẫu khác là Nguyễn Ánh Ngọc và Trần Quốc Bình.

1. Đăng nhập học viên. Vào **Tìm gia sư**, chọn Hoàng Thị Mai, mở hồ sơ rồi **Gửi yêu cầu học**. Chọn ngày và giờ còn trống, gửi form.
2. Dùng cửa sổ riêng tư để đăng nhập gia sư. Mở **Xem yêu cầu**, mở yêu cầu vừa gửi, chọn **Xác nhận lịch** và **Đồng ý**.
3. Tải lại lịch phía học viên để thấy **Đã xác nhận**. Tin nhắn mở từ chi tiết lịch ở cả hai phía.
4. Trong **Lịch học**, chọn **Đã hoàn thành** để thử đánh giá buổi mẫu. Gia sư có thể đánh dấu các buổi đã xác nhận là hoàn thành sau khi hết 90 phút.

## Cấu hình và dữ liệu

Mặc định sử dụng `127.0.0.1:5173` và chế độ demo. Nếu cần đổi cấu hình, sao chép `.env.example` thành `.env` rồi khởi động lại. Tệp này được Node nạp ở phía server.

| Biến | Mặc định | Tác dụng |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Địa chỉ lắng nghe |
| `PORT` | `5173` | Cổng chung của frontend và API |
| `DATABASE_PATH` | `./data/tutor.sqlite` | Đường dẫn SQLite |
| `DEMO_MODE` | `1` | Tạo bộ dữ liệu demo một lần và bật hộp thư OTP local |
| `MAILBOX_DIR` | `./data` | Thư mục lưu hộp thư thử nghiệm ở phía server |

`npm run db:init` tạo schema và seed trước khi chạy nếu cần. Lệnh này có thể chạy lại trên cùng database. Seed có ba hồ sơ gia sư, một học viên, giờ dạy theo tuần, một lịch sắp tới và một lịch đã hoàn thành. Ngày của các buổi mẫu được tính khi tạo database. Giờ học dùng múi giờ Việt Nam.

Khi thử đăng ký hoặc khôi phục mật khẩu, đọc mã ở dòng mới nhất ứng với email và mục đích trong `data/demo-mailbox.txt`. Mã có hiệu lực 5 phút và cho phép 5 lần nhập. Khi `DEMO_MODE=0`, các dữ liệu đã lưu vẫn còn và kênh cấp mã local tắt. Tên đăng nhập, mật khẩu mẫu và hộp thư này dành cho môi trường local.

Ảnh minh chứng của gia sư được lưu trong SQLite. Hãy thử bằng hai ảnh mẫu trong `public/assets`. Sau khi gửi, hồ sơ ở trạng thái **Chờ kiểm tra**. Tài khoản, OTP, tin nhắn, lịch, ảnh và SQLite nằm ngoài Git.

## Triển khai lên Vercel

Chọn thư mục gốc của repo làm Root Directory và Node.js 24.x. Vercel build giao diện bằng Vite và chạy Express từ `api/index.js`. Các trang như `/nearby` mở được trực tiếp.

1. Tạo một database Turso **libSQL** dùng riêng cho ứng dụng. Trong **Settings → Environment Variables** của dự án Vercel, thêm `TURSO_DATABASE_URL` và `TURSO_AUTH_TOKEN` có quyền ghi cho môi trường Production. Dùng database riêng nếu cấu hình Preview.
2. Để gửi mã đăng ký và khôi phục mật khẩu, thêm `RESEND_API_KEY` cùng `OTP_FROM` là địa chỉ gửi thuộc tên miền đã xác minh trên Resend.
3. Nếu triển khai bản demo, đặt `DEMO_MODE=1` để tạo các tài khoản mẫu có mật khẩu công khai. Dùng database riêng cho dữ liệu thật. Vercel mặc định tắt chế độ này.
4. Redeploy sau khi đổi biến môi trường. Mở `/api/session` để kiểm tra. Khi đã nối database, `catalogOnly` là `false`. Schema được tạo tự động. Lần triển khai đầu dùng dữ liệu của database Turso đã chọn.

Nếu chưa đặt URL database, backend chỉ phục vụ danh mục gia sư mẫu để xem trước. Các thao tác ghi trả HTTP 503. Dữ liệu ghi trên bản đã cấu hình được lưu trong Turso.

## Bản build và kiểm thử

```powershell
npm run lint
npm run typecheck
npm test
npm run test:browser
npm start
```

`npm run test:browser` tự chạy build, mở server thử nghiệm ở cổng 5186 và dùng database trong bộ nhớ. Windows tự chọn Chrome nếu cài tại đường dẫn chuẩn trong Program Files. Trên máy dùng Chromium của Playwright, chuẩn bị trình duyệt bằng `npx playwright install chromium`. Có thể chỉ định kênh trình duyệt bằng biến `BROWSER_CHANNEL`.

Để chạy riêng bản production, dùng `npm run build` rồi `npm start` khi cổng 5173 trống. Express phục vụ thư mục `dist` và hỗ trợ mở thẳng URL chi tiết. Kiểm thử khởi động lại dùng database tạm riêng.

## Thiết kế và đối chiếu

- [Mobile – Hoàn thiện](https://www.figma.com/design/DGIzatVq0KAXSdBSmKo5cy/ProjectAppThueGiaSu?node-id=1140-7042)
- [Laptop – Hoàn thiện](https://www.figma.com/design/DGIzatVq0KAXSdBSmKo5cy/ProjectAppThueGiaSu?node-id=1140-7043)
- [Báo cáo triển khai, ma trận màn hình và kết quả kiểm thử](docs/FIGMA_IMPLEMENTATION_REPORT.md)
- [Danh mục gốc trên trang final](docs/figma-inventory.tsv)
