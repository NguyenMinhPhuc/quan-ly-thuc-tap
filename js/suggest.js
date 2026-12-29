/* Nút "AI gợi ý" dưới các ô nhập của Admin. Gợi ý điền vào ô để sửa tiếp, chưa lưu, và hoàn tác được.
   Sinh viên không có khóa AI nên không có nút này. */
(function (TT) {
  'use strict';
  const { html, clean } = TT;

  /** Đặt ngay sau nhãn của ô nhập. id là bài nộp hoặc sinh viên mà ô đó nói về. */
  const bar = (kind, id = '', label = 'AI gợi ý') => (TT.ai.ready ? html`<p class="suggest" data-suggest="${kind}" data-id="${id}"><button type="button" class="link" data-suggest-go>${label}</button><button type="button" class="link quiet" data-suggest-undo hidden>Hoàn tác</button><span class="muted" role="status"></span></p>` : '');

  const value = (box, name) => clean(box?.querySelector(`[name=${name}]`)?.value);
  const label = (map, key) => map[key]?.label || key;
  const work = (a, task) => ({ task: { title: task.title, desc: task.desc, due: TT.dueOf(a, task) }, status: label(TT.STATUS, a.status), submitted: a.result || '' });

  /** Ngữ cảnh gửi cho AI, lấy từ biểu mẫu đang mở và dữ liệu của đợt. */
  const CONTEXT = {
    desc: (box) => ({ title: value(box, 'title'), reportSections: TT.reportViews.read(box).map((s) => s.name).filter(Boolean) }),
    step(box, form) {
      const role = box.querySelector('[name=role]');
      return { title: value(box, 'title'), role: role?.value ? role.selectedOptions[0].textContent : '', job: value(form, 'job') || value(form, 'name'), jobDesc: form.querySelector('[name=jobDesc]')?.value || '' };
    },
    job: (box, form, id, data) => ({ title: value(form, 'job'), roles: TT.team(data.batch).roles.filter((r) => TT.holders(data, r.id).length).map((r) => r.name) }),
    meeting: (box, form, id, data) => ({ title: value(form, 'title'), date: value(form, 'date'), openTasks: data.tasks.filter((t) => data.assignments.some((a) => a.taskId === t.id && a.status !== 'done')).slice(0, 15).map((t) => ({ title: t.title, due: t.due })) }),
    feedback(box, form, id, data) {
      const a = data.assignments.find((x) => x.id === id);
      return { ...work(a, data.tasks.find((t) => t.id === a.taskId)), conclusion: label(TT.STATUS, value(form, 'status')), score: value(form, 'score') };
    },
    reply(box, form, id, data) {
      const a = data.assignments.find((x) => x.id === id);
      return { ...work(a, data.tasks.find((t) => t.id === a.taskId)), messages: TT.talkOf(data, id).slice(-10).map((c) => ({ from: c.by === 'teacher' ? 'giảng viên' : 'sinh viên', text: c.text })) };
    },
    final(box, form, id, data) {
      const s = data.students.find((x) => x.id === id);
      const r = TT.summarize(s, data);
      const journal = TT.journalScore(s, data);
      const taskOf = new Map(data.tasks.map((t) => [t.id, t]));
      return {
        tasks: data.assignments.filter((a) => a.mssv === s.mssv).slice(0, 30).map((a) => ({ title: taskOf.get(a.taskId).title, status: label(TT.STATUS, a.status), score: a.score ?? null, feedback: String(a.feedback || '').slice(0, 300) })),
        done: r.count.done, total: r.total, submittedLate: r.late, overdue: r.overdue, average: r.average, weeklyJournals: `${journal.sent}/${journal.needed}`,
        criteria: r.evaluation.items.map((x) => ({ name: x.name, score: value(form, `score-${x.id}`) || x.score })),
      };
    },
    splitNote: () => ({}),
    gradeNote: (box, form) => ({ reportSections: TT.reportViews.read(form) }),
    report: (box, form) => ({ title: value(box, 'title') || value(form, 'title'), desc: box.querySelector('[name=desc]')?.value || '' }),
  };
  // Thiếu các ô này thì AI không có gì để dựa vào
  const NEED = { desc: 'Hãy nhập tên việc trước.', step: 'Hãy nhập tên việc trước.', job: 'Hãy nhập tên công việc lớn trước.', meeting: 'Hãy nhập tên buổi gặp trước.' };

  async function run(el, data) {
    const { suggest: kind, id } = el.dataset;
    const form = el.closest('form');
    const box = el.closest('li.step') || form;
    const [go, undo, note] = el.children;
    const say = (text, bad) => { note.className = bad ? 'stamp' : 'muted'; note.textContent = text; };
    const rep = kind === 'report' ? el.closest('.rep') : null;
    const field = rep ? null : el.previousElementSibling.querySelector('textarea, input');
    const before = rep ? TT.reportViews.read(rep) : field.value;
    const put = (v) => {
      if (rep) TT.reportViews.setRows(rep, v);
      else { field.value = v; field.dispatchEvent(new Event('input', { bubbles: true })); }
    };
    const input = CONTEXT[kind](box, form, id, data);
    if (NEED[kind] && !input.title) { say(NEED[kind], true); return; }
    go.disabled = true;
    undo.hidden = true;
    if (field) field.readOnly = true; // khỏi mất chữ gõ trong lúc chờ
    say('AI đang viết...');
    try {
      const { value: next, hidden } = await TT.ai.suggest(kind, input, before, data);
      if (!el.isConnected) return;
      put(field?.tagName === 'INPUT' ? clean(next) : next);
      undo.hidden = false;
      undo.onclick = () => { put(before); undo.hidden = true; say('Đã trả lại nội dung cũ.'); field?.focus(); };
      go.textContent = 'Gợi ý lại';
      say(hidden ? 'Tên, email, số điện thoại trong bản cũ không gửi cho AI. Hãy xem và điền lại nếu cần.' : 'Hãy đọc lại trước khi lưu.');
    } catch (e) { say(e.message, true); } finally {
      go.disabled = false;
      if (field) field.readOnly = false;
    }
  }

  TT.suggest = { bar, run };
})(window.TT);
