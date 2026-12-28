/* Biểu đồ thanh ngang bằng HTML/CSS thuần: luôn có nhãn và số, rê chuột để xem chi tiết. */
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
        <span class="bar-track stack">${ORDER.filter((k) => r.count[k]).map((k) => html`<i class="fill-${k}" style="width:${(r.count[k] / top) * 100}%" title="${r.label}: ${r.count[k]} việc ${STATUS[k].label.toLowerCase()}"></i>`)}</span>
        <span class="bar-value">${r.count.done}/${r.total}</span>
      </li>`)}</ul>`;
  }

  TT.charts = { bars, stacked };
})(window.TT);
