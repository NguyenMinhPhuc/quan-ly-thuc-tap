# Sổ thực tập

Công cụ quản lý thực tập nhiều đợt, viết bằng HTML, CSS và JavaScript thuần. Mở là chạy, không cần cài đặt hay build.

- **Admin**: thả file danh sách để tạo đợt, giao việc, theo dõi tiến độ, chấm điểm, tổng hợp kết quả, xem thống kê và so sánh các đợt.
- **Sinh viên**: xem việc của mình, nộp kết quả, ghi nhật ký, xem điểm và nhận xét.

## Hai chế độ lưu dữ liệu

| | Dùng thử | Firebase (đang dùng) |
|---|---|---|
| Dữ liệu nằm ở | Trình duyệt đang mở | Máy chủ Firebase |
| Sinh viên đăng nhập từ máy của mình | Không | Có |
| Đăng nhập bằng | MSSV và mật khẩu được cấp | Email và mật khẩu tự đặt |
| Bật bằng cách | Đặt `TT_FIREBASE = null` trong `js/config.js` | Điền cấu hình trong `js/config.js` |

Để dùng thật trên GitHub Pages cần chế độ Firebase. Dữ liệu ở chế độ dùng thử không tự chuyển sang Firebase.

## Đưa lên GitHub Pages

Vào **Settings > Pages** của repo, chọn **Deploy from a branch**, nhánh `main`, thư mục `/ (root)`, rồi bấm Save. Trang sẽ ở `https://nguyenminhphuc.github.io/quan-ly-thuc-tap/`.

## Firebase

Project trên Firebase Console có tên "Firebase app", mã `studio-320185908-eb66c`, dùng Authentication (Email/Password) và Cloud Firestore. `firebase.json` khai báo cả hai, nên triển khai bằng lệnh:

```bash
npx -y firebase-tools@latest login
npx -y firebase-tools@latest deploy --only auth,firestore:rules
```

Lệnh này thay toàn bộ quy tắc Firestore đang có của project. Nếu project còn dùng cho ứng dụng khác, hãy gộp quy tắc trước.

**Đặt Admin (làm một lần):** trong Firebase Console, mở Firestore, tạo collection `admins`, thêm một document có Document ID là email của bạn, viết thường. Ứng dụng không cho ai tự thêm mình vào đây.

**Đăng nhập lần đầu** (cả Admin và sinh viên): bấm "Lần đầu đăng nhập hoặc quên mật khẩu", nhập email, sao chép liên kết trong thư rồi dán vào trang để đặt mật khẩu. Không bấm thẳng vào liên kết: thư của project này gửi liên kết với `apiKey` trống nên trang mặc định của Firebase báo "The selected page mode is invalid". Sinh viên phải dùng đúng email trong file danh sách. Email chưa xác minh thì không vào được, nên người khác không thể mạo danh.

Cấu hình trong `js/config.js` không phải mật khẩu; quyền truy cập do `firestore.rules` quyết định.

## File danh sách

Nhận `.xlsx` và `.csv`. Công cụ tự tìm hàng tiêu đề (có thể có vài dòng tên trường, tên khoa phía trên) và khớp cột theo tên, thứ tự cột không quan trọng. Bắt buộc có cột **MSSV** và cột **họ tên**; chế độ Firebase cần thêm cột **Email**. Cột lạ vẫn được giữ và hiện trong hồ sơ sinh viên. File thử: `mau/danh-sach-mau.xlsx` (dữ liệu giả).

Tải lại file vào đợt đã có sẽ cập nhật thông tin và thêm bạn mới, giữ nguyên việc, điểm và nhật ký. Bạn không còn trong file mới vẫn được giữ lại.

> **Repo này công khai.** Không commit file danh sách thật, file kết quả hay file sao lưu. `.gitignore` đã chặn `.xlsx`, `.csv` và `sao-luu-*.json`.

## Vai trò và tách việc

1. Mục **Vai trò**: bấm vào ô để gán vai trò cho từng bạn. Nếu file danh sách có cột **Vai trò** (nhiều vai trò cách nhau bằng dấu phẩy) thì công cụ gán sẵn.
2. **Mẫu tách việc** ở cùng trang: danh sách các bước, vai trò phụ trách, giai đoạn và hệ số. Các bước cùng giai đoạn làm song song.
3. Bấm **Tách việc theo vai trò**, nhập tên công việc lớn và hạn chung. Công cụ chia hạn theo giai đoạn và chọn người đang ít việc nhất trong mỗi vai trò. Admin xem lại, sửa nếu cần rồi giao một lượt.

Vai trò và mẫu lưu theo từng đợt; đợt mới lấy lại từ đợt gần nhất.

## Cách tính

- Điểm trung bình = tổng (điểm × hệ số) / tổng hệ số, chỉ tính việc đã hoàn thành và có điểm.
- Điểm tổng kết lấy theo điểm trung bình, trừ khi Admin nhập điểm riêng trong hồ sơ.
- Xếp loại: từ 9 Xuất sắc, từ 8 Giỏi, từ 7 Khá, từ 5 Trung bình, dưới 5 Không đạt. Sửa ở `GRADES` trong `js/model.js`.

## Mã nguồn

| File | Việc |
|---|---|
| `js/xlsx.js`, `js/roster.js` | Đọc file và nhận diện danh sách |
| `js/model.js` | Trạng thái, điểm, tổng hợp, kiểm tra dữ liệu nhập |
| `js/team.js`, `js/views-team.js` | Vai trò, mẫu và cách tách việc |
| `js/store-local.js`, `js/store-firebase.js` | Hai nơi lưu, cùng một bộ hàm |
| `js/views-admin.js`, `js/views-student.js`, `js/charts.js`, `js/ui.js` | Giao diện |
| `js/app.js` | Điều phối |
| `firestore.rules` | Phân quyền phía Firebase |

Chạy kiểm thử: `node --test tests/*.test.js`

Thử với Firebase giả lập: `npx firebase-tools emulators:start --project demo-tt`, rồi đặt trong `js/config.js` (đừng commit): `{ apiKey: 'fake', projectId: 'demo-tt', emulators: { auth: '127.0.0.1:9099', firestore: '127.0.0.1:8080' } }`.

Phông chữ Be Vietnam Pro (SIL OFL, xem `fonts/LICENSE`). Thư viện Firebase JS SDK 13.5.1 (Apache 2.0) nằm trong `vendor/firebase`.
