/* Sao lưu và khôi phục: đọc file, so với dữ liệu hiện có rồi lập danh sách dòng cần ghi.
   Phần ghi thật nằm ở writeRows của từng nơi lưu. */
(function (TT) {
  'use strict';
  const { html, check } = TT;
  const { fail } = check;

  const VERSION = 1;
  const LOCAL = 'quan-ly-thuc-tap';
  const FIREBASE = 'quan-ly-thuc-tap-firebase';
  // Các bảng có batchId. Đợt được ghi trước, dòng thừa xóa sau cùng.
  const OF_BATCH = ['students', 'tasks', 'assignments', 'logs', 'weeks', 'comments', 'meetings', 'attendance', 'notes'];

  const goodId = (id) => typeof id === 'string' && id.length > 0 && id.length <= 200 && !id.includes('/');

  /** kind: nơi lưu đang dùng (local hoặc firebase). Bảng không có trong file thì để trống và không đụng tới khi khôi phục. */
  function readBackup(text, kind) {
    let d;
    try { d = JSON.parse(text); } catch { fail('File sao lưu bị hỏng hoặc không phải file .json.'); }
    if (!d || ![LOCAL, FIREBASE].includes(d.app)) fail('Đây không phải file sao lưu của công cụ này.');
    if (d.app !== (kind === 'local' ? LOCAL : FIREBASE)) fail(kind === 'local' ? 'File này sao lưu từ bản chạy trên Firebase, không khôi phục được vào chế độ dùng thử.' : 'File này sao lưu từ chế độ dùng thử, không khôi phục được vào Firebase.');
    if (d.version > VERSION) fail('File này do phiên bản mới hơn tạo ra. Hãy tải lại trang rồi thử lại.');
    const batchIds = new Set((Array.isArray(d.batches) ? d.batches : fail('File sao lưu thiếu danh sách đợt.')).map((b) => b?.id));
    for (const table of ['batches', 'settings', ...OF_BATCH]) {
      if (d[table] === undefined) continue;
      const ok = Array.isArray(d[table]) && d[table].every((r) => r && goodId(r.id) && (!OF_BATCH.includes(table) || typeof r.batchId === 'string'));
      if (!ok) fail('File sao lưu bị hỏng.');
      if (OF_BATCH.includes(table)) d[table] = d[table].filter((r) => batchIds.has(r.batchId));
    }
    return d;
  }

  /** Chuỗi so sánh, không phụ thuộc thứ tự trường. */
  const flat = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
  const body = ({ id, ...row }) => row;

  /** Việc cần làm để đưa các đợt đã chọn về như trong file. Dòng giống nhau thì bỏ qua để đỡ tốn hạn mức ghi.
      exact: xóa cả dòng phát sinh sau khi sao lưu; không thì giữ lại. */
  function restorePlan(now, file, { batches, settings, exact }) {
    const chosen = new Set(batches);
    const ops = [];
    const drops = [];
    const count = { added: 0, changed: 0, extra: 0 };
    const put = (table, old, row) => {
      if (old && flat(old) === flat(row)) return;
      count[old ? 'changed' : 'added']++;
      ops.push(['set', table, row.id, body(row)]);
    };
    const byId = (rows) => new Map((rows || []).map((r) => [r.id, r]));
    const batchNow = byId(now.batches);
    for (const b of file.batches) if (chosen.has(b.id)) put('batches', batchNow.get(b.id), b);
    const emails = new Map((file.students || []).filter((s) => chosen.has(s.batchId)).map((s) => [`${s.batchId}_${s.mssv}`, s.email]));
    for (const table of OF_BATCH) {
      if (!file[table]) continue;
      const old = byId((now[table] || []).filter((r) => chosen.has(r.batchId)));
      for (const row of file[table]) {
        if (!chosen.has(row.batchId)) continue;
        put(table, old.get(row.id), row);
        old.delete(row.id);
      }
      for (const row of old.values()) {
        count.extra++;
        const email = emails.get(`${row.batchId}_${row.mssv}`);
        if (exact) drops.push(['delete', table, row.id]);
        else if (table !== 'students' && row.email && email && email !== row.email) ops.push(['update', table, row.id, { email }]); // email là chìa khóa quyền xem
      }
    }
    if (settings) {
      const old = byId(now.settings);
      for (const row of file.settings || []) if (['app', 'ai'].includes(row.id)) put('settings', old.get(row.id), row);
    }
    // Chế độ dùng thử: tài khoản sinh viên nằm chung trong file, chỉ thêm tài khoản đang thiếu
    if (file.users) {
      const have = new Set(now.users.map((u) => u.username));
      const need = new Set(file.students.filter((s) => chosen.has(s.batchId)).map((s) => s.mssv));
      for (const u of file.users) if (u.role === 'student' && need.has(u.username) && !have.has(u.username)) ops.push(['set', 'users', u.username, u]);
    }
    return { ops: [...ops, ...drops], ...count };
  }

  /* ---------- Giao diện ---------- */
  const when = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? 'không rõ ngày' : d.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }); };
  const LAST = 'qltt.backup';
  const remember = () => { try { localStorage.setItem(LAST, new Date().toISOString()); } catch { /* bộ nhớ đầy: chỉ mất dòng "lần gần nhất" */ } };

  function page(state, store) {
    const last = localStorage.getItem(LAST);
    return html`
      <header class="page-head"><div><h1>Sao lưu và khôi phục</h1><p>Giữ một bản dữ liệu trên máy của bạn để lấy lại khi lỡ xóa hoặc sửa nhầm.</p></div></header>
      <section class="set"><div><h2>Sao lưu</h2><p class="muted">Nên làm trước khi xóa đợt và vào cuối mỗi tuần.</p></div>
        <div class="stack"><p>File gồm mọi đợt: sinh viên, việc, bài nộp, điểm, nhật ký, hỏi đáp, lịch gặp và thông số cài đặt.${store.kind === 'firebase' ? ' Mật khẩu đăng nhập và khóa AI không có trong file.' : ''}</p>
        <p class="actions"><button class="primary" data-act="backup">Tải file sao lưu</button></p>
        <p class="muted">${last ? `Lần gần nhất trên máy này: ${when(last)}.` : 'Chưa sao lưu lần nào trên máy này.'}</p>
        <p class="warn">File có thông tin cá nhân của sinh viên. Đừng đưa lên GitHub hay gửi cho người khác.</p></div></section>
      <section class="set"><div><h2>Khôi phục</h2><p class="muted">Chọn được từng đợt trong file.</p></div>
        <div class="stack"><p>Công cụ cho xem trước những gì sẽ thay đổi, và tự tải về một bản dữ liệu hiện tại trước khi ghi.</p>
        <p class="actions"><button data-act="restore-pick">Chọn file sao lưu</button></p></div></section>`;
  }

  /** Nội dung hộp thoại xem trước. */
  function preview(now, file) {
    const size = (table, id) => (file[table] || []).filter((r) => r.batchId === id).length;
    const live = new Set(now.batches.map((b) => b.id));
    const say = (b) => {
      const p = restorePlan(now, file, { batches: [b.id] });
      if (!live.has(b.id)) return 'Đợt này không còn trên hệ thống, sẽ được tạo lại.';
      const parts = [p.added && `thêm lại ${p.added} mục`, p.changed && `đưa ${p.changed} mục về bản cũ`].filter(Boolean);
      return `${parts.length ? `Sẽ ${parts.join(', ')}.` : 'Không có gì cần lấy lại.'}${p.extra ? ` Có ${p.extra} mục phát sinh sau khi sao lưu.` : ''}`;
    };
    return html`<p>File sao lưu lúc <strong>${when(file.savedAt)}</strong>. Chọn phần cần lấy lại:</p>
      ${file.batches.map((b) => html`<label class="check"><input type="checkbox" name="batch" value="${b.id}" ${file.batches.length === 1 ? html`checked` : ''}> <span>${b.name}<small>${size('students', b.id)} sinh viên, ${size('tasks', b.id)} việc. ${say(b)}</small></span></label>`)}
      ${file.settings?.length ? html`<label class="check"><input type="checkbox" name="settings"> <span>Thông số ở trang Cài đặt</span></label>` : ''}
      <label class="check restore-exact"><input type="checkbox" name="exact"> <span>Xóa cả mục phát sinh sau khi sao lưu<small>Bỏ trống thì bài nộp, nhật ký, việc mới thêm sau đó vẫn được giữ.</small></span></label>
      <p class="warn">Mục có trong file sẽ trở về đúng bản lúc sao lưu, kể cả bài nộp và điểm đã sửa sau đó.</p>`;
  }

  Object.assign(TT, { readBackup, restorePlan });
  TT.backupViews = { page, preview, remember };
})(window.TT);
