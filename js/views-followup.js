/* Giao diện nhật ký tuần, cảnh báo sớm và phiếu đánh giá cuối đợt. */
(function (TT) {
  'use strict';
  const { html, fullName, fmtDate, fmtShort, fmtNum } = TT;
  const { empty } = TT.ui;

  const nameLink = (s) => html`<button class="link" data-act="student" data-id="${s.id}">${fullName(s)}</button>`;
  const range = (w) => `${fmtShort(w.id)} đến ${fmtShort(w.end)}`;
  const offNotice = (data) => (data.weeksOff ? html`<p class="warn">Nhật ký tuần chưa dùng được: quy tắc Firestore mới chưa được triển khai.</p>` : '');

  /* ---------- Cảnh báo ---------- */
  function reminder(r, batch) {
    if (!r.student.email) return '';
    const items = r.items.map((x) => `- ${x.text}`).join('\n');
    const q = (s) => encodeURIComponent(s.replace(/\n/g, '\r\n'));
    return `mailto:${encodeURIComponent(r.student.email)}?subject=${q(`Nhắc tiến độ thực tập, ${batch.name}`)}&body=${q(`Chào ${r.student.firstName},\n\nThầy/cô thấy mấy điểm sau trong sổ thực tập của em:\n${items}\n\nEm cập nhật giúp và cho biết nếu cần hỗ trợ nhé.`)}`;
  }
  const alertList = (rows, batch) => html`<ul class="alerts">${rows.map((r) => html`<li data-flip="${r.student.id}"><div><h3>${nameLink(r.student)}</h3>
      <ul>${r.items.map((x) => html`<li class="${x.now ? 'now' : ''}">${x.text}</li>`)}</ul></div>
      <p>${r.student.phone ? html`<a href="tel:${r.student.phone}">${r.student.phone}</a>` : ''}${reminder(r, batch) ? html`<a href="${reminder(r, batch)}">Soạn thư nhắc</a>` : ''}</p></li>`)}</ul>`;

  function alertsPage(data) {
    const rows = TT.alerts(data);
    const groups = [['Cần liên hệ ngay', rows.filter((r) => r.now)], ['Nên nhắc', rows.filter((r) => !r.now)]].filter(([, list]) => list.length);
    const taskOf = new Map(data.tasks.map((t) => [t.id, t]));
    const studentOf = new Map(data.students.map((s) => [s.mssv, s]));
    const waiting = data.assignments.filter((a) => a.status === 'submitted' && taskOf.has(a.taskId) && studentOf.has(a.mssv)).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
    const wait = (a) => TT.daysBetween(TT.today(new Date(a.submittedAt)), TT.today());
    const active = data.students.filter((s) => s.status === 'active').length;
    const at = TT.settings.app.limits;
    return html`
      <header class="page-head"><div><h1>Cảnh báo</h1><p>${rows.length ? `${rows.length}/${active} bạn đang thực tập cần chú ý` : 'Các bạn đang thực tập đều theo kịp.'}${waiting.length ? `, ${waiting.length} bài chờ chấm` : ''}</p></div></header>
      ${offNotice(data)}
      ${groups.map(([title, list]) => html`<section class="block"><h2>${title} (${list.length})</h2>${alertList(list, data.batch)}</section>`)}
      <section class="block"><h2>Bài chờ bạn chấm (${waiting.length})</h2>
        ${waiting.length ? html`<ul class="lines">${waiting.map((a) => html`<li data-flip="${a.id}"><button class="link" data-act="review" data-id="${a.id}">${taskOf.get(a.taskId).title}</button><span>${fullName(studentOf.get(a.mssv))}, ${wait(a) ? html`đã chờ <span class="${wait(a) > 3 ? 'stamp' : ''}">${wait(a)} ngày</span>` : 'nộp hôm nay'}</span></li>`)}</ul>` : html`<p class="muted">Không có bài nào đang chờ.</p>`}</section>
      <details class="block"><summary>Khi nào một bạn vào danh sách này</summary><ul class="rules">
        <li>Cần liên hệ ngay: từ ${at.overdueTasksNow} việc quá hạn, một việc quá hạn trên ${at.overdueNow} ngày, hơn ${at.quietNow} ngày không cập nhật, thiếu từ ${at.weeksNow} nhật ký tuần, vắng không phép từ ${at.absentNow} buổi gặp, hoặc điểm trung bình dưới ${fmtNum(at.lowScore)}.</li>
        <li>Nên nhắc: chưa tới mức trên nhưng có việc quá hạn, hơn ${at.quietSoon} ngày không cập nhật, thiếu nhật ký tuần, vắng không phép, còn từ ${at.dueSoon} ngày trở xuống mà chưa bắt đầu việc, hoặc vừa ghi vướng mắc trong nhật ký tuần.</li></ul><p class="actions"><a href="#/cai-dat">Sửa các ngưỡng này</a></p></details>`;
  }

  /* ---------- Nhật ký tuần, phía giảng viên ---------- */
  function weeksPage(data) {
    const weeks = TT.weeksOf(data.batch);
    const have = new Map((data.weeks || []).map((w) => [`${w.mssv} ${w.week}`, w]));
    const current = weeks.at(-1);
    const sent = current ? data.students.filter((s) => have.has(`${s.mssv} ${current.id}`)).length : 0;
    const cell = (s, w) => {
      const r = have.get(`${s.mssv} ${w.id}`);
      if (!r) return w.ended ? html`<span class="cell over" title="Chưa nộp">–<span class="sr">Chưa nộp</span></span>` : html`<span class="cell st-todo" title="Tuần đang diễn ra">○<span class="sr">Chưa nộp, tuần đang diễn ra</span></span>`;
      const note = `${fullName(s)}, tuần ${w.n}: ${fmtNum(r.hours)} giờ${r.issue ? ', có vướng mắc' : ''}${TT.weekLate(r) ? ', nộp trễ' : ''}`;
      return html`<button class="cell ${r.issue ? 'st-submitted' : 'st-done'}" data-act="week-open" data-id="${r.id}" title="${note}" aria-label="${note}"><span>${fmtNum(r.hours) || 0}</span></button>`;
    };
    return html`
      <header class="page-head"><div><h1>Nhật ký tuần</h1><p>${current ? `Tuần ${current.n} (${range(current)}): ${sent}/${data.students.length} bạn đã nộp` : `Tuần đầu tiên bắt đầu ngày ${fmtDate(TT.monday(TT.addDays(data.batch.start, 3)))}.`}</p></div></header>
      ${offNotice(data)}
      ${weeks.length ? html`<p class="toolbar muted">Số trong ô là số giờ làm trong tuần. Bấm vào để đọc.</p>
      <div class="sheet"><table class="matrix"><thead><tr><th scope="col">Sinh viên</th>${weeks.map((w) => html`<th scope="col">Tuần ${w.n}<small>${range(w)}</small></th>`)}</tr></thead>
        <tbody>${data.students.map((s) => html`<tr><th scope="row">${nameLink(s)}<small>${s.mssv}</small></th>${weeks.map((w) => html`<td>${cell(s, w)}</td>`)}</tr>`)}</tbody></table></div>
      <ul class="legend"><li><span class="cell mini st-done">8</span>Đã nộp</li><li><span class="cell mini st-submitted">8</span>Có vướng mắc</li><li><span class="cell mini over">–</span>Chưa nộp</li><li><span class="cell mini st-todo">○</span>Tuần đang diễn ra</li></ul>` : ''}`;
  }

  const weekBody = (w) => html`<h4>Đã làm</h4><p class="pre">${w.done}</p>${w.issue ? html`<h4>Vướng mắc</h4><p class="pre issue">${w.issue}</p>` : ''}<h4>Tuần tới</h4><p class="pre">${w.next}</p>`;
  const weekMeta = (w) => html`${fmtNum(w.hours) || 0} giờ, nộp ${fmtDate(TT.today(new Date(w.submittedAt)))}${TT.weekLate(w) ? ' (trễ)' : ''}`;
  const weekList = (list) => html`<ol class="logs">${list.map((w) => html`<li data-flip="${w.id}"><time>Tuần ${fmtShort(w.week)} đến ${fmtShort(TT.addDays(w.week, 6))}</time><span class="muted">${weekMeta(w)}</span>${weekBody(w)}</li>`)}</ol>`;

  /* ---------- Nhật ký tuần, phía sinh viên ---------- */
  function pickWeek(data, chosen) {
    const weeks = TT.weeksOf(data.batch);
    const have = new Map((data.weeks || []).map((w) => [w.week, w]));
    // Tuần vừa qua còn thiếu thì mở sẵn tuần đó, không thì mở tuần gần nhất
    const missed = weeks.filter((w) => w.ended && !have.has(w.id)).at(-1);
    return { weeks, have, week: weeks.find((w) => w.id === chosen) || (missed && missed.id === weeks.filter((w) => w.ended).at(-1).id ? missed : weeks.at(-1)) };
  }
  function myWeeks(data, state) {
    const head = (text) => html`<header class="page-head"><div><h1>Nhật ký tuần</h1><p>${text}</p></div></header>${offNotice(data)}`;
    const { weeks, have, week } = pickWeek(data, state.week);
    if (!week) return html`${head('Mỗi tuần một lần, nộp trước hết Chủ nhật.')}${empty('Chưa đến tuần đầu tiên', `Tuần đầu tiên bắt đầu ngày ${fmtDate(TT.monday(TT.addDays(data.batch.start, 3)))}.`)}`;
    const old = have.get(week.id);
    const v = old || TT.weekDraft(week.id, data.logs);
    const missing = weeks.filter((w) => w.ended && !have.has(w.id));
    return html`${head(missing.length ? html`<span class="stamp">Còn thiếu tuần ${missing.map((w) => w.n).join(', ')}</span>` : 'Mỗi tuần một lần, nộp trước hết Chủ nhật.')}
      <div class="split"><form class="block" data-form="week">
        <div class="grid2"><label>Tuần<select name="week" data-week>${[...weeks].reverse().map((w) => html`<option value="${w.id}" ${w.id === week.id ? html`selected` : ''}>Tuần ${w.n} (${range(w)})${have.has(w.id) ? ', đã nộp' : w.ended ? ', còn thiếu' : ''}</option>`)}</select></label>
        <label>Số giờ làm trong tuần<input name="hours" type="number" min="0" max="168" step="0.5" value="${v.hours}"></label></div>
        <label>Tuần này đã làm gì<textarea name="done" rows="4">${v.done}</textarea></label>
        <label>Đang vướng gì (nếu có)<small>Giảng viên sẽ thấy mục này trong trang cảnh báo.</small><textarea name="issue" rows="2">${v.issue}</textarea></label>
        <label>Tuần tới làm gì<textarea name="next" rows="3">${v.next}</textarea></label>
        ${!old && v.done ? html`<p class="muted hint">Đã điền sẵn từ nhật ký ngày, bạn sửa lại cho gọn rồi nộp.</p>` : ''}
        <p class="form-error" role="alert"></p><button class="primary">${old ? 'Lưu thay đổi' : 'Nộp nhật ký tuần'}</button></form>
      ${have.size ? html`<section class="block"><h2>Đã nộp (${have.size})</h2>${weekList(data.weeks)}</section>` : ''}</div>`;
  }
  /** Dòng nhắc trên trang việc của sinh viên. */
  function weekNudge(data) {
    if (data.weeksOff) return '';
    const have = new Set((data.weeks || []).map((w) => w.week));
    const missing = TT.weeksOf(data.batch).filter((w) => w.ended && !have.has(w.id));
    return missing.length ? html`<p class="warn">Bạn còn thiếu nhật ký tuần ${missing.map((w) => w.n).join(', ')}. <a href="#/nhat-ky">Viết nhật ký tuần</a></p>` : '';
  }

  /* ---------- Phiếu đánh giá ---------- */
  const meets = (s, data) => { const m = TT.attendanceOf(s, data); return `${m.came}/${m.total}`; };
  function results(data) {
    const { rows, average, graded } = TT.batchStats(data);
    const criteria = TT.criteriaOf(data.batch);
    const ready = rows.filter((r) => !r.provisional && r.final !== null).length;
    return html`
      <header class="page-head"><div><h1>Kết quả</h1><p>Điểm cả kỳ của ${data.batch.name}. ${ready}/${rows.length} bạn đã có điểm cuối${graded ? `, trung bình ${fmtNum(average, 2)}` : ''}</p></div>
        <div class="actions head"><button data-act="criteria-edit">Tiêu chí và trọng số</button><button class="primary" data-act="export-results">Tải bảng điểm (Excel)</button></div></header>
      <div class="table-wrap"><table><thead><tr><th>Sinh viên</th>${criteria.map((c) => html`<th class="num crit">${c.name}<small>${fmtNum(c.weight, 2)}%</small></th>`)}<th class="num">Tổng kết</th><th>Xếp loại</th><th></th></tr></thead>
      <tbody>${rows.map((r) => html`<tr><td>${nameLink(r.student)}<small>${r.student.mssv}, ${r.student.class}</small></td>${r.evaluation.items.map((x) => html`<td class="num">${fmtNum(x.score, 2) || '–'}${x.source === 'tasks' && x.typed === null && r.total ? html`<small>${r.scored}/${r.total} việc có điểm${r.missed ? `, ${r.missed} việc tính 0` : ''}</small>` : ''}</td>`)}
        <td class="num"><strong>${fmtNum(r.final, 2) || '–'}</strong></td><td>${r.grade || 'Chưa có điểm'}${r.provisional ? html`<small>Tạm tính</small>` : r.override ? html`<small>Điểm nhập riêng</small>` : ''}</td>
        <td class="num"><button class="link" data-act="evaluate" data-id="${r.student.id}">Phiếu đánh giá</button></td></tr>`)}</tbody></table></div>
      <p class="muted">Điểm tổng kết tự tính lại mỗi khi bạn chấm một báo cáo, theo hệ số của từng việc và trọng số tiêu chí. Còn việc chưa có điểm thì ghi là tạm tính. Điểm nhập riêng trong hồ sơ sinh viên luôn được ưu tiên.</p>`;
  }

  function evaluationForm(s, data) {
    const r = TT.summarize(s, data);
    const j = TT.journalScore(s, data);
    const facts = [['Việc hoàn thành', `${r.count.done}/${r.total}`], ['Nộp trễ', r.late], ['Đang quá hạn', r.overdue], ['Nhật ký tuần', `${j.sent}/${j.needed}`], ['Buổi gặp', meets(s, data)], ['Giờ làm', fmtNum(r.hours) || 0]];
    return html`<p><strong>${fullName(s)}</strong> <span class="muted">${s.mssv}, ${s.class}</span></p>
      <dl class="info">${facts.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
      <ul class="scores">${r.evaluation.items.map((x) => html`<li><label><span>${x.name}<small>${fmtNum(x.weight, 2)}%${x.source === 'manual' ? '' : `, ${x.auto === null ? 'chưa tự tính được' : `tự tính ${fmtNum(x.auto, 2)}, nhập số khác nếu muốn sửa`}`}</small></span>
        <input name="score-${x.id}" data-weight="${x.weight}" data-auto="${x.auto ?? ''}" inputmode="decimal" autocomplete="off" value="${x.typed === null ? '' : fmtNum(x.typed, 2)}" placeholder="${x.auto === null ? '0 đến 10' : fmtNum(x.auto, 2)}"></label></li>`)}</ul>
      ${r.override ? html`<p class="warn">Bạn đã nhập điểm tổng kết riêng là ${fmtNum(r.final, 2)} trong hồ sơ sinh viên, nên điểm đó được dùng thay cho tổng bên dưới.</p>` : ''}
      <div class="marks"><div><dt>Tổng</dt><output class="score" data-total></output></div><div><label>Lời phê<textarea name="finalNote" rows="4">${s.finalNote}</textarea></label>${TT.suggest.bar('final', s.id)}</div></div>`;
  }
  function wireEvaluation(el) {
    const show = () => {
      let sum = 0, weight = 0, full = true;
      el.querySelectorAll('[data-weight]').forEach((i) => {
        const raw = i.value.trim().replace(',', '.') || i.dataset.auto;
        const n = Number(raw);
        if (raw === '' || !(n >= 0 && n <= 10)) full = false;
        sum += n * i.dataset.weight; weight += Number(i.dataset.weight);
      });
      el.querySelector('[data-total]').innerHTML = full ? fmtNum(sum / weight, 2) : '<span class="none">Chưa đủ</span>';
    };
    el.addEventListener('input', show);
    show();
  }
  const readEvaluation = (form, batch) => TT.check.evaluation(Object.fromEntries(TT.criteriaOf(batch).map((c) => [c.id, form.get(`score-${c.id}`)])));

  const criterionRow = (c) => html`<li data-id="${c.id || ''}"><input data-c="name" value="${c.name}" placeholder="Tên tiêu chí" aria-label="Tên tiêu chí">
    <input data-c="weight" type="number" min="1" max="100" step="any" value="${c.weight}" aria-label="Trọng số (%)"><select data-c="source" aria-label="Cách tính điểm">${TT.ui.options(TT.SOURCES, c.source)}</select>
    <button type="button" class="link quiet" data-c-remove aria-label="Bỏ tiêu chí này">Bỏ</button></li>`;
  const criteriaForm = (batch) => html`<p class="muted">Áp dụng cho cả đợt ${batch.name}. Tổng trọng số phải là 100%.</p>
    <p class="actions">${TT.PRESETS.map((p, i) => html`<button type="button" data-c-preset="${i}">${p.name}</button>`)}</p>
    <ol class="criteria" data-criteria>${TT.criteriaOf(batch).map(criterionRow)}</ol>
    <p class="actions"><button type="button" class="link" data-c-add>Thêm tiêu chí</button><span>Tổng: <strong data-c-sum></strong></span></p>`;
  function wireCriteria(el) {
    const list = el.querySelector('[data-criteria]');
    const show = () => {
      const sum = Math.round([...list.querySelectorAll('[data-c=weight]')].reduce((n, i) => n + (Number(i.value) || 0), 0) * 100) / 100;
      const out = el.querySelector('[data-c-sum]');
      out.textContent = `${fmtNum(sum, 2)}%`;
      out.className = sum === 100 ? '' : 'stamp';
    };
    el.addEventListener('input', show);
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-c-remove]')) TT.motion.reflow(list, () => e.target.closest('li').remove());
      else if (e.target.closest('[data-c-add]')) TT.motion.reflow(list, () => list.insertAdjacentHTML('beforeend', String(criterionRow({ name: '', weight: '', source: 'manual' }))));
      else if (e.target.closest('[data-c-preset]')) list.innerHTML = TT.PRESETS[e.target.closest('[data-c-preset]').dataset.cPreset].list.map((c) => String(criterionRow(c))).join('');
      else return;
      show();
    });
    show();
  }
  const readCriteria = (el) => TT.check.criteria([...el.querySelectorAll('[data-criteria] > li')].map((li) => ({ id: li.dataset.id, ...Object.fromEntries(['name', 'weight', 'source'].map((k) => [k, li.querySelector(`[data-c=${k}]`).value])) })));

  /** Bảng điểm cho sinh viên xem, chỉ khi giảng viên đã chấm đủ tiêu chí. */
  const breakdown = (r) => (r.evaluation.complete && !r.override ? html`<section class="block"><h2>Điểm theo tiêu chí</h2><ul class="lines">${r.evaluation.items.map((x) => html`<li><span>${x.name} <span class="muted">(${fmtNum(x.weight, 2)}%)</span></span><span>${fmtNum(x.score, 2)}</span></li>`)}</ul></section>` : '');

  /** File Excel: trang đầu tổng hợp cả đợt, sau đó mỗi sinh viên một phiếu in được. */
  function resultSheets(data) {
    const criteria = TT.criteriaOf(data.batch);
    const rows = TT.batchStats(data).rows;
    const c = (v, s = 'cell') => ({ v, s });
    const period = data.batch.start ? `từ ${fmtDate(data.batch.start)}${data.batch.end ? ` đến ${fmtDate(data.batch.end)}` : ''}` : '';
    const state = (r) => (r.final === null ? 'Chưa có điểm' : r.provisional ? 'Tạm tính' : r.override ? 'Điểm nhập riêng' : '');
    const head = ['STT', 'MSSV', 'Họ và tên đệm', 'Tên', 'Lớp', 'Khóa', 'Đơn vị thực tập', 'Việc hoàn thành', 'Nộp trễ', 'Quá hạn', 'Nhật ký tuần', 'Buổi gặp', 'Số giờ', ...criteria.map((x) => `${x.name} (${fmtNum(x.weight, 2)}%)`), 'Tổng kết', 'Xếp loại', 'Nhận xét', 'Ghi chú'];
    const last = (n) => { let s = ''; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
    const end = last(head.length - 1);
    const summary = {
      name: 'Tổng hợp', landscape: true, merges: [`A1:${end}1`, `A2:${end}2`],
      widths: [6, 14, 22, 10, 12, 10, 26, 12, 9, 9, 10, 9, 9, ...criteria.map(() => 14), 11, 13, 36, 16],
      rows: [[c('BẢNG ĐIỂM THỰC TẬP', 'title')], [c([data.batch.name, period].filter(Boolean).join(', '), 'center')], [], head.map((h) => c(h, 'head')),
        ...rows.map((r, i) => {
          const s = r.student, j = TT.journalScore(s, data);
          return [...[i + 1, s.mssv, s.lastName, s.firstName, s.class, s.cohort, s.company, `${r.count.done}/${r.total}`, r.late, r.overdue, `${j.sent}/${j.needed}`, meets(s, data), r.hours].map((v) => c(v)),
            ...r.evaluation.items.map((x) => c(x.score, 'num')), c(r.final, 'total'), c(r.grade), c(s.finalNote), c(state(r))];
        })],
    };
    const sheet = (r) => {
      const s = r.student;
      const info = [['Họ và tên', fullName(s)], ['MSSV', s.mssv], ['Lớp', s.class], ['Đơn vị thực tập', s.company], ['Đợt thực tập', [data.batch.name, period].filter(Boolean).join(', ')]];
      const out = [[c('PHIẾU ĐÁNH GIÁ THỰC TẬP', 'title')], [], ...info.map(([k, v]) => [c(k, 'bold'), c(v, 'wrap')]), [],
        [c('STT', 'head'), c('Tiêu chí', 'head'), c('Trọng số (%)', 'head'), c('Điểm (0 đến 10)', 'head')],
        ...r.evaluation.items.map((x, i) => [c(i + 1), c(x.name), c(x.weight), c(x.score, 'num')]),
        [c('', 'cell'), c('Điểm tổng kết', 'head'), c('', 'cell'), c(r.final, 'total')], [],
        [c('Xếp loại', 'bold'), [r.grade || 'Chưa có điểm', state(r) !== 'Chưa có điểm' && state(r)].filter(Boolean).join(', ')], [c('Nhận xét', 'bold'), c(s.finalNote, 'wrap')], [], ['', '', c('Giảng viên hướng dẫn', 'center')], ['', '', c('(Ký, ghi rõ họ tên)', 'center')]];
      const n = out.length, note = n - 3;
      // Excel không tự giãn dòng cho ô đã gộp nên ước lượng chiều cao theo số chữ
      const lines = String(s.finalNote || '').split('\n').reduce((k, x) => k + Math.max(1, Math.ceil(x.length / 62)), 0);
      return { name: s.mssv, widths: [18, 40, 14, 16], rows: out, heights: { [note - 1]: Math.min(400, Math.max(1, lines) * 17) }, merges: ['A1:D1', ...info.map((_, i) => `B${i + 3}:D${i + 3}`), `B${note}:D${note}`, `C${n - 1}:D${n - 1}`, `C${n}:D${n}`] };
    };
    return [summary, ...rows.map(sheet)];
  }

  TT.followViews = { alertsPage, alertList, weeksPage, weekBody, weekMeta, weekList, myWeeks, weekNudge, results, evaluationForm, wireEvaluation, readEvaluation, criteriaForm, wireCriteria, readCriteria, breakdown, resultSheets };
})(window.TT);
