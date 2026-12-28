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

  /* Thư viện: mẫu kèm vai trò riêng, chỉ vào đợt khi Admin bấm thêm. */
  const ALL = '*'; // "vai trò" dùng cho việc của cả nhóm
  const rep = (...rows) => rows.map(([name, points, hint]) => ({ name, hint, points }));
  const WRITING = rep(['Bản viết', 6, 'Dán nội dung hoặc tóm tắt từng đoạn, kèm liên kết bản thảo'], ['Căn cứ', 3, 'Số liệu, bảng biểu, tài liệu đã dùng'], ['Điểm còn yếu', 1, 'Chỗ cần nhóm góp ý']);
  const paper = (report, ...args) => ({ ...step(...args), report });
  const LIBRARY = [{
    roles: [
      { id: 'research-lead', name: 'Trưởng nhóm nghiên cứu' },
      { id: 'literature', name: 'Tổng quan tài liệu' },
      { id: 'method', name: 'Phương pháp và thực nghiệm' },
      { id: 'analysis', name: 'Dữ liệu và phân tích' },
      { id: 'editor', name: 'Biên tập và kiểm tra' },
    ],
    template: { id: 'paper', name: 'Nghiên cứu và viết báo', steps: [
      paper(rep(['Câu hỏi nghiên cứu', 4, 'Câu hỏi, phạm vi, đóng góp dự kiến'], ['Kế hoạch', 3, 'Các mốc và người phụ trách'], ['Nơi gửi bài', 3, 'Tạp chí hoặc hội nghị, yêu cầu định dạng, hạn gửi']),
        'Chốt câu hỏi nghiên cứu, kế hoạch và nơi gửi bài', 'research-lead', 1, 1, 'one', 'Nêu câu hỏi nghiên cứu, phạm vi, các mốc và tạp chí hoặc hội nghị dự kiến.'),
      paper(rep(['Cách tìm tài liệu', 2, 'Nguồn, từ khóa, tiêu chí chọn'], ['Các bài chính', 4, 'Phương pháp, dữ liệu, kết quả của từng bài'], ['Khoảng trống nghiên cứu', 4, 'Điều các bài trước chưa làm được']),
        'Tìm, tóm tắt bài liên quan và chỉ ra khoảng trống', 'literature', 1, 2, 'one', 'Lập bảng so sánh các bài liên quan. Chỉ ghi bài đã đọc, có nguồn đầy đủ.'),
      paper(rep(['Thiết kế', 5, 'Các bước, biến số, đối chứng'], ['Cách đánh giá', 3, 'Chỉ số và lý do chọn'], ['Rủi ro', 2, 'Hạn chế và cách xử lý']),
        'Thiết kế phương pháp và cách đánh giá', 'method', 2, 1, 'one', 'Mô tả đủ rõ để người khác làm lại được.'),
      paper(rep(['Nguồn dữ liệu', 4, 'Nguồn, số lượng, quyền sử dụng'], ['Cách làm sạch', 4, 'Quy tắc loại bỏ và chuẩn hóa'], ['Mô tả dữ liệu', 2, 'Các trường và thống kê cơ bản']),
        'Thu thập và làm sạch dữ liệu', 'analysis', 2, 2, 'one', 'Bàn giao dữ liệu sạch kèm mô tả. Không đưa thông tin cá nhân vào dữ liệu.'),
      paper(rep(['Cách cài đặt', 3, 'Môi trường, tham số, liên kết mã nguồn'], ['Kết quả chạy', 5, 'Số liệu của từng lần chạy'], ['Vấn đề gặp phải', 2, 'Lỗi, kết quả bất thường']),
        'Cài đặt và chạy thử nghiệm', 'method', 3, 2, 'one', 'Lưu mã nguồn và số liệu thô để kiểm tra lại được.'),
      paper(WRITING, 'Viết phần Giới thiệu và Tổng quan', 'literature', 3, 2, 'one', 'Nêu vấn đề, khoảng trống và đóng góp của bài.'),
      paper(WRITING, 'Phân tích, lập bảng biểu và viết phần Kết quả', 'analysis', 4, 2, 'one', 'Mỗi nhận định phải có số liệu đi kèm.'),
      paper(WRITING, 'Viết phần Phương pháp', 'method', 4, 1, 'one', 'Khớp với những gì đã thực sự chạy.'),
      paper(rep(['Ý nghĩa của kết quả', 5, 'Kết quả trả lời câu hỏi nghiên cứu thế nào'], ['So với bài trước', 3, 'Giống, khác, vì sao'], ['Hạn chế', 2, 'Điều chưa làm được, hướng tiếp theo']),
        'Viết ý kiến cho phần Thảo luận', ALL, 5, 0.5, 'all', 'Mỗi bạn viết ý kiến riêng, trưởng nhóm sẽ tổng hợp.'),
      paper(WRITING, 'Ghép bản thảo, viết Thảo luận, Kết luận và Tóm tắt', 'research-lead', 6, 2, 'one', 'Tổng hợp ý kiến của cả nhóm thành một bản thảo thống nhất.'),
      paper(rep(['Trích dẫn', 3, 'Trích dẫn thiếu, sai hoặc không tồn tại'], ['Trùng lặp', 3, 'Kết quả kiểm tra và cách sửa'], ['Định dạng và ngôn ngữ', 4, 'Theo mẫu của nơi gửi bài, chính tả, tiếng Anh']),
        'Kiểm tra trích dẫn, trùng lặp, định dạng và tiếng Anh', 'editor', 7, 2, 'one', 'Đối chiếu từng trích dẫn với bài gốc.'),
      paper(rep(['Lỗi tìm thấy', 7, 'Vị trí và cách sửa'], ['Xác nhận', 3, 'Phần mình viết đã đúng chưa']),
        'Đọc lại toàn bài trước khi nộp', ALL, 8, 0.5, 'all', 'Mỗi bạn đọc cả bài và ghi lỗi cần sửa.'),
      paper(rep(['Việc đã sửa', 5, 'Các góp ý đã xử lý'], ['Minh chứng nộp bài', 5, 'Mã bài nộp, ngày nộp, liên kết']),
        'Sửa lần cuối và nộp bài', 'research-lead', 9, 1, 'one', 'Kiểm tra tên tác giả, nơi công tác và các file phải nộp.'),
    ] },
  }];

  /** Thêm mẫu trong thư viện: vai trò trùng tên thì dùng lại, không sửa gì đang có. */
  function addFromLibrary({ roles: wanted, template }, { roles, templates }) {
    const next = [...roles];
    const idOf = new Map([[ALL, ALL]]);
    for (const r of wanted) {
      let hit = next.find((x) => plain(x.name) === plain(r.name));
      if (!hit) { hit = next.some((x) => x.id === r.id) ? { ...r, id: TT.uid() } : r; next.push(hit); }
      idOf.set(r.id, hit.id);
    }
    return { roles: next, templates: [...templates, { ...template, id: TT.uid(), steps: template.steps.map((s) => ({ ...s, role: idOf.get(s.role) })) }] };
  }
  /** Mẫu trong thư viện mà đợt chưa có, so theo tên. */
  const missingTemplates = (batch) => LIBRARY.filter((l) => !team(batch).templates.some((t) => plain(t.name) === plain(l.template.name)));

  const team = (batch) => ({ roles: batch?.roles || ROLES, templates: batch?.templates || TEMPLATES });
  const roleNames = (student, batch) => team(batch).roles.filter((r) => (student.roles || []).includes(r.id)).map((r) => r.name);

  const roleLabels = (batch) => new Map([...team(batch).roles.map((r) => [r.id, r.name]), [ALL, 'Cả nhóm']]);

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
  const holders = (data, role) => data.students.filter((s) => s.status === 'active' && (role === ALL || (s.roles || []).includes(role)));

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
        steps: t.steps.map((s) => ({ title: clean(s.title), role: s.role, phase: Math.floor(Number(s.phase)), weight: Number(s.weight), who: s.who === 'all' ? 'all' : 'one', desc: String(s.desc || '').trim(), ...(s.report ? { report: check.report(s.report) } : {}) })),
      })),
    };
  };

  Object.assign(TT, { ROLES, TEMPLATES, LIBRARY, ALL, addFromLibrary, missingTemplates, roleLabels, team, roleNames, phaseDue, holders, openLoad, splitJob, applyRosterRoles });
})(window.TT);
