/* Vai trò trong nhóm và mẫu tách việc: từ một công việc lớn sinh ra các việc nhỏ, giao đúng người.
   Vai trò và mẫu được lưu theo từng đợt; đợt chưa chỉnh gì thì dùng bộ mặc định dưới đây. */
(function (TT) {
  'use strict';
  const { plain, clean, check } = TT;

  const ROLES = [
    { id: 'lead', name: 'Trưởng nhóm' },
    { id: 'ba', name: 'Phân tích nghiệp vụ' },
    { id: 'design', name: 'Thiết kế giao diện' },
    { id: 'frontend', name: 'Lập trình Frontend' },
    { id: 'backend', name: 'Lập trình Backend' },
    { id: 'tester', name: 'Kiểm thử' },
  ];
  /* phase: các bước cùng giai đoạn làm song song và chung hạn.
     who: "one" giao một người ít việc nhất trong vai trò, "all" giao mọi người trong vai trò. */
  const step = (title, role, phase, weight = 1, who = 'one', desc = '') => ({ title, role, phase, weight, who, desc });
  const TEMPLATES = [
    { id: 'feature', name: 'Xây dựng chức năng phần mềm', steps: [
      step('Lập kế hoạch và chia mốc', 'lead', 1),
      step('Khảo sát và viết yêu cầu', 'ba', 1),
      step('Thiết kế màn hình', 'design', 2),
      step('Thiết kế cơ sở dữ liệu và API', 'backend', 2),
      step('Lập trình giao diện', 'frontend', 3, 2),
      step('Lập trình xử lý phía máy chủ', 'backend', 3, 2),
      step('Viết kịch bản kiểm thử', 'tester', 3),
      step('Kiểm thử và báo lỗi', 'tester', 4),
      step('Tổng hợp và báo cáo kết quả', 'lead', 5),
    ] },
    { id: 'website', name: 'Xây dựng trang web giới thiệu', steps: [
      step('Thu thập nội dung và sơ đồ trang', 'ba', 1),
      step('Thiết kế giao diện', 'design', 2),
      step('Lập trình trang web', 'frontend', 3, 2),
      step('Kiểm tra trên máy tính và điện thoại', 'tester', 4),
      step('Đưa trang lên mạng và báo cáo', 'lead', 5),
    ] },
    { id: 'research', name: 'Tìm hiểu công nghệ và báo cáo', steps: [
      step('Lập đề cương tìm hiểu', 'lead', 1),
      step('Tìm tài liệu và so sánh các lựa chọn', 'ba', 2),
      step('Làm bản thử nghiệm', 'backend', 3, 2),
      step('Viết báo cáo và trình bày', 'lead', 4),
    ] },
  ];

  const team = (batch) => ({ roles: batch?.roles || ROLES, templates: batch?.templates || TEMPLATES });
  const roleNames = (student, batch) => team(batch).roles.filter((r) => (student.roles || []).includes(r.id)).map((r) => r.name);

  /** Hạn của mỗi giai đoạn chia đều từ ngày bắt đầu đến hạn chung. */
  function phaseDue(start, due, phase, lastPhase) {
    if (!due) return '';
    if (!start || start >= due || phase >= lastPhase) return due;
    const day = (iso) => Math.round(Date.parse(iso + 'T00:00:00Z') / 86400000);
    return TT.addDays(start, Math.max(1, Math.round(((day(due) - day(start)) * phase) / lastPhase)));
  }

  /** Khối lượng đang mở của từng bạn, tính theo hệ số việc. */
  function openLoad(data) {
    const weight = new Map(data.tasks.map((t) => [t.id, Number(t.weight) || 1]));
    const load = new Map(data.students.map((s) => [s.mssv, 0]));
    for (const a of data.assignments) if (a.status !== 'done' && weight.has(a.taskId)) load.set(a.mssv, (load.get(a.mssv) || 0) + weight.get(a.taskId));
    return load;
  }
  const holders = (data, role) => data.students.filter((s) => s.status === 'active' && (s.roles || []).includes(role));

  /** Sinh các việc nhỏ từ mẫu. mssvs rỗng nghĩa là chưa ai giữ vai trò đó. */
  function splitJob({ start, due, template }, data) {
    const load = openLoad(data);
    const last = Math.max(1, ...template.steps.map((s) => Number(s.phase) || 1));
    return template.steps.map((s) => {
      const people = holders(data, s.role);
      const chosen = s.who === 'all' ? people : [...people].sort((a, b) => load.get(a.mssv) - load.get(b.mssv)).slice(0, 1);
      chosen.forEach((p) => load.set(p.mssv, load.get(p.mssv) + (Number(s.weight) || 1)));
      return { ...s, phase: Number(s.phase) || 1, due: phaseDue(start, due, Number(s.phase) || 1, last), mssvs: chosen.map((p) => p.mssv) };
    });
  }

  /** Cột "Vai trò" trong file danh sách: khớp theo tên, tên lạ thì thêm vai trò mới. */
  function applyRosterRoles(roster, batch) {
    const roles = [...team(batch).roles];
    let changed = false;
    const students = roster.map(({ roleText, ...s }) => {
      if (roleText === undefined) return s;
      const ids = roleText.split(/[,;/+\n]/).map(clean).filter(Boolean).map((name) => {
        let hit = roles.find((r) => plain(r.name) === plain(name));
        if (!hit) { hit = { id: TT.uid(), name }; roles.push(hit); changed = true; }
        return hit.id;
      });
      return { ...s, roles: [...new Set(ids)] };
    });
    return { students, roles: changed ? roles : null };
  }

  check.team = ({ roles, templates }) => {
    const names = new Set();
    for (const r of roles) {
      if (!clean(r.name)) check.fail('Vai trò cần có tên.');
      if (names.has(plain(r.name))) check.fail(`Vai trò "${clean(r.name)}" bị trùng.`);
      names.add(plain(r.name));
    }
    for (const t of templates) {
      if (!clean(t.name)) check.fail('Mẫu cần có tên.');
      if (!t.steps.length) check.fail('Mẫu cần ít nhất một bước.');
      if (t.steps.some((s) => !clean(s.title))) check.fail('Mỗi bước cần có tên việc.');
      if (t.steps.some((s) => !(Number(s.weight) > 0) || !(Number(s.phase) >= 1))) check.fail('Giai đoạn phải từ 1 và hệ số phải lớn hơn 0.');
    }
    return {
      roles: roles.map((r) => ({ id: r.id, name: clean(r.name) })),
      templates: templates.map((t) => ({
        id: t.id, name: clean(t.name),
        steps: t.steps.map((s) => ({ title: clean(s.title), role: s.role, phase: Math.floor(Number(s.phase)), weight: Number(s.weight), who: s.who === 'all' ? 'all' : 'one', desc: String(s.desc || '').trim() })),
      })),
    };
  };

  Object.assign(TT, { ROLES, TEMPLATES, team, roleNames, phaseDue, holders, openLoad, splitJob, applyRosterRoles });
})(window.TT);
