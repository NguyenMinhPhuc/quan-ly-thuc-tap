/* Chạy: node --test tests/*.test.js  (không cần cài thêm gì) */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

globalThis.window = globalThis;
for (const f of ['util', 'xlsx', 'roster', 'xlsx-write', 'model', 'followup', 'connect', 'team', 'report', 'settings', 'backup', 'charts', 'views-stats']) {
  (0, eval)(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'));
}
const TT = globalThis.TT;
const sheet = (rows) => [{ name: 'S', rows }];

test('đọc danh sách có dòng tiêu đề phía trên và tên cột dài', () => {
  const r = TT.parseRoster(sheet([
    ['TRƯỜNG'], [], ['', '', 'DANH SÁCH THỰC TẬP'],
    ['STT', 'Email Address', 'Đợt thực tập', 'Khóa', 'Lớp', 'Mã số sinh viên (MSSV)', 'Họ và tên đệm của sinh viên', 'Tên sinh viên', 'Số điện thoại (Zalo)', 'Loại đơn vị thực tập', 'Tên CTY', 'Thông tin liên hệ'],
    ['1', 'An@Example.com', 'Tháng 01.2027', 'K2023', '23CT1', '990000001', 'Trần  Văn ', 'An', '900000001', 'Trong trường', 'CLB', 'Thầy A'],
  ]));
  assert.equal(r.batchName, 'Tháng 01.2027');
  assert.equal(r.start, '2027-01-01');
  assert.deepEqual(r.students[0], {
    mssv: '990000001', lastName: 'Trần Văn', firstName: 'An', email: 'an@example.com', phone: '0900000001', cohort: 'K2023', class: '23CT1',
    unitType: 'Trong trường', company: 'CLB', contact: 'Thầy A', extra: {},
  });
});

test('cột đổi thứ tự, họ tên gộp chung, giữ lại cột lạ', () => {
  const r = TT.parseRoster(sheet([['Họ và tên', 'MSSV', 'Ghi chú'], ['Lê Thị Bình', 'sv01', 'Ca sáng']]));
  assert.equal(r.students[0].lastName, 'Lê Thị');
  assert.equal(r.students[0].firstName, 'Bình');
  assert.equal(r.students[0].mssv, 'SV01');
  assert.deepEqual(r.students[0].extra, { 'Ghi chú': 'Ca sáng' });
});

test('cảnh báo trùng MSSV và thiếu MSSV, báo lỗi khi không có tiêu đề', () => {
  const r = TT.parseRoster(sheet([['MSSV', 'Họ và tên'], ['001', 'A B'], ['001', 'A C'], ['', 'D E']]));
  assert.equal(r.students.length, 1);
  assert.equal(r.students[0].firstName, 'C');
  assert.equal(r.warnings.length, 2);
  assert.throws(() => TT.parseRoster(sheet([['a', 'b']])), /tiêu đề/);
});

test('csv: dấu chấm phẩy, dấu nháy, xuống dòng trong ô', () => {
  assert.deepEqual(TT.parseCsv('\uFEFFa;b\r\n"x;""1""\n2";y'), [['a', 'b'], ['x;"1"\n2', 'y']]);
});

test('xuất csv chặn công thức và html được escape', () => {
  assert.equal(TT.toCsv([['=1+1', 'a,b']]), '\uFEFF\'=1+1,"a,b"');
  assert.equal(String(TT.html`<b>${'<i>'}</b>`), '<b>&lt;i&gt;</b>');
  assert.equal(TT.safeUrl('javascript:alert(1)'), '');
});

test('điểm trung bình có hệ số, trễ hạn, điểm tổng kết nhập tay', () => {
  const s = { mssv: '1', finalScore: null };
  const data = {
    batch: { start: '2027-01-01' },
    tasks: [{ id: 'a', due: '2027-01-05', weight: 1 }, { id: 'b', due: '2027-01-05', weight: 2 }, { id: 'c', due: '2027-01-05', weight: 1 }],
    assignments: [
      { taskId: 'a', mssv: '1', status: 'done', score: 6, submittedAt: '2027-01-04T01:00:00Z' },
      { taskId: 'b', mssv: '1', status: 'done', score: 9, submittedAt: '2027-01-07T01:00:00Z' },
      { taskId: 'c', mssv: '1', status: 'todo', score: null, submittedAt: '' },
    ],
    logs: [{ mssv: '1', date: '2027-01-03', hours: 4 }, { mssv: '2', date: '2027-01-03', hours: 9 }],
  };
  const r = TT.summarize(s, data, '2027-01-10');
  assert.equal(r.average, 8);
  assert.equal(r.grade, 'Giỏi');
  assert.equal(r.late, 1);
  assert.equal(r.overdue, 1);
  assert.equal(r.hours, 4);
  assert.equal(TT.summarize({ ...s, finalScore: 0 }, data, '2027-01-10').grade, 'Không đạt');
});

test('kiểm tra dữ liệu nhập', () => {
  assert.equal(TT.check.score('8,5'), 8.5);
  assert.throws(() => TT.check.score('11'), /0 đến 10/);
  assert.throws(() => TT.check.work({ status: 'submitted', result: ' ' }, { status: 'doing' }), /trước khi nộp/);
  assert.throws(() => TT.check.work({ status: 'doing' }, { status: 'done' }), /đã được duyệt/);
});

test('lấy mã từ liên kết đặt mật khẩu, kể cả khi thiếu apiKey hoặc bị bọc', () => {
  const link = 'https://x.firebaseapp.com/__/auth/action?mode=resetPassword&oobCode=Ab-1_z&apiKey=&lang=vi';
  const want = { mode: 'resetPassword', code: 'Ab-1_z' };
  assert.deepEqual(TT.actionCode(link), want);
  assert.deepEqual(TT.actionCode('https://www.google.com/url?q=' + encodeURIComponent(link)), want);
  assert.deepEqual(TT.actionCode('?' + link.split('?')[1]), want);
  assert.deepEqual(TT.actionCode('https://example.com'), { mode: '', code: '' });
});

test('tách việc theo vai trò: chọn người ít việc nhất, chia hạn theo giai đoạn', () => {
  const st = (mssv, roles, status = 'active') => ({ mssv, roles, status, firstName: mssv, lastName: '' });
  const data = {
    students: [st('A', ['fe']), st('B', ['fe', 'qa']), st('C', ['lead']), st('D', ['lead'], 'stopped')],
    tasks: [{ id: 'old', weight: 3 }], assignments: [{ taskId: 'old', mssv: 'A', status: 'doing' }],
  };
  const s = (role, phase, who = 'one', weight = 1) => ({ title: role, role, phase, who, weight, desc: '' });
  const out = TT.splitJob({ start: '2027-01-01', due: '2027-01-11', template: { steps: [s('lead', 1), s('fe', 1), s('fe', 1, 'one', 5), s('fe', 1), s('qa', 2), s('fe', 2, 'all'), s('ba', 2)] } }, data);
  assert.deepEqual(out.map((x) => x.mssvs), [['C'], ['B'], ['B'], ['A'], ['B'], ['A', 'B'], []]);
  assert.deepEqual(out.map((x) => x.due), ['2027-01-06', '2027-01-06', '2027-01-06', '2027-01-06', '2027-01-11', '2027-01-11', '2027-01-11']);
});

test('cột vai trò trong file: khớp tên không dấu, thêm vai trò lạ, không có cột thì giữ nguyên', () => {
  const r = TT.parseRoster(sheet([['MSSV', 'Họ và tên', 'Vai trò'], ['001', 'A B', 'kiem thu, Quay phim'], ['002', 'C D', '']]));
  const out = TT.applyRosterRoles(r.students, null);
  assert.equal(out.students[0].roles[0], 'tester');
  assert.equal(out.roles.find((x) => x.id === out.students[0].roles[1]).name, 'Quay phim');
  assert.deepEqual(out.students[1].roles, []);
  const none = TT.applyRosterRoles([{ mssv: '1' }], null);
  assert.equal('roles' in none.students[0], false);
  assert.equal(none.roles, null);
});

test('kiểm tra vai trò và mẫu; bộ mặc định hợp lệ', () => {
  TT.check.team({ roles: TT.ROLES, templates: TT.TEMPLATES });
  const ids = new Set(TT.ROLES.map((r) => r.id));
  assert.ok(TT.TEMPLATES.every((t) => t.steps.every((s) => ids.has(s.role))));
  assert.throws(() => TT.check.team({ roles: [{ id: 'a', name: 'X' }, { id: 'b', name: 'x' }], templates: [] }), /trùng/);
  assert.throws(() => TT.check.team({ roles: [], templates: [{ id: 't', name: 'T', steps: [] }] }), /ít nhất một bước/);
});

test('báo cáo theo mẫu: ghép rồi tách lại giữ nguyên, che thông tin cá nhân', () => {
  const values = ['a\n# không phải mục', 'b', '', 'd'];
  const text = TT.joinReport(TT.DEFAULT_REPORT, values);
  assert.deepEqual(TT.splitReport(TT.DEFAULT_REPORT, text), values);
  assert.deepEqual(TT.splitReport(TT.DEFAULT_REPORT, 'bài cũ')[0], 'bài cũ');
  const students = [{ lastName: 'Trần Văn', firstName: 'An', mssv: '990000001', email: 'an@example.com', phone: '0900000001' }];
  const out = TT.redact('trần văn an (990000001) an@example.com, bạn x@y.vn, gọi 0912 345 678, ngày 2027-01-05, 100200300400', students);
  assert.equal(out, '[đã ẩn] ([đã ẩn]) [đã ẩn], bạn [đã ẩn], gọi [đã ẩn], ngày 2027-01-05, 100200300400');
});

test('điểm AI: cộng từ từng mục, chặn điểm vượt khung, hết hiệu lực khi nộp lại', () => {
  const task = { report: [{ name: 'A', points: 2 }, { name: 'B', points: 3 }] };
  const a = { status: 'submitted', submittedAt: 't1' };
  const ai = TT.cleanGrade({ items: [{ section: 2, points: 99 }, { section: 1, points: 1 }], feedback: 'ok', warning: '' }, task, a);
  assert.equal(ai.score, 8);
  assert.equal(TT.canApprove({ ...a, ai }), true);
  assert.equal(TT.canApprove({ ...a, ai: { ...ai, warning: 'x' } }), false);
  assert.equal(TT.aiGrade({ ...a, submittedAt: 't2', ai }), null);
  assert.throws(() => TT.cleanGrade({ items: [{ section: 1, points: 1 }] }, task, a), /thiếu mục/);
});

test('việc AI đề xuất được làm sạch; việc có báo cáo phải có hạn', () => {
  const [s] = TT.cleanSteps({ steps: [{ title: ' X ', role: 'la', phase: 0, weight: 99, who: '?', report: [{ name: 'M', points: 5 }, { name: 'M', points: 5 }] }, { title: '' }] }, TT.ROLES);
  assert.deepEqual([s.title, s.role, s.phase, s.weight, s.who, s.report.length], ['X', '', 1, 5, 'one', 1]);
  assert.throws(() => TT.cleanSteps({}, TT.ROLES), /chưa tách được/);
  assert.throws(() => TT.check.task({ title: 'x', weight: 1, due: '', report: TT.DEFAULT_REPORT }, ['1']), /hạn nộp/);
});

test('thư viện mẫu viết báo: thêm vào đợt mà không sửa phần đang có', () => {
  const [item] = TT.LIBRARY;
  const mine = { roles: [{ id: 'x1', name: 'tổng quan tài liệu' }, { id: 'method', name: 'Vai trò khác' }], templates: [{ id: 't', name: 'Mẫu của tôi', steps: [] }] };
  const out = TT.addFromLibrary(item, mine);
  assert.deepEqual(out.roles.slice(0, 2), mine.roles);
  assert.equal(out.templates[0], mine.templates[0]);
  assert.equal(out.roles.length, 6);
  const ids = new Set([...out.roles.map((r) => r.id), TT.ALL]);
  assert.equal(ids.size, 7);
  assert.ok(out.templates[1].steps.every((s) => ids.has(s.role)));
  assert.equal(out.templates[1].steps.find((s) => s.title.startsWith('Tìm')).role, 'x1');
  const saved = TT.check.team({ roles: out.roles, templates: [out.templates[1]] });
  for (const s of saved.templates[0].steps) assert.equal(s.report.reduce((n, r) => n + r.points, 0), 10, s.title);
  assert.equal(TT.missingTemplates(null).length, 1);
  assert.equal(TT.missingTemplates(saved).length, 0);
  const data = { students: [{ mssv: 'A', status: 'active' }, { mssv: 'B', status: 'active' }, { mssv: 'C', status: 'stopped' }], tasks: [], assignments: [] };
  const all = TT.splitJob({ start: '2027-01-01', due: '2027-03-01', template: saved.templates[0] }, data).find((s) => s.role === TT.ALL);
  assert.deepEqual(all.mssvs, ['A', 'B']);
});

test('đếm số ngày còn lại qua ranh giới tháng, năm', () => {
  assert.equal(TT.daysBetween('2026-12-28', '2027-01-03'), 6);
  assert.equal(TT.daysBetween('2027-01-03', '2027-01-03'), 0);
  assert.equal(TT.daysBetween('2027-03-01', '2027-02-27'), -2);
});

test('tuần: từ thứ Hai, bỏ tuần đầu quá ngắn, dừng ở cuối đợt', () => {
  assert.equal(TT.monday('2027-01-10'), '2027-01-04');
  const ids = (batch, today) => TT.weeksOf(batch, today).map((w) => w.id);
  assert.deepEqual(ids({ start: '2027-01-01' }, '2027-01-03'), []);
  assert.deepEqual(ids({ start: '2027-01-01' }, '2027-01-12'), ['2027-01-04', '2027-01-11']);
  assert.deepEqual(ids({ start: '2027-01-06', end: '2027-01-19' }, '2027-03-01'), ['2027-01-04', '2027-01-11']);
  assert.equal(TT.weeksOf({ start: '2027-01-04' }, '2027-01-10')[0].ended, false);
});

test('nhật ký tuần: kiểm tra dữ liệu, giờ không cộng trùng với nhật ký ngày', () => {
  const ok = { week: '2027-01-04', done: 'a', issue: '', next: 'b', hours: '20,5' };
  assert.equal(TT.check.week(ok, '2027-01-05').hours, 20.5);
  assert.throws(() => TT.check.week({ ...ok, week: '2027-01-05' }, '2027-01-05'), /chọn tuần/);
  assert.throws(() => TT.check.week(ok, '2027-01-03'), /chưa bắt đầu/);
  assert.throws(() => TT.check.week({ ...ok, hours: '' }, '2027-01-05'), /Số giờ/);
  const logs = [{ date: '2027-01-04', hours: 4 }, { date: '2027-01-12', hours: 3 }];
  assert.equal(TT.hoursOf(logs, [{ week: '2027-01-04', hours: 20 }]), 23);
});

const base = (over = {}) => ({
  batch: { start: '2027-01-04', end: '2027-03-28' }, students: [{ mssv: '1', status: 'active', firstName: 'A', lastName: '' }],
  tasks: [{ id: 'a', title: 'A', due: '2027-01-10', weight: 1 }], assignments: [], logs: [], weeks: [], ...over,
});
const wk = (week, issue = '') => ({ mssv: '1', week, issue, hours: 1, submittedAt: `${week}T05:00:00.000Z` });

test('cảnh báo: mức độ theo ngưỡng, bạn theo kịp thì không có', () => {
  assert.deepEqual(TT.alerts(base(), '2027-01-06'), []);
  const a = (status) => [{ taskId: 'a', mssv: '1', status, submittedAt: '' }];
  const soon = TT.alerts(base({ assignments: a('todo'), weeks: [wk('2027-01-04')] }), '2027-01-09')[0];
  assert.equal(soon.now, false);
  assert.match(soon.items[0].text, /Còn 1 ngày/);
  const late = TT.alerts(base({ assignments: a('doing') }), '2027-01-20')[0];
  assert.equal(late.now, true);
  assert.deepEqual(late.items.map((x) => x.text), ['Quá hạn 10 ngày: A', 'Chưa cập nhật gì từ đầu đợt (16 ngày)', 'Thiếu nhật ký tuần 1, 2']);
  assert.match(TT.alerts(base({ weeks: [wk('2027-01-04', 'Kẹt')] }), '2027-01-08')[0].items[0].text, /Kẹt/);
  assert.deepEqual(TT.alerts(base({ students: [{ mssv: '1', status: 'stopped' }] }), '2027-02-20'), []);
});

test('phiếu đánh giá: tổng theo trọng số khi đủ tiêu chí, trước đó là tạm tính', () => {
  const assignments = [{ taskId: 'a', mssv: '1', status: 'done', score: 8, submittedAt: '' }];
  const data = base({ assignments, weeks: [wk('2027-01-04')] });
  data.batch.criteria = TT.PRESETS[2].list;
  const s = data.students[0];
  const part = TT.summarize(s, data, '2027-01-18');
  assert.equal(part.provisional, true);
  assert.equal(part.final, 8);
  const full = TT.summarize({ ...s, evaluation: { attitude: 10, skill: 6 } }, data, '2027-01-18');
  assert.equal(full.final, 7.7); // 8*0.6 + 5*0.1 + 10*0.15 + 6*0.15
  assert.equal(full.provisional, false);
  assert.equal(TT.summarize({ ...s, finalScore: 9, evaluation: { attitude: 10, skill: 6 } }, data, '2027-01-18').final, 9);
  assert.deepEqual(TT.check.evaluation({ a: '8,5', b: '', c: 0 }), { a: 8.5, c: 0 });
  assert.throws(() => TT.check.criteria([{ name: 'A', weight: 90, source: 'manual' }]), /100%/);
});

test('nộp lại: giữ bản cũ cùng góp ý, chỉ khi bài bị trả lại, tối đa 10 lần', () => {
  const old = { status: 'revise', result: 'v1', link: '', submittedAt: '2027-01-05T01:00:00.000Z', feedback: 'thêm số liệu', score: 4 };
  const next = TT.check.work({ status: 'submitted', result: 'v2', link: '' }, old);
  assert.deepEqual(next.history, [{ result: 'v1', link: '', submittedAt: old.submittedAt, feedback: 'thêm số liệu', score: 4 }]);
  assert.equal('history' in TT.check.work({ status: 'submitted', result: 'v3' }, { ...old, ...next }), false);
  assert.equal(TT.nextHistory({ ...old, result: '' }), null);
  const full = Array.from({ length: 10 }, (_, i) => ({ result: `r${i}` }));
  const h = TT.nextHistory({ ...old, history: full });
  assert.deepEqual([h.length, h[0].result, h[1].result, h[9].result], [10, 'r0', 'r2', 'v1']);
});

test('hạn nộp lại thay hạn cũ; sửa theo góp ý không thành nộp trễ', () => {
  const task = { due: '2027-01-05' };
  const a = { status: 'revise', submittedAt: '2027-01-04T05:00:00.000Z', redue: '2027-01-12' };
  assert.equal(TT.isOverdue(a, task, '2027-01-10'), false);
  assert.equal(TT.isOverdue(a, task, '2027-01-13'), true);
  const again = (day) => ({ ...a, status: 'submitted', submittedAt: `${day}T05:00:00.000Z`, history: [{ submittedAt: a.submittedAt }] });
  assert.equal(TT.isLateSubmit(again('2027-01-11'), task), false);
  assert.equal(TT.isLateSubmit(again('2027-01-14'), task), true);
  assert.throws(() => TT.check.review({ status: 'revise', score: '', feedback: '' }), /Lời phê/);
  assert.equal('redue' in TT.check.review({ status: 'done', score: 8, feedback: '', redue: '2027-01-12' }), false);
});

test('điểm danh: trễ nửa buổi, có phép và buổi đã hủy không tính; cảnh báo khi vắng', () => {
  const meetings = ['a', 'b', 'c', 'd', 'x'].map((id) => ({ id, cancelledAt: id === 'x' ? 't' : undefined }));
  const attendance = [['a', 'present'], ['b', 'late'], ['c', 'excused'], ['d', 'absent'], ['x', 'absent']].map(([meetingId, status]) => ({ meetingId, status, mssv: '1' }));
  const data = base({ meetings, attendance });
  const r = TT.attendanceOf(data.students[0], data);
  assert.deepEqual([r.came, r.total, r.score], [2, 4, 5]);
  assert.match(TT.alerts(data, '2027-01-06')[0].items[0].text, /Vắng không phép 1/);
  assert.equal(TT.attendanceOf(data.students[0], base()).score, null);
});

test('lịch gặp: kiểm tra dữ liệu và câu trả lời của sinh viên', () => {
  const ok = { title: 'Họp', date: '2027-01-08', start: '08:00', end: '09:00', place: '', note: '' };
  assert.equal(TT.check.meeting(ok).title, 'Họp');
  assert.throws(() => TT.check.meeting({ ...ok, date: '2027-02-30' }), /ngày/);
  assert.throws(() => TT.check.meeting({ ...ok, end: '07:00' }), /sau giờ/);
  const row = { status: 'invited' };
  const before = new Date('2027-01-07T00:00:00');
  assert.throws(() => TT.check.reply({ reply: 'no', reason: ' ' }, ok, row, before), /lý do/);
  assert.throws(() => TT.check.reply({ reply: 'yes' }, ok, row, new Date('2027-01-08T08:00:00')), /đã bắt đầu/);
  assert.throws(() => TT.check.reply({ reply: 'yes' }, ok, { status: 'absent' }, before), /đã điểm danh/);
  assert.equal(TT.check.reply({ reply: 'yes', reason: 'x' }, ok, row, before).reason, '');
});

test('thông báo: đúng người, đúng thời điểm, mới nhất trước', () => {
  const now = new Date('2027-01-09T10:00:00');
  const T = (d) => new Date(`2027-01-${d}T08:00:00`).toISOString();
  const data = base({
    tasks: [{ id: 'a', title: 'A', due: '2027-01-10', createdAt: T('04') }],
    assignments: [{ id: 'a_1', taskId: 'a', mssv: '1', status: 'todo', submittedAt: '' }],
    comments: [{ assignmentId: 'a_1', taskId: 'a', mssv: '1', by: 'student', text: 'hỏi', createdAt: T('05') }],
    meetings: [{ id: 'm', title: 'M', date: '2027-01-08', start: '08:00', end: '', place: '', createdAt: T('05') }],
    attendance: [{ id: 'm_1', meetingId: 'm', mssv: '1', status: 'invited', reply: 'no', reason: 'ốm', repliedAt: T('06') }],
  });
  const mine = TT.news(data, 'student', now).map((n) => n.title);
  assert.deepEqual(mine, ['Sắp đến hạn: A', 'Lịch gặp mới: M', 'Việc mới: A']);
  const his = TT.news(data, 'admin', now).map((n) => n.title);
  assert.equal(his.length, 3);
  assert.match(his[0], /Chưa điểm danh: M/);
  assert.match(his[1], /xin vắng/);
  assert.match(his[2], /hỏi trong: A/);
  data.comments.push({ ...data.comments[0], by: 'teacher', createdAt: T('07') });
  assert.equal(TT.openQuestions(data).length, 0);
  assert.equal(TT.news(data, 'student', now)[1].title, 'Giảng viên nhắn trong: A');
});

test('cài đặt: thiếu thì dùng mặc định, sai thì báo, đổi xong áp dụng ngay', () => {
  const { app, ai } = TT.DEFAULTS;
  assert.deepEqual(TT.check.settings(TT.DEFAULTS), TT.DEFAULTS);
  TT.useSettings({ app: { limits: { quietSoon: 3 } } });
  assert.equal(TT.settings.app.limits.quietNow, 14);
  assert.equal(TT.settings.app.limits.quietSoon, 3);
  assert.equal(TT.settings.ai.auto, true);
  assert.throws(() => TT.check.settings({ app: { ...app, grades: ['9', '9', '7', '5'] }, ai }), /giảm dần/);
  assert.throws(() => TT.check.settings({ app: { ...app, dueDays: '' }, ai }), /Số ngày làm/);
  assert.throws(() => TT.check.settings({ app: { ...app, dueDays: '1,5' }, ai }), /số nguyên/);
  assert.throws(() => TT.check.settings({ app: { ...app, limits: { ...app.limits, quietNow: 3 } }, ai }), /không được ít hơn/);
  const saved = TT.check.settings({ app: { ...app, grades: ['9,5', '8,5', '7', '4'] }, ai: { ...ai, pass: '6,5' } });
  TT.useSettings(saved);
  assert.equal(TT.grade(9.2), 'Giỏi');
  assert.equal(TT.grade(4), 'Trung bình');
  assert.equal(TT.grade(0), 'Không đạt');
  const waiting = (score) => ({ status: 'submitted', submittedAt: 't', ai: { submittedAt: 't', score, warning: '' } });
  assert.equal(TT.canApprove(waiting(6)), false);
  assert.equal(TT.canApprove(waiting(6.5)), true);
  TT.useSettings();
  assert.equal(TT.grade(9.2), 'Xuất sắc');
});

test('khóa nộp trễ: tính theo hạn nộp lại, bài trả lại không có hạn thì vẫn nộp được', () => {
  const task = { due: '2020-01-10' };
  const late = { status: 'doing', submittedAt: '' };
  const input = { status: 'submitted', result: 'x', link: '' };
  assert.equal(TT.isLocked(late, task), false);
  TT.useSettings({ app: { allowLate: false } });
  assert.throws(() => TT.check.work(input, late, task), /hết hạn/);
  assert.equal(TT.isLocked(late, task, '2020-01-10'), false);
  assert.equal(TT.isLocked(late, { due: '' }), false);
  assert.equal(TT.isLocked({ status: 'revise' }, task), false);
  assert.equal(TT.isLocked({ status: 'revise', redue: '2020-01-12' }, task, '2020-01-13'), true);
  assert.equal(TT.isLocked({ status: 'submitted', redue: '2020-01-12' }, task, '2020-01-12'), false);
  TT.useSettings();
});

test('index.html mang dấu mới nhất của css và js (chạy "node tests/stamp.js" nếu sai)', () => {
  const { stamp, page } = require('./stamp.js');
  assert.equal(page(), stamp(page()));
});

test('tăng phiên bản: số được tăng thêm 1, các số sau về 0', () => {
  const { bump } = require('./stamp.js');
  assert.equal(bump('1.1.0', 'sua'), '1.1.1');
  assert.equal(bump('1.1.9', 'chuc-nang'), '1.2.0');
  assert.equal(bump('1.2.3', 'cong-nghe'), '2.0.0');
  assert.throws(() => bump('1.1.0', 'khac'), /Chọn một trong/);
});

test('khôi phục: chỉ ghi dòng khác, giữ dòng phát sinh trừ khi chọn xóa, không đụng đợt khác', () => {
  const file = {
    app: 'quan-ly-thuc-tap-firebase', version: 1, savedAt: '2027-01-01T00:00:00.000Z',
    batches: [{ id: 'b1', name: 'A' }, { id: 'b2', name: 'B' }], settings: [{ id: 'app', name: 'Cũ' }],
    students: [{ id: 'b1_1', batchId: 'b1', mssv: '1', email: 'cu@x.vn' }, { id: 'b2_9', batchId: 'b2', mssv: '9', email: 'k@x.vn' }],
    logs: [{ id: 'l1', batchId: 'b1', mssv: '1', email: 'cu@x.vn', content: 'cũ' }, { id: 'l2', batchId: 'b1', mssv: '1', email: 'cu@x.vn', content: 'bị xóa' }],
  };
  const saved = TT.readBackup(JSON.stringify(file), 'firebase');
  const now = {
    batches: [{ name: 'A', id: 'b1' }], settings: [{ id: 'app', name: 'Mới' }],
    students: [{ id: 'b1_1', batchId: 'b1', mssv: '1', email: 'moi@x.vn' }],
    logs: [{ id: 'l1', batchId: 'b1', mssv: '1', email: 'cu@x.vn', content: 'đã sửa' }, { id: 'l3', batchId: 'b1', mssv: '1', email: 'moi@x.vn', content: 'thêm sau' }],
    weeks: [{ id: 'w', batchId: 'b1', mssv: '1', email: 'cu@x.vn' }],
  };
  const keep = TT.restorePlan(now, saved, { batches: ['b1'] });
  assert.deepEqual(keep.ops.map((o) => o.slice(0, 3).join(' ')), ['set students b1_1', 'set logs l1', 'set logs l2', 'update logs l3']);
  assert.deepEqual([keep.added, keep.changed, keep.extra], [1, 2, 1]);
  assert.equal(keep.ops[1][3].id, undefined);
  const exact = TT.restorePlan(now, saved, { batches: ['b1'], exact: true, settings: true });
  assert.deepEqual(exact.ops.slice(-2).map((o) => o.slice(0, 3).join(' ')), ['set settings app', 'delete logs l3']); // file không có bảng weeks nên không xóa
  assert.deepEqual(TT.restorePlan(saved, saved, { batches: ['b1', 'b2'], settings: true, exact: true }).ops, []);
});

test('khôi phục: từ chối file hỏng, file của nơi lưu khác', () => {
  const good = { app: 'quan-ly-thuc-tap-firebase', version: 1, batches: [] };
  assert.throws(() => TT.readBackup('{', 'firebase'), /bị hỏng/);
  assert.throws(() => TT.readBackup('{}', 'firebase'), /không phải file sao lưu/);
  assert.throws(() => TT.readBackup(JSON.stringify(good), 'local'), /Firebase/);
  assert.throws(() => TT.readBackup(JSON.stringify({ ...good, version: 2 }), 'firebase'), /mới hơn/);
  assert.throws(() => TT.readBackup(JSON.stringify({ ...good, logs: [{ id: 'a/b', batchId: 'x' }] }), 'firebase'), /bị hỏng/);
});

test('màu chủ đạo: màu nhạt bị từ chối, màu hỏng về mặc định, các màu có sẵn đều dùng được', () => {
  const { app, ai } = TT.DEFAULTS;
  assert.equal(TT.check.settings({ app: { ...app, color: '#1F4E9C' }, ai }).app.color, '#1f4e9c');
  assert.throws(() => TT.check.settings({ app: { ...app, color: '#ffd54a' }, ai }), /quá nhạt/);
  assert.throws(() => TT.check.settings({ app: { ...app, color: 'red;x' }, ai }), /chọn màu/);
  Object.keys(TT.COLORS).forEach((hex) => assert.equal(TT.check.color(hex), hex));
  TT.useSettings({ app: { color: 'url(x)' } });
  assert.equal(TT.settings.app.color, app.color);
  assert.deepEqual(TT.palette(app.color), {});
  assert.equal(TT.palette('#1f4e9c')['--violet-wash'], '#edf1f7');
  TT.useSettings();
});

test('thêm một sinh viên: làm sạch như khi đọc file, không nhận MSSV hay email trùng', () => {
  const have = [{ mssv: 'SV01', lastName: 'Lê', firstName: 'B', email: 'b@example.com' }];
  const s = TT.oneStudent({ fullName: ' Trần  Văn An ', mssv: 'sv 02', email: 'An@Example.com', phone: '901234567', class: '23CT1', roles: ['r1'] }, have);
  assert.deepEqual([s.lastName, s.firstName, s.mssv, s.email, s.phone, s.class, s.company, s.roles], ['Trần Văn', 'An', 'SV02', 'an@example.com', '0901234567', '23CT1', '', ['r1']]);
  const bad = (patch, re) => assert.throws(() => TT.oneStudent({ fullName: 'Trần An', mssv: 'SV02', ...patch }, have), re);
  bad({ mssv: 'sv01' }, /đã có trong đợt: Lê B/);
  bad({ email: 'B@example.com' }, /đang dùng cho Lê B/);
  bad({ email: 'abc' }, /chưa đúng dạng/);
  bad({ fullName: 'An' }, /đủ họ và tên/);
  bad({ mssv: 'á' }, /MSSV/);
});

test('ghi chú: không nhận nội dung trống, sao lưu và khôi phục được', () => {
  assert.equal(TT.check.note('  Chăm chỉ\n'), 'Chăm chỉ');
  assert.throws(() => TT.check.note('  '), /Hãy viết/);
  assert.throws(() => TT.check.note('a'.repeat(5001)), /5\.000/);
  const file = { batches: [{ id: 'b1', name: 'A' }], students: [], notes: [{ id: 'n1', batchId: 'b1', mssv: 'SV1', text: 'x' }] };
  const { ops } = TT.restorePlan({ batches: file.batches, students: [], notes: [] }, file, { batches: ['b1'] });
  assert.deepEqual(ops, [['set', 'notes', 'n1', { batchId: 'b1', mssv: 'SV1', text: 'x' }]]);
});

test('thống kê theo tuần: không cộng trùng giờ, tính cả lần nộp lại, có cả tuần trống', () => {
  const data = {
    batch: { start: '2027-01-04', end: '2027-02-28' }, students: [{ mssv: 'A' }, { mssv: 'B' }],
    logs: [{ mssv: 'A', date: '2027-01-05', hours: 3 }, { mssv: 'B', date: '2027-01-06', hours: 4 }],
    weeks: [{ mssv: 'A', week: '2027-01-04', hours: 20 }],
    assignments: [{ submittedAt: '2027-01-20T03:00:00.000Z', history: [{ submittedAt: '2027-01-05T03:00:00.000Z' }] }, { submittedAt: '' }],
  };
  assert.deepEqual(TT.statsViews.weekly(data, '2027-01-20').map((w) => [w.id, w.hours, w.sent, w.now]), [['2027-01-04', 24, 1, false], ['2027-01-11', 0, 0, false], ['2027-01-18', 0, 1, true]]);
  assert.deepEqual(TT.statsViews.weekly({ ...data, logs: [], weeks: [], assignments: [] }), []);
  assert.equal(TT.statsViews.timeline(data.batch, '2027-01-01').text, 'Còn 3 ngày nữa bắt đầu');
  assert.equal(TT.statsViews.timeline(data.batch, '2027-01-31').pct, 50);
  assert.equal(TT.statsViews.timeline(data.batch, '2027-03-01').pct, 100);
  assert.equal(TT.statsViews.timeline({ start: '', end: '' }), null);
});

test('điểm cả kỳ: tự tổng hợp từ báo cáo, tạm tính khi còn việc chờ điểm', () => {
  const tasks = [{ id: 'a', due: '2027-01-10', weight: 2 }, { id: 'b', due: '2027-01-20', weight: 1 }, { id: 'c', due: '2027-01-15', weight: 1 }];
  const one = (b, c, today) => { const data = base({ tasks, assignments: [{ taskId: 'a', mssv: '1', status: 'done', score: 8, submittedAt: '2027-01-09T03:00:00.000Z' }, { taskId: 'b', mssv: '1', submittedAt: '', ...b }, { taskId: 'c', mssv: '1', submittedAt: '', ...c }] }); return TT.summarize(data.students[0], data, today); };
  const pick = (r) => [r.final, r.provisional, r.scored, r.missed, r.waiting];
  const done = { status: 'done', score: 5, submittedAt: '2027-01-14T03:00:00.000Z' }, todo = { status: 'todo' };
  assert.deepEqual(pick(one(done, done, '2027-01-18')), [6.5, false, 3, 0, 0]); // (8*2+5+5)/4
  assert.deepEqual(pick(one(todo, todo, '2027-01-18')), [8, true, 1, 0, 2]);
  assert.deepEqual(pick(one(todo, todo, '2027-04-01')), [8, false, 1, 0, 0]);
  assert.deepEqual(pick(one(todo, { status: 'submitted', submittedAt: '2027-01-14T03:00:00.000Z' }, '2027-04-01')), [8, true, 1, 0, 1]);
  TT.settings.app.missedZero = true;
  try {
    assert.deepEqual(pick(one(todo, todo, '2027-01-18')), [5.33, true, 1, 1, 1]); // việc c quá hạn, việc b chưa tới hạn
    assert.deepEqual(pick(one(done, { ...done, submittedAt: '2027-01-17T03:00:00.000Z' }, '2027-01-18')), [6.5, false, 3, 0, 0]);
  } finally { TT.settings.app.missedZero = false; }
  for (const p of TT.PRESETS) assert.equal(TT.check.criteria(p.list).length, p.list.length);
});

test('AI: mẫu của dịch vụ cũ được đổi về mẫu mặc định, khóa phải đúng dạng', () => {
  TT.useSettings({ ai: { model: 'gemini-3.8-flash', pass: 6 }, key: { value: 'k' } });
  assert.deepEqual([TT.settings.ai.model, TT.settings.ai.pass, TT.settings.key], ['openai/gpt-oss-120b', 6, 'k']);
  TT.useSettings();
  assert.equal(TT.settings.key, '');
  assert.equal(TT.check.aiKey(` gsk_${'a1'.repeat(15)}\n`), `gsk_${'a1'.repeat(15)}`);
  assert.throws(() => TT.check.aiKey('AIza123'), /gsk_/);
});
