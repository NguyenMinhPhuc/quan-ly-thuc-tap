/* Chuyển động khi trang được vẽ lại: nhãn mục đang mở trượt đi, dòng đổi chỗ, ô đổi trạng thái, số đếm.
   Theo quy tắc của Animate UI (animate-ui.com): mỗi vai trò dùng một thông số trong css/style.css,
   chỉ động khi có thứ thật sự thay đổi, và tôn trọng thiết lập giảm chuyển động của máy.

   Trang vẽ lại bằng innerHTML nên phần tử cũ mất hẳn. capture() ghi lại vị trí và giá trị trước khi vẽ,
   play() so với bản mới:
   - [data-flip="mã"]  dòng hoặc thẻ có thể đổi chỗ, thêm mới
   - [data-val="giá trị"] cùng [data-key="mã"]  ô nảy nhẹ khi giá trị đổi
   - [data-count]  số đếm tới giá trị mới */
(function (TT) {
  'use strict';
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const OUT = 'cubic-bezier(.23, 1, .32, 1)';

  function run(el, frames, options) {
    try { return el.animate(frames, options); } catch { return el.animate(frames, { ...options, easing: 'ease-out' }); } // trình duyệt cũ chưa hiểu linear()
  }
  const spring = (name) => ({ duration: parseFloat(css(`--spring-${name}-ms`)) || 300, easing: css(`--spring-${name}`) || 'ease-out' });
  const move = (el, frames, name) => { if (!calm.matches) run(el, frames, spring(name)); };
  const all = (root, sel) => [...root.querySelectorAll(sel)];

  /* ---------- Nhãn trang đang mở ---------- */
  /** Vị trí nhãn cùng nhóm menu chứa nó; nhóm đang thu thì coi như không có. */
  function markRect(root) {
    const mark = root.querySelector('nav [aria-current] i');
    const group = mark?.closest('details');
    if (!mark || !mark.offsetWidth || (group && !group.open)) return null;
    const { left, top, width, height } = mark.getBoundingClientRect();
    return { left, top, width, height, group: group?.dataset.group };
  }
  function slideMark(root, from) {
    const link = root.querySelector('nav [aria-current]');
    const to = markRect(root);
    // Khác nhóm thì cả hai nhóm đang mở và thu, vị trí cũ không còn đúng nên không trượt
    if (!from || !to || from.group !== to.group || (from.left === to.left && from.top === to.top)) return;
    // Kích thước đổi thật thay vì scale để góc bo không bị méo
    move(link.querySelector('i'), [
      { translate: `${from.left - to.left}px ${from.top - to.top}px`, width: `${from.width}px`, height: `${from.height}px` },
      { translate: '0 0', width: `${to.width}px`, height: `${to.height}px` },
    ], 'selection');
    run(link, [{ color: getComputedStyle(document.documentElement).getPropertyValue('--on-violet').trim() }, {}], { duration: 200, easing: 'ease' });
  }
  /** Chuyển nhãn ngay khi bấm, không đợi tải dữ liệu xong. */
  function select(root, route) {
    const link = root.querySelector(`nav a[href="#/${route}"]`);
    const old = root.querySelector('nav [aria-current]');
    if (!link || !old || link === old) return;
    const was = markRect(root);
    link.append(old.querySelector('i'));
    old.removeAttribute('aria-current');
    link.setAttribute('aria-current', 'page');
    slideMark(root, was);
    showCurrent(root, true);
  }
  function showCurrent(root, smooth) {
    const nav = root.querySelector('nav');
    const link = nav?.querySelector('[aria-current]');
    if (link?.offsetParent && !link.closest('details:not([open])')) nav.scrollTo({ left: link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2, top: link.offsetTop - nav.offsetTop - (nav.clientHeight - link.offsetHeight) / 2, behavior: smooth && !calm.matches ? 'smooth' : 'instant' });
  }

  /* ---------- Số đếm và biểu đồ ---------- */
  function count(el, from) {
    const to = Number(el.dataset.count);
    if (calm.matches || !Number.isFinite(to) || from === to) return;
    const digits = Number(el.dataset.digits) || 0;
    const text = el.textContent;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, Math.max(0, (now - t0) / 700));
      if (!el.isConnected) return;
      if (p === 1) { el.textContent = text; return; }
      const v = from + (to - from) * (1 - (1 - p) ** 4);
      el.textContent = v.toLocaleString('vi-VN', { minimumFractionDigits: digits, maximumFractionDigits: digits }) + (el.dataset.unit || '');
      requestAnimationFrame(tick);
    };
    tick(t0);
  }
  const growBars = (root) => {
    if (calm.matches) return;
    all(root, '.bar-track').forEach((el) => run(el, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], { duration: 700, easing: OUT }));
    all(root, '.col-plot').forEach((el, i) => run(el, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0)' }], { duration: 700, delay: Math.min(i, 12) * 30, fill: 'backwards', easing: OUT }));
  };

  /* ---------- Trước và sau khi vẽ lại ---------- */
  function capture(root, view) {
    const nav = root.querySelector('nav');
    return {
      view: capture.view,
      same: capture.view === view,
      next: view,
      mark: markRect(root),
      sheet: root.querySelector('.sheet')?.scrollLeft,
      sheetTop: root.querySelector('.sheet')?.scrollTop,
      nav: nav && [nav.scrollLeft, nav.scrollTop],
      open: new Set(all(root, 'details[data-open-key][open]').map((el) => el.dataset.openKey)),
      flips: new Map(all(root, '[data-flip]').map((el) => [el.dataset.flip, el.getBoundingClientRect().top])),
      values: new Map(all(root, '[data-key]').map((el) => [el.dataset.key, el.dataset.val])),
      counts: all(root, '[data-count]').map((el) => Number(el.dataset.count)),
    };
  }
  function play(root, was) {
    capture.view = was.next;
    const nav = root.querySelector('nav');
    if (nav && was.nav) [nav.scrollLeft, nav.scrollTop] = was.nav;
    showCurrent(root, false);
    slideMark(root, was.mark);
    if (!was.same) {
      // Sang trang khác: nội dung mới hiện dần, trang trước đã nhường chỗ
      const main = root.querySelector('main');
      if (main && was.view) run(main, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: css('--ease-enter') || 'ease' });
      all(root, '[data-count]').forEach((el) => count(el, 0));
      growBars(root);
      return;
    }
    const sheet = root.querySelector('.sheet');
    if (sheet && was.sheet !== undefined) { sheet.scrollLeft = was.sheet; sheet.scrollTop = was.sheetTop; }
    all(root, 'details[data-open-key]').forEach((el) => { if (was.open.has(el.dataset.openKey)) el.open = true; });
    all(root, '[data-key]').forEach((el) => { if (was.values.has(el.dataset.key) && was.values.get(el.dataset.key) !== el.dataset.val) pop(el); });
    all(root, '[data-count]').forEach((el, i) => count(el, was.counts[i] ?? 0));
    settle(all(root, '[data-flip]'), (el) => was.flips.get(el.dataset.flip));
  }

  function settle(list, oldTop) {
    // Đọc hết vị trí rồi mới chạy, để không buộc trình duyệt dàn trang lại nhiều lần
    list.map((el) => [el, oldTop(el), el.getBoundingClientRect().top]).forEach(([el, from, to]) => {
      if (from === undefined) enter(el);
      else if (Math.abs(from - to) > 1) move(el, [{ transform: `translateY(${from - to}px)` }, { transform: 'none' }], 'reflow');
    });
  }
  const enter = (el) => run(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: OUT });

  /** Ô vừa đổi trạng thái: nền hiện dần, ký hiệu nảy vào. */
  function pop(el) {
    run(el, [{ backgroundColor: 'transparent' }, {}], { duration: 300, easing: 'cubic-bezier(.4, 0, .2, 1)' });
    const mark = el.firstElementChild;
    if (mark) move(mark, [{ transform: 'scale(.5)' }, { transform: 'scale(1)' }], 'check-pop');
  }

  /** Thêm hoặc bớt dòng trong một danh sách đang mở (hộp thoại): các dòng còn lại dồn chỗ. */
  function reflow(list, change) {
    const tops = new Map([...list.children].map((el) => [el, el.getBoundingClientRect().top]));
    change();
    settle([...list.children], (el) => tops.get(el));
  }

  TT.motion = { capture, play, select, pop, reflow };
})(window.TT);
