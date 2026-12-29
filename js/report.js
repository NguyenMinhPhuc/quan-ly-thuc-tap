/* Mẫu báo cáo của mỗi việc và điểm AI đề xuất. Chỉ xử lý dữ liệu, không gọi mạng. */
(function (TT) {
  'use strict';
  const { clean, check } = TT;

  /** Mỗi mục: tên, điều cần ghi, điểm tối đa. Tổng điểm các mục được quy về thang 10. */
  const DEFAULT_REPORT = [
    { name: 'Việc đã làm', hint: 'Các bước đã thực hiện, công cụ đã dùng', points: 3 },
    { name: 'Kết quả đạt được', hint: 'Sản phẩm, số liệu, minh chứng', points: 4 },
    { name: 'Khó khăn và cách xử lý', hint: 'Vấn đề gặp phải và cách giải quyết', points: 2 },
    { name: 'Việc tiếp theo', hint: 'Phần còn lại và đề xuất', points: 1 },
  ];
  const round = (n) => Math.round(n * 100) / 100;

  /** Bài nộp lưu thành một văn bản, mỗi mục mở đầu bằng dòng "# Tên mục". */
  const joinReport = (sections, values) => sections.map((s, i) => `# ${s.name}\n${String(values[i] || '').trim()}`).join('\n\n');
  function splitReport(sections, text) {
    const parts = sections.map(() => []);
    const at = new Map(sections.map((s, i) => [`# ${s.name}`, i]));
    let current = 0;
    for (const line of String(text || '').split('\n')) {
      if (at.has(line.trim())) current = at.get(line.trim());
      else parts[current].push(line);
    }
    return parts.map((p) => p.join('\n').trim());
  }

  check.report = (sections) => {
    const names = new Set();
    return sections.map((s) => {
      const name = clean(s.name);
      const points = Number(s.points);
      if (!name) check.fail('Mỗi mục trong mẫu báo cáo cần có tên.');
      if (names.has(name)) check.fail(`Mục "${name}" trong mẫu báo cáo bị trùng.`);
      if (!(points > 0)) check.fail('Điểm của mỗi mục phải lớn hơn 0.');
      names.add(name);
      return { name, hint: clean(s.hint), points };
    });
  };

  /** Che thông tin cá nhân trước khi gửi ra ngoài: tên, MSSV, email, số điện thoại của cả đợt. */
  function redact(text, students) {
    const words = students.flatMap((s) => [TT.fullName(s), s.mssv, s.email, s.phone]).map(clean).filter((w) => w.length > 3).sort((a, b) => b.length - a.length);
    let out = String(text || '').normalize('NFC');
    for (const w of words) out = out.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'), 'giu'), '[đã ẩn]');
    return out.replace(/[^\s@<>()]+@[^\s@<>()]+\.[a-z0-9-]+/gi, '[đã ẩn]').replace(/(?<!\d)(?:\+84|0)(?:[ .-]?\d){9}(?!\d)/g, '[đã ẩn]');
  }

  /** Làm sạch các việc AI đề xuất: vai trò lạ thì để trống cho Admin chọn. */
  function cleanSteps(raw, roles) {
    const ids = new Set(roles.map((r) => r.id));
    const list = Array.isArray(raw?.steps) ? raw.steps.filter((s) => clean(s?.title)).slice(0, 30) : [];
    if (!list.length) check.fail('AI chưa tách được việc nào. Hãy mô tả rõ hơn rồi thử lại.');
    return list.map((s) => {
      const seen = new Set();
      const report = (Array.isArray(s.report) ? s.report : []).map((r) => ({ name: clean(r?.name), hint: clean(r?.hint), points: Number(r?.points) }))
        .filter((r) => r.name && r.points > 0 && !seen.has(r.name) && seen.add(r.name));
      return {
        title: clean(s.title), role: ids.has(s.role) ? s.role : '', who: s.who === 'all' ? 'all' : 'one', desc: String(s.desc || '').trim(),
        phase: Math.max(1, Math.floor(Number(s.phase)) || 1), weight: Math.min(5, Math.max(0.5, Math.round((Number(s.weight) || 1) * 2) / 2)),
        report: report.length ? report : TT.settings.app.report,
      };
    });
  }

  const sectionsOf = (task) => (task.report?.length ? task.report : [{ name: 'Kết quả', hint: '', points: 10 }]);

  /** Điểm do công cụ cộng từ điểm từng mục, không lấy tổng do AI tự tính. */
  function cleanGrade(raw, task, assignment) {
    const sections = sectionsOf(task);
    const items = sections.map((s, i) => {
      const got = Array.isArray(raw?.items) ? raw.items.find((x) => Number(x?.section) === i + 1) : null;
      const points = Number(got?.points);
      if (!got || !Number.isFinite(points)) check.fail('AI chấm thiếu mục, hãy chấm lại.');
      return { name: s.name, max: s.points, points: round(Math.min(s.points, Math.max(0, points))), comment: String(got.comment || '').trim() };
    });
    const max = items.reduce((n, x) => n + x.max, 0);
    return {
      score: Math.round((items.reduce((n, x) => n + x.points, 0) / max) * 100) / 10, items,
      feedback: String(raw.feedback || '').trim(), warning: String(raw.warning || '').trim(),
      submittedAt: assignment.submittedAt, gradedAt: new Date().toISOString(),
    };
  }
  /** Điểm AI chỉ còn giá trị khi sinh viên chưa nộp lại bài khác. */
  const aiGrade = (a) => (a.status === 'submitted' && a.ai && a.ai.submittedAt === a.submittedAt ? a.ai : null);
  /** Bài duyệt nhanh được: AI không cảnh báo gì và điểm đạt mức duyệt nhanh. */
  const canApprove = (a) => { const g = aiGrade(a); return Boolean(g && !g.warning && g.score >= TT.settings.ai.pass); };

  Object.assign(TT, { DEFAULT_REPORT, joinReport, splitReport, redact, cleanSteps, cleanGrade, sectionsOf, aiGrade, canApprove });
})(window.TT);
