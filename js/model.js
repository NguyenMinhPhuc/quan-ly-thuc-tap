/* Quy tắc nghiệp vụ: trạng thái, trễ hạn, điểm, tổng hợp. Không đụng đến giao diện hay nơi lưu. */
(function (TT) {
  'use strict';

  const STATUS = {
    todo: { label: 'Chưa làm', icon: '○' },
    doing: { label: 'Đang làm', icon: '…' },
    submitted: { label: 'Chờ duyệt', icon: '▲' },
    revise: { label: 'Cần sửa', icon: '↺' },
    done: { label: 'Hoàn thành', icon: '✓' },
  };
  const ENROL = { active: 'Đang thực tập', finished: 'Đã hoàn thành', stopped: 'Đã dừng' };
  /** Loại từ cao xuống thấp; điểm thấp nhất của từng loại nằm ở TT.settings.app.grades. */
  const GRADES = ['Xuất sắc', 'Giỏi', 'Khá', 'Trung bình', 'Không đạt'];

  const hasScore = (v) => v !== null && v !== undefined && v !== '';
  const grade = (score) => (hasScore(score) ? GRADES.find((_, i) => score >= (TT.settings.app.grades[i] ?? -Infinity)) : '');
  const fullName = (s) => `${s.lastName} ${s.firstName}`.trim();
  const byName = (a, b) => a.firstName.localeCompare(b.firstName, 'vi') || a.lastName.localeCompare(b.lastName, 'vi');

  /** Hạn đang áp dụng: bài bị trả lại có thể có hạn nộp lại riêng. */
  const dueOf = (a, task) => a?.redue || task.due || '';
  const isOverdue = (a, task, today = TT.today()) =>
    Boolean(dueOf(a, task)) && dueOf(a, task) < today && a.status !== 'submitted' && a.status !== 'done';
  /** Bài đã khóa vì quá hạn, khi trang Cài đặt không cho nộp trễ. Bài trả lại để sửa chỉ khóa theo hạn nộp lại.
      Cùng cách tính với onTime trong firestore.rules. */
  const isLocked = (a, task, today = TT.today()) => {
    if (TT.settings.app.allowLate || a.status === 'done') return false;
    const due = a.status === 'revise' ? a.redue : dueOf(a, task);
    return Boolean(due) && due < today;
  };
  /** Trễ khi lần nộp đầu quá hạn, hoặc nộp lại quá hạn nộp lại. Sửa bài theo góp ý không tự thành nộp trễ. */
  const isLateSubmit = (a, task) => {
    const after = (time, due) => Boolean(due && time && TT.today(new Date(time)) > due);
    return after(a.history?.[0]?.submittedAt || a.submittedAt, task.due) || Boolean(a.history?.length && after(a.submittedAt, a.redue));
  };

  /** Tổng hợp của một sinh viên trong đợt. Điểm trung bình có hệ số, tính việc đã chấm;
      việc quá hạn mà chưa nộp lần nào tính 0 điểm nếu trang Cài đặt chọn vậy.
      Điểm tổng kết: điểm nhập riêng, rồi tới tổng theo tiêu chí, rồi tới điểm trung bình (tạm tính). */
  function summarize(student, data, today = TT.today()) {
    const tasks = new Map(data.tasks.map((t) => [t.id, t]));
    const mine = data.assignments.filter((a) => a.mssv === student.mssv && tasks.has(a.taskId));
    const logs = data.logs.filter((l) => l.mssv === student.mssv);
    const weeks = (data.weeks || []).filter((w) => w.mssv === student.mssv);
    const count = { todo: 0, doing: 0, submitted: 0, revise: 0, done: 0 };
    let sum = 0, weight = 0, overdue = 0, late = 0, scored = 0, missed = 0, waiting = 0;
    const over = Boolean(data.batch?.end) && data.batch.end < today;
    for (const a of mine) {
      const t = tasks.get(a.taskId);
      count[a.status]++;
      if (isOverdue(a, t, today)) overdue++;
      if (isLateSubmit(a, t)) late++;
      const graded = a.status === 'done' && hasScore(a.score);
      const zero = TT.settings.app.missedZero && isOverdue(a, t, today) && !a.submittedAt;
      if (graded || zero) {
        const w = Number(t.weight) || 1;
        sum += graded ? Number(a.score) * w : 0;
        weight += w;
        if (graded) scored++; else missed++;
      } else if (a.status === 'submitted' || (a.status !== 'done' && !over)) waiting++; // hết đợt thì chỉ còn chờ bài đã nộp
    }
    const average = weight ? Math.round((sum / weight) * 100) / 100 : null;
    const evaluation = TT.evaluate(student, data, average, today, waiting);
    const override = hasScore(student.finalScore);
    const final = override ? Number(student.finalScore) : evaluation.total ?? average;
    return {
      student, count, total: mine.length, overdue, late, scored, missed, waiting, average, final, evaluation, override,
      provisional: !override && !evaluation.complete && final !== null,
      grade: grade(final),
      hours: TT.hoursOf(logs, weeks),
    };
  }

  function batchStats(data, today = TT.today()) {
    const rows = data.students.map((s) => summarize(s, data, today));
    const count = { todo: 0, doing: 0, submitted: 0, revise: 0, done: 0 };
    rows.forEach((r) => Object.keys(count).forEach((k) => { count[k] += r.count[k]; }));
    const finals = rows.map((r) => r.final).filter((x) => x !== null);
    const total = rows.reduce((n, r) => n + r.total, 0);
    return {
      rows, count, total,
      overdue: rows.reduce((n, r) => n + r.overdue, 0),
      hours: rows.reduce((n, r) => n + r.hours, 0),
      average: finals.length ? finals.reduce((a, b) => a + b, 0) / finals.length : null,
      graded: finals.length,
      donePct: total ? Math.round((count.done / total) * 100) : 0,
    };
  }

  function groupCount(items, key) {
    const m = new Map();
    items.forEach((x) => { const k = x[key] || 'Không ghi'; m.set(k, (m.get(k) || 0) + 1); });
    return [...m].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, 'vi'));
  }

  /** Tạo dòng giao việc cho từng sinh viên, bỏ qua những bạn đã được giao. */
  function newAssignments(tasks, students, existing) {
    const have = new Set(existing.map((a) => a.id));
    return tasks.flatMap((t) => students.map((s) => ({
      id: `${t.id}_${s.mssv}`, taskId: t.id, batchId: t.batchId, mssv: s.mssv, email: s.email || '',
      status: 'todo', result: '', link: '', submittedAt: '', score: null, feedback: '', createdAt: new Date().toISOString(),
    }))).filter((a) => !have.has(a.id));
  }

  /* Kiểm tra dữ liệu nhập, dùng chung cho mọi nơi lưu. Hợp lệ thì trả về dữ liệu đã làm sạch. */
  const { clean } = TT;
  const text = (v) => String(v ?? '').trim();
  const check = {
    fail(msg) { throw new Error(msg); },
    password(p) { if (String(p || '').length < 8) check.fail('Mật khẩu cần ít nhất 8 ký tự.'); },
    score(v) {
      if (!hasScore(v)) return null;
      const n = Number(String(v).replace(',', '.'));
      return n >= 0 && n <= 10 ? n : check.fail('Điểm phải từ 0 đến 10.');
    },
    batch({ name, start, end }) {
      if (!clean(name)) check.fail('Đợt thực tập cần có tên.');
      if (start && end && end < start) check.fail('Ngày kết thúc phải sau ngày bắt đầu.');
      return { name: clean(name), start: start || '', end: end || '' };
    },
    student(patch) {
      const out = {};
      for (const k of ['status', 'finalNote', 'email', 'phone', 'company', 'contact']) if (k in patch) out[k] = text(patch[k]);
      if ('status' in out && !(out.status in ENROL)) check.fail('Tình trạng không hợp lệ.');
      if ('email' in out) out.email = out.email.toLowerCase();
      if (Array.isArray(patch.roles)) out.roles = [...new Set(patch.roles.map(String))];
      if (patch.evaluation) out.evaluation = check.evaluation(patch.evaluation);
      if ('finalScore' in patch) out.finalScore = check.score(patch.finalScore);
      return out;
    },
    task(task, mssvs) {
      if (!clean(task.title)) check.fail('Việc cần có tên.');
      if (!mssvs.length) check.fail('Chọn ít nhất một sinh viên để giao.');
      const weight = Number(task.weight);
      if (!(weight > 0)) check.fail('Hệ số phải lớn hơn 0.');
      const report = task.report && check.report(task.report);
      if (report?.length && !task.due) check.fail('Việc có báo cáo cần có hạn nộp.');
      return { ...task, title: clean(task.title), weight, ...(report ? { report } : {}) };
    },
    work({ status, result, link }, old, task) {
      if (old.status === 'done') check.fail('Việc này đã được duyệt nên không sửa được nữa.');
      if (isLocked(old, task)) check.fail('Đã hết hạn nộp việc này. Hãy nhắn giảng viên ở mục Hỏi đáp nếu cần thêm thời gian.');
      if (!['doing', 'submitted'].includes(status)) check.fail('Trạng thái không hợp lệ.');
      const out = { status, result: text(result), link: text(link), submittedAt: old.submittedAt };
      if (out.result.length > 20000) check.fail('Báo cáo dài quá 20.000 ký tự. Hãy rút gọn hoặc đưa phần chi tiết vào liên kết.');
      if (out.link && !TT.safeUrl(out.link)) check.fail('Liên kết phải bắt đầu bằng http:// hoặc https://');
      if (status === 'submitted') {
        if (!out.result && !out.link) check.fail('Hãy ghi kết quả hoặc dán liên kết trước khi nộp.');
        out.submittedAt = new Date().toISOString();
      }
      const history = TT.nextHistory(old);
      if (history) out.history = history;
      return out;
    },
    review({ status, score, feedback, redue }) {
      if (!(status in STATUS)) check.fail('Trạng thái không hợp lệ.');
      const out = { status, score: check.score(score), feedback: text(feedback), reviewedAt: new Date().toISOString() };
      if (status === 'revise') {
        if (!out.feedback) check.fail('Hãy ghi cần sửa gì ở ô Lời phê.');
        out.redue = redue || '';
      }
      return out;
    },
    log({ date, hours, content, issue }) {
      const h = Number(hours);
      if (!date) check.fail('Chọn ngày làm việc.');
      if (!(h > 0 && h <= 24)) check.fail('Số giờ phải lớn hơn 0 và không quá 24.');
      if (!text(content)) check.fail('Hãy ghi việc đã làm.');
      return { date, hours: h, content: text(content), issue: text(issue) };
    },
  };

  Object.assign(TT, { newAssignments, check, STATUS, ENROL, GRADES, hasScore, grade, fullName, byName, dueOf, isOverdue, isLocked, isLateSubmit, summarize, batchStats, groupCount });
})(window.TT);
