/* Lớp lưu trữ và đăng nhập dùng Firebase (Authentication + Cloud Firestore).
   Hợp với GitHub Pages vì trang tĩnh gọi thẳng Firebase, không cần máy chủ riêng.
   Quyền truy cập thật nằm ở firestore.rules, chạy trên máy chủ của Firebase.

   Sinh viên được nhận ra bằng email đã xác minh, trùng với email trong danh sách.
   Admin là người có email nằm trong collection "admins" (tạo tay một lần, xem README). */
(function (TT) {
  'use strict';
  const { uid, check } = TT;
  const { fail } = check;

  const SDK = ['app', 'auth', 'firestore'].map((x) => `vendor/firebase/firebase-${x}-compat.js`);
  const loadScript = (src) => new Promise((ok, bad) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = () => bad(new Error('Không tải được thư viện Firebase.'));
    document.head.append(s);
  });

  const MESSAGES = {
    'auth/invalid-credential': 'Sai email hoặc mật khẩu.',
    'auth/invalid-login-credentials': 'Sai email hoặc mật khẩu.',
    'auth/wrong-password': 'Sai email hoặc mật khẩu.',
    'auth/user-not-found': 'Sai email hoặc mật khẩu.',
    'auth/missing-password': 'Hãy nhập mật khẩu.',
    'auth/invalid-email': 'Email chưa đúng định dạng.',
    'auth/invalid-action-code': 'Liên kết không đúng hoặc đã dùng rồi. Hãy xin liên kết mới và dùng thư mới nhất.',
    'auth/expired-action-code': 'Liên kết đã hết hạn. Hãy xin liên kết mới.',
    'auth/weak-password': 'Mật khẩu quá yếu. Hãy đặt mật khẩu dài hơn.',
    'auth/password-does-not-meet-requirements': 'Mật khẩu chưa đủ mạnh theo quy định của hệ thống.',
    'auth/too-many-requests': 'Thử quá nhiều lần. Hãy đợi vài phút rồi thử lại.',
    'auth/operation-not-allowed': 'Cách đăng nhập này chưa được bật trong Firebase Authentication.',
    'auth/network-request-failed': 'Không kết nối được mạng.',
    'permission-denied': 'Tài khoản này không có quyền làm việc đó.',
    unavailable: 'Không kết nối được máy chủ dữ liệu.',
    'resource-exhausted': 'Đã hết hạn mức Firebase trong ngày.',
  };
  /** Đổi lỗi của Firebase thành câu người dùng hiểu được. */
  const friendly = (methods) => Object.fromEntries(Object.entries(methods).map(([k, fn]) => [k, typeof fn !== 'function' ? fn : async (...args) => {
    try { return await fn(...args); } catch (e) {
      const text = MESSAGES[e.code];
      if (!text) throw e;
      throw Object.assign(new Error(text), { cause: e });
    }
  }]));

  async function openFirebaseStore({ emulators, ai, ...config }) {
    for (const src of SDK) await loadScript(src);
    const firebase = window.firebase;
    firebase.initializeApp(config);
    const auth = firebase.auth();
    const db = firebase.firestore();
    if (emulators) { // chỉ dùng khi phát triển, xem README
      auth.useEmulator(`http://${emulators.auth}`, { disableWarnings: true });
      const [host, port] = emulators.firestore.split(':');
      db.useEmulator(host, Number(port));
    }
    auth.languageCode = 'vi';
    await new Promise((ok) => { const off = auth.onAuthStateChanged(() => { off(); ok(); }); });

    const T = (name) => db.collection(name);
    const rows = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    // Ngày nộp nhật ký tuần do máy chủ ghi, đổi sang chuỗi ISO như các bảng khác
    const weekRow = (w) => ({ ...w, submittedAt: w.submittedAt?.toDate ? w.submittedAt.toDate().toISOString() : w.submittedAt });
    const now = () => new Date().toISOString();
    const email = () => auth.currentUser?.email.toLowerCase() || fail('Phiên đăng nhập đã hết. Hãy đăng nhập lại.');
    const isAdmin = async () => (await T('admins').doc(email()).get()).exists;
    const inBatch = async (table, batchId, own) => {
      let q = T(table).where('batchId', '==', batchId);
      if (own) q = q.where('email', '==', email());
      return rows(await q.get());
    };

    /** Ghi nhiều thay đổi. Firestore giới hạn 500 thao tác mỗi lần nên chia nhỏ. */
    async function commit(ops) {
      for (let i = 0; i < ops.length; i += 400) {
        const w = db.batch();
        for (const [kind, table, id, data] of ops.slice(i, i + 400)) {
          const ref = T(table).doc(id);
          if (kind === 'set') w.set(ref, data);
          else if (kind === 'update') w.update(ref, data);
          else w.delete(ref);
        }
        await w.commit();
      }
    }
    /** Email là chìa khóa quyền xem, nên đổi email thì phải đổi ở cả bài làm và nhật ký. */
    async function moveEmail(batchId, changes) {
      if (!changes.size) return [];
      const ops = [];
      for (const table of ['assignments', 'logs', 'weeks']) {
        for (const r of await inBatch(table, batchId)) if (changes.has(r.mssv)) ops.push(['update', table, r.id, { email: changes.get(r.mssv) }]);
      }
      return ops;
    }
    /** Chỉ nhận email đã xác minh: chặn người khác tự lập tài khoản bằng email của sinh viên. */
    async function requireVerified() {
      if (auth.currentUser.emailVerified) return;
      await auth.signOut();
      fail('Email này chưa được xác minh. Hãy bấm "Lần đầu đăng nhập hoặc quên mật khẩu".');
    }

    return friendly({
      kind: 'firebase',
      loginBy: 'email',

      async needsSetup() { return false; },
      async login(username, password) {
        await auth.signInWithEmailAndPassword(username.trim(), password);
        await requireVerified();
      },
      async sendPasswordLink(address) {
        address = address.trim().toLowerCase();
        // Lần đầu: tạo tài khoản với mật khẩu ngẫu nhiên không ai biết, rồi để chủ email tự đặt lại qua liên kết
        try {
          await auth.createUserWithEmailAndPassword(address, uid() + uid());
          await auth.signOut();
        } catch (e) { if (e.code !== 'auth/email-already-in-use') throw e; }
        await auth.sendPasswordResetEmail(address);
      },
      /** Đặt mật khẩu ngay trong trang này: trang mặc định của Firebase báo lỗi khi liên kết thiếu apiKey. */
      async usePasswordLink(code, password) {
        check.password(password);
        const address = await auth.verifyPasswordResetCode(code);
        await auth.confirmPasswordReset(code, password);
        await auth.signInWithEmailAndPassword(address, password);
        await requireVerified();
      },
      async logout() { await auth.signOut(); },
      async me() {
        const u = auth.currentUser;
        if (!u) return null;
        if (!u.emailVerified) { await auth.signOut(); return null; }
        if (await isAdmin()) return { username: u.email, role: 'admin', name: u.displayName || u.email };
        const [mine] = rows(await T('students').where('email', '==', email()).limit(1).get());
        return { username: u.email, role: 'student', name: mine ? TT.fullName(mine) : u.email };
      },
      async changePassword(oldPass, newPass) {
        check.password(newPass);
        const u = auth.currentUser;
        await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, oldPass));
        await u.updatePassword(newPass);
      },

      async listBatches() {
        let list;
        if (await isAdmin()) list = rows(await T('batches').get());
        else {
          const mine = rows(await T('students').where('email', '==', email()).get());
          const docs = await Promise.all(mine.map((s) => T('batches').doc(s.batchId).get()));
          list = docs.filter((d) => d.exists).map((d) => ({ ...d.data(), id: d.id }));
        }
        return list.sort((a, b) => (b.start || '').localeCompare(a.start || '') || b.createdAt.localeCompare(a.createdAt));
      },
      async loadBatch(batchId) {
        const own = !(await isAdmin());
        // Quy tắc Firestore cũ chưa có bảng weeks: phần còn lại của trang vẫn phải chạy
        let weeksOff = false;
        const loadWeeks = inBatch('weeks', batchId, own).catch((e) => { if (e.code !== 'permission-denied') throw e; weeksOff = true; return []; });
        const [batch, students, assignments, logs, weeks] = await Promise.all([
          T('batches').doc(batchId).get(), inBatch('students', batchId, own), inBatch('assignments', batchId, own), inBatch('logs', batchId, own), loadWeeks,
        ]);
        if (!batch.exists) fail('Không tìm thấy đợt thực tập.');
        if (own && !students.length) fail('Bạn không thuộc đợt thực tập này.');
        const tasks = own
          ? (await Promise.all(assignments.map((a) => T('tasks').doc(a.taskId).get()))).filter((d) => d.exists).map((d) => ({ ...d.data(), id: d.id }))
          : await inBatch('tasks', batchId);
        return {
          batch: { ...batch.data(), id: batch.id }, students: students.sort(TT.byName), assignments,
          tasks: tasks.sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || a.createdAt.localeCompare(b.createdAt)),
          logs: logs.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
          weeks: weeks.map(weekRow).sort((a, b) => b.week.localeCompare(a.week)), weeksOff,
        };
      },
      async saveBatch({ id, ...input }) { await T('batches').doc(id).update(check.batch(input)); },
      async saveTeam(batchId, input) { await T('batches').doc(batchId).update(check.team(input)); },
      async saveCriteria(batchId, list) { await T('batches').doc(batchId).update({ criteria: check.criteria(list) }); },
      async deleteBatch(id) {
        const ops = [];
        for (const table of ['weeks', 'logs', 'assignments', 'tasks', 'students']) for (const r of await inBatch(table, id)) ops.push(['delete', table, r.id]);
        await commit([...ops, ['delete', 'batches', id]]);
      },

      async importRoster({ batchId, team, ...input }, roster) {
        const id = batchId || uid();
        const ops = batchId ? [] : [['set', 'batches', id, { ...check.batch(input), ...(team || {}), createdAt: now() }]];
        if (batchId && team) ops.push(['update', 'batches', id, team]);
        const old = new Map((batchId ? await inBatch('students', id) : []).map((s) => [s.mssv, s]));
        const moved = new Map();
        for (const s of roster) {
          const before = old.get(s.mssv);
          const { id: _, ...row } = { status: 'active', finalScore: null, finalNote: '', ...before, ...s, batchId: id };
          ops.push(['set', 'students', `${id}_${s.mssv}`, row]);
          if (before && before.email !== s.email) moved.set(s.mssv, s.email);
        }
        const added = roster.filter((s) => !old.has(s.mssv));
        if (batchId && added.length) {
          const [tasks, all] = await Promise.all([inBatch('tasks', id), inBatch('assignments', id)]);
          for (const { id: key, ...a } of TT.newAssignments(tasks.filter((t) => t.forAll), added, all)) ops.push(['set', 'assignments', key, a]);
        }
        await commit([...ops, ...await moveEmail(id, moved)]);
        const incoming = new Set(roster.map((s) => s.mssv));
        const missing = [...old.values()].filter((s) => !incoming.has(s.mssv)).map(TT.fullName);
        return { batchId: id, added: added.length, updated: roster.length - added.length, missing, accounts: [] };
      },
      async saveStudent(id, patch) {
        const fields = check.student(patch);
        const before = (await T('students').doc(id).get()).data();
        const moved = 'email' in fields && fields.email !== before.email ? new Map([[before.mssv, fields.email]]) : new Map();
        await commit([['update', 'students', id, fields], ...await moveEmail(before.batchId, moved)]);
      },

      async saveTask(input, mssvs) {
        const { id: given, ...task } = check.task(input, mssvs);
        const id = given || uid();
        const chosen = new Set(mssvs);
        const [students, all, before] = await Promise.all([
          inBatch('students', task.batchId), inBatch('assignments', task.batchId), given ? T('tasks').doc(id).get() : null,
        ]);
        const current = all.filter((a) => a.taskId === id);
        const ops = [['set', 'tasks', id, { createdAt: now(), ...before?.data(), ...task }]];
        for (const a of current) if (!chosen.has(a.mssv)) ops.push(['delete', 'assignments', a.id]);
        for (const { id: key, ...a } of TT.newAssignments([{ ...task, id }], students.filter((s) => chosen.has(s.mssv)), current)) ops.push(['set', 'assignments', key, a]);
        await commit(ops);
      },
      async saveTasks(list) {
        const ops = [];
        const students = await inBatch('students', list[0][0].batchId);
        for (const [input, mssvs] of list) {
          const task = check.task(input, mssvs);
          const id = uid();
          ops.push(['set', 'tasks', id, { ...task, createdAt: now() }]);
          for (const { id: key, ...a } of TT.newAssignments([{ ...task, id }], students.filter((s) => mssvs.includes(s.mssv)), [])) ops.push(['set', 'assignments', key, a]);
        }
        await commit(ops);
      },
      async deleteTask(id) {
        const { batchId } = (await T('tasks').doc(id).get()).data();
        const mine = (await inBatch('assignments', batchId)).filter((a) => a.taskId === id);
        await commit([...mine.map((a) => ['delete', 'assignments', a.id]), ['delete', 'tasks', id]]);
      },

      async submitWork(id, input) {
        const ref = T('assignments').doc(id);
        await ref.update(check.work(input, (await ref.get()).data()));
      },
      async reviewWork(id, input) { await T('assignments').doc(id).update(check.review(input)); },

      async saveAiGrade(id, ai) { await T('assignments').doc(id).update({ ai }); },

      async addLog(batchId, input) {
        const [me] = await inBatch('students', batchId, true);
        if (!me) fail('Bạn không thuộc đợt thực tập này.');
        await T('logs').doc(uid()).set({ batchId, mssv: me.mssv, email: email(), ...check.log(input), createdAt: now() });
      },
      async deleteLog(id) { await T('logs').doc(id).delete(); },

      async saveWeek(batchId, input) {
        const fields = check.week(input);
        const [[me], mine] = await Promise.all([inBatch('students', batchId, true), inBatch('weeks', batchId, true)]);
        if (!me) fail('Bạn không thuộc đợt thực tập này.');
        const id = TT.weekId(batchId, me.mssv, fields.week);
        if (mine.some((w) => w.id === id)) await T('weeks').doc(id).update(fields);
        else await T('weeks').doc(id).set({ batchId, mssv: me.mssv, email: email(), ...fields, submittedAt: firebase.firestore.FieldValue.serverTimestamp() });
      },

      async exportAll() {
        const out = { app: 'quan-ly-thuc-tap-firebase', version: 1, savedAt: now() };
        for (const table of ['batches', 'students', 'tasks', 'assignments', 'logs']) out[table] = rows(await T(table).get());
        out.weeks = rows(await T('weeks').get()).map(weekRow);
        return JSON.stringify(out);
      },
    });
  }

  TT.openFirebaseStore = openFirebaseStore;
})(window.TT);
