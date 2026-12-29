# Sổ thực tập

Công cụ quản lý thực tập nhiều đợt, viết bằng HTML, CSS và JavaScript thuần. Mở là chạy, không cần cài đặt hay build.

- **Admin**: thả file danh sách để tạo đợt, giao việc, theo dõi tiến độ, trả lời câu hỏi, đặt lịch gặp và điểm danh, xem cảnh báo sớm, chấm điểm, đánh giá cuối đợt, xem thống kê và so sánh các đợt.
- **Sinh viên**: xem việc của mình, nộp kết quả, sửa theo góp ý, hỏi giảng viên, xem lịch gặp, viết nhật ký tuần, xem điểm và lời phê.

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

Mỗi khi `firestore.rules` thay đổi phải chạy lại lệnh này, GitHub Pages không tự làm. Lệnh thay toàn bộ quy tắc Firestore đang có của project. Nếu project còn dùng cho ứng dụng khác, hãy gộp quy tắc trước.

**Đặt Admin (làm một lần):** trong Firebase Console, mở Firestore, tạo collection `admins`, thêm một document có Document ID là email của bạn, viết thường. Ứng dụng không cho ai tự thêm mình vào đây.

**Đăng nhập lần đầu** (cả Admin và sinh viên): bấm "Lần đầu đăng nhập hoặc quên mật khẩu", nhập email, sao chép liên kết trong thư rồi dán vào trang để đặt mật khẩu. Không bấm thẳng vào liên kết: thư của project này gửi liên kết với `apiKey` trống nên trang mặc định của Firebase báo "The selected page mode is invalid". Sinh viên phải dùng đúng email trong file danh sách. Email chưa xác minh thì không vào được, nên người khác không thể mạo danh.

Cấu hình trong `js/config.js` không phải mật khẩu; quyền truy cập do `firestore.rules` quyết định.

## File danh sách

Nhận `.xlsx` và `.csv`. Công cụ tự tìm hàng tiêu đề (có thể có vài dòng tên trường, tên khoa phía trên) và khớp cột theo tên, thứ tự cột không quan trọng. Bắt buộc có cột **MSSV** và cột **họ tên**; chế độ Firebase cần thêm cột **Email**. Cột lạ vẫn được giữ và hiện trong hồ sơ sinh viên. File thử: `mau/danh-sach-mau.xlsx` (dữ liệu giả).

Tải lại file vào đợt đã có sẽ cập nhật thông tin và thêm bạn mới, giữ nguyên việc, điểm và nhật ký. Bạn không còn trong file mới vẫn được giữ lại.

Thêm từng bạn vào đợt đang có: trang **Sinh viên**, bấm **Thêm sinh viên**. Bạn mới nhận luôn các việc giao cho cả đợt và các buổi gặp sắp tới của cả đợt.

> **Repo này công khai.** Không commit file danh sách thật, file kết quả hay file sao lưu. `.gitignore` đã chặn `.xlsx`, `.csv` và `sao-luu-*.json`.

## Cài đặt

Trang **Cài đặt** của Admin áp dụng cho mọi đợt và mọi máy:

- **Tên công cụ**, mức điểm **xếp loại**, **mẫu báo cáo mặc định** và hạn gợi ý khi giao việc, khi trả bài.
- **Màu chủ đạo:** chọn màu có sẵn hoặc màu khác, bấm để xem thử rồi lưu. Màu quá nhạt bị từ chối vì chữ trắng sẽ khó đọc. Màn hình đăng nhập dùng màu đã nhớ từ lần đăng nhập trước trên máy đó.
- **Cho nộp trễ:** mặc định có. Bỏ chọn thì hết ngày hạn (giờ Việt Nam) là khóa nộp. Bài trả lại để sửa chỉ khóa theo hạn nộp lại.
- **Cảnh báo:** các ngưỡng "Cần liên hệ ngay" và "Nên nhắc".
- **AI:** nhập khóa, chọn mẫu AI, nút **Kiểm tra AI**, bật tắt tự chấm, mức điểm duyệt nhanh, yêu cầu thêm khi tách việc và khi chấm. Sinh viên không đọc được phần này.

