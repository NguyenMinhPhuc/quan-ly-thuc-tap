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
    const day = TT.dueOf(a, task);
    if (!day) return html`<span class="muted">Không hạn</span>`;
    const over = a && TT.isOverdue(a, task);
    const left = a && !over && a.status !== 'submitted' && a.status !== 'done' ? TT.daysBetween(TT.today(), day) : null;
    const late = a && TT.isLateSubmit(a, task);
    return html`<span class="${over ? 'stamp' : ''}">${fmtDate(day)}${a?.redue ? ' (hạn nộp lại)' : ''}${over ? ' quá hạn' : ''}</span>${left === null ? '' : html`<span class="${left <= 2 ? 'soon' : 'muted'}">, ${left ? `còn ${left} ngày` : 'hạn là hôm nay'}</span>`}${late ? html` <span class="muted">(nộp trễ ${fmtShort(TT.today(new Date(a.submittedAt)))})</span>` : ''}`;
  };

  /** Khung Điểm và Lời phê như trên tờ bài kiểm tra. */
  const marks = (score, note, { digits = 1, cls = '', extra = '' } = {}) => html`<dl class="marks ${cls}">
    <div><dt>Điểm</dt><dd class="score">${TT.hasScore(score) ? TT.fmtNum(score, digits) : html`<span class="none">Chưa có</span>`}</dd>${extra ? html`<dd>${extra}</dd>` : ''}</div>
    <div><dt>Lời phê</dt><dd class="pre">${note || html`<span class="none">Chưa có</span>`}</dd></div></dl>`;

  const TICK = '<path pathLength="1" d="M4 10.5l4 4 8-9"/>';
  const CROSS = '<path pathLength="1" d="M10 4v7.5M10 15.2v.3"/>';
  function toast(text, bad) {
    const box = document.getElementById('toast');
    box.className = '';
    box.innerHTML = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${bad ? CROSS : TICK}</svg><span></span>`;
    box.lastChild.textContent = text;
    void box.offsetWidth; // thông báo mới nối tiếp thông báo cũ vẫn chạy lại hiệu ứng
    box.className = bad ? 'show bad' : 'show';
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { box.className = ''; }, bad ? 6000 : 3000);
  }

  /** Mở hộp thoại có form. onSubmit nhận dữ liệu form; ném lỗi thì hộp thoại giữ nguyên và hiện lỗi. */
  function dialog({ title, body, submit, danger, wide, onSubmit, onOpen }) {
    const from = document.activeElement?.dataset;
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
    el.addEventListener('close', () => {
      // Trang có thể đã vẽ lại: trả con trỏ bàn phím về đúng nút đã mở hộp thoại
      const at = document.activeElement;
      if (from?.act && (!at || at === document.body || el.contains(at))) {
        document.querySelector(`#app [data-act="${from.act}"]${from.id ? `[data-id="${CSS.escape(from.id)}"]` : ''}`)?.focus({ preventScroll: true });
      }
      Promise.allSettled(el.getAnimations({ subtree: false }).map((a) => a.finished)).then(() => el.remove());
    });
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

  TT.ui = { chip, marks, options, empty, link, due, toast, dialog };
})(window.TT);
