# Sổ thực tập

Công cụ quản lý thực tập nhiều đợt, viết bằng HTML, CSS và JavaScript thuần. Mở là chạy, không cần cài đặt hay build.

- **Admin**: thả file danh sách để tạo đợt, giao việc, theo dõi tiến độ, chấm điểm, tổng hợp kết quả, xem thống kê và so sánh các đợt.
- **Sinh viên**: xem việc của mình, nộp kết quả, ghi nhật ký, xem điểm và nhận xét.

## Hai chế độ lưu dữ liệu

| | Dùng thử (mặc định) | Firebase |
|---|---|---|
| Dữ liệu nằm ở | Trình duyệt đang mở | Máy chủ Firebase |
| Sinh viên đăng nhập từ máy của mình | Không | Có |
| Đăng nhập bằng | MSSV và mật khẩu được cấp | Google, hoặc email và mật khẩu tự đặt |
| Bật bằng cách | Không cần làm gì | Điền `js/config.js` |

Để dùng thật trên GitHub Pages cần chế độ Firebase. Dữ liệu ở chế độ dùng thử không tự chuyển sang Firebase.

## Đưa lên GitHub Pages

Vào **Settings > Pages** của repo, chọn **Deploy from a branch**, nhánh `main`, thư mục `/ (root)`, rồi bấm Save. Trang sẽ ở `https://nguyenminhphuc.github.io/quan-ly-thuc-tap/`.

## Cài Firebase (làm một lần)

1. Vào [Firebase Console](https://console.firebase.google.com/), tạo một project (gói Spark miễn phí là đủ).
2. **Authentication > Sign-in method**: bật **Google** và **Email/Password**.
3. **Authentication > Settings > Authorized domains**: thêm `nguyenminhphuc.github.io`.
4. **Firestore Database**: tạo database ở production mode. Mở tab **Rules**, dán toàn bộ nội dung file `firestore.rules`, bấm **Publish**.
5. Cũng trong Firestore, tạo collection `admins`, thêm một document có **Document ID là email của bạn, viết thường**. Document không cần trường nào.
6. **Project settings > Your apps**: thêm một Web app, chép các giá trị cấu hình vào `js/config.js` rồi push. Các giá trị này không phải mật khẩu; quyền truy cập do `firestore.rules` quyết định.

Sinh viên đăng nhập bằng đúng email trong file danh sách. Bạn nào không dùng Google thì bấm "Lần đầu đăng nhập hoặc quên mật khẩu" để nhận liên kết đặt mật khẩu qua email.

## File danh sách

Nhận `.xlsx` và `.csv`. Công cụ tự tìm hàng tiêu đề (có thể có vài dòng tên trường, tên khoa phía trên) và khớp cột theo tên, thứ tự cột không quan trọng. Bắt buộc có cột **MSSV** và cột **họ tên**; chế độ Firebase cần thêm cột **Email**. Cột lạ vẫn được giữ và hiện trong hồ sơ sinh viên. File thử: `mau/danh-sach-mau.xlsx` (dữ liệu giả).

Tải lại file vào đợt đã có sẽ cập nhật thông tin và thêm bạn mới, giữ nguyên việc, điểm và nhật ký. Bạn không còn trong file mới vẫn được giữ lại.

> **Repo này công khai.** Không commit file danh sách thật, file kết quả hay file sao lưu. `.gitignore` đã chặn `.xlsx`, `.csv` và `sao-luu-*.json`.

## Cách tính

- Điểm trung bình = tổng (điểm × hệ số) / tổng hệ số, chỉ tính việc đã hoàn thành và có điểm.
- Điểm tổng kết lấy theo điểm trung bình, trừ khi Admin nhập điểm riêng trong hồ sơ.
- Xếp loại: từ 9 Xuất sắc, từ 8 Giỏi, từ 7 Khá, từ 5 Trung bình, dưới 5 Không đạt. Sửa ở `GRADES` trong `js/model.js`.

## Mã nguồn

| File | Việc |
|---|---|
| `js/xlsx.js`, `js/roster.js` | Đọc file và nhận diện danh sách |
| `js/model.js` | Trạng thái, điểm, tổng hợp, kiểm tra dữ liệu nhập |
| `js/store-local.js`, `js/store-firebase.js` | Hai nơi lưu, cùng một bộ hàm |
| `js/views-admin.js`, `js/views-student.js`, `js/charts.js`, `js/ui.js` | Giao diện |
| `js/app.js` | Điều phối |
| `firestore.rules` | Phân quyền phía Firebase |

Chạy kiểm thử: `node --test tests/*.test.js`

Thử với Firebase giả lập: `npx firebase-tools emulators:start --project demo-tt`, rồi đặt trong `js/config.js` (đừng commit): `{ apiKey: 'fake', projectId: 'demo-tt', emulators: { auth: '127.0.0.1:9099', firestore: '127.0.0.1:8080' } }`.

Phông chữ Be Vietnam Pro (SIL OFL, xem `fonts/LICENSE`). Thư viện Firebase JS SDK 13.5.1 (Apache 2.0) nằm trong `vendor/firebase`.
