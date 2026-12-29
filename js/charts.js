/* Biểu đồ bằng HTML/CSS thuần: luôn có nhãn và số, rê chuột để xem chi tiết. */
(function (TT) {
  'use strict';
  const { html, fmtNum, STATUS } = TT;

  /** Thanh đơn sắc: rows = [{ label, value, note? }] */
  function bars(rows, { unit = '', max, digits = 0 } = {}) {
    const top = max || Math.max(1, ...rows.map((r) => r.value));
    return html`<ul class="bars">${rows.map((r) => html`
      <li title="${r.label}: ${fmtNum(r.value, digits)}${unit}">
        <span class="bar-label">${r.label}</span>
        <span class="bar-track"><i style="width:${(r.value / top) * 100}%"></i></span>
        <span class="bar-value">${r.note || fmtNum(r.value, digits) + unit}</span>
      </li>`)}</ul>`;
  }

  const ORDER = ['done', 'submitted', 'doing', 'revise', 'todo'];
  const legend = () => html`<ul class="legend">${ORDER.map((k) => html`<li><i class="fill-${k}"></i>${STATUS[k].icon} ${STATUS[k].label}</li>`)}</ul>`;

  /** Thanh chồng theo trạng thái: rows = [{ label, count, total }] */
  function stacked(rows) {
    const top = Math.max(1, ...rows.map((r) => r.total));
    return html`${legend()}<ul class="bars">${rows.map((r) => html`
      <li>
        <span class="bar-label">${r.label}</span>
        <span class="bar-track">${ORDER.filter((k) => r.count[k]).map((k) => html`<i class="fill-${k}" style="width:${(r.count[k] / top) * 100}%" title="${r.label}: ${r.count[k]} việc ${STATUS[k].label.toLowerCase()}"></i>`)}</span>
        <span class="bar-value">${r.count.done}/${r.total}</span>
      </li>`)}</ul>`;
  }

  /** Cột đứng: rows = [{ label, value, title, now? }]. Nhiều cột thì chỉ ghi số ở cột cao nhất và cột cuối, còn lại xem khi rê chuột. */
  function columns(rows, { unit = '', digits = 0 } = {}) {
    const top = Math.max(1, ...rows.map((r) => r.value));
    const peak = rows.findIndex((r) => r.value === top);
    const text = (r) => `${r.title}: ${fmtNum(r.value, digits) || 0}${unit}`;
    return html`<ol class="columns ${rows.length > 14 ? 'many' : rows.length > 6 ? 'mid' : ''}">${rows.map((r, i) => html`<li class="${r.now ? 'now' : ''}" title="${text(r)}">
      <span class="col-plot" aria-hidden="true">${r.value && (rows.length <= 10 || i === peak || i === rows.length - 1) ? html`<b>${fmtNum(r.value, digits)}</b>` : ''}<i style="height:${(r.value / top) * 100}%"></i></span>
      <span class="col-label" aria-hidden="true">${r.label}</span><span class="sr">${text(r)}</span></li>`)}</ol>`;
  }

  /** Một thanh lớn chia theo trạng thái, kèm chú thích có số. */
  const split = (count, total) => html`<div class="split-bar" aria-hidden="true">${ORDER.filter((k) => count[k]).map((k) => html`<i class="fill-${k}" style="flex-grow:${count[k]}" title="${STATUS[k].label}: ${count[k]}/${total}"></i>`)}</div>
    <ul class="legend">${ORDER.map((k) => html`<li><i class="fill-${k}"></i>${STATUS[k].label} <b>${count[k]}</b></li>`)}</ul>`;

  TT.charts = { bars, stacked, columns, split };
})(window.TT);
