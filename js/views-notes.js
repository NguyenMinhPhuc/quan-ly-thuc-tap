/* Ghi chú riêng của giảng viên về từng sinh viên, và trang tổng hợp. Sinh viên không nhận được dữ liệu này. */
(function (TT) {
  'use strict';
  const { html, fullName, fmtDate } = TT;
  const { empty } = TT.ui;

  const when = (iso) => `${fmtDate(TT.localDate(iso))} lúc ${new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
  const notesOf = (data, mssv) => (data.notes || []).filter((n) => n.mssv === mssv);

  /** Nút mở ghi chú của một bạn, dùng dưới tên ở bảng Sinh viên và trong hồ sơ. */
  function button(s, data, link) {
    if (data.notesOff) return '';
    const n = notesOf(data, s.mssv).length;
    return html`<button type="button" class="${link ? 'link' : ''}" data-act="notes" data-id="${s.id}" aria-label="Ghi chú về ${fullName(s)}${n ? `, ${n} ghi chú` : ''}">${n ? `Ghi chú (${n})` : 'Thêm ghi chú'}</button>`;
  }

  const item = (n, who) => html`<li class="note" data-flip="${n.id}"><p class="who-said">${who || ''} <time>${when(n.createdAt)}${n.editedAt ? ', đã sửa' : ''}</time></p><p class="pre">${n.text}</p>
    <p class="note-tools"><button type="button" class="link" data-act="note-edit" data-id="${n.id}">Sửa</button><button type="button" class="link quiet" data-act="note-delete" data-id="${n.id}">Xóa</button></p></li>`;

  /** Hộp thoại ghi chú của một bạn: các ghi chú cũ và ô viết ghi chú mới. */
  function form(s, data) {
    const list = notesOf(data, s.mssv);
    return html`<p class="muted">${s.mssv}, ${s.class}. Chỉ Admin đọc được, sinh viên không thấy.</p>
      <label>Ghi chú mới<textarea name="text" rows="3" maxlength="5000" autofocus></textarea></label>
      ${list.length ? html`<h3>Đã ghi (${list.length})</h3><ol class="notes">${list.map((n) => item(n))}</ol>` : ''}`;
  }

  /** Các ghi chú khớp ô tìm: tên, MSSV, lớp hoặc nội dung. Bạn đã rời danh sách thì bỏ qua. */
  function found(data, state) {
    const studentOf = new Map(data.students.map((s) => [s.mssv, s]));
    const q = TT.plain(state.q);
    return (data.notes || []).map((n) => ({ n, s: studentOf.get(n.mssv) }))
      .filter(({ n, s }) => s && (!q || TT.plain(`${fullName(s)} ${s.mssv} ${s.class} ${n.text}`).includes(q)));
  }

  function page(data, state) {
    const all = data.notes || [];
    const list = found(data, state);
    const people = data.students.filter((s) => list.some((x) => x.s === s));
    const name = (s) => html`<button class="link" data-act="student" data-id="${s.id}">${fullName(s)}</button>`;
    return html`
      <header class="page-head"><div><h1>Ghi chú</h1><p>${all.length} ghi chú về ${new Set(all.map((n) => n.mssv)).size} bạn. Chỉ Admin đọc được.</p></div>
        ${all.length ? html`<button data-act="export-notes">Tải ghi chú (Excel)</button>` : ''}</header>
      ${data.notesOff ? html`<p class="warn">Ghi chú chưa dùng được: quy tắc Firestore mới chưa được triển khai.</p>` : !all.length ? empty('Chưa có ghi chú nào', 'Mở trang Sinh viên, bấm "Thêm ghi chú" ở dòng của bạn cần ghi.', html`<p class="actions center"><a href="#/sinh-vien">Đến trang Sinh viên</a></p>`) : html`
      <div class="toolbar"><input type="search" data-filter="q" value="${state.q}" placeholder="Tìm tên hoặc nội dung" aria-label="Tìm trong ghi chú">
        <select data-notes-view aria-label="Cách xếp"><option value="">Theo sinh viên</option><option value="moi" ${state.notesView === 'moi' ? html`selected` : ''}>Mới nhất trước</option></select></div>
      ${!list.length ? html`<p class="muted">Không có ghi chú nào khớp "${state.q}".</p>` : state.notesView === 'moi' ? html`<ol class="notes">${list.map(({ n, s }) => item(n, name(s)))}</ol>`
        : html`<div class="note-people">${people.map((s) => html`<section class="tpl"><header><h2>${name(s)}</h2><p class="muted">${s.mssv}, ${s.class}</p><button type="button" class="link" data-act="notes" data-id="${s.id}">Thêm ghi chú</button></header>
          <ol class="notes">${list.filter((x) => x.s === s).map(({ n }) => item(n))}</ol></section>`)}</div>`}`}`;
  }

  /** Một trang tính, xếp theo sinh viên rồi theo ngày. */
  function sheets(data) {
    const c = (v, s = 'cell') => ({ v, s });
    const rows = data.students.flatMap((s) => notesOf(data, s.mssv).reverse().map((n) => [s.mssv, fullName(s), s.class, when(n.createdAt), n.text]));
    return [{
      name: 'Ghi chú', landscape: true, merges: ['A1:F1', 'A2:F2'], widths: [6, 14, 26, 12, 22, 80],
      rows: [[c('GHI CHÚ VỀ SINH VIÊN', 'title')], [c(data.batch.name, 'center')], [], ['STT', 'MSSV', 'Họ và tên', 'Lớp', 'Ngày ghi', 'Nội dung'].map((h) => c(h, 'head')), ...rows.map((r, i) => [i + 1, ...r].map((v) => c(v)))],
    }];
  }

  TT.noteViews = { button, form, page, sheets };
})(window.TT);
