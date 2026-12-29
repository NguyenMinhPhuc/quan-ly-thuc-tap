/* Thông số hệ thống Admin chỉnh ở trang Cài đặt, dùng chung cho mọi máy.
   "app" ai đăng nhập cũng đọc được; "ai" chỉ Admin đọc, vì có yêu cầu chấm bài.
   Nơi khác đọc TT.settings ngay lúc cần dùng, đừng chép ra hằng số lúc nạp trang. */
(function (TT) {
  'use strict';
  const { clean, check } = TT;
  const { fail } = check;

  const DEFAULTS = {
    app: {
      name: 'Sổ thực tập', color: '#4a2c82',
      grades: [9, 8, 7, 5], // điểm thấp nhất của từng loại trong TT.GRADES, trừ loại cuối
      dueDays: 14, redueDays: 3, allowLate: true, missedZero: false,
      report: TT.DEFAULT_REPORT,
      // "soon" là nên nhắc, "now" là cần liên hệ ngay. Tính bằng ngày, trừ khi ghi khác ở trang Cài đặt
      limits: { dueSoon: 2, quietSoon: 7, quietNow: 14, overdueNow: 7, overdueTasksNow: 2, weeksNow: 2, absentNow: 2, lowScore: 5 },
    },
    ai: { model: 'openai/gpt-oss-120b', auto: true, pass: 5, splitNote: '', gradeNote: '' },
  };
  const COLORS = { '#4a2c82': 'Tím mực', '#1f4e9c': 'Xanh mực', '#0b6167': 'Xanh cổ vịt', '#1f6b3a': 'Xanh lá', '#8c2138': 'Đỏ đô', '#7a4614': 'Nâu', '#3d4451': 'Xám than' };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  /** Pha màu chủ đạo với trắng (255) hoặc đen (0); keep là phần giữ lại. */
  const mix = (hex, keep, to = 255) => `#${rgb(hex).map((c) => Math.round(c * keep + to * (1 - keep)).toString(16).padStart(2, '0')).join('')}`;
  /** Độ tương phản với chữ trắng, theo công thức của WCAG. */
  const contrast = (hex) => {
    const [r, g, b] = rgb(hex).map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
  };
  /** Mọi sắc độ trong css/style.css suy ra từ một màu; màu gốc thì dùng nguyên bộ trong file css. */
  const palette = (hex) => (hex === DEFAULTS.app.color ? {} : {
    '--violet': hex, '--violet-deep': mix(hex, 0.76, 0), '--violet-dark': mix(hex, 0.57, 0), '--violet-wash': mix(hex, 0.08),
    '--line': mix(hex, 0.18), '--grid': mix(hex, 0.26), '--grid-soft': mix(hex, 0.11), '--desk': mix(hex, 0.05), '--row': mix(hex, 0.03),
    '--focus': mix(hex, 0.55), '--field': mix(hex, 0.5), '--on-violet': mix(hex, 0.14), '--on-violet-soft': mix(hex, 0.22),
  });
  const SHADES = Object.keys(palette('#000000'));
  function paint(hex) {
    const { style } = document.documentElement;
    const colors = palette(hex);
    SHADES.forEach((name) => (colors[name] ? style.setProperty(name, colors[name]) : style.removeProperty(name)));
    const icon = document.querySelector('link[rel=icon]');
    icon.href = icon.href.replace(/fill='%23[0-9a-f]{6}'/, `fill='%23${hex.slice(1)}'`);
  }
  check.color = (value) => {
    const hex = String(value || '').toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(hex)) fail('Hãy chọn màu chủ đạo.');
    if (contrast(hex) < 5) fail('Màu này quá nhạt, chữ trắng trên nền sẽ khó đọc. Hãy chọn sắc đậm hơn.');
    return hex;
  };

  /** Các mẫu trên Groq dùng được ở gói miễn phí và trả lời đúng khuôn JSON. */
  const MODELS = { 'openai/gpt-oss-120b': 'GPT-OSS 120B', 'qwen/qwen3.8-27b': 'Qwen 3.8 27B' };

  /** saved có thể thiếu phần chưa lưu lần nào; off là nơi lưu chưa nhận trang Cài đặt. */
  function useSettings(saved) {
    const app = { ...DEFAULTS.app, ...saved?.app };
    app.limits = { ...DEFAULTS.app.limits, ...saved?.app?.limits };
    try { app.color = check.color(app.color); } catch { app.color = DEFAULTS.app.color; }
    const ai = { ...DEFAULTS.ai, ...saved?.ai };
    if (!(ai.model in MODELS)) ai.model = DEFAULTS.ai.model; // mẫu của dịch vụ cũ hoặc đã bỏ
    TT.settings = { app, ai, key: saved?.key?.value || '', off: Boolean(saved?.off) };
  }

  const number = (value, label, min, max, whole = true) => {
    const n = Number(String(value ?? '').trim().replace(',', '.'));
    if (clean(value) === '' || !(n >= min && n <= max) || (whole && !Number.isInteger(n))) fail(`${label} phải là số${whole ? ' nguyên' : ''} từ ${min} đến ${max}.`);
    return n;
  };
  const note = (value, label) => {
    const text = String(value || '').trim();
    if (text.length > 2000) fail(`${label} không quá 2.000 ký tự.`);
    return text;
  };

  check.settings = ({ app, ai }) => {
    const name = clean(app.name);
    if (!name || name.length > 40) fail('Tên công cụ cần từ 1 đến 40 ký tự.');
    const grades = app.grades.map((g, i) => number(g, `Điểm loại ${TT.GRADES[i]}`, 0.1, 10, false));
    if (grades.some((g, i) => i && g >= grades[i - 1])) fail('Điểm xếp loại phải giảm dần từ Xuất sắc đến Trung bình.');
    const l = app.limits;
    const limits = {
      dueSoon: number(l.dueSoon, 'Số ngày trước hạn', 0, 30),
      quietSoon: number(l.quietSoon, 'Số ngày không cập nhật để nhắc', 1, 90),
      quietNow: number(l.quietNow, 'Số ngày không cập nhật để liên hệ', 1, 90),
      overdueNow: number(l.overdueNow, 'Số ngày quá hạn', 0, 90),
      overdueTasksNow: number(l.overdueTasksNow, 'Số việc quá hạn', 1, 20),
      weeksNow: number(l.weeksNow, 'Số nhật ký tuần thiếu', 1, 20),
      absentNow: number(l.absentNow, 'Số buổi vắng', 1, 20),
      lowScore: number(l.lowScore, 'Điểm trung bình thấp', 0, 10, false),
    };
    if (limits.quietNow < limits.quietSoon) fail('Số ngày không cập nhật để liên hệ ngay không được ít hơn số ngày để nhắc.');
    if (!(ai.model in MODELS)) fail('Hãy chọn mẫu AI.');
    return {
      app: {
        name, color: check.color(app.color), grades, limits, allowLate: Boolean(app.allowLate), missedZero: Boolean(app.missedZero), report: check.report(app.report),
        dueDays: number(app.dueDays, 'Số ngày làm mặc định', 1, 365), redueDays: number(app.redueDays, 'Số ngày sửa bài', 1, 90),
      },
      ai: {
        model: ai.model, auto: Boolean(ai.auto), pass: number(ai.pass, 'Điểm duyệt nhanh', 0, 10, false),
        splitNote: note(ai.splitNote, 'Yêu cầu khi tách việc'), gradeNote: note(ai.gradeNote, 'Yêu cầu khi chấm bài'),
      },
    };
  };

  check.aiKey = (value) => {
    const key = String(value || '').trim();
    if (!/^gsk_[A-Za-z0-9]{20,200}$/.test(key)) fail('Khóa của Groq bắt đầu bằng gsk_. Hãy chép lại đủ cả dòng.');
    return key;
  };

  Object.assign(TT, { DEFAULTS, MODELS, COLORS, palette, paint, useSettings });
  useSettings();
})(window.TT);
