/* Giao diện hỏi đáp, các lần nộp, lịch gặp, điểm danh và thông báo. */
(function (TT) {
  'use strict';
  const { html, fullName, fmtDate, fmtShort, fmtNum, ATTEND } = TT;
  const { empty, link } = TT.ui;

  const clock = (time) => { const d = new Date(time); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const stamp = (time) => `${fmtDate(TT.localDate(time))} lúc ${clock(time)}`;

  /* ---------- Hỏi đáp ---------- */
  function talkButton(a, data) {
    if (data.talkOff) return '';
    const list = TT.talkOf(data, a.id);
    return html`<button type="button" data-act="talk" data-id="${a.id}">Hỏi đáp${list.length ? ` (${list.length})` : ''}</button>`;
  }
  const talk = (a, data, role) => {
    const list = TT.talkOf(data, a.id);
    const me = role === 'admin' ? 'teacher' : 'student';
    const student = data.students.find((s) => s.mssv === a.mssv);
    const name = (by) => (by === me ? 'Bạn' : by === 'teacher' ? 'Giảng viên' : fullName(student));
    return html`${role === 'admin' ? html`<p><strong>${fullName(student)}</strong> <span class="muted">${student.mssv}, ${student.class}</span></p>` : ''}
      ${list.length ? html`<ol class="talk">${list.map((c) => html`<li class="${c.by === me ? 'mine' : ''}"><p class="who-said"><strong>${name(c.by)}</strong> <time>${stamp(c.createdAt)}</time></p><p class="pre">${c.text}</p></li>`)}</ol>`
        : html`<p class="muted">${role === 'admin' ? 'Chưa có tin nào. Sinh viên sẽ thấy tin của bạn trong mục Thông báo.' : 'Vướng chỗ nào trong việc này thì hỏi giảng viên ở đây. Chỉ bạn và giảng viên đọc được.'}</p>`}
      <label>${list.length ? 'Trả lời' : 'Nội dung'}<textarea name="text" rows="3" maxlength="5000" autofocus></textarea></label>${role === 'admin' ? TT.suggest.bar('reply', a.id) : ''}`;
  };

  /* ---------- Các lần nộp trước ---------- */
  const history = (a, task) => (a.history?.length ? html`<details class="sent" data-open-key="history ${a.id}"><summary>Các lần nộp trước (${a.history.length})</summary>
    <ol class="tries">${a.history.map((h) => html`<li><h4>${h.submittedAt ? `Nộp ngày ${stamp(h.submittedAt)}` : 'Chưa nộp chính thức'}</h4>
      <div class="work">${TT.reportViews.show(h, task)}${link(h.link)}</div>
      <p class="pre warn"><strong>Góp ý${TT.hasScore(h.score) ? ` (${fmtNum(h.score)} điểm)` : ''}:</strong> ${h.feedback || 'Không ghi'}</p></li>`)}</ol></details>` : '');

  /* ---------- Lịch gặp ---------- */
  const DAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const dayName = (date) => { const [y, m, d] = date.split('-').map(Number); return DAYS[new Date(y, m - 1, d).getDay()]; };
  const hours = (m) => `${m.start}${m.end ? ` đến ${m.end}` : ''}`;
  const place = (m) => (TT.safeUrl(m.place) ? link(m.place) : m.place);
  const offNotice = (data) => (data.meetOff ? html`<p class="warn">Lịch gặp chưa dùng được: quy tắc Firestore mới chưa được triển khai.</p>` : '');
  const ahead = (data) => data.meetings.filter((m) => TT.meetingEnd(m) > new Date());
  const card = (m, extra) => html`<li class="${m.cancelledAt ? 'off' : ''}" data-flip="${m.id}"><p class="day"><strong>${dayName(m.date)}</strong>${fmtDate(m.date)}</p>
    <div><h3>${m.title}</h3><p>${m.cancelledAt ? html`<span class="stamp">Đã hủy</span>` : html`${hours(m)}${m.place ? html`, ${place(m)}` : ''}`}</p>${m.note ? html`<p class="pre muted">${m.note}</p>` : ''}${extra}</div></li>`;

  function meetingsPage(data) {
    const soon = ahead(data);
    const past = data.meetings.filter((m) => !soon.includes(m) && !m.cancelledAt);
    const rowOf = new Map(data.attendance.map((r) => [r.id, r]));
    const nameOf = new Map(data.students.map((s) => [s.mssv, fullName(s)]));
    const replies = (m) => {
      const rows = data.attendance.filter((r) => r.meetingId === m.id);
      const no = rows.filter((r) => r.reply === 'no');
      return html`<p class="muted">Mời ${rows.length} bạn, ${rows.filter((r) => r.reply === 'yes').length} bạn báo sẽ đến</p>
        ${no.length ? html`<ul class="excuses">${no.map((r) => html`<li><strong>${nameOf.get(r.mssv)}</strong> xin vắng: ${r.reason}</li>`)}</ul>` : ''}`;
    };
    const tool = (act, label, m) => html`<button class="link quiet" data-act="${act}" data-id="${m.id}">${label}</button>`;
    return html`
      <header class="page-head"><div><h1>Lịch gặp</h1><p>${soon.filter((m) => !m.cancelledAt).length} buổi sắp tới, ${past.length} buổi đã qua</p></div>${data.meetOff || !data.meetings.length ? '' : html`<button class="primary" data-act="meeting-new">Đặt lịch gặp</button>`}</header>
      ${offNotice(data)}
      ${data.meetOff ? '' : !data.meetings.length ? empty('Chưa có buổi gặp nào', 'Đặt lịch để sinh viên thấy giờ và chỗ gặp, báo đến hoặc xin vắng, rồi điểm danh tại đây.', html`<p class="actions center"><button class="primary" data-act="meeting-new">Đặt lịch gặp</button></p>`) : html`
      ${soon.length ? html`<section class="block"><h2>Sắp tới</h2><ul class="meets">${soon.map((m) => card(m, m.cancelledAt ? html`<p class="tools">${tool('meeting-delete', 'Xóa', m)}</p>` : html`${replies(m)}<p class="tools"><button class="link" data-act="roll" data-id="${m.id}">Điểm danh</button>${tool('meeting-edit', 'Sửa', m)}${tool('meeting-cancel', 'Hủy buổi', m)}</p>`))}</ul></section>` : ''}
      ${past.length ? html`<section class="block"><h2>Điểm danh</h2><p class="toolbar muted">Bấm vào tên buổi hoặc một ô để điểm danh, sửa kết quả.</p>
      <div class="sheet"><table class="matrix"><thead><tr><th scope="col">Sinh viên</th>${past.map((m) => html`<th scope="col"><button class="link" data-act="roll" data-id="${m.id}">${m.title}</button><small>${fmtShort(m.date)}</small></th>`)}<th scope="col">Đã đến</th></tr></thead>
        <tbody>${data.students.map((s) => { const sum = TT.attendanceOf(s, data); return html`<tr><th scope="row"><button class="link" data-act="student" data-id="${s.id}">${fullName(s)}</button><small>${s.mssv}</small></th>
          ${past.map((m) => {
            const r = rowOf.get(`${m.id}_${s.mssv}`);
            if (!r) return html`<td class="none"><span class="sr">Không mời</span></td>`;
            const v = ATTEND[r.status];
            return html`<td><button class="cell ${v.cls}" data-act="roll" data-id="${m.id}" data-key="${r.id}" data-val="${r.status}" title="${fullName(s)}: ${v.label}" aria-label="${fullName(s)}, ${m.title}: ${v.label}"><span>${v.icon}</span></button></td>`;
          })}<td class="num">${sum.came}/${sum.total}</td></tr>`; })}</tbody></table></div>
      <ul class="legend">${Object.values(ATTEND).map((v) => html`<li><span class="cell mini ${v.cls}">${v.icon}</span>${v.label}</li>`)}</ul></section>` : ''}
      ${past.length ? html`<details class="block"><summary>Sửa hoặc xóa buổi đã qua</summary><ul class="lines">${past.map((m) => html`<li><span>${m.title}, ${fmtDate(m.date)}</span><span>${tool('meeting-edit', 'Sửa', m)}${tool('meeting-delete', 'Xóa', m)}</span></li>`)}</ul></details>` : ''}`}`;
  }

  function meetingForm(m, data) {
    const invited = new Set(data.attendance.filter((r) => r.meetingId === m.id).map((r) => r.mssv));
    const all = !m.id || m.forAll;
    return html`
      <label>Tên buổi gặp<input name="title" value="${m.title || ''}" placeholder="Ví dụ: Họp tiến độ tuần 2" autofocus></label>
      <div class="grid3"><label>Ngày<input name="date" type="date" value="${m.date || ''}"></label><label>Bắt đầu<input name="start" type="time" value="${m.start || ''}"></label><label>Kết thúc<input name="end" type="time" value="${m.end || ''}"></label></div>
      <label>Địa điểm hoặc liên kết họp<input name="place" value="${m.place || ''}" placeholder="Phòng học, hoặc https://meet.google.com/..."></label>
      <label>Cần chuẩn bị gì (nếu có)<textarea name="note" rows="2">${m.note || ''}</textarea></label>${TT.suggest.bar('meeting')}
      ${m.id ? '' : html`<label>Số buổi, lặp lại hằng tuần<input name="repeat" type="number" min="1" max="20" value="1"></label>`}
      <fieldset><legend>Mời</legend>
        <label class="check"><input type="checkbox" name="forAll" ${all ? html`checked` : ''}> Cả đợt, kể cả bạn được thêm sau</label>
        <div class="pick" ${all ? html`hidden` : ''}>${data.students.map((s) => html`<label class="check"><input type="checkbox" name="mssv" value="${s.mssv}" ${invited.has(s.mssv) ? html`checked` : ''}> ${fullName(s)} <span class="muted">${s.class}</span></label>`)}</div>
      </fieldset>`;
  }
  /** Đọc form thành danh sách buổi: lặp hằng tuần thì mỗi tuần một buổi. */
  function readMeetings(f, id) {
    const base = { id, forAll: f.has('forAll'), ...Object.fromEntries(['title', 'date', 'start', 'end', 'place', 'note'].map((k) => [k, f.get(k)])) };
    const first = { ...base, ...TT.check.meeting(base) };
    const n = id ? 1 : Number(f.get('repeat'));
    if (!(Number.isInteger(n) && n >= 1 && n <= 20)) TT.check.fail('Số buổi phải từ 1 đến 20.');
    return Array.from({ length: n }, (_, i) => ({ ...first, date: TT.addDays(first.date, i * 7) }));
  }

  /** Chưa điểm danh thì chọn sẵn: có mặt, hoặc vắng có phép với bạn đã xin vắng. */
  function rollForm(m, data) {
    const rows = new Map(data.attendance.filter((r) => r.meetingId === m.id).map((r) => [r.mssv, r]));
    return html`<p class="muted">${dayName(m.date)}, ${fmtDate(m.date)}, ${hours(m)}</p>
      <ul class="roll">${data.students.filter((s) => rows.has(s.mssv)).map((s) => {
        const r = rows.get(s.mssv);
        const chosen = r.status !== 'invited' ? r.status : r.reply === 'no' ? 'excused' : 'present';
        return html`<li><fieldset><legend>${fullName(s)}</legend>${r.reply === 'no' ? html`<p class="muted">Xin vắng: ${r.reason}</p>` : ''}
          <div class="seg">${Object.entries(ATTEND).filter(([k]) => k !== 'invited').map(([k, v]) => html`<label><input type="radio" name="${r.id}" value="${k}" ${k === chosen ? html`checked` : ''}><span>${v.label}</span></label>`)}</div></fieldset></li>`;
      })}</ul>`;
  }

  function myMeetings(data) {
    const soon = ahead(data);
    const past = data.meetings.filter((m) => !soon.includes(m) && !m.cancelledAt).reverse();
    const rowOf = new Map(data.attendance.map((r) => [r.meetingId, r]));
    const answer = (m) => {
      const r = rowOf.get(m.id);
      if (m.cancelledAt) return '';
      if (r.status !== 'invited') return html`<p>${ATTEND[r.status].label}</p>`;
      if (new Date(`${m.date}T${m.start}:00`) <= new Date()) return html`<p class="muted">Đang diễn ra</p>`;
      return html`<p class="${r.reply ? '' : 'muted'}">${r.reply === 'yes' ? 'Bạn đã báo sẽ đến.' : r.reply === 'no' ? `Bạn đã xin vắng: ${r.reason}` : 'Bạn chưa trả lời.'}</p>
        <p class="actions">${r.reply === 'yes' ? '' : html`<button class="primary" data-act="meeting-yes" data-id="${r.id}">Tôi sẽ đến</button>`}${r.reply === 'no' ? '' : html`<button data-act="meeting-no" data-id="${r.id}">Xin vắng</button>`}</p>`;
    };
    const sum = TT.attendanceOf(data.students[0], data);
    return html`
      <header class="page-head"><div><h1>Lịch gặp</h1><p>${sum.total ? `Bạn đã đến ${sum.came}/${sum.total} buổi` : ''}</p></div></header>
      ${offNotice(data)}
      <div class="${past.length ? 'split' : ''}"><div>${soon.length ? html`<ul class="meets">${soon.map((m) => card(m, answer(m)))}</ul>` : data.meetOff ? '' : empty('Chưa có buổi gặp sắp tới', 'Khi giảng viên đặt lịch, bạn sẽ thấy giờ và chỗ gặp ở đây.')}</div>
      ${past.length ? html`<section class="block"><h2>Đã qua</h2><ul class="lines">${past.map((m) => html`<li><span>${m.title}<small>${fmtDate(m.date)}, ${hours(m)}</small></span><span>${ATTEND[rowOf.get(m.id).status].label}</span></li>`)}</ul></section>` : ''}</div>`;
  }

  /* ---------- Thông báo ---------- */
  const ago = (at) => {
    const days = TT.daysBetween(TT.localDate(at), TT.today());
    return days === 0 ? 'Hôm nay' : days === 1 ? 'Hôm qua' : `${days} ngày trước`;
  };
  const newsList = (list, seen) => (list.length ? html`<ul class="news">${list.map((n) => {
    const body = html`<strong>${n.title}</strong>${n.detail ? html`<span class="clamp">${n.detail}</span>` : ''}<small>${ago(n.at)}${n.at > seen ? html`, <b>mới</b>` : ''}</small>`;
    return html`<li class="${n.at > seen ? 'new' : ''}">${n.act ? html`<button type="button" data-act="${n.act}" data-id="${n.id}">${body}</button>` : html`<a href="${n.href}">${body}</a>`}</li>`;
  })}</ul>` : html`<p class="muted">Chưa có thông báo nào trong ba tuần gần đây.</p>`);

  TT.connectViews = { talkButton, talk, history, meetingsPage, meetingForm, readMeetings, rollForm, myMeetings, newsList };
})(window.TT);