Tiêu chí của phiếu đánh giá đặt riêng cho từng đợt ở trang Kết quả. Với Firebase, trang này cần `firestore.rules` mới; chưa triển khai thì công cụ chạy bằng thông số mặc định.

## Sao lưu và khôi phục

Trang **Sao lưu** của Admin (nhóm Thiết lập):

1. **Tải file sao lưu** lấy về một file `.json` gồm mọi đợt và thông số cài đặt. Mật khẩu và khóa AI không có trong file.
2. **Chọn file sao lưu** để khôi phục. Công cụ cho xem trước, chọn từng đợt, rồi tự tải về bản dữ liệu hiện tại trước khi ghi.
3. Mục có trong file trở về bản lúc sao lưu. Mục phát sinh sau đó được giữ, trừ khi bạn chọn xóa.

Đứt mạng giữa chừng thì khôi phục lại bằng đúng file đó, công cụ ghi tiếp phần còn thiếu. Khôi phục nhật ký và hỏi đáp trên Firebase cần `firestore.rules` mới.

## Vai trò và tách việc

1. Mục **Vai trò**: bấm vào ô để gán vai trò cho từng bạn. Nếu file danh sách có cột **Vai trò** (nhiều vai trò cách nhau bằng dấu phẩy) thì công cụ gán sẵn.
2. **Mẫu tách việc** ở cùng trang: danh sách các bước, vai trò phụ trách, giai đoạn và hệ số. Các bước cùng giai đoạn làm song song.
3. Bấm **Tách việc theo vai trò**, nhập tên công việc lớn và hạn chung. Công cụ chia hạn theo giai đoạn và chọn người đang ít việc nhất trong mỗi vai trò. Admin xem lại, sửa nếu cần rồi giao một lượt.

Mẫu **Nghiên cứu và viết báo** nằm trong thư viện: bấm **Thêm mẫu "Nghiên cứu và viết báo"** ở trang Vai trò để đưa mẫu và năm vai trò của nó vào đợt, không sửa gì đang có. Việc của vai trò **Cả nhóm** giao cho mọi bạn đang thực tập. Thêm mẫu vào thư viện ở `LIBRARY` trong `js/team.js`.

Vai trò và mẫu lưu theo từng đợt; đợt mới lấy lại từ đợt gần nhất.

## AI tách việc, gợi ý nội dung và chấm báo cáo

