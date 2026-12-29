/* Trao đổi giữa giảng viên và sinh viên: các lần nộp, hỏi đáp, lịch gặp, điểm danh, thông báo. Chỉ xử lý dữ liệu. */
(function (TT) {
  'use strict';
  const { check, clean, addDays } = TT;
  const text = (v) => String(v ?? '').trim();
  const localDate = (time) => (time ? TT.today(new Date(time)) : '');

  /* ---------- Các lần nộp ---------- */
  /** Giữ tối đa 10 lần nộp trước để một bài không vượt cỡ document của Firestore. firestore.rules kiểm tra cùng cách tính này. */
  const MAX_HISTORY = 10;
  /** Bài bị trả lại mà sinh viên sửa tiếp thì cất bản cũ cùng góp ý. Trả về null khi không có gì để cất. */
  function nextHistory(a) {
    if (a.status !== 'revise' || !(a.result || a.link)) return null;
    const old = a.history || [];
    // Đầy thì bỏ lần thứ hai, giữ lần đầu vì lần đầu quyết định nộp đúng hạn hay trễ
    const kept = old.length < MAX_HISTORY ? old : [old[0], ...old.slice(2)];
    return [...kept, { result: a.result, link: a.link, submittedAt: a.submittedAt, feedback: a.feedback || '', score: a.score ?? null }];
  }

  /** Điểm và lời phê đang lưu thuộc về bản đã bị trả lại, không phải bản đang chờ duyệt. */
  const staleReview = (a) => a.status === 'submitted' && !(a.reviewedAt && a.reviewedAt > a.submittedAt);

  /* ---------- Hỏi đáp trong từng việc ---------- */
  check.comment = (value) => {
    const out = text(value);
    if (!out) check.fail('Hãy viết nội dung trước khi gửi.');
    if (out.length > 5000) check.fail('Mỗi tin không quá 5.000 ký tự.');
    return out;
  };
  const talkOf = (data, assignmentId) => (data.comments || []).filter((c) => c.assignmentId === assignmentId);
  /** Các việc mà tin cuối cùng là của sinh viên, tin chờ lâu nhất xếp trước. */
  function openQuestions(data) {
    const last = new Map();
    for (const c of data.comments || []) last.set(c.assignmentId, c); // comments đã xếp theo thời gian
    return [...last.values()].filter((c) => c.by === 'student').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  /* ---------- Lịch gặp và điểm danh ---------- */
  const ATTEND = {
    invited: { label: 'Chưa điểm danh', icon: '○', cls: 'st-todo' },
    present: { label: 'Có mặt', icon: '✓', cls: 'st-done' },
    late: { label: 'Đến trễ', icon: 'T', cls: 'st-submitted' },
    excused: { label: 'Vắng có phép', icon: 'P', cls: 'st-doing' },
    absent: { label: 'Vắng không phép', icon: '✕', cls: 'over' },
  };
  const isTime = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
  const isDate = (v) => /^\d{4}-\d\d-\d\d$/.test(v) && addDays(v, 0) === v;

  check.meeting = ({ title, date, start, end, place, note }) => {
    if (!clean(title)) check.fail('Buổi gặp cần có tên.');
    if (!isDate(date || '')) check.fail('Hãy chọn ngày gặp.');
    if (!isTime(start || '')) check.fail('Hãy chọn giờ bắt đầu.');
    if (end && !isTime(end)) check.fail('Giờ kết thúc chưa đúng.');
    if (end && end <= start) check.fail('Giờ kết thúc phải sau giờ bắt đầu.');
    return { title: clean(title), date, start, end: end || '', place: clean(place), note: text(note) };
  };
  check.invited = (mssvs) => { if (!mssvs.length) check.fail('Chọn ít nhất một sinh viên để mời.'); };
  check.reply = ({ reply, reason }, meeting, row, now = new Date()) => {
    if (row.status !== 'invited') check.fail('Buổi này đã điểm danh.');
    if (meeting.cancelledAt || meetingTime(meeting) <= now) check.fail('Buổi gặp đã bắt đầu hoặc đã hủy.');
    if (!['yes', 'no'].includes(reply)) check.fail('Câu trả lời không hợp lệ.');
    if (reply === 'no' && !text(reason)) check.fail('Hãy ghi lý do xin vắng.');
    if (text(reason).length > 1000) check.fail('Lý do không quá 1.000 ký tự.');
    return { reply, reason: reply === 'no' ? text(reason) : '', repliedAt: now.toISOString() };
  };
  check.attendance = (status) => (status in ATTEND ? status : check.fail('Kết quả điểm danh không hợp lệ.'));

  const meetingTime = (m) => new Date(`${m.date}T${m.start}:00`);
  /** Buổi gặp coi là đã qua khi hết giờ; không ghi giờ kết thúc thì tính một tiếng. */
  const meetingEnd = (m) => (m.end ? new Date(`${m.date}T${m.end}:00`) : new Date(meetingTime(m).getTime() + 36e5));
  const byMeeting = (a, b) => `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`);
  /** Đổi giờ hoặc chỗ thì ghi lại thời điểm đổi để báo cho sinh viên. */
  const meetingChanged = (before, after) => ['date', 'start', 'end', 'place'].some((k) => before[k] !== after[k]);
  const newAttendance = (meetings, students, existing) => {
    const have = new Set(existing.map((r) => r.id));
    return meetings.flatMap((m) => students.map((s) => ({
      id: `${m.id}_${s.mssv}`, meetingId: m.id, batchId: m.batchId, mssv: s.mssv, email: s.email || '',
      status: 'invited', reply: '', reason: '', repliedAt: '',
    }))).filter((r) => !have.has(r.id));
  };
  /** Buổi còn mời được bạn mới thêm vào đợt. */
  const openMeetings = (meetings, now = new Date()) => meetings.filter((m) => m.forAll && !m.cancelledAt && meetingEnd(m) > now);

  /** Điểm danh của một bạn. Đến trễ tính nửa buổi, vắng có phép không tính vào điểm. */
  function attendanceOf(student, data) {
    const held = new Set((data.meetings || []).filter((m) => !m.cancelledAt).map((m) => m.id));
    const count = { present: 0, late: 0, excused: 0, absent: 0 };
    for (const r of data.attendance || []) if (r.mssv === student.mssv && held.has(r.meetingId) && r.status in count) count[r.status]++;
    const counted = count.present + count.late + count.absent;
    return {
      ...count, came: count.present + count.late, total: counted + count.excused,
      score: counted ? Math.round(((count.present + count.late / 2) / counted) * 1000) / 100 : null,
    };
  }

  /* ---------- Thông báo ---------- */
  const KEEP_DAYS = 21;
  const midnight = (date) => new Date(`${date}T00:00:00`).toISOString();
  const when = (m) => `${TT.fmtShort(m.date)} lúc ${m.start}${m.place ? `, ${m.place}` : ''}`;

  /** Mỗi thông báo có thời điểm phát sinh, nên chỉ cần nhớ lần xem cuối là biết cái nào mới.
      Mọi thứ tính lại từ dữ liệu đang có, không cần lưu riêng. */
  function studentNews(data, now) {
    const out = [];
    const add = (at, title, detail, to) => out.push({ at, title, detail, ...to });
    const today = TT.today(now);
    const taskOf = new Map(data.tasks.map((t) => [t.id, t]));
    for (const a of data.assignments) {
      const t = taskOf.get(a.taskId);
      if (!t) continue;
      const page = { href: '#/viec' };
      const due = TT.dueOf(a, t);
      add(a.createdAt || t.createdAt, `Việc mới: ${t.title}`, t.due ? `Hạn nộp ${TT.fmtDate(t.due)}` : '', page);
      if (a.reviewedAt && a.status === 'done') add(a.reviewedAt, `Đã chấm: ${t.title}`, TT.hasScore(a.score) ? `${TT.fmtNum(a.score)} điểm` : 'Hoàn thành', page);
      if (a.reviewedAt && a.status === 'revise') add(a.reviewedAt, `Cần sửa: ${t.title}`, a.redue ? `Hạn nộp lại ${TT.fmtDate(a.redue)}` : a.feedback, page);
      if (due && a.status !== 'submitted' && a.status !== 'done') {
        if (due < today) add(midnight(addDays(due, 1)), `Quá hạn: ${t.title}`, `Hạn là ${TT.fmtDate(due)}`, page);
        else add(midnight(addDays(due, -2)), `Sắp đến hạn: ${t.title}`, `Hạn ${TT.fmtDate(due)}`, page);
      }
      const answer = talkOf(data, a.id).filter((c) => c.by === 'teacher').at(-1);
      if (answer) add(answer.createdAt, `Giảng viên nhắn trong: ${t.title}`, answer.text, { act: 'talk', id: a.id });
    }
    const page = { href: '#/lich-gap' };
    const series = new Map(); // các buổi lặp hằng tuần đặt cùng lúc chỉ báo một lần
    for (const m of data.meetings || []) {
      if (m.cancelledAt) { add(m.cancelledAt, `Đã hủy buổi gặp: ${m.title}`, when(m), page); continue; }
      if (m.changedAt) add(m.changedAt, `Đổi lịch gặp: ${m.title}`, when(m), page);
      else if (meetingEnd(m).toISOString() > m.createdAt) { // buổi ghi bù sau khi đã gặp thì không báo
        const key = `${m.createdAt} ${m.title}`;
        series.set(key, [...(series.get(key) || []), m]);
      }
      if (meetingEnd(m) > now) add(midnight(addDays(m.date, -1)), `Sắp đến buổi gặp: ${m.title}`, when(m), page);
    }
    for (const list of series.values()) add(list[0].createdAt, `Lịch gặp mới: ${list[0].title}`, `${list.length > 1 ? `${list.length} buổi, buổi đầu ` : ''}${when(list[0])}`, page);
    if (!data.weeksOff) {
      const have = new Set((data.weeks || []).map((w) => w.week));
      for (const w of TT.weeksOf(data.batch, today)) if (w.ended && !have.has(w.id)) add(midnight(addDays(w.end, 1)), `Thiếu nhật ký tuần ${w.n}`, `Tuần ${TT.fmtShort(w.id)} đến ${TT.fmtShort(w.end)}`, { href: '#/nhat-ky' });
    }
    return out;
  }
  function teacherNews(data, now) {
    const out = [];
    const add = (at, title, detail, to) => out.push({ at, title, detail, ...to });
    const taskOf = new Map(data.tasks.map((t) => [t.id, t]));
    const nameOf = new Map(data.students.map((s) => [s.mssv, TT.fullName(s)]));
    const meetingOf = new Map((data.meetings || []).map((m) => [m.id, m]));
    for (const a of data.assignments) {
      if (a.status === 'submitted' && taskOf.has(a.taskId)) add(a.submittedAt, `${nameOf.get(a.mssv)} ${a.history?.length ? 'nộp lại' : 'nộp bài'}`, taskOf.get(a.taskId).title, { act: 'review', id: a.id });
    }
    for (const c of openQuestions(data)) add(c.createdAt, `${nameOf.get(c.mssv)} hỏi trong: ${taskOf.get(c.taskId)?.title || 'việc đã xóa'}`, c.text, { act: 'talk', id: c.assignmentId });
    for (const w of data.weeks || []) if (w.issue) add(w.submittedAt, `${nameOf.get(w.mssv)} ghi vướng mắc trong nhật ký tuần`, w.issue, { act: 'week-open', id: w.id });
    for (const r of data.attendance || []) {
      const m = meetingOf.get(r.meetingId);
      if (m && !m.cancelledAt && r.reply === 'no') add(r.repliedAt, `${nameOf.get(r.mssv)} xin vắng: ${m.title}`, r.reason, { href: '#/lich-gap' });
    }
    for (const m of data.meetings || []) if (needsRoll(m, data, now)) add(meetingEnd(m).toISOString(), `Chưa điểm danh: ${m.title}`, when(m), { act: 'roll', id: m.id });
    return out;
  }
  /** Buổi đã qua mà chưa điểm danh ai. */
  const needsRoll = (m, data, now = new Date()) => !m.cancelledAt && meetingEnd(m) <= now
    && (data.attendance || []).some((r) => r.meetingId === m.id) && data.attendance.every((r) => r.meetingId !== m.id || r.status === 'invited');

  function news(data, role, now = new Date()) {
    const max = now.toISOString();
    const min = new Date(now.getTime() - KEEP_DAYS * 864e5).toISOString();
    return (role === 'admin' ? teacherNews : studentNews)(data, now)
      .filter((n) => n.at && n.at <= max && n.at >= min).sort((a, b) => b.at.localeCompare(a.at));
  }

  /** Ghi chú riêng của giảng viên về một sinh viên. */
  TT.check.note = (value) => {
    const text = String(value ?? '').trim();
    if (!text) TT.check.fail('Hãy viết nội dung ghi chú.');
    if (text.length > 5000) TT.check.fail('Ghi chú không quá 5.000 ký tự.');
    return text;
  };

  Object.assign(TT, { nextHistory, staleReview, talkOf, openQuestions, ATTEND, meetingEnd, byMeeting, meetingChanged, newAttendance, openMeetings, attendanceOf, needsRoll, news, localDate });
})(window.TT);
