/* Giao diện mẫu báo cáo: Admin soạn mẫu, sinh viên điền, hai bên cùng xem lại; bảng điểm AI. */
(function (TT) {
  'use strict';
  const { html, fmtNum } = TT;

  /* ---------- Soạn mẫu ---------- */
  const row = (s) => html`<li class="rep-row"><input data-rep="name" value="${s.name}" placeholder="Tên mục" aria-label="Tên mục">
    <input data-rep="hint" value="${s.hint}" placeholder="Sinh viên cần ghi gì" aria-label="Điều cần ghi">
    <input data-rep="points" type="number" min="0.5" step="0.5" value="${s.points}" aria-label="Điểm tối đa">
    <button type="button" class="link quiet" data-rep-remove aria-label="Bỏ mục này">Bỏ</button></li>`;
  const editor = (sections, open) => html`<details class="rep" ${open ? html`open` : ''}><summary>Mẫu báo cáo (<span data-rep-count>${sections.length}</span> mục)</summary>
    <ol data-rep-rows>${sections.map(row)}</ol><button type="button" class="link" data-rep-add>Thêm mục</button>${TT.suggest.bar('report', '', 'AI gợi ý mẫu')}</details>`;
  function wire(el) {
    el.addEventListener('click', (e) => {
      const box = e.target.closest('.rep');
      if (!box) return;
      const rows = box.querySelector('[data-rep-rows]');
      if (e.target.closest('[data-rep-remove]')) TT.motion.reflow(rows, () => e.target.closest('li').remove());
      else if (e.target.closest('[data-rep-add]')) TT.motion.reflow(rows, () => rows.insertAdjacentHTML('beforeend', String(row({ name: '', hint: '', points: 1 }))));
      else return;
      box.querySelector('[data-rep-count]').textContent = rows.children.length;
    });
  }
  /** Thay cả mẫu, dùng cho gợi ý của AI. */
  function setRows(box, sections) {
    box.querySelector('[data-rep-rows]').innerHTML = sections.map((s) => String(row(s))).join('');
    box.querySelector('[data-rep-count]').textContent = sections.length;
  }
  const read = (el) => [...el.querySelectorAll('[data-rep-rows] > li')].map((li) => Object.fromEntries(['name', 'hint', 'points'].map((k) => [k, li.querySelector(`[data-rep=${k}]`).value])));

  /* ---------- Điền và xem ---------- */
  function fields(task, result) {
    if (!task.report?.length) return html`<label>Kết quả đã làm<textarea name="result" rows="5" autofocus>${result}</textarea></label>`;
    const values = TT.splitReport(task.report, result);
    return task.report.map((s, i) => html`<label>${s.name} <span class="muted">(${fmtNum(s.points)} điểm)</span>${s.hint ? html`<small>${s.hint}</small>` : ''}<textarea name="section" rows="4" ${i ? '' : html`autofocus`}>${values[i]}</textarea></label>`);
  }
  function readFields(form, task) {
    if (!task.report?.length) return form.get('result');
    const values = form.getAll('section');
    const missing = task.report.filter((s, i) => !values[i].trim()).map((s) => s.name);
    if (missing.length) TT.check.fail(`Chưa điền: ${missing.join(', ')}.`);
    return TT.joinReport(task.report, values);
  }
  function show(a, task) {
    if (!task.report?.length || !a.result) return html`<p class="pre">${a.result}</p>`;
    const values = TT.splitReport(task.report, a.result);
    return task.report.map((s, i) => html`<h4>${s.name}</h4><p class="pre">${values[i] || 'Bỏ trống'}</p>`);
  }

  /* ---------- Điểm AI ---------- */
  const grade = (g) => html`<section class="ai"><h3>AI đề xuất ${fmtNum(g.score)} điểm</h3>
    ${g.warning ? html`<p class="warn">Cần bạn xem kỹ: ${g.warning}</p>` : ''}
    <ul class="lines">${g.items.map((x) => html`<li><span>${x.name}${x.comment ? html`<small>${x.comment}</small>` : ''}</span><span>${fmtNum(x.points, 2)}/${fmtNum(x.max)}</span></li>`)}</ul>
    <p class="muted">AI chỉ đọc phần chữ trong báo cáo, không mở liên kết. Điểm chỉ có hiệu lực khi bạn lưu đánh giá.</p></section>`;

  TT.reportViews = { editor, wire, read, setRows, fields, readFields, show, grade };
})(window.TT);
