/* Điều phối: đăng nhập, chuyển trang, nối nút bấm với lớp lưu trữ. */
(function (TT) {
  'use strict';
  const { html, fullName } = TT;
  const { dialog, toast } = TT.ui;
  const root = document.getElementById('app');
  const state = { user: null, batches: [], batchId: '', data: null, q: '', job: '', week: '', compare: null, grading: 0 };
  let store;

  const isAdmin = () => state.user.role === 'admin';
  const area = () => (isAdmin() ? TT.admin : TT.student);
  const route = () => {
    const r = location.hash.replace(/^#\//, '');
    return area().nav.some(([k]) => k === r) ? r : area().nav[0][0];
  };
  const go = (r) => { if (location.hash === '#/' + r) refresh(); else location.hash = '#/' + r; };
  const put = (view) => { root.innerHTML = TT.render(view); };

  /* ---------- Tải dữ liệu và vẽ ---------- */
  let loadedAt = 0;
  // Trang đăng nhập chưa đọc được thông số nên nhớ tên công cụ và màu trên máy này
  const NAME = 'qltt.name';
  const toolName = () => (state.user ? TT.settings.app.name : localStorage.getItem(NAME) || TT.settings.app.name);
  const COLOR = 'qltt.color';
  try { TT.paint(TT.check.color(localStorage.getItem(COLOR) || TT.settings.app.color)); } catch { /* màu đã nhớ bị sửa hỏng: dùng màu gốc trong css */ }
  function applySettings(saved) {
    TT.useSettings(saved);
    const { name, color } = TT.settings.app;
    TT.paint(color);
    try { localStorage.setItem(NAME, name); localStorage.setItem(COLOR, color); } catch { /* bộ nhớ đầy: trang đăng nhập hiện tên và màu cũ */ }
  }
  async function refresh() {
    const [batches, settings] = await Promise.all([store.listBatches(), store.loadSettings()]);
    applySettings(settings);
    state.batches = batches;
    if (!state.batches.some((b) => b.id === state.batchId)) state.batchId = state.batches[0]?.id || '';
    state.data = state.batchId ? await store.loadBatch(state.batchId) : null;
    state.compare = null;
    loadedAt = Date.now();
    if (isAdmin() && route() === 'thong-ke' && state.batches.length > 1) {
      state.compare = await Promise.all(state.batches.map(async (batch) => {
        const d = batch.id === state.batchId ? state.data : await store.loadBatch(batch.id);
        return { batch, n: d.students.length, s: TT.batchStats(d) };
      }));
    }
    draw();
    if (isAdmin()) gradeWaiting();
  }

  /* Quay lại trang sau ít nhất 5 phút thì tải dữ liệu mới, trừ khi đang gõ dở hoặc đang mở hộp thoại. */
  const busy = () => document.querySelector('dialog[open]') || [...root.querySelectorAll('main input, main textarea')].some((i) => i.value !== i.defaultValue);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !state.user || route() === 'cai-dat' || state.user.mustChange || !state.data || Date.now() - loadedAt < 3e5 || busy()) return;
    guard(refresh);
  });

  /* Thông báo mới tính từ lần mở danh sách gần nhất, nhớ riêng trên từng máy. */
  const seenKey = () => `qltt.seen.${state.user.username}.${state.batchId}`;
  const seenAt = () => localStorage.getItem(seenKey()) || '';

  /* AI chấm lần lượt các bài mới nộp khi Admin mở trang. Bài đã thử trong phiên này không tự chấm lại. */
  const tried = new Set();
  async function gradeWaiting(again) {
    if (!TT.ai.ready || state.grading || !state.data || !(again || TT.settings.ai.auto)) return;
    const data = state.data;
    const key = (a) => a.id + a.submittedAt;
    const taskOf = new Map(data.tasks.map((t) => [t.id, t]));
    const list = data.assignments.filter((a) => a.status === 'submitted' && !TT.aiGrade(a) && taskOf.has(a.taskId) && (again || !tried.has(key(a))));
    if (!list.length) return;
    let error;
    try {
      for (state.grading = list.length; state.grading; state.grading--) {
        const a = list[list.length - state.grading];
        tried.add(key(a));
        if (route() === 'theo-doi') draw();
        let grade;
        try { grade = await TT.ai.grade(a, taskOf.get(a.taskId), data); } catch (e) {
          if (!e.onlyThis) throw e; // lỗi chung như hết lượt, sai khóa thì dừng; bài quá dài thì chỉ bỏ qua bài đó
          error = e;
          continue;
        }
        await store.saveAiGrade(a.id, grade);
      }
    } catch (e) { error = e; list.forEach((a) => tried.add(key(a))); }
    state.grading = 0;
    if (!state.user) return;
    if (route() !== 'cai-dat') await refresh(); // đang sửa thông số thì không vẽ lại; sang trang khác sẽ tự tải
    if (error) toast(error.message, true);
  }

  /* ---------- Menu trái ---------- */
  const groupOf = (r) => area().nav.find(([k]) => k === r)[2];
  /** Chia nhóm theo phần tử thứ ba của nav, mỗi lúc mở một nhóm. Menu sinh viên ngắn nên không chia. */
  function menu(r) {
    const links = (list) => list.map(([k, label]) => html`<a href="#/${k}" ${k === r ? html`aria-current="page"` : ''}><span>${label}</span>${k === r ? html`<i></i>` : ''}</a>`);
    const { nav } = area();
    const opened = state.group ?? groupOf(r);
    return [...new Set(nav.map((n) => n[2]))].map((group) => {
      const list = links(nav.filter((n) => n[2] === group));
      return group ? html`<details name="menu" data-group="${group}" ${group === opened ? html`open` : ''}><summary>${group}</summary>${list}</details>` : list;
    });
  }
  document.addEventListener('toggle', (e) => {
    const group = e.target.dataset?.group;
    if (!group) return;
    if (e.target.open) {
      state.group = group;
      root.querySelectorAll('details[data-group][open]').forEach((el) => { if (el !== e.target) el.open = false; }); // trình duyệt cũ chưa hiểu details name
    } else if (state.group === group) state.group = '';
  }, true);

  // Máy tính: thu cả cột thành dải hẹp và nhớ trên máy này. Điện thoại: menu Admin là bảng thả xuống, chọn xong thì tự đóng.
  const SLIM = 'qltt.menu';
  const phone = window.matchMedia('(max-width: 800px)');
  root.toggleAttribute('data-slim', localStorage.getItem(SLIM) === 'slim');
  const menuShown = () => (phone.matches ? root.hasAttribute('data-nav-open') : !root.hasAttribute('data-slim'));
  function labelMenu() {
    const btn = root.querySelector('.menu-open');
    if (!btn) return;
    btn.setAttribute('aria-expanded', String(menuShown()));
    btn.title = menuShown() ? 'Ẩn menu' : 'Hiện menu';
  }
  phone.addEventListener('change', labelMenu);
  function toggleMenu() {
    if (phone.matches) root.toggleAttribute('data-nav-open');
    else {
      const slim = root.toggleAttribute('data-slim');
      try { localStorage.setItem(SLIM, slim ? 'slim' : ''); } catch { /* bộ nhớ đầy: lần sau menu hiện lại */ }
    }
    labelMenu();
  }
  /** Mở nhóm chứa trang vừa chọn, kể cả khi đi từ liên kết trong trang. */
  function followMenu(r) {
    root.removeAttribute('data-nav-open');
    state.group = groupOf(r);
    root.querySelectorAll('details[data-group]').forEach((el) => { el.open = el.dataset.group === state.group; });
    labelMenu();
  }

  function draw() {
    const r = route();
    let view;
    if (isAdmin() && r === 'cai-dat') view = TT.settingsViews.page(state, store);
    else if (isAdmin() && r === 'sao-luu') view = TT.backupViews.page(state, store);
    else if (isAdmin() && (r === 'dot' || !state.data)) view = TT.admin.batches(state);
    else if (!state.data) view = TT.ui.empty('Bạn chưa có trong đợt thực tập nào', 'Hãy báo giảng viên phụ trách kiểm tra lại danh sách và email của bạn.');
    else view = area().views[r](state.data, state);
    const was = TT.motion.capture(root, `${r} ${state.batchId}`);
    document.title = `${area().nav.find(([k]) => k === r)[1]} | ${toolName()}`;
    const fresh = state.data ? TT.news(state.data, state.user.role).filter((n) => n.at > seenAt()).length : 0;
    put(html`
      <aside><div class="top"><button class="menu-open" data-act="menu" aria-controls="nav" aria-label="Menu"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14"/></svg></button><p class="brand">${toolName()}</p></div>
        ${state.data ? html`<button class="bell" data-act="news" aria-label="Thông báo${fresh ? `, ${fresh} mới` : ''}"><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8.5a5 5 0 0 1 10 0c0 4 1.5 5 1.5 5h-13S5 12.5 5 8.5zM8.3 16.5a2 2 0 0 0 3.4 0"/></svg><span>Thông báo</span>${fresh ? html`<b data-key="news" data-val="${fresh}"><i>${fresh > 99 ? '99+' : fresh}</i></b>` : ''}</button>` : ''}
        ${state.batches.length ? html`<label class="batch">Đợt<select data-batch-select>${state.batches.map((b) => html`<option value="${b.id}" ${b.id === state.batchId ? html`selected` : ''}>${b.name}</option>`)}</select></label>` : ''}
        <nav id="nav">${menu(r)}</nav>
        <button class="who-open" popovertarget="who"><span><strong>${state.user.name}</strong><small>${isAdmin() ? 'Admin' : 'Sinh viên'}</small></span><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 10l4-4 4 4"/></svg></button>
        <div class="who" id="who" popover><button data-act="password">Đổi mật khẩu</button><button data-act="logout">Đăng xuất</button></div></aside>
      <main id="main" tabindex="-1">${store.kind === 'local' ? html`<p class="notice">Chế độ dùng thử: dữ liệu chỉ nằm trong trình duyệt này, máy khác không thấy.</p>` : ''}${view}</main>${TT.footer()}`);
    labelMenu();
    TT.settingsViews.wire(root);
    TT.motion.play(root, was);
  }

  /* ---------- Đăng nhập ---------- */
  const gate = (title, body) => put(html`<div class="gate"><div class="gate-card"><p class="brand">${toolName()}</p><h1>${title}</h1>${body}</div>${TT.footer()}</div>`);

  async function start() {
    state.user = await store.me();
    if (state.user) return state.user.mustChange ? askNewPassword() : refresh();
    if (await store.needsSetup()) {
      gate('Tạo tài khoản Admin', html`<p>Lần đầu mở công cụ trên trình duyệt này. Tài khoản Admin quản lý mọi đợt thực tập.</p>
        <form data-form="setup"><label>Họ và tên<input name="name" autocomplete="name" autofocus></label><label>Tên đăng nhập<input name="username" autocomplete="username" autocapitalize="none"></label><label>Mật khẩu (ít nhất 8 ký tự)<input name="password" type="password" autocomplete="new-password"></label>
        <p class="form-error" role="alert"></p><button class="primary">Tạo tài khoản</button></form><button class="link" data-act="restore">Khôi phục từ file sao lưu</button>`);
      return;
    }
    const byEmail = store.loginBy === 'email';
    gate('Đăng nhập', html`<form data-form="login"><label>${byEmail ? 'Email trong danh sách thực tập' : 'Tên đăng nhập (sinh viên dùng MSSV)'}<input name="username" ${byEmail ? html`type="email"` : ''} autocomplete="username" autocapitalize="none" autofocus></label><label>Mật khẩu<input name="password" type="password" autocomplete="current-password"></label>
      <p class="form-error" role="alert"></p><button class="primary">Đăng nhập</button></form>
      ${store.sendPasswordLink ? html`<button class="link" data-act="password-link">Lần đầu đăng nhập hoặc quên mật khẩu</button><button class="link" data-act="have-link">Tôi đã có liên kết trong thư</button>` : html`<p class="muted">Quên mật khẩu thì nhờ Admin cấp lại.</p>`}`);
  }
  function askNewPassword() {
    gate('Đặt mật khẩu mới', html`<p>Chào ${state.user.name}. Hãy thay mật khẩu được cấp bằng mật khẩu của riêng bạn.</p>
      <form data-form="first-password"><label>Mật khẩu được cấp<input name="old" type="password" autocomplete="current-password" autofocus></label><label>Mật khẩu mới (ít nhất 8 ký tự)<input name="next" type="password" autocomplete="new-password"></label>
      <p class="form-error" role="alert"></p><button class="primary">Lưu mật khẩu</button></form>`);
  }

  /** Bước hai của lần đầu đăng nhập. code có sẵn khi mở trang từ liên kết, không có thì người dùng dán liên kết. */
  function askLink({ code = '', sent = '' } = {}) {
    state.actionCode = code;
    gate(code ? 'Đặt mật khẩu' : 'Dán liên kết trong thư', html`
      ${sent ? html`<p>Đã gửi thư tới <strong>${sent}</strong>.</p>` : ''}
      ${code ? html`<p>Đặt mật khẩu bạn sẽ dùng để đăng nhập.</p>` : html`<ol class="steps">
        <li>Mở thư mới nhất có tiêu đề "Đặt lại mật khẩu". Không thấy thì tìm trong mục Thư rác.</li>
        <li>Đừng bấm liên kết. Bấm chuột phải vào nó (trên điện thoại thì nhấn giữ) và chọn sao chép địa chỉ liên kết.</li>
        <li>Dán vào ô dưới đây và đặt mật khẩu.</li></ol>`}
      <form data-form="use-link">${code ? '' : html`<label>Liên kết trong thư<input name="link" autocomplete="off" placeholder="https://" autofocus></label>`}
      <label>Mật khẩu mới (ít nhất 8 ký tự)<input name="password" type="password" autocomplete="new-password"></label>
      <p class="form-error" role="alert"></p><button class="primary">Đặt mật khẩu và đăng nhập</button></form>
      <button class="link" data-act="back-login">Quay lại đăng nhập</button>`);
  }

  const forms = {
    async 'use-link'(f) {
      const { mode, code } = state.actionCode ? { mode: 'resetPassword', code: state.actionCode } : TT.actionCode(f.get('link'));
      if (!code || mode !== 'resetPassword') throw new Error('Đây chưa phải liên kết đặt mật khẩu. Hãy sao chép trọn địa chỉ liên kết trong thư.');
      await store.usePasswordLink(code, f.get('password'));
      await start();
    },
    async setup(f) { await store.setupAdmin(Object.fromEntries(f)); location.hash = '#/dot'; await start(); },
    async login(f) { await store.login(f.get('username'), f.get('password')); await start(); },
    async 'first-password'(f) { await store.changePassword(f.get('old'), f.get('next')); await start(); },
    async log(f) { await store.addLog(state.batchId, Object.fromEntries(f)); await refresh(); toast('Đã ghi nhật ký'); },
    async settings(f, form) {
      await store.saveSettings(TT.settingsViews.read(f, form));
      await refresh();
      toast('Đã lưu cài đặt');
    },
    async week(f) { state.week = f.get('week'); await store.saveWeek(state.batchId, Object.fromEntries(f)); await refresh(); toast('Đã lưu nhật ký tuần'); },
  };

  /* ---------- Nhập danh sách ---------- */
  async function importFile(file, batchId) {
    const roster = TT.parseRoster(await TT.readTable(file));
    if (store.loginBy === 'email') {
      const noMail = roster.students.filter((s) => !s.email);
      if (noMail.length) roster.warnings.push(`${noMail.length} bạn không có email nên chưa đăng nhập được: ${noMail.map(fullName).join(', ')}.`);
    }
    const batch = state.batches.find((b) => b.id === batchId);
    let done;
    const box = dialog({
      title: batch ? 'Cập nhật danh sách' : 'Tạo đợt thực tập', wide: true, submit: batch ? 'Cập nhật' : 'Tạo đợt',
      body: TT.admin.importForm(roster, batch),
      async onSubmit(f) {
        const from = batch || state.batches[0]; // đợt mới dùng lại vai trò và mẫu của đợt gần nhất
        const { students, roles } = TT.applyRosterRoles(roster.students, from);
        const base = TT.team(from);
        const team = batch ? (roles && { roles }) : { roles: roles || base.roles, templates: base.templates, criteria: TT.criteriaOf(from) };
        done = await store.importRoster({ batchId, team, name: f.get('name'), start: f.get('start'), end: f.get('end') }, students);
        state.batchId = done.batchId;
        state.q = '';
        go('sinh-vien');
      },
    });
    box.addEventListener('close', () => {
      if (!done) return;
      toast(`Đã thêm ${done.added} và cập nhật ${done.updated} sinh viên`);
      if (done.accounts.length || done.missing.length) showImportResult(done);
    });
  }
  function showImportResult({ accounts, missing }) {
    dialog({
      title: accounts.length ? 'Tài khoản vừa tạo' : 'Đã cập nhật danh sách', wide: true,
      body: html`${missing.length ? html`<p>${missing.length} bạn có trong đợt nhưng không có trong file mới, vẫn được giữ lại: ${missing.join(', ')}.</p>` : ''}
        ${accounts.length ? html`<p>Mật khẩu chỉ hiện một lần. Tải về rồi gửi riêng cho từng bạn; mỗi bạn sẽ phải đổi khi đăng nhập lần đầu.</p>
        <p><button type="button" class="primary" data-save>Tải danh sách tài khoản (CSV)</button></p>
        <div class="table-wrap preview"><table><thead><tr><th>Họ và tên</th><th>Tên đăng nhập</th><th>Mật khẩu</th></tr></thead><tbody>${accounts.map((a) => html`<tr><td>${a.name}</td><td>${a.username}</td><td><code>${a.password}</code></td></tr>`)}</tbody></table></div>` : ''}`,
      onOpen: (el) => el.querySelector('[data-save]')?.addEventListener('click', () =>
        TT.download('tai-khoan-sinh-vien.csv', TT.toCsv([['Họ và tên', 'Tên đăng nhập', 'Mật khẩu'], ...accounts.map((a) => [a.name, a.username, a.password])]))),
    });
  }
  const pickFile = (accept, fn) => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = accept;
    i.onchange = () => i.files[0] && guard(() => fn(i.files[0]));
    i.click();
  };

  /* ---------- Hành động ---------- */
  const find = (table, id) => state.data[table].find((x) => x.id === id);
  const confirmBox = (title, text, submit, fn) => dialog({ title, body: html`<p>${text}</p>`, submit, danger: true, onSubmit: fn });

  /** Hồ sơ có thể đang mở phía sau, nên đổi cả số ghi chú trên nút ở đó. */
  async function notesChanged(message) {
    await refresh();
    document.querySelectorAll('dialog [data-act=notes]').forEach((el) => { el.outerHTML = TT.render(TT.noteViews.button(find('students', el.dataset.id), state.data)); });
    toast(message);
  }

  function taskDialog(task) {
    dialog({
      title: task.id ? 'Sửa việc' : 'Giao việc', submit: task.id ? 'Lưu thay đổi' : 'Giao việc', body: TT.admin.taskForm(task, state.data),
      onOpen(el) {
        TT.reportViews.wire(el);
        el.querySelector('[name=forAll]').addEventListener('change', (e) => { el.querySelector('.pick').hidden = e.target.checked; });
      },
      async onSubmit(f, form) {
        const forAll = f.has('forAll');
        const mssvs = forAll ? state.data.students.map((s) => s.mssv) : f.getAll('mssv');
        const lost = state.data.assignments.filter((a) => a.taskId === task.id && !mssvs.includes(a.mssv) && (a.result || a.link || TT.hasScore(a.score)));
        if (lost.length && !window.confirm(`Bỏ giao sẽ xóa bài đã nộp của ${lost.length} bạn. Tiếp tục?`)) throw new Error('Chưa lưu thay đổi.');
        await store.saveTask({ id: task.id, batchId: state.batchId, title: f.get('title'), desc: f.get('desc').trim(), due: f.get('due'), weight: f.get('weight'), forAll, report: TT.reportViews.read(form) }, mssvs);
        await refresh();
        toast(task.id ? 'Đã lưu thay đổi' : 'Đã giao việc');
      },
    });
  }

  function meetingDialog(m) {
    dialog({
      title: m.id ? 'Sửa buổi gặp' : 'Đặt lịch gặp', submit: m.id ? 'Lưu thay đổi' : 'Đặt lịch', body: TT.connectViews.meetingForm(m, state.data),
      onOpen(el) { el.querySelector('[name=forAll]').addEventListener('change', (e) => { el.querySelector('.pick').hidden = e.target.checked; }); },
      async onSubmit(f) {
        const list = TT.connectViews.readMeetings(f, m.id);
        const mssvs = f.has('forAll') ? state.data.students.map((s) => s.mssv) : f.getAll('mssv');
        const lost = state.data.attendance.filter((r) => r.meetingId === m.id && r.status !== 'invited' && !mssvs.includes(r.mssv));
        if (lost.length && !window.confirm(`Bỏ mời sẽ xóa kết quả điểm danh của ${lost.length} bạn. Tiếp tục?`)) throw new Error('Chưa lưu thay đổi.');
        await store.saveMeetings(state.batchId, list, mssvs);
        await refresh();
        toast(m.id ? 'Đã lưu thay đổi' : list.length > 1 ? `Đã đặt ${list.length} buổi gặp` : 'Đã đặt lịch gặp');
      },
    });
  }

  const saveTeam = async (team) => { await store.saveTeam(state.batchId, team); await refresh(); };
  /** Hộp thoại sửa một mục trong danh sách vai trò hoặc mẫu, kèm nút xóa khi mục đã có. */
  function editDialog({ id, title, submit, body, wide, onOpen, save, remove }) {
    const el = dialog({
      title, submit, wide, onOpen,
      body: html`${body}${id ? html`<p class="actions"><button type="button" class="link quiet" data-delete>Xóa</button></p>` : ''}`,
      async onSubmit(f, form) { await save(f, form); toast('Đã lưu'); },
    });
    el.querySelector('[data-delete]')?.addEventListener('click', () => { el.close(); remove(); });
  }
  function roleDialog(id) {
    const team = TT.team(state.data.batch);
    const role = team.roles.find((r) => r.id === id) || { id: TT.uid(), name: '' };
    editDialog({
      id, title: id ? 'Sửa vai trò' : 'Thêm vai trò', submit: 'Lưu vai trò', body: html`<label>Tên vai trò<input name="name" value="${role.name}" autofocus></label>`,
      save: (f) => { const next = { ...role, name: f.get('name') }; return saveTeam({ ...team, roles: id ? team.roles.map((r) => (r.id === id ? next : r)) : [...team.roles, next] }); },
      remove: () => confirmBox('Xóa vai trò', `Xóa "${role.name}". Các bước trong mẫu dùng vai trò này sẽ cần chọn lại; việc đã giao không đổi.`, 'Xóa vai trò', () => saveTeam({ ...team, roles: team.roles.filter((r) => r.id !== id) })),
    });
  }
  function templateDialog(id) {
    const team = TT.team(state.data.batch);
    const tpl = team.templates.find((t) => t.id === id) || { id: TT.uid(), name: '', steps: [{ title: '', role: '', phase: 1, weight: 1, who: 'one', desc: '' }] };
    editDialog({
      id, title: id ? 'Sửa mẫu tách việc' : 'Thêm mẫu tách việc', submit: 'Lưu mẫu', wide: true, body: TT.teamViews.templateForm(tpl, team.roles),
      onOpen: (el) => TT.teamViews.wireTemplate(el, team.roles),
      save: (f, form) => { const next = TT.teamViews.readTemplate(form, tpl.id); return saveTeam({ ...team, templates: id ? team.templates.map((t) => (t.id === id ? next : t)) : [...team.templates, next] }); },
      remove: () => confirmBox('Xóa mẫu', `Xóa mẫu "${tpl.name}". Việc đã giao không đổi.`, 'Xóa mẫu', () => saveTeam({ ...team, templates: team.templates.filter((t) => t.id !== id) })),
    });
  }

  const actions = {
    'to-waiting'() {
      const box = document.getElementById('cho-duyet');
      box.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      box.focus({ preventScroll: true });
    },
    async logout() { await store.logout(); state.user = null; state.group = undefined; root.removeAttribute('data-nav-open'); state.data = null; state.batchId = ''; await start(); },
    'password-link'() {
      const typed = root.querySelector('[name=username]').value;
      dialog({
        title: 'Đặt mật khẩu qua email', submit: 'Gửi liên kết',
        body: html`<p>Nhập email có trong danh sách thực tập. Bạn sẽ nhận một liên kết để đặt mật khẩu.</p><label>Email<input name="email" type="email" value="${typed}" autofocus></label>`,
        async onSubmit(f) { await store.sendPasswordLink(f.get('email')); askLink({ sent: f.get('email').trim() }); },
      });
    },
    'have-link'() { askLink(); },
    async 'back-login'() { await start(); },
    password() {
      document.getElementById('who')?.hidePopover();
      dialog({
        title: 'Đổi mật khẩu', submit: 'Đổi mật khẩu',
        body: html`<label>Mật khẩu hiện tại<input name="old" type="password" autocomplete="current-password"></label><label>Mật khẩu mới (ít nhất 8 ký tự)<input name="next" type="password" autocomplete="new-password"></label>`,
        async onSubmit(f) { await store.changePassword(f.get('old'), f.get('next')); toast('Đã đổi mật khẩu'); },
      });
    },

    import(el) { pickFile('.xlsx,.csv', (file) => importFile(file, el.dataset.batch)); },
    'batch-open'(el) { state.batchId = el.dataset.id; go('theo-doi'); },
    'batch-edit'(el) {
      const b = state.batches.find((x) => x.id === el.dataset.id);
      dialog({
        title: 'Sửa đợt thực tập', submit: 'Lưu thay đổi',
        body: html`<label>Tên đợt<input name="name" value="${b.name}"></label><div class="grid2"><label>Ngày bắt đầu<input name="start" type="date" value="${b.start}"></label><label>Ngày kết thúc<input name="end" type="date" value="${b.end}"></label></div>`,
        async onSubmit(f) { await store.saveBatch({ id: b.id, ...Object.fromEntries(f) }); await refresh(); toast('Đã lưu thay đổi'); },
      });
    },
    'batch-delete'(el) {
      const b = state.batches.find((x) => x.id === el.dataset.id);
      confirmBox('Xóa đợt thực tập', `Xóa "${b.name}" cùng toàn bộ sinh viên, việc, điểm và nhật ký của đợt. Không khôi phục được nếu chưa sao lưu.`, 'Xóa đợt', async () => { await store.deleteBatch(b.id); await refresh(); toast('Đã xóa đợt'); });
    },
    async backup() {
      TT.download(`sao-luu-thuc-tap-${TT.today()}.json`, await store.exportAll(), 'application/json');
      TT.backupViews.remember();
      draw();
      toast('Đã tải file sao lưu');
    },
    'restore-pick'() {
      pickFile('.json', async (file) => {
        const saved = TT.readBackup(await file.text(), store.kind);
        const before = JSON.parse(await store.exportAll());
        dialog({
          title: 'Khôi phục dữ liệu', submit: 'Khôi phục', danger: true,
          body: TT.backupViews.preview(before, saved),
          async onSubmit(f) {
            const pick = { batches: f.getAll('batch'), settings: f.has('settings'), exact: f.has('exact') };
            if (!pick.batches.length && !pick.settings) TT.check.fail('Hãy chọn ít nhất một phần để khôi phục.');
            const text = await store.exportAll(); // đọc lại: dữ liệu có thể đã đổi trong lúc xem trước
            const { ops, added, changed } = TT.restorePlan(JSON.parse(text), saved, pick);
            const gone = ops.filter(([kind]) => kind === 'delete').length;
            if (ops.length) {
              TT.download(`sao-luu-truoc-khoi-phuc-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.json`, text, 'application/json');
              await store.writeRows(ops);
            }
            await refresh();
            toast(ops.length ? `Đã khôi phục: thêm lại ${added}, sửa ${changed}, xóa ${gone} mục` : 'Dữ liệu đã giống file sao lưu, không có gì thay đổi');
          },
        });
      });
    },
    restore() {
      pickFile('.json', async (file) => {
        const text = await file.text();
        confirmBox('Khôi phục dữ liệu', 'Toàn bộ dữ liệu hiện có trong trình duyệt này sẽ được thay bằng dữ liệu trong file.', 'Khôi phục', async () => { await store.restoreAll(text); await start(); toast('Đã khôi phục, hãy đăng nhập lại'); });
      });
    },

    student(el) {
      const s = find('students', el.dataset.id);
      dialog({
        title: fullName(s), wide: true, submit: 'Lưu hồ sơ', body: TT.admin.studentDetail(s, state.data),
        async onSubmit(f) { await store.saveStudent(s.id, Object.fromEntries(f)); await refresh(); toast('Đã lưu hồ sơ'); },
      });
    },
    notes(el) {
      const s = find('students', el.dataset.id);
      dialog({
        title: `Ghi chú: ${fullName(s)}`, submit: 'Lưu ghi chú', body: TT.noteViews.form(s, state.data),
        async onSubmit(f) {
          await store.saveNote({ batchId: state.batchId, mssv: s.mssv, text: f.get('text') });
          await notesChanged('Đã lưu ghi chú');
        },
      });
    },
    'note-edit'(el) {
      const n = find('notes', el.dataset.id);
      el.closest('dialog')?.close();
      dialog({
        title: 'Sửa ghi chú', submit: 'Lưu thay đổi', body: html`<label>Nội dung<textarea name="text" rows="6" maxlength="5000" autofocus>${n.text}</textarea></label>`,
        async onSubmit(f) { await store.saveNote({ ...n, text: f.get('text') }); await notesChanged('Đã lưu thay đổi'); },
      });
    },
    'note-delete'(el) {
      const n = find('notes', el.dataset.id);
      el.closest('dialog')?.close();
      confirmBox('Xóa ghi chú', `Xóa ghi chú "${n.text.length > 120 ? `${n.text.slice(0, 120)}...` : n.text}"?`, 'Xóa ghi chú', async () => { await store.deleteNote(n.id); await notesChanged('Đã xóa ghi chú'); });
    },
    'export-notes'() { TT.download(`ghi-chu-${TT.slug(state.data.batch.name)}.xlsx`, TT.toXlsx(TT.noteViews.sheets(state.data))); },
    'reset-pass'(el) {
      confirmBox('Cấp lại mật khẩu', 'Mật khẩu cũ sẽ không dùng được nữa.', 'Cấp lại', async () => {
        const a = await store.resetPassword(el.dataset.id);
        dialog({ title: 'Mật khẩu mới', body: html`<p>${a.name}, tên đăng nhập ${a.username}</p><p><code class="big">${a.password}</code></p><p class="muted">Mật khẩu chỉ hiện một lần. Bạn này sẽ phải đổi khi đăng nhập.</p>` });
      });
    },

    split() {
      dialog({
        title: 'Tách việc theo vai trò', wide: true, submit: 'Giao các việc này', body: TT.teamViews.splitForm(state.data),
        onOpen: (el) => TT.teamViews.wireSplit(el, state.data),
        async onSubmit(f, form) {
          const list = TT.teamViews.readSplit(form, state.data);
          await store.saveTasks(list);
          await refresh();
          toast(`Đã giao ${list.length} việc`);
        },
      });
    },
    async 'role-toggle'(el) {
      const s = find('students', el.dataset.id);
      const has = (s.roles || []).includes(el.dataset.role);
      const before = s.roles;
      // Đổi ngay khi bấm rồi mới lưu, nên bấm nhanh nhiều ô vẫn đúng; lưu hỏng thì vẽ lại theo dữ liệu cũ
      s.roles = has ? s.roles.filter((r) => r !== el.dataset.role) : [...(s.roles || []), el.dataset.role];
      el.dataset.val = String(!has);
      el.setAttribute('aria-pressed', String(!has));
      el.classList.toggle('role-on', !has);
      el.firstElementChild.textContent = has ? '' : '✓';
      TT.motion.pop(el);
      try {
        await store.saveStudent(s.id, { roles: s.roles });
      } catch (e) { s.roles = before; draw(); throw e; }
      await refresh();
      root.querySelector(`[data-act=role-toggle][data-id="${CSS.escape(s.id)}"][data-role="${CSS.escape(el.dataset.role)}"]`)?.focus();
    },
    menu() { toggleMenu(); },
    'student-new'() {
      const { batchId } = state;
      let done;
      const box = dialog({
        title: 'Thêm sinh viên', submit: 'Thêm vào đợt', body: TT.admin.studentForm(state.data, store.loginBy === 'email'),
        async onSubmit(f) {
          // Đọc lại danh sách ngay trước khi thêm, để không ghi đè bạn vừa được thêm từ máy khác
          const { students } = await store.loadBatch(batchId);
          const student = TT.oneStudent({ ...Object.fromEntries(f), roles: f.getAll('roles') }, students);
          done = await store.importRoster({ batchId }, [student]);
          state.q = '';
          await refresh();
          toast(`Đã thêm ${fullName(student)}`);
        },
      });
      box.addEventListener('close', () => { if (done?.accounts.length) showImportResult({ ...done, missing: [] }); });
    },
    'role-new'() { roleDialog(); },
    'role-edit'(el) { roleDialog(el.dataset.id); },
    async 'template-add'(el) {
      const item = TT.LIBRARY.find((l) => l.template.id === el.dataset.id);
      await saveTeam(TT.addFromLibrary(item, TT.team(state.data.batch)));
      toast(`Đã thêm mẫu "${item.template.name}"`);
    },
    'template-new'() { templateDialog(); },
    'template-edit'(el) { templateDialog(el.dataset.id); },
    'task-new'() { taskDialog({ title: '', desc: '', due: TT.addDays(TT.today(), TT.settings.app.dueDays), weight: 1 }); },
    'task-edit'(el) { taskDialog(find('tasks', el.dataset.id)); },
    'task-delete'(el) {
      const t = find('tasks', el.dataset.id);
      confirmBox('Xóa việc', `Xóa "${t.title}" cùng bài nộp và điểm của việc này.`, 'Xóa việc', async () => { await store.deleteTask(t.id); await refresh(); toast('Đã xóa việc'); });
    },
    review(el) {
      const a = find('assignments', el.dataset.id);
      const task = find('tasks', a.taskId);
      dialog({
        title: task.title, wide: true, submit: 'Lưu đánh giá', body: TT.admin.reviewForm(a, task, state.data.students.find((s) => s.mssv === a.mssv), state.data),
        onOpen(el) { el.querySelector('[name=status]').addEventListener('change', (e) => { el.querySelector('[data-redue]').hidden = e.target.value !== 'revise'; }); },
        async onSubmit(f) { await store.reviewWork(a.id, Object.fromEntries(f)); await refresh(); toast('Đã lưu đánh giá'); },
      });
    },
    'ai-grade'() { gradeWaiting(true).catch((e) => toast(e.message, true)); },
    'ai-approve'() {
      const list = state.data.assignments.filter(TT.canApprove);
      dialog({
        title: 'Duyệt điểm AI', submit: `Duyệt ${list.length} bài`,
        body: html`<p>Các bài này thành hoàn thành với điểm và lời phê của AI. Bài dưới ${TT.fmtNum(TT.settings.ai.pass)} điểm hoặc có cảnh báo không nằm trong danh sách.</p>
          <ul class="lines">${list.map((a) => html`<li><span>${find('tasks', a.taskId).title}</span><span>${fullName(state.data.students.find((s) => s.mssv === a.mssv))}, <strong>${TT.fmtNum(a.ai.score)}</strong></span></li>`)}</ul>`,
        async onSubmit() {
          for (const a of list) await store.reviewWork(a.id, { status: 'done', score: a.ai.score, feedback: a.ai.feedback });
          await refresh();
          toast(`Đã duyệt ${list.length} bài`);
        },
      });
    },
    news() {
      const seen = seenAt();
      const list = TT.news(state.data, state.user.role);
      dialog({
        title: 'Thông báo', body: TT.connectViews.newsList(list, seen),
        onOpen(el) { el.addEventListener('click', (e) => { if (e.target.closest('.news a, .news button')) el.close(); }); },
      });
      try { localStorage.setItem(seenKey(), new Date().toISOString()); } catch { /* bộ nhớ đầy: lần sau vẫn báo là mới */ }
      root.querySelector('.bell b')?.remove();
    },
    talk(el) {
      const a = find('assignments', el.dataset.id);
      dialog({
        title: `Hỏi đáp: ${find('tasks', a.taskId).title}`, submit: 'Gửi', body: TT.connectViews.talk(a, state.data, state.user.role),
        onOpen(box) { box.querySelector('.talk')?.lastElementChild.scrollIntoView({ block: 'nearest' }); },
        async onSubmit(f) { await store.addComment(a.id, f.get('text')); await refresh(); toast('Đã gửi'); },
      });
    },

    'meeting-new'() { meetingDialog({}); },
    'meeting-edit'(el) { meetingDialog(find('meetings', el.dataset.id)); },
    'meeting-cancel'(el) {
      const m = find('meetings', el.dataset.id);
      confirmBox('Hủy buổi gặp', `Hủy "${m.title}" ngày ${TT.fmtDate(m.date)}. Sinh viên được mời sẽ thấy thông báo hủy. Không mở lại được, cần thì đặt buổi mới.`, 'Hủy buổi gặp', async () => { await store.cancelMeeting(m.id); await refresh(); toast('Đã hủy buổi gặp'); });
    },
    'meeting-delete'(el) {
      const m = find('meetings', el.dataset.id);
      confirmBox('Xóa buổi gặp', `Xóa "${m.title}" ngày ${TT.fmtDate(m.date)} cùng kết quả điểm danh của buổi này.`, 'Xóa buổi gặp', async () => { await store.deleteMeeting(m.id); await refresh(); toast('Đã xóa buổi gặp'); });
    },
    roll(el) {
      const m = find('meetings', el.dataset.id);
      dialog({
        title: `Điểm danh: ${m.title}`, wide: true, submit: 'Lưu điểm danh', body: TT.connectViews.rollForm(m, state.data),
        async onSubmit(f) { await store.saveAttendance(Object.fromEntries(f)); await refresh(); toast('Đã lưu điểm danh'); },
      });
    },
    async 'meeting-yes'(el) { await store.replyMeeting(el.dataset.id, { reply: 'yes' }); await refresh(); toast('Đã báo sẽ đến'); },
    'meeting-no'(el) {
      dialog({
        title: 'Xin vắng', submit: 'Gửi', body: html`<label>Lý do<textarea name="reason" rows="3" maxlength="1000" autofocus></textarea></label>`,
        async onSubmit(f) { await store.replyMeeting(el.dataset.id, { reply: 'no', reason: f.get('reason') }); await refresh(); toast('Đã gửi xin vắng'); },
      });
    },

    'week-open'(el) {
      const w = find('weeks', el.dataset.id);
      const s = state.data.students.find((x) => x.mssv === w.mssv);
      dialog({ title: `${fullName(s)}, tuần ${TT.fmtShort(w.week)} đến ${TT.fmtShort(TT.addDays(w.week, 6))}`, body: html`<p class="muted">${TT.followViews.weekMeta(w)}</p><div class="work">${TT.followViews.weekBody(w)}</div>` });
    },
    evaluate(el) {
      const s = find('students', el.dataset.id);
      dialog({
        title: 'Phiếu đánh giá', submit: 'Lưu phiếu', body: TT.followViews.evaluationForm(s, state.data), onOpen: TT.followViews.wireEvaluation,
        async onSubmit(f) {
          await store.saveStudent(s.id, { evaluation: TT.followViews.readEvaluation(f, state.data.batch), finalNote: f.get('finalNote') });
          await refresh();
          toast('Đã lưu phiếu đánh giá');
        },
      });
    },
    'criteria-edit'() {
      dialog({
        title: 'Tiêu chí và trọng số', wide: true, submit: 'Lưu tiêu chí', body: TT.followViews.criteriaForm(state.data.batch), onOpen: TT.followViews.wireCriteria,
        async onSubmit(f, form) { await store.saveCriteria(state.batchId, TT.followViews.readCriteria(form)); await refresh(); toast('Đã lưu tiêu chí'); },
      });
    },
    'settings-reset'() {
      confirmBox('Khôi phục mặc định', 'Mọi thông số ở trang này trở về giá trị ban đầu, gồm cả mẫu báo cáo và yêu cầu cho AI. Việc đã giao và điểm đã chấm giữ nguyên.', 'Khôi phục', async () => { await store.saveSettings(TT.DEFAULTS); await refresh(); toast('Đã khôi phục mặc định'); });
    },
    'ai-key'() {
      dialog({
        title: 'Khóa AI của Groq', submit: 'Lưu khóa', body: TT.settingsViews.keyForm(),
        async onSubmit(f) {
          if (f.has('remove')) await store.saveAiKey('');
          else await store.saveAiKey(TT.check.aiKey(f.get('key')));
          await refresh();
          toast(f.has('remove') ? 'Đã xóa khóa, AI đang tắt' : 'Đã lưu khóa. Bấm "Kiểm tra AI" để thử');
        },
      });
    },
    async 'ai-test'(el) {
      const out = root.querySelector('[data-ai-result]');
      el.disabled = true;
      out.className = 'muted';
      out.textContent = 'Đang gọi thử...';
      try {
        const seconds = await TT.ai.test(root.querySelector('[name=model]').value);
        out.textContent = `AI trả lời được, mất ${TT.fmtNum(seconds, 1)} giây.`;
      } catch (e) {
        out.className = 'issue';
        out.textContent = e.message;
      } finally { el.disabled = false; }
    },
    'export-results'() { TT.download(`bang-diem-${TT.slug(state.data.batch.name)}.xlsx`, TT.toXlsx(TT.followViews.resultSheets(state.data))); },

    async start(el) {
      const a = find('assignments', el.dataset.id);
      await store.submitWork(a.id, { status: 'doing', result: a.result, link: a.link });
      await refresh();
    },
    submit(el) {
      const a = find('assignments', el.dataset.id);
      const task = find('tasks', a.taskId);
      dialog({
        title: task.title, submit: a.status === 'revise' ? 'Nộp lại' : 'Nộp kết quả', body: TT.student.submitForm(a, task),
        async onSubmit(f) { await store.submitWork(a.id, { status: 'submitted', result: TT.reportViews.readFields(f, task), link: f.get('link') }); await refresh(); toast('Đã nộp kết quả'); },
      });
    },
    'log-delete'(el) { confirmBox('Xóa nhật ký', 'Xóa ngày nhật ký này?', 'Xóa', async () => { await store.deleteLog(el.dataset.id); await refresh(); }); },
  };

  /* ---------- Sự kiện ---------- */
  async function guard(fn) {
    try { await fn(); } catch (e) { console.error(e); toast(e.message, true); }
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el && actions[el.dataset.act]) { e.preventDefault(); guard(() => actions[el.dataset.act](el)); }
  });
  document.addEventListener('click', (e) => {
    const go = e.target.closest('[data-suggest-go]');
    if (go) guard(() => TT.suggest.run(go.parentElement, state.data));
  });
  document.addEventListener('submit', async (e) => {
    const name = e.target.dataset.form;
    if (!name) return;
    e.preventDefault();
    const btn = e.target.querySelector('button.primary');
    const err = e.target.querySelector('.form-error');
    err.textContent = '';
    btn.disabled = true;
    try { await forms[name](new FormData(e.target), e.target); } catch (x) { err.textContent = x.message; } finally { btn.disabled = false; }
  });
  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-batch-select]')) { state.batchId = e.target.value; state.q = ''; state.job = ''; state.week = ''; guard(refresh); }
    if (e.target.matches('[data-template-view]')) { TT.teamViews.setView(e.target.value); draw(); root.querySelector('[data-template-view]:checked')?.focus(); }
    if (e.target.matches('[data-notes-view]')) { state.notesView = e.target.value; draw(); root.querySelector('[data-notes-view]')?.focus(); }
    if (e.target.matches('[data-week]')) { state.week = e.target.value; draw(); }
    if (e.target.matches('[data-job]')) { state.job = e.target.value; draw(); }
    if (e.target.matches('[data-file]') && e.target.files[0]) { const f = e.target.files[0]; e.target.value = ''; guard(() => importFile(f)); }
  });
  document.addEventListener('input', (e) => {
    if (!e.target.matches('[data-filter]')) return;
    const at = e.target.selectionStart;
    state.q = e.target.value;
    draw();
    const again = root.querySelector('[data-filter]');
    again.focus();
    again.setSelectionRange(at, at);
  });
  // Thả file ở bất kỳ đâu trong trang Admin cũng nhận, và không để trình duyệt mở file thay trang
  document.addEventListener('dragover', (e) => { e.preventDefault(); root.querySelector('[data-drop]')?.classList.add('over'); });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) root.querySelector('[data-drop]')?.classList.remove('over'); });
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    root.querySelector('[data-drop]')?.classList.remove('over');
    const file = e.dataTransfer.files[0];
    if (file && state.user?.role === 'admin' && !document.querySelector('dialog[open]')) guard(() => importFile(file));
  });
  window.addEventListener('hashchange', () => { if (state.user && !state.user.mustChange) { state.q = ''; followMenu(route()); TT.motion.select(root, route()); root.querySelector('main')?.setAttribute('aria-busy', 'true'); guard(refresh).then(() => { document.getElementById('main')?.focus({ preventScroll: true }); document.getElementById('main')?.removeAttribute('aria-busy'); window.scrollTo(0, 0); }); } });

  (async () => {
    try {
      store = TT.store = window.TT_FIREBASE ? await TT.openFirebaseStore(window.TT_FIREBASE) : TT.localStore;
      const { mode, code } = TT.actionCode(location.search);
      if (code) history.replaceState(null, '', location.pathname);
      if (code && mode === 'resetPassword' && store.usePasswordLink) askLink({ code });
      else await start();
    } catch (e) {
      console.error(e);
      gate('Chưa mở được công cụ', html`<p>${e.message}</p><button class="primary" onclick="location.reload()">Thử lại</button>`);
    }
  })();
})(window.TT);
