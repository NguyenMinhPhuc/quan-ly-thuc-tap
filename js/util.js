/* Tiện ích dùng chung: tạo HTML an toàn, ngày tháng, xuất CSV. */
window.TT = window.TT || {};
(function (TT) {
  'use strict';

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

  class Safe {
    constructor(s) { this.s = s; }
    toString() { return this.s; }
  }
  const render = (v) => {
    if (v instanceof Safe) return v.s;
    if (Array.isArray(v)) return v.map(render).join('');
    if (v === null || v === undefined || v === false || v === true) return '';
    return esc(v);
  };
  /** html`...` tự escape mọi giá trị chèn vào, trừ kết quả của một html`...` khác. */
  const html = (parts, ...vals) =>
    new Safe(parts.reduce((out, p, i) => out + p + (i < vals.length ? render(vals[i]) : ''), ''));

  const pad = (n) => String(n).padStart(2, '0');
  const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (iso, n) => {
    const [y, m, d] = iso.split('-').map(Number);
    return today(new Date(y, m - 1, d + n));
  };
  /** Số ngày từ a đến b, âm khi b đã qua. */
  const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const fmtDate = (iso) => {
    const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(iso || '');
    return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
  };
  const fmtShort = (iso) => fmtDate(iso).slice(0, 5);
  const fmtNum = (n, digits = 1) =>
    n === null || n === undefined || Number.isNaN(n) ? '' : Number(n).toLocaleString('vi-VN', { maximumFractionDigits: digits });

  /** Bỏ dấu, chữ thường, gộp khoảng trắng: dùng để so khớp tên cột và tìm kiếm. */
  const plain = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
  const clean = (s) => String(s ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();

  const uid = () => {
    const b = crypto.getRandomValues(new Uint8Array(10));
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  };

  /** Chỉ nhận liên kết http/https, tránh javascript: và các giao thức khác. */
  const safeUrl = (u) => {
    try {
      const x = new URL(String(u || '').trim());
      return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : '';
    } catch { return ''; }
  };

  /** Lấy mã trong liên kết Firebase gửi qua email, kể cả khi liên kết bị dịch vụ thư bọc lại. */
  const actionCode = (link) => {
    let s = String(link || '').trim();
    for (let i = 0; i < 3 && !/[?&]oobCode=/.test(s); i++) {
      try { s = decodeURIComponent(s); } catch { break; }
    }
    const pick = (name) => (new RegExp(`[?&]${name}=([\\w-]+)`).exec(s) || [])[1] || '';
    return { mode: pick('mode'), code: pick('oobCode') };
  };

  /** Ô bắt đầu bằng = + - @ được thêm dấu ' để Excel không hiểu là công thức. */
  const csvCell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const toCsv = (rows) => '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');

  const download = (name, content, type = 'text/csv;charset=utf-8') => {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const slug = (s) => plain(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  Object.assign(TT, { esc, html, render, today, addDays, daysBetween, fmtDate, fmtShort, fmtNum, plain, clean, uid, safeUrl, actionCode, toCsv, download, slug });
})(window.TT);
