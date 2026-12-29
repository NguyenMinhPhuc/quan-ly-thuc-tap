/* Cấu hình Firebase của công cụ. Các giá trị này không phải mật khẩu nên để công khai được;
   quyền truy cập do firestore.rules quyết định.
   Đặt window.TT_FIREBASE = null để chạy thử với dữ liệu chỉ nằm trong trình duyệt đang mở. */
window.TT_FIREBASE = {
  apiKey: 'AIzaSyACLI1lTA_Ms5IZ7bYibS7Bza7kxTgNhD0',
  authDomain: 'studio-320185908-eb66c.firebaseapp.com',
  projectId: 'studio-320185908-eb66c',
  storageBucket: 'studio-320185908-eb66c.firebasestorage.app',
  messagingSenderId: '838809916741',
  appId: '1:838809916741:web:c1fc8238ad4b2eb66c1a2c',
  // AI tách việc và chấm báo cáo. siteKey là khóa công khai của reCAPTCHA Enterprise, chỉ dùng được trên tên miền của trang; để trống thì AI tắt.
  ai: { model: 'gemini-3.8-flash', siteKey: '6Ld9C1MuAAAAADYc1lK1FRwVWcmst-gVwzuVU2jZ' },
};
