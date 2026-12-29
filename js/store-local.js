/* Lớp lưu trữ và đăng nhập, bản chạy trên MỘT trình duyệt (localStorage).
   Dùng khi js/config.js chưa có cấu hình Firebase. store-firebase.js có cùng bộ hàm này,
   giao diện chỉ gọi các hàm đó nên không cần biết dữ liệu đang nằm ở đâu.

   Lưu ý: dữ liệu nằm trên máy người dùng nên việc kiểm tra quyền ở đây chỉ để phần mềm chạy đúng vai trò,
   không phải hàng rào bảo mật. Bảo mật thật phải do máy chủ kiểm tra. */
(function (TT) {
  'use strict';
  const { uid, clean, check } = TT;

  const PREFIX = 'qltt.';
  const TABLES = ['users', 'batches', 'students', 'tasks', 'assignments', 'logs', 'weeks', 'comments', 'meetings', 'attendance', 'notes', 'settings'];
  const SESSION = PREFIX + 'session';

  const read = (t) => JSON.parse(localStorage.getItem(PREFIX + t) || '[]');
  const write = (t, rows) => {
    try { localStorage.setItem(PREFIX + t, JSON.stringify(rows)); }
    catch { throw new Error('Bộ nhớ trình duyệt đã đầy. Hãy sao lưu rồi xóa bớt đợt cũ.'); }
  };
  const { fail } = check;
  const now = () => new Date().toISOString();

  /* ---------- Mật khẩu ---------- */
  const ITERATIONS = 210000;
  const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  async function hashPassword(password, salt) {
    if (!crypto.subtle) fail('Trình duyệt chỉ cho đăng nhập khi mở trang bằng https hoặc localhost.');
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ITERATIONS }, key, 256));
  }
  async function withPassword(user, password, mustChange) {
    const salt = uid();
    return { ...user, salt, hash: await hashPassword(password, salt), mustChange };
  }
  const tempPassword = () => {
    const abc = 'abcdefghjkmnpqrstuvwxyz23456789'; // bỏ các ký tự dễ nhầm: i l o 0 1
    let out = '';
    while (out.length < 8) {
      const b = crypto.getRandomValues(new Uint8Array(1))[0];
      if (b < abc.length * 8) out += abc[b % abc.length];
    }
    return out;
  };

  /* ---------- Phiên và quyền ---------- */
  const publicUser = (u) => u && { username: u.username, role: u.role, name: u.name, mustChange: Boolean(u.mustChange) };
  const current = () => read('users').find((u) => u.username === sessionStorage.getItem(SESSION));
  const need = (role) => {
    const u = current() || fail('Phiên đăng nhập đã hết. Hãy đăng nhập lại.');
    if (role && u.role !== role) fail('Tài khoản này không có quyền làm việc đó.');
    return u;
  };

  const store = {
    kind: 'local',
    loginBy: 'mssv',

    async needsSetup() { return !read('users').some((u) => u.role === 'admin'); },
    async setupAdmin({ name, username, password }) {
      if (!(await store.needsSetup())) fail('Đã có tài khoản Admin.');
      username = clean(username).toLowerCase();
      if (!/^[a-z0-9._-]{3,30}$/.test(username)) fail('Tên đăng nhập gồm 3 đến 30 chữ không dấu, số hoặc . _ -');
      check.password(password);
      const user = await withPassword({ username, role: 'admin', name: clean(name) || username }, password, false);
      write('users', [...read('users'), user]);
      sessionStorage.setItem(SESSION, username);
    },
    async login(username, password) {
      const key = clean(username).toLowerCase();
      const u = read('users').find((x) => x.username.toLowerCase() === key);
      const hash = await hashPassword(password, u ? u.salt : 'x');
      if (!u || hash !== u.hash) fail('Sai tên đăng nhập hoặc mật khẩu.');
      sessionStorage.setItem(SESSION, u.username);
      return publicUser(u);
    },
    async logout() { sessionStorage.removeItem(SESSION); },
    async me() { return publicUser(current()) || null; },
    async changePassword(oldPass, newPass) {
      const u = need();
      if ((await hashPassword(oldPass, u.salt)) !== u.hash) fail('Mật khẩu hiện tại chưa đúng.');
      check.password(newPass);
      if (oldPass === newPass) fail('Mật khẩu mới phải khác mật khẩu hiện tại.');
      const next = await withPassword(u, newPass, false);
      write('users', read('users').map((x) => (x.username === u.username ? next : x)));
    },
    async resetPassword(mssv) {
      need('admin');
      const u = read('users').find((x) => x.username === mssv && x.role === 'student') || fail('Sinh viên chưa có tài khoản.');
      const password = tempPassword();
      const next = await withPassword(u, password, true);
      write('users', read('users').map((x) => (x.username === mssv ? next : x)));
      return { username: mssv, name: u.name, password };
    },

    async listBatches() {
      const u = need();
      const mine = new Set(read('students').filter((s) => s.mssv === u.username).map((s) => s.batchId));
      return read('batches').filter((b) => u.role === 'admin' || mine.has(b.id))
        .sort((a, b) => (b.start || '').localeCompare(a.start || '') || b.createdAt.localeCompare(a.createdAt));
    },
    async loadBatch(batchId) {
      const u = need();
      const of = (t) => read(t).filter((x) => x.batchId === batchId);
      const batch = read('batches').find((b) => b.id === batchId) || fail('Không tìm thấy đợt thực tập.');
      const data = { batch, students: of('students').sort(TT.byName), tasks: of('tasks'), assignments: of('assignments'), logs: of('logs'), weeks: of('weeks'), comments: of('comments'), meetings: of('meetings'), attendance: of('attendance'), notes: u.role === 'admin' ? of('notes') : [] };
      if (u.role !== 'admin') {
        const own = (x) => x.mssv === u.username;
        data.students = data.students.filter(own);
        if (!data.students.length) fail('Bạn không thuộc đợt thực tập này.');
        data.assignments = data.assignments.filter(own);
        data.logs = data.logs.filter(own);
        data.weeks = data.weeks.filter(own);
        data.comments = data.comments.filter(own);
        data.attendance = data.attendance.filter(own);
        const invited = new Set(data.attendance.map((r) => r.meetingId));
        data.meetings = data.meetings.filter((m) => invited.has(m.id));
        const ids = new Set(data.assignments.map((a) => a.taskId));
        data.tasks = data.tasks.filter((t) => ids.has(t.id));
      }
      data.tasks.sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || a.createdAt.localeCompare(b.createdAt));
      data.logs.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
      data.weeks.sort((a, b) => b.week.localeCompare(a.week));
      data.comments.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      data.meetings.sort(TT.byMeeting);
      data.notes.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return data;
    },
    async saveBatch({ id, ...input }) {
      need('admin');
      const fields = check.batch(input);
      write('batches', read('batches').map((b) => (b.id === id ? { ...b, ...fields } : b)));
    },
    /** Lưu danh sách vai trò và mẫu tách việc của đợt. */
    async saveTeam(batchId, input) {
      need('admin');
      const fields = check.team(input);
      write('batches', read('batches').map((b) => (b.id === batchId ? { ...b, ...fields } : b)));
    },
    /** Tiêu chí và trọng số của phiếu đánh giá cuối đợt. */
    async saveCriteria(batchId, list) {
      need('admin');
      const criteria = check.criteria(list);
      write('batches', read('batches').map((b) => (b.id === batchId ? { ...b, criteria } : b)));
    },
    async deleteBatch(id) {
      need('admin');
      for (const t of ['students', 'tasks', 'assignments', 'logs', 'weeks', 'comments', 'meetings', 'attendance', 'notes']) write(t, read(t).filter((x) => x.batchId !== id));
      write('batches', read('batches').filter((b) => b.id !== id));
      const left = new Set(read('students').map((s) => s.mssv));
      write('users', read('users').filter((u) => u.role === 'admin' || left.has(u.username)));
    },

    /** Tạo đợt mới, hoặc cập nhật đợt đã có (giữ nguyên việc, điểm, nhật ký). */
    async importRoster({ batchId, team, ...input }, roster) {
      need('admin');
      const fields = batchId ? null : check.batch(input);
      const id = batchId || uid();
      const students = read('students');
      const old = new Map(students.filter((s) => s.batchId === id).map((s) => [s.mssv, s]));
      const incoming = new Set(roster.map((s) => s.mssv));

      const known = new Map(read('users').map((u) => [u.username, u]));
      const accounts = [];
      const newUsers = [];
      for (const s of roster) {
        if (known.has(s.mssv)) continue;
        const password = tempPassword();
        const user = { username: s.mssv, role: 'student', name: TT.fullName(s) };
        newUsers.push(await withPassword(user, password, true));
        accounts.push({ username: s.mssv, name: user.name, password });
      }

      const merged = roster.map((s) => ({
        status: 'active', finalScore: null, finalNote: '', ...old.get(s.mssv), ...s, id: `${id}_${s.mssv}`, batchId: id,
      }));
      const missing = [...old.values()].filter((s) => !incoming.has(s.mssv));
      if (!batchId) write('batches', [...read('batches'), { id, ...fields, ...(team || {}), createdAt: now() }]);
      else if (team) write('batches', read('batches').map((b) => (b.id === id ? { ...b, ...team } : b)));
      write('students', [...students.filter((s) => s.batchId !== id), ...missing, ...merged]);
      write('users', [...read('users'), ...newUsers]);
      const added = roster.filter((s) => !old.has(s.mssv));
      const all = read('assignments');
      write('assignments', [...all, ...TT.newAssignments(read('tasks').filter((t) => t.batchId === id && t.forAll), added, all)]);
      const rolls = read('attendance');
      write('attendance', [...rolls, ...TT.newAttendance(TT.openMeetings(read('meetings').filter((m) => m.batchId === id)), added, rolls)]);
      return { batchId: id, added: added.length, updated: roster.length - added.length, missing: missing.map(TT.fullName), accounts };
    },
    async saveStudent(id, patch) {
      need('admin');
      const allowed = check.student(patch);
      write('students', read('students').map((s) => (s.id === id ? { ...s, ...allowed } : s)));
    },

    /** mssvs: danh sách được giao. Bỏ giao một bạn sẽ xóa bài của bạn đó trong việc này. */
    async saveTask(task, mssvs) {
      need('admin');
      task = check.task(task, mssvs);
      const tasks = read('tasks');
      const old = tasks.find((t) => t.id === task.id);
      const row = { createdAt: now(), ...old, ...task, id: task.id || uid() };
      write('tasks', old ? tasks.map((t) => (t.id === row.id ? row : t)) : [...tasks, row]);
      const chosen = new Set(mssvs);
      const students = read('students').filter((s) => s.batchId === row.batchId && chosen.has(s.mssv));
      const kept = read('assignments').filter((a) => a.taskId !== row.id || chosen.has(a.mssv));
      write('assignments', [...kept, ...TT.newAssignments([row], students, kept)]);
      write('comments', read('comments').filter((c) => c.taskId !== row.id || chosen.has(c.mssv)));
    },
    /** Giao nhiều việc một lượt: list = [[task, mssvs], ...] */
    async saveTasks(list) {
      need('admin');
      list.forEach(([task, mssvs]) => check.task(task, mssvs));
      for (const [task, mssvs] of list) await store.saveTask(task, mssvs);
    },
    async deleteTask(id) {
      need('admin');
      write('tasks', read('tasks').filter((t) => t.id !== id));
      write('assignments', read('assignments').filter((a) => a.taskId !== id));
      write('comments', read('comments').filter((c) => c.taskId !== id));
    },

    /** Sinh viên cập nhật tiến độ hoặc nộp kết quả. */
    async submitWork(id, input) {
      const u = need('student');
      const all = read('assignments');
      const a = all.find((x) => x.id === id && x.mssv === u.username) || fail('Không tìm thấy việc này.');
      const next = { ...a, ...check.work(input, a, read('tasks').find((t) => t.id === a.taskId)) };
      write('assignments', all.map((x) => (x.id === id ? next : x)));
    },
    /** Admin chấm: status là done, revise, hoặc một trạng thái khác nếu cần mở lại. */
    async reviewWork(id, input) {
      need('admin');
      const fields = check.review(input);
      write('assignments', read('assignments').map((a) => (a.id === id ? { ...a, ...fields } : a)));
    },

    /** Điểm AI đề xuất, chưa phải điểm chính thức. */
    async saveAiGrade(id, ai) {
      need('admin');
      write('assignments', read('assignments').map((a) => (a.id === id ? { ...a, ai } : a)));
    },

    async addLog(batchId, input) {
      const u = need('student');
      if (!read('students').some((s) => s.batchId === batchId && s.mssv === u.username)) fail('Bạn không thuộc đợt thực tập này.');
      write('logs', [...read('logs'), { id: uid(), batchId, mssv: u.username, ...check.log(input), createdAt: now() }]);
    },
    async deleteLog(id) {
      const u = need('student');
      write('logs', read('logs').filter((l) => l.id !== id || l.mssv !== u.username));
    },

    /** Mỗi tuần một nhật ký; nộp lại thì sửa bài cũ và giữ ngày nộp đầu tiên. */
    async saveWeek(batchId, input) {
      const u = need('student');
      if (!read('students').some((s) => s.batchId === batchId && s.mssv === u.username)) fail('Bạn không thuộc đợt thực tập này.');
      const fields = check.week(input);
      const id = TT.weekId(batchId, u.username, fields.week);
      const all = read('weeks');
      const old = all.find((w) => w.id === id);
      write('weeks', [...all.filter((w) => w.id !== id), { submittedAt: now(), ...old, ...fields, id, batchId, mssv: u.username }]);
    },

    /** Tin trong một việc; cả Admin và sinh viên được giao việc đó đều gửi được. */
    async addComment(assignmentId, input) {
      const u = need();
      const a = read('assignments').find((x) => x.id === assignmentId && (u.role === 'admin' || x.mssv === u.username)) || fail('Không tìm thấy việc này.');
      write('comments', [...read('comments'), {
        id: uid(), batchId: a.batchId, assignmentId, taskId: a.taskId, mssv: a.mssv, by: u.role === 'admin' ? 'teacher' : 'student', text: check.comment(input), createdAt: now(),
      }]);
    },

    /** Ghi chú riêng của giảng viên, sinh viên không nhận được. Có id là sửa. */
    async saveNote({ id, batchId, mssv, text }) {
      need('admin');
      const fields = { text: check.note(text) };
      const all = read('notes');
      write('notes', id ? all.map((n) => (n.id === id ? { ...n, ...fields, editedAt: now() } : n)) : [...all, { id: uid(), batchId, mssv, ...fields, createdAt: now(), editedAt: '' }]);
    },
    async deleteNote(id) {
      need('admin');
      write('notes', read('notes').filter((n) => n.id !== id));
    },

    /** list: các buổi cùng danh sách mời (nhiều buổi khi lặp hằng tuần). Bỏ mời thì xóa dòng điểm danh của bạn đó. */
    async saveMeetings(batchId, list, mssvs) {
      need('admin');
      check.invited(mssvs);
      const rows = list.map((m) => ({ id: m.id, forAll: Boolean(m.forAll), ...check.meeting(m) }));
      const chosen = new Set(mssvs);
      const students = read('students').filter((s) => s.batchId === batchId && chosen.has(s.mssv));
      const createdAt = now();
      for (const row of rows) {
        const all = read('meetings');
        const old = all.find((m) => m.id === row.id);
        const next = { batchId, createdAt, ...old, ...row, id: row.id || uid(), ...(old && TT.meetingChanged(old, row) ? { changedAt: now() } : {}) };
        write('meetings', [...all.filter((m) => m.id !== next.id), next]);
        const kept = read('attendance').filter((r) => r.meetingId !== next.id || chosen.has(r.mssv));
        write('attendance', [...kept, ...TT.newAttendance([next], students, kept)]);
      }
    },
    async cancelMeeting(id) {
      need('admin');
      write('meetings', read('meetings').map((m) => (m.id === id ? { ...m, cancelledAt: now() } : m)));
    },
    async deleteMeeting(id) {
      need('admin');
      write('meetings', read('meetings').filter((m) => m.id !== id));
      write('attendance', read('attendance').filter((r) => r.meetingId !== id));
    },
    /** marks: { mã dòng điểm danh: trạng thái } */
    async saveAttendance(marks) {
      need('admin');
      Object.values(marks).forEach(check.attendance);
      write('attendance', read('attendance').map((r) => (r.id in marks ? { ...r, status: marks[r.id] } : r)));
    },
    async replyMeeting(id, input) {
      const u = need('student');
      const all = read('attendance');
      const row = all.find((r) => r.id === id && r.mssv === u.username) || fail('Bạn không có trong buổi gặp này.');
      const fields = check.reply(input, read('meetings').find((m) => m.id === row.meetingId), row);
      write('attendance', all.map((r) => (r.id === id ? { ...r, ...fields } : r)));
    },

    /** Thông số hệ thống: hai dòng "app" và "ai", sinh viên chỉ nhận "app". */
    async loadSettings() {
      const isAdmin = need().role === 'admin';
      return Object.fromEntries(read('settings').filter((r) => r.id === 'app' || isAdmin).map(({ id, ...row }) => [id, row]));
    },
    async saveSettings(input) {
      need('admin');
      write('settings', [...read('settings').filter((r) => r.id === 'key'), ...Object.entries(check.settings(input)).map(([id, row]) => ({ id, ...row }))]);
    },
    /** Khóa AI để dòng riêng: chỉ Admin nhận, không vào file sao lưu. Trống là xóa khóa. */
    async saveAiKey(value) {
      need('admin');
      write('settings', [...read('settings').filter((r) => r.id !== 'key'), ...(value ? [{ id: 'key', value: check.aiKey(value) }] : [])]);
    },

    async exportAll() {
      need('admin');
      return JSON.stringify({ app: 'quan-ly-thuc-tap', version: 1, savedAt: now(), ...Object.fromEntries(TABLES.map((t) => [t, t === 'settings' ? read(t).filter((r) => r.id !== 'key') : read(t)])) });
    },
    /** ops: danh sách từ TT.restorePlan. */
    async writeRows(ops) {
      need('admin');
      for (const t of TABLES) {
        const key = t === 'users' ? 'username' : 'id';
        const mine = ops.filter(([, table]) => table === t);
        if (!mine.length) continue;
        const rows = new Map(read(t).map((r) => [r[key], r]));
        for (const [kind, , id, data] of mine) {
          if (kind === 'delete') rows.delete(id);
          else rows.set(id, { ...(kind === 'update' ? rows.get(id) : {}), ...data, [key]: id });
        }
        write(t, [...rows.values()]);
      }
    },
    /** Thay toàn bộ dữ liệu, dùng khi mở công cụ trên trình duyệt mới. */
    async restoreAll(text) {
      if (!(await store.needsSetup())) need('admin');
      let d;
      try { d = JSON.parse(text); } catch { fail('File sao lưu bị hỏng.'); }
      for (const t of ['weeks', 'comments', 'meetings', 'attendance', 'notes', 'settings']) if (d && !d[t]) d[t] = []; // file sao lưu cũ chưa có các bảng này
      if (!d || d.app !== 'quan-ly-thuc-tap' || !TABLES.every((t) => Array.isArray(d[t]))) fail('Đây không phải file sao lưu của công cụ này.');
      if (!d.users.some((u) => u.role === 'admin')) fail('File sao lưu không có tài khoản Admin.');
      TABLES.forEach((t) => write(t, d[t]));
      sessionStorage.removeItem(SESSION);
    },
  };


  TT.localStore = store;
})(window.TT);
