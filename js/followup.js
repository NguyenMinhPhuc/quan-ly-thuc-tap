/* Theo sát giữa các lần nộp: nhật ký tuần, cảnh báo sớm, đánh giá cuối đợt. Chỉ xử lý dữ liệu. */
(function (TT) {
  'use strict';
  const { check, clean, hasScore, addDays, daysBetween } = TT;

  /* ---------- Tuần: từ thứ Hai đến Chủ nhật, gọi tên bằng ngày thứ Hai ---------- */
  const monday = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return addDays(iso, -((new Date(y, m - 1, d).getDay() + 6) % 7));
  };
  const localDate = (time) => (time ? TT.today(new Date(time)) : '');

  /** Các tuần phải ghi nhật ký, tính tới hôm nay. Tuần đầu hoặc tuần cuối quá ngắn (dưới 4 ngày) thì bỏ qua. */
  function weeksOf(batch, today = TT.today()) {
    const start = batch.start || localDate(batch.createdAt) || today;
    const first = monday(addDays(start, 3));
    const last = batch.end ? monday(addDays(batch.end, -3)) : monday(today);
    const out = [];
    for (let id = first, n = 1; id <= today && (id <= last || n === 1); id = addDays(id, 7), n++) {
      const end = addDays(id, 6);
      out.push({ id, n, end, ended: end < today });
    }
    return out;
  }
  const weekId = (batchId, mssv, week) => `${batchId}_${mssv}_${week}`;
  const weekLate = (w) => localDate(w.submittedAt) > addDays(w.week, 6);

  /** Giờ làm: tuần có nhật ký tuần thì lấy số giờ ở đó, không thì cộng nhật ký ngày. Không cộng trùng. */
  function hoursOf(logs, weeks) {
    const byWeek = new Map();
    for (const l of logs) byWeek.set(monday(l.date), (byWeek.get(monday(l.date)) || 0) + (Number(l.hours) || 0));
    for (const w of weeks) byWeek.set(w.week, Number(w.hours) || 0);
    return [...byWeek.values()].reduce((a, b) => a + b, 0);
  }

  /** Nội dung điền sẵn cho nhật ký tuần, gom từ nhật ký ngày của tuần đó. */
  function weekDraft(week, logs) {
    const mine = logs.filter((l) => monday(l.date) === week).sort((a, b) => a.date.localeCompare(b.date));
    const join = (key) => mine.filter((l) => l[key]).map((l) => `${TT.fmtShort(l.date)}: ${l[key]}`).join('\n');
    return { done: join('content'), issue: join('issue'), next: '', hours: mine.length ? mine.reduce((n, l) => n + Number(l.hours), 0) : '' };
  }

  check.week = ({ week, done, issue, next, hours }, today = TT.today()) => {
    const text = (v) => String(v ?? '').trim();
    const h = Number(String(hours ?? '').replace(',', '.'));
    if (!/^\d{4}-\d\d-\d\d$/.test(week || '') || monday(week) !== week) check.fail('Hãy chọn tuần.');
    if (week > today) check.fail('Tuần này chưa bắt đầu.');
    if (!text(done)) check.fail('Hãy ghi việc đã làm trong tuần.');
    if (!text(next)) check.fail('Hãy ghi dự định cho tuần tới.');
    if (text(hours) === '' || !(h >= 0 && h <= 168)) check.fail('Số giờ phải từ 0 đến 168.');
    if ([done, issue, next].some((v) => text(v).length > 10000)) check.fail('Mỗi mục không quá 10.000 ký tự.');
    return { week, done: text(done), issue: text(issue), next: text(next), hours: h };
  };

  /* ---------- Cảnh báo sớm ---------- */
  function studentAlerts(student, data, today = TT.today()) {
    const out = [];
    const LIMITS = TT.settings.app.limits;
    const add = (now, text) => out.push({ now, text });
    const taskOf = new Map(data.tasks.map((t) => [t.id, t]));
    const mine = data.assignments.filter((a) => a.mssv === student.mssv && taskOf.has(a.taskId));
    const logs = data.logs.filter((l) => l.mssv === student.mssv);
    const weeks = (data.weeks || []).filter((w) => w.mssv === student.mssv);

    const over = mine.filter((a) => TT.isOverdue(a, taskOf.get(a.taskId), today)).map((a) => ({ title: taskOf.get(a.taskId).title, due: TT.dueOf(a, taskOf.get(a.taskId)) })).sort((a, b) => a.due.localeCompare(b.due));
    if (over.length) {
      const days = daysBetween(over[0].due, today);
      add(over.length >= LIMITS.overdueTasksNow || days > LIMITS.overdueNow,
        over.length === 1 ? `Quá hạn ${days} ngày: ${over[0].title}` : `${over.length} việc quá hạn, lâu nhất ${days} ngày: ${over[0].title}`);
    }

    const start = data.batch.start || localDate(data.batch.createdAt) || today;
    if (start <= today && !(data.batch.end && data.batch.end < today)) {
      const seen = [...logs.map((l) => l.date), ...weeks.map((w) => localDate(w.submittedAt)), ...mine.map((a) => localDate(a.submittedAt)), ...(data.comments || []).filter((c) => c.by === 'student' && c.mssv === student.mssv).map((c) => localDate(c.createdAt))].filter(Boolean).sort().pop();
      const quiet = daysBetween(seen > start ? seen : start, today);
      if (quiet > LIMITS.quietSoon) add(quiet > LIMITS.quietNow, seen ? `${quiet} ngày không cập nhật, lần cuối ${TT.fmtDate(seen)}` : `Chưa cập nhật gì từ đầu đợt (${quiet} ngày)`);
    }
    if (!data.weeksOff) {
      const have = new Set(weeks.map((w) => w.week));
      const missing = weeksOf(data.batch, today).filter((w) => w.ended && !have.has(w.id));
      if (missing.length) add(missing.length >= LIMITS.weeksNow, `Thiếu nhật ký tuần ${missing.map((w) => w.n).join(', ')}`);
    }

    const { absent } = TT.attendanceOf(student, data);
    if (absent) add(absent >= LIMITS.absentNow, `Vắng không phép ${absent} buổi gặp`);

    const { average } = TT.summarize(student, data, today);
    if (average !== null && average < LIMITS.lowScore) add(true, `Điểm trung bình các việc đang là ${TT.fmtNum(average, 2)}`);
    for (const a of mine) {
      const t = taskOf.get(a.taskId);
      const left = t.due ? daysBetween(today, t.due) : -1;
      if (left >= 0 && left <= LIMITS.dueSoon && a.status === 'todo') add(false, `${left ? `Còn ${left} ngày` : 'Hạn hôm nay'} mà chưa bắt đầu: ${t.title}`);
    }
    const last = weeks.sort((a, b) => b.week.localeCompare(a.week))[0];
    if (last?.issue && daysBetween(last.week, today) < 14) add(false, `Vướng mắc tuần ${TT.fmtShort(last.week)}: ${last.issue}`);
    return out;
  }
  /** Các bạn đang thực tập có điều cần chú ý; cần liên hệ ngay xếp trước. */
  function alerts(data, today = TT.today()) {
    return data.students.filter((s) => s.status === 'active')
      .map((student) => { const items = studentAlerts(student, data, today); return { student, items, now: items.some((x) => x.now) }; })
      .filter((r) => r.items.length)
      .sort((a, b) => b.now - a.now || b.items.length - a.items.length || TT.byName(a.student, b.student));
  }

  /* ---------- Đánh giá cuối đợt ---------- */
  /** Nguồn điểm: tasks, journal và attendance tự tính được, manual thì giảng viên nhập. */
  const SOURCES = { manual: 'Giảng viên nhập', tasks: 'Tự tính từ điểm các việc', journal: 'Tự tính từ nhật ký tuần', attendance: 'Tự tính từ điểm danh' };
  const work = (weight) => ({ id: 'work', name: 'Kết quả công việc', weight, source: 'tasks' });
  const journal = { id: 'journal', name: 'Nhật ký tuần', weight: 10, source: 'journal' };
  /** Bộ tiêu chí chọn nhanh. Bộ đầu là mặc định. */
  const PRESETS = [
    { name: 'Chỉ điểm báo cáo', list: [work(100)] },
    { name: 'Báo cáo 90%, nhật ký 10%', list: [work(90), journal] },
    { name: 'Thêm thái độ và kỹ năng', list: [work(60), journal, { id: 'attitude', name: 'Thái độ và kỷ luật', weight: 15, source: 'manual' }, { id: 'skill', name: 'Kỹ năng làm việc và giao tiếp', weight: 15, source: 'manual' }] },
  ];
  const CRITERIA = PRESETS[0].list;
  const criteriaOf = (batch) => (batch?.criteria?.length ? batch.criteria : CRITERIA);
  const round = (n) => Math.round(n * 100) / 100;

  check.criteria = (list) => {
    if (!list.length) check.fail('Cần ít nhất một tiêu chí.');
    const names = new Set();
    const out = list.map((c) => {
      const name = clean(c.name);
      const weight = Number(String(c.weight).replace(',', '.'));
      if (!name) check.fail('Mỗi tiêu chí cần có tên.');
      if (names.has(TT.plain(name))) check.fail(`Tiêu chí "${name}" bị trùng.`);
      if (!(weight > 0)) check.fail('Trọng số phải lớn hơn 0.');
      if (!(c.source in SOURCES)) check.fail('Cách tính điểm không hợp lệ.');
      names.add(TT.plain(name));
      return { id: c.id || TT.uid(), name, weight, source: c.source };
    });
    const sum = round(out.reduce((n, c) => n + c.weight, 0));
    if (sum !== 100) check.fail(`Tổng trọng số phải là 100%, hiện là ${TT.fmtNum(sum, 2)}%.`);
    return out;
  };
  /** Điểm giảng viên nhập theo mã tiêu chí. Ô để trống nghĩa là dùng điểm tự tính. */
  check.evaluation = (scores) => Object.fromEntries(Object.entries(scores).map(([id, v]) => [id, check.score(String(v ?? '').trim())]).filter(([, v]) => v !== null));

  /** Nhật ký tuần: số tuần đã nộp trên số tuần đã qua, quy về thang 10. */
  function journalScore(student, data, today) {
    const ended = data.weeksOff ? [] : weeksOf(data.batch, today).filter((w) => w.ended);
    const have = new Set((data.weeks || []).filter((w) => w.mssv === student.mssv).map((w) => w.week));
    const sent = ended.filter((w) => have.has(w.id)).length;
    return { sent, needed: ended.length, score: ended.length ? round((sent / ended.length) * 10) : null };
  }
  /** Điểm từng tiêu chí và tổng. Tổng có khi mọi tiêu chí đã có điểm; còn việc chờ điểm (waiting) thì vẫn là tạm tính. */
  function evaluate(student, data, average, today = TT.today(), waiting = 0) {
    const auto = { tasks: average, journal: journalScore(student, data, today).score, attendance: TT.attendanceOf(student, data).score };
    const items = criteriaOf(data.batch).map((c) => {
      const typed = student.evaluation?.[c.id];
      const own = auto[c.source] ?? null;
      return { ...c, auto: own, typed: typed ?? null, score: hasScore(typed) ? Number(typed) : own };
    });
    const full = items.every((x) => x.score !== null);
    const complete = full && !(waiting && items.some((x) => x.source === 'tasks' && x.typed === null));
    const weight = items.reduce((n, x) => n + x.weight, 0);
    return { items, complete, total: full ? round(items.reduce((n, x) => n + x.score * x.weight, 0) / weight) : null };
  }

  Object.assign(TT, { monday, weeksOf, weekId, weekLate, hoursOf, weekDraft, studentAlerts, alerts, SOURCES, PRESETS, criteriaOf, journalScore, evaluate });
})(window.TT);
