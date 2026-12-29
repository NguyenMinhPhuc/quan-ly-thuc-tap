/* Màn hình của sinh viên: chỉ thấy việc, nhật ký và kết quả của chính mình. */
(function (TT) {
  'use strict';
  const { html, fullName, fmtNum } = TT;
  const { chip, marks, empty, link, due } = TT.ui;

  function work(data) {
    const taskOf = new Map(data.tasks.map((t) => [t.id, t]));
    const roleOf = TT.roleLabels(data.batch);
    const order = { revise: 0, doing: 1, todo: 1, submitted: 2, done: 3 };
    const list = data.assignments.filter((a) => taskOf.has(a.taskId)).sort((a, b) =>
      order[a.status] - order[b.status] || (TT.dueOf(a, taskOf.get(a.taskId)) || '9').localeCompare(TT.dueOf(b, taskOf.get(b.taskId)) || '9'));
    const open = list.filter((a) => a.status !== 'done' && a.status !== 'submitted').length;
    return html`
      <header class="page-head"><div><h1>Việc của tôi</h1><p>${list.length ? (open ? `${open} việc cần làm` : 'Bạn đã nộp hết các việc được giao.') : ''}</p></div></header>
      ${TT.followViews.weekNudge(data)}
      ${list.length ? html`<ul class="works">${list.map((a) => {
        const t = taskOf.get(a.taskId);
        const graded = (a.feedback && !(TT.staleReview(a) && a.history?.length)) || (a.status === 'done' && TT.hasScore(a.score));
        const locked = TT.isLocked(a, t);
        return html`<li data-flip="${a.id}"><div class="work-top"><h2>${t.title}</h2>${chip(a.status)}</div>
          ${t.jobTitle ? html`<p class="muted">Thuộc công việc: ${t.jobTitle}${roleOf.get(t.role) ? `, vai trò ${roleOf.get(t.role)}` : ''}</p>` : ''}
          <p>Hạn nộp: ${due(t, a)}</p>
          ${t.desc ? html`<p class="pre">${t.desc}</p>` : ''}
          ${graded ? marks(a.status === 'done' ? a.score : null, a.feedback) : ''}
          ${a.result || a.link ? html`<details class="sent" data-open-key="${a.id}"><summary>Bài đã nộp</summary><div class="work">${TT.reportViews.show(a, t)}${link(a.link)}</div></details>` : ''}
          ${TT.connectViews.history(a, t)}
          ${locked ? html`<p class="warn">Đã hết hạn nộp. Cần thêm thời gian thì nhắn giảng viên ở Hỏi đáp.</p>` : ''}
          <p class="actions">${a.status === 'done' || locked ? '' : html`${a.status === 'todo' ? html`<button data-act="start" data-id="${a.id}">Bắt đầu làm</button>` : ''}<button class="primary" data-act="submit" data-id="${a.id}">${a.status === 'submitted' ? 'Sửa bài nộp' : a.status === 'revise' ? 'Nộp lại' : 'Nộp kết quả'}</button>`}${TT.connectViews.talkButton(a, data)}</p></li>`;
      })}</ul>` : empty('Chưa có việc nào', 'Khi được giao việc, bạn sẽ thấy yêu cầu và hạn nộp ở đây.')}`;
  }

  const submitForm = (a, task) => html`
    ${task.desc ? html`<p class="pre muted">${task.desc}</p>` : ''}
    ${TT.dueOf(a, task) ? html`<p>Hạn nộp: ${due(task, a)}</p>` : ''}
    ${a.status === 'revise' && a.feedback ? html`<p class="pre warn"><strong>Cần sửa:</strong> ${a.feedback}</p>` : ''}
    ${TT.reportViews.fields(task, a.result)}
    <label>Liên kết (GitHub, Google Drive...)<input name="link" type="url" value="${a.link}" placeholder="https://"></label>`;

  function journal(data) {
    return html`
      <header class="page-head"><div><h1>Nhật ký ngày</h1><p>Không bắt buộc. Những gì ghi ở đây được điền sẵn vào nhật ký tuần.</p></div></header>
      <div class="split"><form class="block" data-form="log"><div class="grid2"><label>Ngày<input name="date" type="date" value="${TT.today()}" max="${TT.today()}"></label><label>Số giờ<input name="hours" type="number" min="0.5" max="24" step="0.5" value="4"></label></div>
        <label>Đã làm gì<textarea name="content" rows="3"></textarea></label>
        <label>Vướng mắc (nếu có)<input name="issue"></label>
        <p class="form-error" role="alert"></p><button class="primary">Ghi nhật ký</button></form>
      <section class="block"><h2>Đã ghi (${data.logs.length})</h2>${data.logs.length ? TT.admin.logList(data.logs, true) : html`<p class="muted">Chưa có ngày nào được ghi.</p>`}</section></div>`;
  }

  function result(data) {
    const s = data.students[0];
    const r = TT.summarize(s, data);
    const info = [['Họ và tên', fullName(s)], ['MSSV', s.mssv], ['Lớp', s.class], ['Vai trò', TT.roleNames(s, data.batch).join(', ')], ['Đơn vị thực tập', s.company], ['Người liên hệ', s.contact], ['Email', s.email], ['Điện thoại', s.phone]].filter(([, v]) => v);
    return html`
      <header class="page-head"><div><h1>Kết quả</h1><p>${data.batch.name}</p></div></header>
      <div class="split"><div>${marks(r.final, s.finalNote || (r.provisional ? 'Điểm tạm tính theo các việc đã chấm, chưa phải điểm cuối đợt.' : r.grade ? '' : 'Điểm hiện ra khi việc đầu tiên của bạn được chấm.'), { digits: 2, cls: 'final', extra: r.grade })}
      <dl class="figures"><div><dt>Hoàn thành</dt><dd>${r.count.done}/${r.total}</dd></div><div><dt>Giờ làm</dt><dd>${fmtNum(r.hours) || 0}</dd></div></dl>
      ${TT.followViews.breakdown(r)}</div>
      <section class="block"><h2>Thông tin của tôi</h2><dl class="info">${info.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl><p class="muted">Thông tin sai thì báo giảng viên phụ trách để sửa.</p></section></div>`;
  }

  TT.student = {
    nav: [['viec', 'Việc của tôi'], ['nhat-ky', 'Nhật ký tuần'], ['nhat-ky-ngay', 'Nhật ký ngày'], ['lich-gap', 'Lịch gặp'], ['ket-qua', 'Kết quả']],
    views: { viec: work, 'nhat-ky': (data, state) => TT.followViews.myWeeks(data, state), 'nhat-ky-ngay': journal, 'lich-gap': (data) => TT.connectViews.myMeetings(data), 'ket-qua': result },
    submitForm,
  };
})(window.TT);