Dùng [Groq](https://console.groq.com), có gói miễn phí không cần thẻ. Trình duyệt của Admin gọi thẳng Groq. Khóa AI nằm trong document `settings/key` của Firestore, chỉ Admin đọc được; không có trong mã nguồn hay file sao lưu.

- **Tách việc:** Admin nhập tên, mô tả và hạn chung rồi bấm **AI tách việc**. AI đề xuất các việc, vai trò và mẫu báo cáo; công cụ chọn người và chia hạn. Admin sửa rồi mới giao.
- **Mẫu báo cáo:** mỗi việc có các mục phải điền, điểm tối đa từng mục và hạn nộp. Sinh viên phải điền đủ mục mới nộp được.
- **Chấm:** khi Admin mở trang, AI chấm lần lượt các bài đang chờ. Điểm AI là đề xuất, Admin duyệt từng bài hoặc duyệt một lượt. Bài dưới mức duyệt nhanh (mặc định 5 điểm) hoặc có cảnh báo phải xem riêng. Sinh viên nộp lại thì điểm AI cũ hết hiệu lực.
- **Gợi ý nội dung:** nút **AI gợi ý** nằm dưới các ô mô tả việc, lời phê, nhận xét chung, trả lời hỏi đáp, chuẩn bị buổi gặp, mẫu báo cáo và yêu cầu thêm cho AI. AI dựa vào những gì đã điền trong biểu mẫu. Gợi ý điền vào ô để sửa tiếp, chưa lưu, và hoàn tác được. Chỉ Admin có nút này.
- **Riêng tư:** họ tên, MSSV, email và số điện thoại trong danh sách được che trước khi gửi. Phần còn lại của bài làm được gửi cho Groq. Groq mặc định không lưu nội dung; muốn chắc hơn thì bật **Zero Data Retention** ở console.groq.com/settings/data-controls.
- AI chỉ đọc phần chữ, không mở liên kết GitHub hay Google Drive.

**Bật AI (làm một lần):**

1. Đăng ký ở console.groq.com, mở **API Keys**, bấm **Create API Key**.
2. Trên trang **Cài đặt**, bấm **Nhập khóa AI** rồi dán khóa. Đừng gửi khóa qua chat hay commit vào repo.
3. Bấm **Kiểm tra AI**.

Gói miễn phí giới hạn số lần gọi theo phút và theo ngày. Vượt giới hạn phút thì công cụ tự đợi rồi gọi tiếp. Bài quá dài phải tự chấm.

## Nhật ký tuần, cảnh báo và phiếu đánh giá

- **Nhật ký tuần:** tuần tính từ thứ Hai đến Chủ nhật. Tuần đầu hoặc tuần cuối có dưới 4 ngày trong đợt thì không phải nộp. Nhật ký ngày không bắt buộc; nội dung được điền sẵn vào nhật ký tuần. Nộp rồi vẫn sửa được, ngày nộp giữ nguyên.
- **Cảnh báo:** chia hai mức "Cần liên hệ ngay" và "Nên nhắc", có nút soạn sẵn thư nhắc trong ứng dụng thư. Ngưỡng chỉnh ở trang Cài đặt.
- **Phiếu đánh giá:** ở trang Kết quả, cho cả kỳ thực tập. Mặc định 100% lấy từ điểm các báo cáo nên tự tính hoàn toàn. Nút **Tiêu chí và trọng số** có sẵn ba bộ để chọn nhanh và sửa được cho từng đợt; đợt mới lấy lại từ đợt gần nhất.
- **Xuất Excel:** một file `.xlsx` gồm trang tổng hợp và mỗi sinh viên một phiếu để in, ký.

## Hỏi đáp, nộp lại, lịch gặp và thông báo

- **Hỏi đáp:** mỗi việc của mỗi sinh viên có một luồng tin riêng, chỉ bạn đó và Admin đọc được. Tin đã gửi không sửa được. Câu hỏi chưa trả lời hiện ở trang Theo dõi.
- **Nộp lại:** khi chấm "Cần sửa", Admin ghi góp ý và có thể đặt hạn nộp lại. Sinh viên sửa bài thì bản cũ cùng góp ý được giữ lại, tối đa 10 bản. Nộp lại trong hạn mới không bị tính trễ.
- **Lịch gặp:** mời cả đợt hoặc từng bạn, lặp hằng tuần được. Sinh viên báo đến hoặc xin vắng kèm lý do trước giờ gặp; Admin điểm danh.
- **Ghi chú riêng:** Admin ghi về từng bạn ở trang Sinh viên hoặc trong hồ sơ, xem tổng hợp ở trang **Ghi chú** (tìm theo tên hoặc nội dung, xếp theo sinh viên hoặc mới nhất, tải Excel). Sinh viên không đọc được, quy tắc Firestore chặn cả bảng `notes`. File sao lưu có kèm ghi chú.
- **Thông báo:** tính từ dữ liệu trong 21 ngày gần nhất, không gửi email. Dấu "mới" nhớ riêng trên từng máy. Trang tự tải lại khi quay lại sau ít nhất 5 phút.

## Thống kê

Trang Thống kê gồm phần trăm việc đã xong, trạng thái việc, thời gian đã qua của đợt, giờ làm và bài nộp theo tuần, xếp loại, tiến độ từng bạn và từng vai trò, thành phần sinh viên và so sánh các đợt. Biểu đồ chưa có dữ liệu thì ẩn. Bài nộp mỗi tuần tính cả các lần nộp lại.

## Cách tính

- Điểm trung bình = tổng (điểm × hệ số) / tổng hệ số, tính việc đã hoàn thành và có điểm. Bật "Quá hạn mà chưa nộp thì tính 0 điểm" trong Cài đặt thì việc đó vào điểm trung bình là 0.
- Điểm nhật ký tuần = số tuần đã nộp / số tuần đã qua × 10.
- Điểm tổng kết = tổng (điểm tiêu chí × trọng số), có khi mọi tiêu chí đã có điểm. Chưa đủ thì hiện điểm trung bình các việc. Còn việc chưa có điểm thì ghi là tạm tính; hết đợt thì chỉ còn chờ bài đã nộp mà chưa chấm. Điểm Admin nhập riêng trong hồ sơ luôn được ưu tiên.
- Điểm danh = (số buổi có mặt + số buổi đến trễ / 2) / số buổi được tính × 10. Vắng có phép và buổi đã hủy không được tính. Chỉ vào điểm tổng kết khi Admin thêm tiêu chí "Tự tính từ điểm danh".
- Giờ làm: tuần có nhật ký tuần thì lấy số giờ ở đó, không thì cộng nhật ký ngày.
- Xếp loại mặc định: từ 9 Xuất sắc, từ 8 Giỏi, từ 7 Khá, từ 5 Trung bình, dưới 5 Không đạt. Sửa ở trang Cài đặt.

## Mã nguồn

| File | Việc |
|---|---|
| `js/xlsx.js`, `js/roster.js` | Đọc file và nhận diện danh sách |
| `js/model.js` | Trạng thái, điểm, tổng hợp, kiểm tra dữ liệu nhập |
| `js/followup.js`, `js/views-followup.js` | Nhật ký tuần, cảnh báo, phiếu đánh giá |
| `js/connect.js`, `js/views-connect.js` | Các lần nộp, hỏi đáp, lịch gặp, điểm danh, thông báo |
| `js/views-stats.js` | Trang Thống kê |
| `js/views-notes.js` | Ghi chú riêng về sinh viên và trang tổng hợp |
| `js/xlsx-write.js` | Ghi file Excel |
| `js/team.js`, `js/views-team.js` | Vai trò, mẫu và cách tách việc |
| `js/report.js`, `js/views-report.js` | Mẫu báo cáo, điểm AI, che thông tin cá nhân |
| `js/settings.js`, `js/views-settings.js` | Thông số hệ thống và trang Cài đặt |
| `js/backup.js` | Đọc file sao lưu, so với dữ liệu hiện có, trang Sao lưu |
| `js/ai.js` | Gọi AI của Groq bằng khóa Admin nhập |
| `js/suggest.js` | Nút AI gợi ý và ngữ cảnh gửi kèm cho từng ô |
| `js/store-local.js`, `js/store-firebase.js` | Hai nơi lưu, cùng một bộ hàm |
| `js/views-admin.js`, `js/views-student.js`, `js/charts.js`, `js/ui.js` | Giao diện |
| `css/style.css`, `js/motion.js` | Màu, chữ và chuyển động (thông số lấy theo Animate UI, viết lại bằng CSS/JS thuần) |
| `js/app.js` | Điều phối |
| `firestore.rules` | Phân quyền phía Firebase |

Chạy kiểm thử: `node --test tests/*.test.js`

### Phiên bản

Số phiên bản hiện ở chân trang, dạng V1.1.0. Mỗi lần đưa trang lên GitHub phải tăng một số, bằng đúng một lệnh:

| Thay đổi | Lệnh | Ví dụ |
| --- | --- | --- |
| Đưa trang lên, chỉ sửa lỗi hoặc chỉnh nhỏ | `node tests/stamp.js sua` | 1.1.0 thành 1.1.1 |
| Thêm chức năng | `node tests/stamp.js chuc-nang` | 1.1.1 thành 1.2.0 |
| Đổi công nghệ | `node tests/stamp.js cong-nghe` | 1.2.0 thành 2.0.0 |

Lệnh này cũng gắn dấu mới cho `css/` và `js/` để trình duyệt tự lấy bản mới. Nếu còn sửa file sau khi đã tăng số, chạy `node tests/stamp.js` không kèm gì (kiểm thử sẽ báo nếu quên).

Thử với Firebase giả lập: `npx firebase-tools emulators:start --project demo-tt`, rồi đặt trong `js/config.js` (đừng commit): `{ apiKey: 'fake', projectId: 'demo-tt', emulators: { auth: '127.0.0.1:9099', firestore: '127.0.0.1:8080' } }`.

Phông chữ Be Vietnam Pro và Playwrite VN (SIL OFL, xem `fonts/LICENSE`, `fonts/LICENSE-playwrite-vn`). Thư viện Firebase JS SDK 13.5.1 (Apache 2.0) nằm trong `vendor/firebase`.
