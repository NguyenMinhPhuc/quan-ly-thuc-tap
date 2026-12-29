/* Trang Thống kê: tóm tắt đợt, nhịp làm việc theo tuần, tiến độ, xếp loại và thành phần sinh viên. */
(function (TT) {
  'use strict';
  const { html, STATUS, fullName, fmtDate, fmtShort, fmtNum, charts, addDays, monday, localDate } = TT;

  const count = (n, digits = 0, unit = '') => (TT.hasScore(n) ? html`<span data-count="${n}" data-digits="${digits}" data-unit="${unit}">${fmtNum(n, digits) || 0}${unit}</span>` : '–');
  const panel = (title, body, { size = '', hint = '' } = {}) => html`<section class="panel ${size}"><h2>${title}</h2>${hint ? html`<p class="muted">${hint}</p>` : ''}${body}</section>`;

  /** Số giờ và số lần nộp bài của từng tuần, từ tuần đầu của đợt (hoặc tuần có dữ liệu sớm nhất) tới tuần này. */
  function weekly(data, today = TT.today()) {
    const hours = new Map(), sent = new Map();
    const add = (map, key, n) => map.set(key, (map.get(key) || 0) + n);
    for (const s of data.students) {
      const logs = data.logs.filter((l) => l.mssv === s.mssv);
      const weeks = (data.weeks || []).filter((w) => w.mssv === s.mssv);
      for (const id of new Set([...logs.map((l) => monday(l.date)), ...weeks.map((w) => w.week)])) {
        add(hours, id, TT.hoursOf(logs.filter((l) => monday(l.date) === id), weeks.filter((w) => w.week === id)));
      }
    }
    for (const a of data.assignments) for (const x of [...(a.history || []), a]) if (x.submittedAt) add(sent, monday(localDate(x.submittedAt)), 1);
    const known = [...hours.keys(), ...sent.keys()].sort();
    if (!known.length) return [];
    const last = [known.at(-1), monday(data.batch.end && data.batch.end < today ? data.batch.end : today)].sort().at(-1);
    const out = [];
    for (let id = [known[0], data.batch.start ? monday(data.batch.start) : known[0]].sort()[0]; id <= last && out.length < 60; id = addDays(id, 7)) {
      out.push({ id, hours: hours.get(id) || 0, sent: sent.get(id) || 0, now: id === monday(today) });
    }
    return out;
  }

  /** Đợt đang ở đâu trên lịch, để so với phần việc đã xong. */
  function timeline({ start, end }, today = TT.today()) {
    if (!start) return null;
    if (today < start) return { pct: 0, text: `Còn ${TT.daysBetween(today, start)} ngày nữa bắt đầu` };
    if (!end) return null;
    if (today > end) return { pct: 100, text: `Đã kết thúc ngày ${fmtDate(end)}` };
    const all = TT.daysBetween(start, end) + 1;
    const gone = TT.daysBetween(start, today) + 1;
    return { pct: Math.round((gone / all) * 100), text: `Ngày thứ ${gone} trong ${all} ngày` };
  }

  function hero(data, st) {
    const time = timeline(data.batch);
    const meter = (label, pct, note) => html`<div class="meter"><p><span>${label}</span><b>${note}</b></p><span class="bar-track"><i style="width:${pct}%"></i></span></div>`;
    return html`<section class="hero"><div class="hero-main">
        <p>Việc đã hoàn thành</p><strong class="hero-num">${count(st.donePct, 0, '%')}</strong>
        <p>${st.total ? `${st.count.done} trong ${st.total} lượt việc` : 'Chưa giao việc nào'}</p></div>
      <div class="hero-side">
        <dl class="facts"><div><dt>Sinh viên</dt><dd>${count(data.students.length)}</dd></div>
          <div class="${st.overdue ? 'bad' : ''}"><dt>Đang quá hạn</dt><dd>${count(st.overdue)}</dd></div>
          <div><dt>Tổng giờ làm</dt><dd>${count(st.hours)}</dd></div>
          <div><dt>Điểm trung bình</dt><dd>${count(st.average, 2)}</dd></div></dl>
        ${st.total ? charts.split(st.count, st.total) : ''}
        ${time ? meter('Thời gian của đợt', time.pct, time.text) : ''}</div></section>`;
  }

  /** Ba dòng đáng nói nhất; dòng nào chưa có dữ liệu thì bỏ. */
  function highlights(st) {
    const top = (value) => st.rows.filter((r) => value(r) > 0).sort((a, b) => value(b) - value(a))[0];
    const best = top((r) => r.final ?? 0), busy = top((r) => r.hours), late = top((r) => r.overdue), done = top((r) => r.count.done);
    return [
      best && ['Điểm cao nhất', best, `${fmtNum(best.final, 2)} điểm`], done && ['Xong nhiều việc nhất', done, `${done.count.done} việc`],
      busy && ['Nhiều giờ nhất', busy, `${fmtNum(busy.hours, 1)} giờ`], late && ['Quá hạn nhiều nhất', late, `${late.overdue} việc`],
    ].filter(Boolean);
  }

  /** Mỗi ô là một bạn, bấm để mở hồ sơ. Nhóm quá đông thì chuyển sang thanh. */
  function people(data, key) {
    const groups = TT.groupCount(data.students, key);
    if (groups.some((g) => g.value > 40)) return charts.bars(groups, { unit: ' bạn' });
    return html`<ul class="people">${groups.map((g) => html`<li><span>${g.label}</span><div>${data.students.filter((s) => (s[key] || 'Không ghi') === g.label)
      .map((s) => html`<button data-act="student" data-id="${s.id}" title="${fullName(s)}" aria-label="${fullName(s)}">${s.firstName.slice(0, 1).toUpperCase()}</button>`)}</div><b>${g.value}</b></li>`)}</ul>`;
  }

  function page(data, state) {
    const st = TT.batchStats(data);
    const weeks = weekly(data);
    const column = (key) => weeks.map((w) => ({ label: fmtShort(w.id), value: w[key], now: w.now, title: `Tuần ${fmtShort(w.id)} đến ${fmtShort(addDays(w.id, 6))}${w.now ? ', đang diễn ra' : ''}` }));
    const any = (key) => weeks.some((w) => w[key]);
    const grades = TT.GRADES.map((label) => ({ label, value: st.rows.filter((r) => r.grade === label).length, title: label })).reverse();
    const roles = TT.team(data.batch).roles.map((r) => {
      const ids = new Set(data.tasks.filter((t) => t.role === r.id).map((t) => t.id));
      const n = Object.fromEntries(Object.keys(STATUS).map((k) => [k, 0]));
      data.assignments.forEach((a) => { if (ids.has(a.taskId)) n[a.status]++; });
      return { label: r.name, count: n, total: Object.values(n).reduce((x, y) => x + y, 0) };
    }).filter((r) => r.total);
    const notable = highlights(st);
    const waiting = [!any('hours') && 'giờ làm', !any('sent') && 'bài nộp', !st.graded && 'xếp loại'].filter(Boolean);
    const mix = [['class', 'Theo lớp'], ['cohort', 'Theo khóa'], ['unitType', 'Theo loại đơn vị'], ['company', 'Theo đơn vị thực tập']];
    return html`
      <header class="page-head"><div><h1>Thống kê</h1><p>${data.batch.name}${data.batch.start ? `, từ ${fmtDate(data.batch.start)}${data.batch.end ? ` đến ${fmtDate(data.batch.end)}` : ''}` : ''}</p></div></header>
      ${hero(data, st)}
      <div class="panels">
        ${any('hours') ? panel('Giờ làm mỗi tuần', charts.columns(column('hours'), { unit: ' giờ', digits: 1 }), { size: 'large', hint: 'Cả đợt cộng lại, theo nhật ký. Nhãn là ngày thứ Hai.' }) : ''}
        ${notable.length ? panel('Nổi bật', html`<ul class="notable">${notable.map(([label, r, value]) => html`<li><span>${label}<button class="link" data-act="student" data-id="${r.student.id}">${fullName(r.student)}</button></span><b>${value}</b></li>`)}</ul>`) : ''}
        ${any('sent') ? panel('Bài nộp mỗi tuần', charts.columns(column('sent'), { unit: ' lượt nộp' }), { hint: 'Tính cả các lần nộp lại.' }) : ''}
        ${st.graded ? panel('Xếp loại', charts.columns(grades, { unit: ' bạn' }), { hint: `${st.graded}/${data.students.length} bạn đã có điểm${st.rows.some((r) => r.provisional) ? ', gồm cả điểm tạm tính' : ''}.` }) : ''}
        ${st.total ? panel('Tiến độ từng sinh viên', charts.stacked(st.rows.map((r) => ({ label: fullName(r.student), count: r.count, total: r.total }))), { size: 'large' }) : ''}
        ${roles.length ? panel('Tiến độ theo vai trò', charts.stacked(roles)) : ''}
        ${any('hours') ? panel('Giờ làm từng bạn', charts.bars(st.rows.map((r) => ({ label: fullName(r.student), value: r.hours })).sort((a, b) => b.value - a.value), { unit: ' giờ', digits: 1 })) : ''}
      </div>
      ${waiting.length ? html`<p class="muted more-later">Biểu đồ ${waiting.join(', ')} sẽ hiện ở đây khi có dữ liệu.</p>` : ''}
      <h2 class="mix-head">Thành phần sinh viên</h2><p class="muted">Mỗi ô là một bạn, bấm vào để mở hồ sơ.</p>
      <div class="panels">${mix.map(([key, title]) => panel(title, people(data, key)))}</div>
      ${state.compare ? html`<h2 class="mix-head">So sánh các đợt</h2><div class="table-wrap"><table><thead><tr><th>Đợt</th><th class="num">Sinh viên</th><th class="num">Lượt việc</th><th>Hoàn thành</th><th class="num">Giờ làm</th><th class="num">Điểm trung bình</th></tr></thead><tbody>
        ${state.compare.map(({ batch, n, s }) => html`<tr><td>${batch.name}</td><td class="num">${n}</td><td class="num">${s.total}</td><td><span class="mini-meter"><span class="bar-track"><i style="width:${s.donePct}%"></i></span>${s.donePct}%</span></td><td class="num">${fmtNum(s.hours, 0) || 0}</td><td class="num">${fmtNum(s.average, 2) || '–'}</td></tr>`)}</tbody></table></div>` : ''}`;
  }

  TT.statsViews = { page, weekly, timeline };
})(window.TT);
