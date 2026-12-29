/* Màn hình của Admin. Mỗi view nhận (data, state) và trả về html. */
(function (TT) {
  'use strict';
  const { html, STATUS, ENROL, fullName, fmtDate, fmtShort, fmtNum, charts } = TT;
  const { chip, options, empty, link, due } = TT.ui;
  const follow = TT.followViews;

  const nameLink = (s) => html`<button class="link" data-act="student" data-id="${s.id}">${fullName(s)}</button>`;
  const matches = (s, q) => !q || TT.plain(`${fullName(s)} ${s.mssv} ${s.class} ${s.email}`).includes(TT.plain(q));
  const search = (state) => html`<input type="search" data-filter="q" value="${state.q}" placeholder="Tìm tên, MSSV, lớp" aria-label="Tìm sinh viên">`;

  const noTasks = () => empty('Chưa có việc nào', 'Giao việc đầu tiên để bắt đầu theo dõi tiến độ từng bạn.', html`<p class="actions center"><button class="primary" data-act="split">Tách việc theo vai trò</button><button data-act="task-new">Giao một việc</button></p>`);
  const newButtons = () => html`<div class="actions head"><button data-act="task-new">Giao một việc</button><button class="primary" data-act="split">Tách việc theo vai trò</button></div>`;
  const jobsOf = (tasks) => [...new Map(tasks.filter((t) => t.jobId).map((t) => [t.jobId, t.jobTitle]))];

  /* ---------- Theo dõi ---------- */
  function tracking(data, state) {
    const st = TT.batchStats(data);
    const byId = new Map(data.assignments.map((a) => [a.id, a]));
    const active = data.students.filter((s) => s.status === 'active');
    const care = TT.alerts(data);
    const waiting = data.assignments.filter((a) => a.status === 'submitted').sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
    const taskOf = new Map(data.tasks.map((t) => [t.id, t]));
    const studentOf = new Map(data.students.map((s) => [s.mssv, s]));
    const shown = data.students.filter((s) => matches(s, state.q));
    const questions = TT.openQuestions(data).filter((c) => taskOf.has(c.taskId) && studentOf.has(c.mssv));
    const asked = new Set(questions.map((c) => c.assignmentId));

    const jobs = jobsOf(data.tasks);
    const cols = jobs.some(([id]) => id === state.job) ? data.tasks.filter((t) => t.jobId === state.job) : data.tasks;
    const rowOf = new Map(st.rows.map((r) => [r.student.mssv, r]));
    return html`
      <header class="page-head"><div><h1>Theo dõi</h1>
        <p>${active.length} sinh viên đang thực tập, ${st.count.done}/${st.total} lượt việc hoàn thành${st.overdue ? html`, <span class="stamp">${st.overdue} quá hạn</span>` : ''}${waiting.length ? html`, <button class="link" data-act="to-waiting">${waiting.length} bài chờ duyệt</button>` : ''}</p></div>${data.tasks.length ? newButtons() : ''}</header>
      ${data.tasks.length ? html`
      <div class="toolbar">${search(state)}${jobs.length ? html`<select data-job aria-label="Lọc theo công việc lớn"><option value="">Mọi công việc</option>${jobs.map(([id, title]) => html`<option value="${id}" ${id === state.job ? html`selected` : ''}>${title}</option>`)}</select>` : ''}<span class="muted">Bấm vào một ô để xem bài và chấm điểm.</span></div>
      <div class="sheet"><table class="matrix">
        <thead><tr><th scope="col">Sinh viên</th>${cols.map((t) => html`<th scope="col"><button class="link" data-act="task-edit" data-id="${t.id}" title="${t.title}">${t.title}</button><small>${t.due ? 'Hạn ' + fmtShort(t.due) : 'Không hạn'}</small></th>`)}<th scope="col">Xong</th></tr></thead>
        <tbody>${shown.map((s) => html`<tr><th scope="row">${nameLink(s)}<small>${s.mssv}</small></th>
          ${cols.map((t) => {
            const a = byId.get(`${t.id}_${s.mssv}`);
            if (!a) return html`<td class="none"><span class="sr">Không giao</span></td>`;
            const over = TT.isOverdue(a, t);
            const asks = asked.has(a.id);
            const score = a.status === 'done' && TT.hasScore(a.score) ? fmtNum(a.score) : '';
            return html`<td><button class="cell st-${a.status} ${over ? 'over' : ''}" data-act="review" data-id="${a.id}" data-key="${a.id}" data-val="${a.status} ${score}"
              title="${fullName(s)}: ${STATUS[a.status].label}${over ? ', quá hạn' : ''}${asks ? ', có câu hỏi' : ''}" aria-label="${fullName(s)}, ${t.title}: ${STATUS[a.status].label}${over ? ', quá hạn' : ''}${asks ? ', có câu hỏi' : ''}">${asks ? html`<b class="ask" aria-hidden="true">?</b>` : ''}<span class="${score ? 'score' : ''}">${score || STATUS[a.status].icon}</span></button></td>`;
          })}
          <td class="num">${rowOf.get(s.mssv).count.done}/${rowOf.get(s.mssv).total}</td></tr>`)}</tbody></table></div>
      <ul class="legend">${Object.entries(STATUS).map(([k, v]) => html`<li><span class="cell mini st-${k}">${v.icon}</span>${v.label}</li>`)}<li><span class="cell mini st-todo over">○</span>Quá hạn</li><li><b class="ask">?</b>Có câu hỏi chờ trả lời</li></ul>` : noTasks()}
      ${questions.length ? html`<section class="block"><h2>Câu hỏi chờ trả lời (${questions.length})</h2><ul class="lines">${questions.map((c) => html`<li data-flip="hoi ${c.assignmentId}"><span><button class="link" data-act="talk" data-id="${c.assignmentId}">${taskOf.get(c.taskId).title}</button><small class="clamp">${c.text}</small></span><span>${fullName(studentOf.get(c.mssv))}, ${fmtShort(TT.localDate(c.createdAt))}</span></li>`)}</ul></section>` : ''}
      <div class="two">
        <section id="cho-duyet" tabindex="-1"><h2>Chờ duyệt (${waiting.length})</h2>
          ${TT.ai.ready && waiting.length ? html`<p class="actions">${state.grading ? html`<span class="muted" role="status">AI đang chấm ${state.grading} bài...</span>` : waiting.some((a) => !TT.aiGrade(a)) ? html`<button data-act="ai-grade">AI chấm ${waiting.filter((a) => !TT.aiGrade(a)).length} bài</button>` : ''}
            ${waiting.some(TT.canApprove) ? html`<button data-act="ai-approve">Duyệt ${waiting.filter(TT.canApprove).length} điểm AI</button>` : ''}</p>` : ''}
          ${waiting.length ? html`<ul class="lines">${waiting.map((a) => html`<li data-flip="${a.id}"><button class="link" data-act="review" data-id="${a.id}">${taskOf.get(a.taskId)?.title}</button><span>${fullName(studentOf.get(a.mssv))}, nộp ${fmtShort(TT.today(new Date(a.submittedAt)))}${TT.aiGrade(a) ? html`, AI: <strong>${fmtNum(TT.aiGrade(a).score)}</strong>${TT.aiGrade(a).warning ? ' (cần xem kỹ)' : ''}` : ''}</span></li>`)}</ul>` : html`<p class="muted">Không có bài nào đang chờ.</p>`}</section>
        <section><h2>Cần chú ý (${care.length})</h2>
          ${care.length ? html`<ul class="lines">${care.slice(0, 5).map((r) => html`<li>${nameLink(r.student)}<span class="${r.now ? 'stamp' : ''}">${r.items[0].text}${r.items.length > 1 ? ` và ${r.items.length - 1} điểm khác` : ''}</span></li>`)}</ul><p class="actions"><a href="#/canh-bao">Xem trang cảnh báo</a></p>` : html`<p class="muted">Không có bạn nào.</p>`}</section>
      </div>`;
  }

  /* ---------- Sinh viên ---------- */
  function students(data, state) {
    const rows = data.students.filter((s) => matches(s, state.q));
    return html`
      <header class="page-head"><div><h1>Sinh viên</h1><p>${data.students.length} bạn trong ${data.batch.name}</p></div>
        <div class="actions head"><button data-act="import" data-batch="${data.batch.id}">Cập nhật danh sách từ file</button><button class="primary" data-act="student-new">Thêm sinh viên</button></div></header>
      <div class="toolbar">${search(state)}</div>
      <div class="table-wrap"><table><thead><tr><th>Họ và tên</th><th>MSSV</th><th>Lớp</th><th>Khóa</th><th>Liên hệ</th><th>Đơn vị thực tập</th><th>Tình trạng</th></tr></thead>
      <tbody>${rows.map((s) => html`<tr><td>${nameLink(s)}<small>${TT.noteViews.button(s, data, true)}</small></td><td>${s.mssv}</td><td>${s.class}</td><td>${s.cohort}</td>
        <td>${s.phone}<small>${s.email || 'Chưa có email'}</small></td><td class="wrap">${s.company}<small>${s.unitType}</small></td><td>${ENROL[s.status]}</td></tr>`)}</tbody></table></div>
      ${rows.length ? '' : html`<p class="muted">Không có bạn nào khớp "${state.q}".</p>`}`;
  }

  /** Biểu mẫu thêm một bạn. Lớp, khóa, đơn vị gợi ý theo các bạn đã có để viết giống nhau. */
  function studentForm(data, byEmail) {
    const known = (k) => html`<datalist id="co-${k}">${[...new Set(data.students.map((s) => s[k]).filter(Boolean))].sort().map((v) => html`<option value="${v}"></option>`)}</datalist>`;
    const field = (k, label) => html`<label>${label}<input name="${k}" list="co-${k}" autocomplete="off"></label>${known(k)}`;
    const { roles } = TT.team(data.batch);
    const shared = data.tasks.filter((t) => t.forAll);
    const past = shared.filter((t) => t.due && t.due < TT.today()).length;
    return html`
      <div class="grid2"><label>Họ và tên<input name="fullName" autocomplete="off" required autofocus></label><label>MSSV<input name="mssv" autocomplete="off" required></label></div>
      <div class="grid2"><label>Email<input name="email" type="email" autocomplete="off"></label><label>Điện thoại<input name="phone" inputmode="tel" autocomplete="off"></label></div>
      ${byEmail ? html`<p class="hint muted">Sinh viên đăng nhập bằng email. Để trống thì bạn ấy chưa vào được, thêm sau trong hồ sơ.</p>` : ''}
      <div class="grid2"><div>${field('class', 'Lớp')}</div><div>${field('cohort', 'Khóa')}</div><div>${field('company', 'Đơn vị thực tập')}</div><div>${field('unitType', 'Loại đơn vị')}</div></div>
      <label>Người liên hệ<input name="contact" autocomplete="off"></label>
      ${roles.length ? html`<fieldset><legend>Vai trò (nếu có)</legend>${roles.map((r) => html`<label class="check"><input type="checkbox" name="roles" value="${r.id}"> ${r.name}</label>`)}</fieldset>` : ''}
      ${shared.length ? html`<p class="hint muted">Bạn này sẽ nhận luôn ${shared.length} việc đang giao cho cả đợt${past ? `, trong đó ${past} việc đã quá hạn` : ''}.</p>` : ''}`;
  }

  function studentDetail(s, data) {
    const r = TT.summarize(s, data);
    const attended = TT.attendanceOf(s, data);
    const taskOf = new Map(data.tasks.map((t) => [t.id, t]));
    const mine = data.assignments.filter((a) => a.mssv === s.mssv && taskOf.has(a.taskId));
    const logs = data.logs.filter((l) => l.mssv === s.mssv);
    const weeks = data.weeks.filter((w) => w.mssv === s.mssv);
    const info = [['MSSV', s.mssv], ['Lớp', s.class], ['Khóa', s.cohort], ['Vai trò', TT.roleNames(s, data.batch).join(', ')], ['Loại đơn vị', s.unitType], ...Object.entries(s.extra || {})].filter(([, v]) => v);
    return html`
      <dl class="info">${info.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
      <p class="actions">${TT.noteViews.button(s, data)}</p>
      <div class="grid2">
        <label>Email<input name="email" type="email" value="${s.email}"></label>
        <label>Điện thoại<input name="phone" value="${s.phone}"></label>
        <label>Đơn vị thực tập<input name="company" value="${s.company}"></label>
        <label>Người liên hệ<input name="contact" value="${s.contact}"></label>
        <label>Tình trạng<select name="status">${options(ENROL, s.status)}</select></label>
        <label>Điểm tổng kết<input name="finalScore" inputmode="decimal" value="${s.finalScore ?? ''}" placeholder="${r.evaluation.complete ? 'Theo phiếu ' + fmtNum(r.evaluation.total, 2) : r.average === null ? 'Chưa có điểm' : 'Tạm tính ' + fmtNum(r.average, 2)}"></label>
      </div>
      <label>Nhận xét chung<textarea name="finalNote" rows="2">${s.finalNote}</textarea></label>${TT.suggest.bar('final', s.id)}
      <h3>Công việc (${r.count.done}/${r.total} hoàn thành)</h3>
      ${mine.length ? html`<ul class="lines">${mine.map((a) => html`<li><span>${taskOf.get(a.taskId).title}</span><span>${chip(a.status)} ${TT.hasScore(a.score) ? fmtNum(a.score) + ' điểm' : ''}</span></li>`)}</ul>` : html`<p class="muted">Chưa được giao việc nào.</p>`}
      <h3>Nhật ký tuần (tổng ${fmtNum(r.hours) || 0} giờ)</h3>
      ${weeks.length ? follow.weekList(weeks) : html`<p class="muted">Chưa nộp nhật ký tuần nào.</p>`}
      ${attended.total ? html`<h3>Buổi gặp</h3><p>Đã đến ${attended.came}/${attended.total} buổi${attended.late ? `, trễ ${attended.late}` : ''}${attended.excused ? `, vắng có phép ${attended.excused}` : ''}${attended.absent ? `, vắng không phép ${attended.absent}` : ''}.</p>` : ''}
      <h3>Nhật ký ngày</h3>
      ${logs.length ? logList(logs) : html`<p class="muted">Chưa ghi nhật ký.</p>`}
      ${TT.store.resetPassword ? html`<p><button type="button" data-act="reset-pass" data-id="${s.mssv}">Cấp lại mật khẩu</button></p>` : ''}`;
  }

  const logList = (logs, own) => html`<ol class="logs">${logs.map((l) => html`<li data-flip="${l.id}"><time>${fmtDate(l.date)}</time><span class="muted">${fmtNum(l.hours)} giờ</span>
    <p class="pre">${l.content}</p>${l.issue ? html`<p class="pre issue">Vướng mắc: ${l.issue}</p>` : ''}${own ? html`<button class="link quiet" data-act="log-delete" data-id="${l.id}">Xóa</button>` : ''}</li>`)}</ol>`;

  /* ---------- Công việc ---------- */
  function tasks(data) {
    const nameOf = new Map(data.students.map((s) => [s.mssv, fullName(s)]));
    const roleOf = TT.roleLabels(data.batch);
    return html`
      <header class="page-head"><div><h1>Công việc</h1><p>Hệ số quyết định mức ảnh hưởng của mỗi việc đến điểm trung bình.</p></div>${data.tasks.length ? newButtons() : ''}</header>
      ${data.tasks.length ? html`<div class="table-wrap"><table><thead><tr><th>Việc</th><th>Hạn nộp</th><th class="num">Hệ số</th><th>Giao cho</th><th class="num">Chờ duyệt</th><th class="num">Hoàn thành</th><th></th></tr></thead>
        <tbody>${data.tasks.map((t) => {
          const as = data.assignments.filter((a) => a.taskId === t.id);
          return html`<tr><td class="wrap"><button class="link" data-act="task-edit" data-id="${t.id}">${t.title}</button>${t.jobTitle ? html`<small>Thuộc: ${t.jobTitle}</small>` : ''}${t.desc ? html`<small class="clamp">${t.desc}</small>` : ''}</td><td>${fmtDate(t.due) || 'Không hạn'}</td><td class="num">${fmtNum(t.weight)}</td>
          <td>${t.forAll ? 'Cả đợt' : as.length > 2 ? as.length + ' bạn' : as.map((a) => nameOf.get(a.mssv)).join(', ')}${roleOf.get(t.role) ? html`<small>${roleOf.get(t.role)}</small>` : ''}</td><td class="num">${as.filter((a) => a.status === 'submitted').length}</td><td class="num">${as.filter((a) => a.status === 'done').length}/${as.length}</td>
          <td class="num"><button class="link quiet" data-act="task-delete" data-id="${t.id}">Xóa</button></td></tr>`;
        })}</tbody></table></div>` : noTasks()}`;
  }

  function taskForm(task, data) {
    const chosen = new Set(data.assignments.filter((a) => a.taskId === task.id).map((a) => a.mssv));
    const all = !task.id || task.forAll;
    return html`
      <label>Tên việc<input name="title" value="${task.title}" required autofocus></label>
      <label>Mô tả, yêu cầu cần nộp<textarea name="desc" rows="4">${task.desc}</textarea></label>${TT.suggest.bar('desc')}
      <div class="grid2"><label>Hạn nộp<input name="due" type="date" value="${task.due}"></label>
      <label>Hệ số<input name="weight" type="number" min="0.5" step="0.5" value="${task.weight || 1}"></label></div>
      ${TT.reportViews.editor(task.id ? task.report || [] : TT.settings.app.report)}
      <fieldset><legend>Giao cho</legend>
        <label class="check"><input type="checkbox" name="forAll" ${all ? html`checked` : ''}> Cả đợt, kể cả bạn được thêm sau</label>
        <div class="pick" ${all ? html`hidden` : ''}>${data.students.map((s) => html`<label class="check"><input type="checkbox" name="mssv" value="${s.mssv}" ${chosen.has(s.mssv) ? html`checked` : ''}> ${fullName(s)} <span class="muted">${s.class}</span></label>`)}</div>
      </fieldset>`;
  }

  function reviewForm(a, task, student, data) {
    const ai = TT.aiGrade(a);
    const status = ai ? (ai.score >= TT.settings.ai.pass ? 'done' : 'revise') : a.status === 'submitted' ? 'done' : a.status;
    const old = TT.staleReview(a) ? { score: null, feedback: '' } : a;
    // Gợi ý thêm vài ngày để sửa (số ngày ở trang Cài đặt), trừ khi hạn cũ còn xa hơn; bài đang chờ sửa thì giữ hạn đã đặt
    const later = TT.addDays(TT.today(), TT.settings.app.redueDays);
    const redue = a.status === 'revise' ? a.redue || '' : task.due > later ? task.due : later;
    return html`<div class="review"><div>
      <p><strong>${fullName(student)}</strong> <span class="muted">${student.mssv}, ${student.class}</span></p>
      <dl class="info"><div><dt>Hạn nộp</dt><dd>${due(task, a)}</dd></div><div><dt>Trạng thái</dt><dd>${chip(a.status)}</dd></div></dl>
      ${task.desc ? html`<p class="pre muted">${task.desc}</p>` : ''}
      <h3>${a.history?.length ? `Bài nộp lần ${a.history.length + 1}` : 'Bài nộp'}</h3>
      ${a.result || a.link ? html`<div class="work">${TT.reportViews.show(a, task)}${link(a.link)}</div>` : html`<p class="muted">Bạn này chưa nộp gì.</p>`}
      ${TT.connectViews.history(a, task)}
      <p class="actions">${TT.connectViews.talkButton(a, data)}</p>
      </div><div class="grading">${ai ? TT.reportViews.grade(ai) : ''}
      <label>Kết luận<select name="status">${options(STATUS, status)}</select></label>
      <label data-redue ${status === 'revise' ? '' : html`hidden`}>Hạn nộp lại<input name="redue" type="date" value="${redue}"></label>
      <div class="marks"><div><label>Điểm<input name="score" inputmode="decimal" autocomplete="off" aria-description="Từ 0 đến 10" value="${ai ? ai.score : old.score ?? ''}"></label></div>
      <div><label>Lời phê<textarea name="feedback" rows="5">${ai ? ai.feedback : old.feedback}</textarea></label>${TT.suggest.bar('feedback', a.id)}</div></div></div></div>`;
  }

  /* ---------- Thống kê ---------- */
  const figure = (n, digits = 0, unit = '') => (TT.hasScore(n) ? html`<dd data-count="${n}" data-digits="${digits}" data-unit="${unit}">${fmtNum(n, digits)}${unit}</dd>` : html`<dd>–</dd>`);
  function statistics(data, state) {
    const st = TT.batchStats(data);
    const grades = TT.GRADES.map((label) => ({ label, value: st.rows.filter((r) => r.grade === label).length }));
    const roleRows = TT.team(data.batch).roles.map((r) => {
      const ids = new Set(data.tasks.filter((t) => t.role === r.id).map((t) => t.id));
      const count = { todo: 0, doing: 0, submitted: 0, revise: 0, done: 0 };
      data.assignments.forEach((a) => { if (ids.has(a.taskId)) count[a.status]++; });
      return { label: r.name, count, total: Object.values(count).reduce((x, y) => x + y, 0) };
    }).filter((r) => r.total);
    const by = (key) => charts.bars(TT.groupCount(data.students, key), { unit: ' bạn' });
    return html`
      <header class="page-head"><div><h1>Thống kê</h1><p>${data.batch.name}</p></div></header>
      <dl class="figures"><div><dt>Sinh viên</dt>${figure(data.students.length)}</div><div><dt>Lượt việc hoàn thành</dt>${figure(st.donePct, 0, '%')}</div><div><dt>Đang quá hạn</dt>${figure(st.overdue)}</div><div><dt>Tổng giờ làm</dt>${figure(st.hours)}</div><div><dt>Điểm trung bình</dt>${figure(st.average, 2)}</div></dl>
      <section class="block"><h2>Tiến độ từng sinh viên</h2>${st.total ? charts.stacked(st.rows.map((r) => ({ label: fullName(r.student), count: r.count, total: r.total }))) : html`<p class="muted">Chưa giao việc nào.</p>`}</section>
      ${roleRows.length ? html`<section class="block"><h2>Tiến độ theo vai trò</h2>${charts.stacked(roleRows)}</section>` : ''}
      <div class="two">
        <section class="block"><h2>Xếp loại</h2>${st.graded ? charts.bars(grades, { unit: ' bạn' }) : html`<p class="muted">Chưa có điểm.</p>`}</section>
        <section class="block"><h2>Giờ làm theo nhật ký</h2>${st.hours ? charts.bars(st.rows.map((r) => ({ label: fullName(r.student), value: r.hours })).sort((a, b) => b.value - a.value), { unit: ' giờ', digits: 1 }) : html`<p class="muted">Chưa có nhật ký.</p>`}</section>
        <section class="block"><h2>Theo lớp</h2>${by('class')}</section>
        <section class="block"><h2>Theo khóa</h2>${by('cohort')}</section>
        <section class="block"><h2>Theo loại đơn vị</h2>${by('unitType')}</section>
        <section class="block"><h2>Theo đơn vị thực tập</h2>${by('company')}</section>
      </div>
      ${state.compare ? html`<section class="block"><h2>So sánh các đợt</h2><div class="table-wrap"><table><thead><tr><th>Đợt</th><th class="num">Sinh viên</th><th class="num">Lượt việc</th><th class="num">Hoàn thành</th><th class="num">Giờ làm</th><th class="num">Điểm trung bình</th></tr></thead><tbody>
        ${state.compare.map(({ batch, n, s }) => html`<tr><td>${batch.name}</td><td class="num">${n}</td><td class="num">${s.total}</td><td class="num">${s.donePct}%</td><td class="num">${fmtNum(s.hours, 0)}</td><td class="num">${fmtNum(s.average, 2) || '–'}</td></tr>`)}</tbody></table></div></section>` : ''}`;
  }

  /* ---------- Đợt thực tập ---------- */
  const drop = () => html`<label class="drop" data-drop><input type="file" accept=".xlsx,.csv" data-file><strong>Thả file danh sách vào đây</strong><span>hoặc bấm để chọn file .xlsx, .csv từ máy</span></label>`;

  function batches(state) {
    return html`
      <header class="page-head"><div><h1>Đợt thực tập</h1><p>Mỗi file danh sách tạo thành một đợt.</p></div></header>
      ${drop()}
      ${state.batches.length ? html`<div class="table-wrap"><table><thead><tr><th>Đợt</th><th>Bắt đầu</th><th>Kết thúc</th><th></th></tr></thead><tbody>
        ${state.batches.map((b) => html`<tr><td><button class="link" data-act="batch-open" data-id="${b.id}">${b.name}</button></td><td>${fmtDate(b.start) || '–'}</td><td>${fmtDate(b.end) || '–'}</td>
        <td class="num"><button class="link quiet" data-act="import" data-batch="${b.id}">Cập nhật danh sách</button> <button class="link quiet" data-act="batch-edit" data-id="${b.id}">Sửa</button> <button class="link quiet" data-act="batch-delete" data-id="${b.id}">Xóa</button></td></tr>`)}</tbody></table></div>` : html`<p class="muted">Chưa có đợt nào. Chép file danh sách vào khung trên để tạo đợt đầu tiên.</p>`}`;
  }

  function importForm(roster, batch) {
    return html`
      ${batch ? html`<p>Cập nhật <strong>${batch.name}</strong>. Việc đã giao, điểm và nhật ký được giữ nguyên.</p>` : html`
      <label>Tên đợt<input name="name" value="${roster.batchName}" placeholder="Ví dụ: Tháng 01.2027" required></label>
      <div class="grid2"><label>Ngày bắt đầu<input name="start" type="date" value="${roster.start}"></label><label>Ngày kết thúc<input name="end" type="date"></label></div>`}
      ${roster.warnings.length ? html`<ul class="warn">${roster.warnings.map((w) => html`<li>${w}</li>`)}</ul>` : ''}
      <p>Đọc được <strong>${roster.students.length} sinh viên</strong>:</p>
      <div class="table-wrap preview"><table><thead><tr><th>Họ và tên</th><th>MSSV</th><th>Lớp</th><th>Email</th><th>Điện thoại</th><th>Đơn vị thực tập</th></tr></thead><tbody>
      ${roster.students.map((s) => html`<tr><td>${fullName(s)}</td><td>${s.mssv}</td><td>${s.class}</td><td>${s.email}</td><td>${s.phone}</td><td class="wrap">${s.company}</td></tr>`)}</tbody></table></div>`;
  }

  TT.admin = {
    // Mục cùng nhóm phải đứng liền nhau
    nav: [
      ['theo-doi', 'Theo dõi', 'Hằng ngày'], ['canh-bao', 'Cảnh báo', 'Hằng ngày'], ['nhat-ky', 'Nhật ký tuần', 'Hằng ngày'], ['lich-gap', 'Lịch gặp', 'Hằng ngày'], ['ghi-chu', 'Ghi chú', 'Hằng ngày'],
      ['cong-viec', 'Công việc', 'Giao việc'], ['vai-tro', 'Vai trò', 'Giao việc'],
      ['ket-qua', 'Kết quả', 'Tổng kết'], ['thong-ke', 'Thống kê', 'Tổng kết'],
      ['sinh-vien', 'Sinh viên', 'Thiết lập'], ['dot', 'Đợt thực tập', 'Thiết lập'], ['sao-luu', 'Sao lưu', 'Thiết lập'], ['cai-dat', 'Cài đặt', 'Thiết lập'],
    ],
    views: { 'theo-doi': tracking, 'canh-bao': follow.alertsPage, 'nhat-ky': follow.weeksPage, 'sinh-vien': students, 'vai-tro': (data) => TT.teamViews.page(data), 'cong-viec': tasks, 'lich-gap': (data) => TT.connectViews.meetingsPage(data), 'ghi-chu': TT.noteViews.page, 'ket-qua': follow.results, 'thong-ke': statistics },
    batches, studentForm, studentDetail, taskForm, reviewForm, importForm, logList,
  };
})(window.TT);
