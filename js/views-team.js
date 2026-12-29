/* Màn hình vai trò, mẫu tách việc và hộp thoại tách việc của Admin. */
(function (TT) {
  'use strict';
  const { html, fullName, team } = TT;

  const roleOptions = (roles, value) => html`<option value="">Chọn vai trò</option>${[...roles, { id: TT.ALL, name: 'Cả nhóm' }].map((r) => html`<option value="${r.id}" ${r.id === value ? html`selected` : ''}>${r.name}</option>`)}`;

  /* ---------- Mẫu tách việc: ba cách xem, nhớ trên máy này ---------- */
  const VIEWS = { card: 'Thẻ', list: 'Danh sách', table: 'Bảng' };
  const VIEW_KEY = 'qltt.templates';
  const viewNow = () => { const v = localStorage.getItem(VIEW_KEY); return v in VIEWS ? v : 'card'; };
  const setView = (v) => { try { localStorage.setItem(VIEW_KEY, v); } catch { /* bộ nhớ đầy: lần sau về dạng thẻ */ } };
  const viewSwitch = () => html`<div class="seg" role="radiogroup" aria-label="Cách xem mẫu">${Object.entries(VIEWS).map(([id, label]) => html`<label><input type="radio" name="templateView" value="${id}" data-template-view ${id === viewNow() ? html`checked` : ''}><span>${label}</span></label>`)}</div>`;

  function templatesView(templates, name) {
    const who = (s) => `${name.get(s.role) || 'Chưa chọn vai trò'}${s.who === 'all' ? ' (tất cả)' : ''}`;
    const title = (t) => html`<button class="link" data-act="template-edit" data-id="${t.id}">${t.name}</button>`;
    const size = (t) => `${t.steps.length} việc, ${new Set(t.steps.map((s) => s.phase)).size} giai đoạn`;
    const steps = (t) => html`<ol class="lines">${t.steps.map((s) => html`<li><span>${s.title}</span><span>${who(s)}</span></li>`)}</ol>`;
    if (viewNow() === 'table') return html`<div class="table-wrap"><table class="tpl-table"><thead><tr><th>Mẫu</th><th class="num">Giai đoạn</th><th>Việc</th><th>Vai trò</th><th class="num">Hệ số</th></tr></thead>
      ${templates.map((t) => html`<tbody>${t.steps.map((s, i) => html`<tr>${i ? '' : html`<th scope="rowgroup" rowspan="${t.steps.length}">${title(t)}<small>${size(t)}</small></th>`}<td class="num">${s.phase}</td><td class="wrap">${s.title}</td><td>${who(s)}</td><td class="num">${TT.fmtNum(s.weight)}</td></tr>`)}</tbody>`)}</table></div>`;
    if (viewNow() === 'list') return html`<ul class="tpl-list">${templates.map((t) => html`<li><div>${title(t)}<small>${size(t)}. ${[...new Set(t.steps.map((s) => name.get(s.role)).filter(Boolean))].join(', ')}</small></div><details data-open-key="tpl ${t.id}"><summary>Các việc</summary>${steps(t)}</details></li>`)}</ul>`;
    return html`<div class="tpls">${templates.map((t) => html`<article class="tpl"><header><h3>${title(t)}</h3><small>${size(t)}</small></header>${steps(t)}</article>`)}</div>`;
  }

  function page(data) {
    const { roles, templates } = team(data.batch);
    const name = TT.roleLabels(data.batch);
    const extra = TT.missingTemplates(data.batch);
    return html`
      <header class="page-head"><div><h1>Vai trò</h1><p>Bấm vào ô để gán vai trò. Một bạn có thể giữ nhiều vai trò.</p></div><button data-act="role-new">Thêm vai trò</button></header>
      <div class="sheet"><table class="matrix"><thead><tr><th scope="col">Sinh viên</th>${roles.map((r) => html`<th scope="col"><button class="link" data-act="role-edit" data-id="${r.id}">${r.name}</button><small>${TT.holders(data, r.id).length} bạn</small></th>`)}</tr></thead>
      <tbody>${data.students.map((s) => html`<tr><th scope="row">${fullName(s)}<small>${s.mssv}</small></th>${roles.map((r) => {
        const on = (s.roles || []).includes(r.id);
        return html`<td><button class="cell ${on ? 'role-on' : ''}" data-act="role-toggle" data-id="${s.id}" data-role="${r.id}" data-key="${s.id} ${r.id}" data-val="${on}" aria-pressed="${on ? 'true' : 'false'}" aria-label="${fullName(s)}, ${r.name}"><span>${on ? '✓' : ''}</span></button></td>`;
      })}</tr>`)}</tbody></table></div>
      <section class="block"><div class="page-head"><div><h2>Mẫu tách việc</h2><p>Mỗi mẫu là danh sách các bước và vai trò phụ trách.</p></div><div class="actions head">${templates.length ? viewSwitch() : ''}<button data-act="template-new">Thêm mẫu</button></div></div>
      ${extra.map((l) => html`<p class="actions"><button data-act="template-add" data-id="${l.template.id}">Thêm mẫu "${l.template.name}"</button><span class="muted">Có sẵn ${l.template.steps.length} việc, kèm vai trò: ${l.roles.map((r) => r.name).join(', ')}.</span></p>`)}
      ${templates.length ? templatesView(templates, name) : html`<p class="muted">Chưa có mẫu nào.</p>`}</section>`;
  }

  /* ---------- Hộp thoại tách việc ---------- */
  const personValue = (item) => (item.who === 'all' && item.mssvs.length ? 'all' : item.mssvs[0] || '');
  function people(data, role, value) {
    const inRole = TT.holders(data, role);
    const rest = data.students.filter((s) => s.status === 'active' && !inRole.includes(s));
    const opt = (s) => html`<option value="${s.mssv}" ${s.mssv === value ? html`selected` : ''}>${fullName(s)}</option>`;
    return html`${inRole.length ? '' : html`<option value="">Chưa ai giữ vai trò này</option>`}
      ${inRole.length > 1 ? html`<option value="all" ${value === 'all' ? html`selected` : ''}>Tất cả ${inRole.length} bạn</option>` : ''}${inRole.map(opt)}
      ${rest.length ? html`<optgroup label="Vai trò khác">${rest.map(opt)}</optgroup>` : ''}`;
  }
  const splitRow = (item, data) => html`<li class="step" data-phase="${item.phase || ''}">
    <label class="grow">Việc<input name="title" value="${item.title}"></label>
    <label>Vai trò<select name="role">${roleOptions(team(data.batch).roles, item.role)}</select></label>
    <label>Giao cho<select name="person">${people(data, item.role, personValue(item))}</select></label>
    <label>Hạn<input name="due" type="date" value="${item.due}"></label>
    <label class="narrow">Hệ số<input name="weight" type="number" min="0.5" step="0.5" value="${item.weight}"></label>
    <button type="button" class="link quiet" data-remove aria-label="Bỏ việc này">Bỏ</button>
    <label class="full">Yêu cầu<input name="desc" value="${item.desc}" placeholder="Không bắt buộc"></label>${TT.suggest.bar('step')}
    <div class="full-row">${TT.reportViews.editor(item.report || TT.settings.app.report)}</div></li>`;

  const splitForm = (data) => {
    const { templates } = team(data.batch);
    return html`
      <label>Công việc lớn<input name="job" autofocus placeholder="Ví dụ: Trang đăng ký câu lạc bộ"></label>
      <label>${TT.ai.ready ? 'Mô tả công việc cho AI đọc' : 'Mô tả chung, sẽ kèm vào từng việc'}<textarea name="jobDesc" rows="${TT.ai.ready ? 6 : 2}" placeholder="${TT.ai.ready ? 'Mục tiêu, chức năng cần có, công nghệ, sản phẩm phải nộp' : ''}"></textarea></label>${TT.suggest.bar('job')}
      <div class="grid3"><label>${TT.ai.ready ? 'Cách tách' : 'Mẫu tách việc'}<select name="template">${TT.ai.ready ? html`<option value="">AI đọc mô tả</option>` : ''}${templates.map((t) => html`<option value="${t.id}">${t.name}</option>`)}</select></label>
      <label>Bắt đầu<input name="start" type="date" value="${TT.today()}"></label><label>Hạn chung<input name="end" type="date" value="${data.batch.end && data.batch.end > TT.today() ? data.batch.end : TT.addDays(TT.today(), TT.settings.app.dueDays)}"></label></div>
      ${data.students.some((s) => (s.roles || []).length) ? '' : html`<p class="warn">Chưa bạn nào có vai trò. Vào mục Vai trò để gán, hoặc chọn người cho từng việc bên dưới.</p>`}
      ${TT.ai.ready ? html`<p class="actions" data-ai><button type="button" data-ai-split>AI tách việc</button><span class="muted" role="status"></span></p>` : ''}
      <h3>Các việc sẽ giao</h3><ol class="steps-edit" data-rows></ol>
      <button type="button" data-add>Thêm việc</button>`;
  };

  /** Gắn hành vi cho hộp thoại tách việc: đổi mẫu thì sinh lại, đổi ngày thì chia lại hạn. */
  function wireSplit(el, data) {
    const rows = el.querySelector('[data-rows]');
    const field = (n) => el.querySelector(`[name=${n}]`);
    const { templates } = team(data.batch);
    const put = (template) => {
      rows.innerHTML = TT.splitJob({ start: field('start').value, due: field('end').value, template }, data).map((i) => splitRow(i, data)).join('');
    };
    const fill = () => {
      const box = el.querySelector('[data-ai]');
      if (box) box.hidden = Boolean(field('template').value);
      put(templates.find((t) => t.id === field('template').value) || { steps: [] });
    };
    const askAi = async (button) => {
      const note = button.nextElementSibling;
      const desc = field('jobDesc').value.trim();
      note.className = 'muted';
      if (!TT.clean(field('job').value) || !desc) { note.textContent = 'Hãy nhập tên và mô tả công việc trước.'; return; }
      button.disabled = true;
      note.textContent = 'AI đang đọc mô tả, thường mất dưới một phút...';
      try {
        const steps = await TT.ai.split({ title: field('job').value, desc, start: field('start').value, due: field('end').value }, data);
        if (field('template').value) return; // đã chuyển sang mẫu có sẵn trong lúc chờ
        put({ steps });
        note.textContent = `AI đề xuất ${steps.length} việc. Hãy xem lại trước khi giao.`;
        button.textContent = 'Tách lại';
      } catch (e) { note.className = 'stamp'; note.textContent = e.message; } finally { button.disabled = false; }
    };
    TT.reportViews.wire(el);
    const redate = () => {
      const list = [...rows.children].filter((li) => li.dataset.phase);
      const last = Math.max(1, ...list.map((li) => Number(li.dataset.phase)));
      list.forEach((li) => { li.querySelector('[name=due]').value = TT.phaseDue(field('start').value, field('end').value, Number(li.dataset.phase), last); });
    };
    el.addEventListener('change', (e) => {
      if (e.target.name === 'template') fill();
      if (e.target.name === 'start' || e.target.name === 'end') redate();
      if (e.target.name === 'role') {
        const [item] = TT.splitJob({ template: { steps: [{ role: e.target.value, who: 'one', weight: 1 }] } }, data);
        e.target.closest('li').querySelector('[name=person]').innerHTML = TT.render(people(data, e.target.value, personValue(item)));
      }
    });
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-ai-split]')) askAi(e.target.closest('[data-ai-split]'));
      if (e.target.closest('[data-remove]')) TT.motion.reflow(rows, () => e.target.closest('li').remove());
      if (e.target.closest('[data-add]')) TT.motion.reflow(rows, () => rows.insertAdjacentHTML('beforeend', String(splitRow({ title: '', role: '', due: field('end').value, weight: 1, desc: '', mssvs: [] }, data))));
    });
    fill();
  }
  function readSplit(form, data) {
    const get = (li, n) => li.querySelector(`[name=${n}]`).value;
    const title = TT.clean(form.querySelector('[name=job]').value);
    if (!title) TT.check.fail('Hãy đặt tên cho công việc lớn.');
    // Mô tả cho AI đã nằm trong yêu cầu từng việc, chỉ mẫu có sẵn mới cần kèm mô tả chung
    const common = form.querySelector('[name=template]').value ? form.querySelector('[name=jobDesc]').value.trim() : '';
    const rows = [...form.querySelectorAll('[data-rows] > li')];
    if (!rows.length) TT.check.fail('Cần ít nhất một việc để giao.');
    const jobId = TT.uid();
    return rows.map((li) => {
      const name = TT.clean(get(li, 'title'));
      if (!name) TT.check.fail('Có việc chưa đặt tên.');
      const role = get(li, 'role');
      const who = get(li, 'person');
      const mssvs = who === 'all' ? TT.holders(data, role).map((s) => s.mssv) : [who].filter(Boolean);
      if (!mssvs.length) TT.check.fail(`Chưa chọn người cho việc "${name}".`);
      return [{ batchId: data.batch.id, title: name, desc: [get(li, 'desc').trim(), common].filter(Boolean).join('\n\n'), due: get(li, 'due'), weight: get(li, 'weight'), forAll: false, report: TT.reportViews.read(li), jobId, jobTitle: title, role }, mssvs];
    });
  }

  /* ---------- Hộp thoại sửa mẫu ---------- */
  const stepRow = (s, roles) => html`<li class="step">
    <label class="grow">Việc<input name="title" value="${s.title}"></label>
    <label>Vai trò<select name="role">${roleOptions(roles, s.role)}</select></label>
    <label>Giao<select name="who"><option value="one">Một người ít việc nhất</option><option value="all" ${s.who === 'all' ? html`selected` : ''}>Tất cả trong vai trò</option></select></label>
    <label class="narrow">Giai đoạn<input name="phase" type="number" min="1" step="1" value="${s.phase}"></label>
    <label class="narrow">Hệ số<input name="weight" type="number" min="0.5" step="0.5" value="${s.weight}"></label>
    <button type="button" class="link quiet" data-remove aria-label="Bỏ bước này">Bỏ</button>
    <label class="full">Yêu cầu<input name="desc" value="${s.desc}" placeholder="Không bắt buộc"></label>${TT.suggest.bar('step')}
    <div class="full-row">${TT.reportViews.editor(s.report || TT.settings.app.report)}</div></li>`;
  const templateForm = (t, roles) => html`<label>Tên mẫu<input name="name" value="${t.name}" autofocus></label>
    <p class="muted">Các bước cùng giai đoạn làm song song và chung hạn nộp.</p>
    <ol class="steps-edit" data-rows>${t.steps.map((s) => stepRow(s, roles))}</ol><button type="button" data-add>Thêm bước</button>`;
  function wireTemplate(el, roles) {
    const rows = el.querySelector('[data-rows]');
    TT.reportViews.wire(el);
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-remove]')) TT.motion.reflow(rows, () => e.target.closest('li').remove());
      if (e.target.closest('[data-add]')) {
        const phases = [...rows.querySelectorAll('[name=phase]')].map((i) => Number(i.value) || 1);
        TT.motion.reflow(rows, () => rows.insertAdjacentHTML('beforeend', String(stepRow({ title: '', role: '', phase: phases.length ? Math.max(...phases) : 1, weight: 1, who: 'one', desc: '' }, roles))));
      }
    });
  }
  const readTemplate = (form, id) => ({
    id, name: form.querySelector('[name=name]').value,
    steps: [...form.querySelectorAll('[data-rows] > li')].map((li) => ({
      ...Object.fromEntries(['title', 'role', 'who', 'phase', 'weight', 'desc'].map((n) => [n, li.querySelector(`[name=${n}]`).value])),
      report: TT.reportViews.read(li),
    })),
  });

  TT.teamViews = { page, setView, splitForm, wireSplit, readSplit, templateForm, wireTemplate, readTemplate };
})(window.TT);
