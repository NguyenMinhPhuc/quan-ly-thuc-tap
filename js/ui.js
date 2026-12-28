/* Các mảnh giao diện dùng chung cho Admin và sinh viên. */
(function (TT) {
  'use strict';
  const { html, STATUS, fmtDate, fmtShort } = TT;

  const chip = (status) => html`<span class="chip st-${status}"><b aria-hidden="true">${STATUS[status].icon}</b>${STATUS[status].label}</span>`;
  const options = (map, value) => Object.entries(map).map(([k, v]) => html`<option value="${k}" ${k === value ? TT.html`selected` : ''}>${v.label || v}</option>`);
  const empty = (title, text, action) => html`<div class="empty"><h2>${title}</h2><p>${text}</p>${action}</div>`;
  const link = (url) => {
    const u = TT.safeUrl(url);
    return u ? html`<a href="${u}" target="_blank" rel="noopener noreferrer">${u.replace(/^https?:\/\//, '')}</a>` : '';
  };
  const due = (task, a) => {
    if (!task.due) return html`<span class="muted">Không hạn</span>`;
    const over = a && TT.isOverdue(a, task);
    const late = a && TT.isLateSubmit(a, task);
    return html`<span class="${over ? 'stamp' : ''}">${fmtDate(task.due)}${over ? ' quá hạn' : ''}</span>${late ? html` <span class="muted">(nộp trễ ${fmtShort(TT.today(new Date(a.submittedAt)))})</span>` : ''}`;
  };

  function toast(text, bad) {
    const box = document.getElementById('toast');
    box.textContent = text;
    box.className = bad ? 'show bad' : 'show';
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { box.className = ''; }, bad ? 6000 : 3000);
  }

  /** Mở hộp thoại có form. onSubmit nhận dữ liệu form; ném lỗi thì hộp thoại giữ nguyên và hiện lỗi. */
  function dialog({ title, body, submit, danger, wide, onSubmit, onOpen }) {
    const el = document.createElement('dialog');
    if (wide) el.className = 'wide';
    el.innerHTML = html`<form novalidate>
      <header><h2>${title}</h2><button type="button" class="icon" data-close aria-label="Đóng">✕</button></header>
      <div class="dialog-body">${body}</div>
      <p class="form-error" role="alert"></p>
      <footer><button type="button" data-close>${submit ? 'Hủy' : 'Đóng'}</button>
      ${submit ? html`<button class="primary ${danger ? 'danger' : ''}">${submit}</button>` : ''}</footer></form>`;
    document.body.append(el);
    const form = el.querySelector('form');
    el.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) el.close(); });
    el.addEventListener('close', () => el.remove());
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!onSubmit) return el.close();
      const btn = form.querySelector('footer .primary');
      form.querySelector('.form-error').textContent = '';
      btn.disabled = true;
      try {
        await onSubmit(new FormData(form), form);
        el.close();
      } catch (err) {
        form.querySelector('.form-error').textContent = err.message;
      } finally { btn.disabled = false; }
    });
    el.showModal();
    if (onOpen) onOpen(el);
    return el;
  }

  TT.ui = { chip, options, empty, link, due, toast, dialog };
})(window.TT);
