/* Màn hình của Admin. Mỗi view nhận (data, state) và trả về html. */
(function (TT) {
  'use strict';
  const { html, STATUS, ENROL, fullName, fmtDate, fmtShort, fmtNum, charts } = TT;
  const { chip, options, empty, link, due } = TT.ui;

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
    const quietDate = TT.addDays(TT.today(), -7);
    const started = !data.batch.start || data.batch.start <= quietDate;
    const ended = data.batch.end && data.batch.end < TT.today();
    const quiet = started && !ended ? st.rows.filter((r) => r.student.status === 'active' && r.lastLog < quietDate) : [];
    const waiting = data.assignments.filter((a) => a.status === 'submitted').sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
    const taskOf = new Map(data.tasks.map((t) => [t.id, t]));
    const studentOf = new Map(data.students.map((s) => [s.mssv, s]));
    const shown = data.students.filter((s) => matches(s, state.q));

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
            const score = a.status === 'done' && TT.hasScore(a.score) ? fmtNum(a.score) : '';
            return html`<td><button class="cell st-${a.status} ${over ? 'over' : ''}" data-act="review" data-id="${a.id}" data-key="${a.id}" data-val="${a.status} ${score}"
              title="${fullName(s)}: ${STATUS[a.status].label}${over ? ', quá hạn' : ''}" aria-label="${fullName(s)}, ${t.title}: ${STATUS[a.status].label}${over ? ', quá hạn' : ''}"><span class="${score ? 'score' : ''}">${score || STATUS[a.status].icon}</span></button></td>`;
          })}
          <td class="num">${rowOf.get(s.mssv).count.done}/${rowOf.get(s.mssv).total}</td></tr>`)}</tbody></table></div>
      <ul class="legend">${Object.entries(STATUS).map(([k, v]) => html`<li><span class="cell mini st-${k}">${v.icon}</span>${v.label}</li>`)}<li><span class="cell mini st-todo over">○</span>Quá hạn</li></ul>` : noTasks()}
      <div class="two">
        <section id="cho-duyet" tabindex="-1"><h2>Chờ duyệt (${waiting.length})</h2>
          ${TT.ai.ready && waiting.length ? html`<p class="actions">${state.grading ? html`<span class="muted" role="status">AI đang chấm ${state.grading} bài...</span>` : waiting.some((a) => !TT.aiGrade(a)) ? html`<button data-act="ai-grade">AI chấm ${waiting.filter((a) => !TT.aiGrade(a)).length} bài</button>` : ''}
            ${waiting.some(TT.canApprove) ? html`<button data-act="ai-approve">Duyệt ${waiting.filter(TT.canApprove).length} điểm AI</button>` : ''}</p>` : ''}
          ${waiting.length ? html`<ul class="lines">${waiting.map((a) => html`<li data-flip="${a.id}"><button class="link" data-act="review" data-id="${a.id}">${taskOf.get(a.taskId)?.title}</button><span>${fullName(studentOf.get(a.mssv))}, nộp ${fmtShort(TT.today(new Date(a.submittedAt)))}${TT.aiGrade(a) ? html`, AI: <strong>${fmtNum(TT.aiGrade(a).score)}</strong>${TT.aiGrade(a).warning ? ' (cần xem kỹ)' : ''}` : ''}</span></li>`)}</ul>` : html`<p class="muted">Không có bài nào đang chờ.</p>`}</section>
        <section><h2>Hơn 7 ngày chưa ghi nhật ký (${quiet.length})</h2>
          ${quiet.length ? html`<ul class="lines">${quiet.map((r) => html`<li>${nameLink(r.student)}<span>${r.lastLog ? 'Lần cuối ' + fmtDate(r.lastLog) : 'Chưa ghi lần nào'}</span></li>`)}</ul>` : html`<p class="muted">Không có bạn nào.</p>`}</section>
      </div>`;
  }

  /* ---------- Sinh viên ---------- */
  function students(data, state) {
    const rows = data.students.filter((s) => matches(s, state.q));
    return html`
      <header class="page-head"><div><h1>Sinh viên</h1><p>${data.students.length} bạn trong ${data.batch.name}</p></div>
        <button data-act="import" data-batch="${data.batch.id}">Cập nhật danh sách từ file</button></header>
      <div class="toolbar">${search(state)}</div>
      <div class="table-wrap"><table><thead><tr><th>Họ và tên</th><th>MSSV</th><th>Lớp</th><th>Khóa</th><th>Liên hệ</th><th>Đơn vị thực tập</th><th>Tình trạng</th></tr></thead>
      <tbody>${rows.map((s) => html`<tr><td>${nameLink(s)}</td><td>${s.mssv}</td><td>${s.class}</td><td>${s.cohort}</td>
        <td>${s.phone}<small>${s.email || 'Chưa có email'}</small></td><td class="wrap">${s.company}<small>${s.unitType}</small></td><td>${ENROL[s.status]}</td></tr>`)}</tbody></table></div>
      ${rows.length ? '' : html`<p class="muted">Không có bạn nào khớp "${state.q}".</p>`}`;
  }

  function studentDetail(s, data) {
    const r = TT.summarize(s, data);
    const taskOf = new Map(data.tasks.map((t) => [t.id, t]));
    const mine = data.assignments.filter((a) => a.mssv === s.mssv && taskOf.has(a.taskId));
    const logs = data.logs.filter((l) => l.mssv === s.mssv);
    const info = [['MSSV', s.mssv], ['Lớp', s.class], ['Khóa', s.cohort], ['Vai trò', TT.roleNames(s, data.batch).join(', ')], ['Loại đơn vị', s.unitType], ...Object.entries(s.extra || {})].filter(([, v]) => v);
    return html`
      <dl class="info">${info.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
      <div class="grid2">
        <label>Email<input name="email" type="email" value="${s.email}"></label>
        <label>Điện thoại<input name="phone" value="${s.phone}"></label>
        <label>Đơn vị thực tập<input name="company" value="${s.company}"></label>
        <label>Người liên hệ<input name="contact" value="${s.contact}"></label>
        <label>Tình trạng<select name="status">${options(ENROL, s.status)}</select></label>
        <label>Điểm tổng kết<input name="finalScore" inputmode="decimal" value="${s.finalScore ?? ''}" placeholder="${r.average === null ? 'Chưa có điểm' : 'Trung bình ' + fmtNum(r.average, 2)}"></label>
      </div>
      <label>Nhận xét chung<textarea name="finalNote" rows="2">${s.finalNote}</textarea></label>
      <h3>Công việc (${r.count.done}/${r.total} hoàn thành)</h3>
      ${mine.length ? html`<ul class="lines">${mine.map((a) => html`<li><span>${taskOf.get(a.taskId).title}</span><span>${chip(a.status)} ${TT.hasScore(a.score) ? fmtNum(a.score) + ' điểm' : ''}</span></li>`)}</ul>` : html`<p class="muted">Chưa được giao việc nào.</p>`}
      <h3>Nhật ký (${fmtNum(r.hours)} giờ)</h3>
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
      <label>Mô tả, yêu cầu cần nộp<textarea name="desc" rows="4">${task.desc}</textarea></label>
      <div class="grid2"><label>Hạn nộp<input name="due" type="date" value="${task.due}"></label>
      <label>Hệ số<input name="weight" type="number" min="0.5" step="0.5" value="${task.weight || 1}"></label></div>
      ${TT.reportViews.editor(task.id ? task.report || [] : TT.DEFAULT_REPORT)}
      <fieldset><legend>Giao cho</legend>
        <label class="check"><input type="checkbox" name="forAll" ${all ? html`checked` : ''}> Cả đợt, kể cả bạn được thêm sau</label>
        <div class="pick" ${all ? html`hidden` : ''}>${data.students.map((s) => html`<label class="check"><input type="checkbox" name="mssv" value="${s.mssv}" ${chosen.has(s.mssv) ? html`checked` : ''}> ${fullName(s)} <span class="muted">${s.class}</span></label>`)}</div>
      </fieldset>`;
  }

  function reviewForm(a, task, student) {
    const ai = TT.aiGrade(a);
    const status = ai ? (ai.score >= 5 ? 'done' : 'revise') : a.status === 'submitted' ? 'done' : a.status;
    return html`<div class="review"><div>
      <p><strong>${fullName(student)}</strong> <span class="muted">${student.mssv}, ${student.class}</span></p>
      <dl class="info"><div><dt>Hạn nộp</dt><dd>${due(task, a)}</dd></div><div><dt>Trạng thái</dt><dd>${chip(a.status)}</dd></div></dl>
      ${task.desc ? html`<p class="pre muted">${task.desc}</p>` : ''}
      <h3>Bài nộp</h3>
      ${a.result || a.link ? html`<div class="work">${TT.reportViews.show(a, task)}${link(a.link)}</div>` : html`<p class="muted">Bạn này chưa nộp gì.</p>`}
      </div><div class="grading">${ai ? TT.reportViews.grade(ai) : ''}
      <label>Kết luận<select name="status">${options(STATUS, status)}</select></label>
      <div class="marks"><div><label>Điểm<input name="score" inputmode="decimal" autocomplete="off" aria-description="Từ 0 đến 10" value="${ai ? ai.score : a.score ?? ''}"></label></div>
      <div><label>Lời phê<textarea name="feedback" rows="5">${ai ? ai.feedback : a.feedback}</textarea></label></div></div></div></div>`;
  }

  /* ---------- Kết quả ---------- */
  function results(data) {
    const { rows, average, graded } = TT.batchStats(data);
    return html`
      <header class="page-head"><div><h1>Kết quả</h1><p>${graded ? `${graded}/${rows.length} bạn đã có điểm, trung bình ${fmtNum(average, 2)}` : 'Điểm sẽ hiện khi bạn chấm việc đầu tiên.'}</p></div>
        <button data-act="export-results">Tải bảng kết quả (CSV)</button></header>
      <div class="table-wrap"><table><thead><tr><th>Họ và tên</th><th>MSSV</th><th>Lớp</th><th class="num">Hoàn thành</th><th class="num">Nộp trễ</th><th class="num">Quá hạn</th><th class="num">Giờ làm</th><th class="num">Trung bình</th><th class="num">Tổng kết</th><th>Xếp loại</th></tr></thead>
      <tbody>${rows.map((r) => html`<tr><td>${nameLink(r.student)}</td><td>${r.student.mssv}</td><td>${r.student.class}</td><td class="num">${r.count.done}/${r.total}</td><td class="num">${r.late}</td><td class="num">${r.overdue ? html`<span class="stamp">${r.overdue}</span>` : 0}</td><td class="num">${fmtNum(r.hours)}</td>
        <td class="num">${fmtNum(r.average, 2) || '–'}</td><td class="num"><strong>${fmtNum(r.final, 2) || '–'}</strong></td><td>${r.grade || 'Chưa có điểm'}</td></tr>`)}</tbody></table></div>
      <p class="muted">Điểm tổng kết lấy theo trung bình có hệ số, trừ khi bạn nhập điểm riêng trong hồ sơ sinh viên.</p>`;
  }
  function resultRows(data) {
    return [['STT', 'MSSV', 'Họ và tên đệm', 'Tên', 'Lớp', 'Khóa', 'Đơn vị thực tập', 'Tình trạng', 'Số việc', 'Hoàn thành', 'Nộp trễ', 'Quá hạn', 'Số giờ', 'Điểm trung bình', 'Điểm tổng kết', 'Xếp loại', 'Nhận xét'],
      ...TT.batchStats(data).rows.map((r, i) => { const s = r.student; return [i + 1, s.mssv, s.lastName, s.firstName, s.class, s.cohort, s.company, ENROL[s.status], r.total, r.count.done, r.late, r.overdue, r.hours, r.average, r.final, r.grade, s.finalNote]; })];
  }

  /* ---------- Thống kê ---------- */
  const figure = (n, digits = 0, unit = '') => (TT.hasScore(n) ? html`<dd data-count="${n}" data-digits="${digits}" data-unit="${unit}">${fmtNum(n, digits)}${unit}</dd>` : html`<dd>–</dd>`);
  function statistics(data, state) {
    const st = TT.batchStats(data);
    const grades = TT.GRADES.map(([, label]) => ({ label, value: st.rows.filter((r) => r.grade === label).length }));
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
        <td class="num"><button class="link quiet" data-act="import" data-batch="${b.id}">Cập nhật danh sách</button> <button class="link quiet" data-act="batch-edit" data-id="${b.id}">Sửa</button> <button class="link quiet" data-act="batch-delete" data-id="${b.id}">Xóa</button></td></tr>`)}</tbody></table></div>` : html`<p class="muted">Chưa có đợt nào. Chép file danh sách vào khung trên để tạo đợt đầu tiên.</p>`}
      <section class="block"><h2>Sao lưu</h2><p class="muted">File sao lưu chứa thông tin cá nhân của sinh viên, đừng đưa lên GitHub.</p>
        <p class="actions"><button data-act="backup">Tải file sao lưu</button>${TT.store.restoreAll ? html`<button data-act="restore">Khôi phục từ file</button>` : ''}</p></section>`;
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
    nav: [['theo-doi', 'Theo dõi'], ['sinh-vien', 'Sinh viên'], ['vai-tro', 'Vai trò'], ['cong-viec', 'Công việc'], ['ket-qua', 'Kết quả'], ['thong-ke', 'Thống kê'], ['dot', 'Đợt thực tập']],
    views: { 'theo-doi': tracking, 'sinh-vien': students, 'vai-tro': (data) => TT.teamViews.page(data), 'cong-viec': tasks, 'ket-qua': results, 'thong-ke': statistics },
    batches, studentDetail, taskForm, reviewForm, importForm, resultRows, logList,
  };
})(window.TT);
