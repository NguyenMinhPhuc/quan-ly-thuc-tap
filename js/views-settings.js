/* Trang Cài đặt của Admin: một biểu mẫu cho mọi thông số trong js/settings.js. */
(function (TT) {
  'use strict';
  const { html, fmtNum } = TT;

  const num = (name, label, value, unit, extra = '') => html`<label class="set-num">${label}<span><input name="${name}" inputmode="decimal" autocomplete="off" value="${fmtNum(value, 2)}">${unit}</span>${extra}</label>`;
  const check = (name, label, on, hint) => html`<label class="check"><input type="checkbox" name="${name}" ${on ? html`checked` : ''}> <span>${label}${hint ? html`<small>${hint}</small>` : ''}</span></label>`;
  const section = (title, intro, body) => html`<section class="set"><div><h2>${title}</h2><p class="muted">${intro}</p></div><div>${body}</div></section>`;

  /** Thước điểm 0 đến 10, mỗi đoạn là một loại. Trả về rỗng khi các mốc chưa hợp lệ. */
  function ruler(grades) {
    const cuts = [10, ...grades, 0];
    if (cuts.some((c, i) => !Number.isFinite(c) || (i && c > cuts[i - 1]))) return html`<p class="muted">Điểm phải giảm dần từ Xuất sắc đến Trung bình.</p>`;
    return html`<ol class="ruler" aria-hidden="true">${TT.GRADES.map((label, i) => html`<li style="flex-grow:${(cuts[i] - cuts[i + 1]).toFixed(3)}"><span>${label}</span><b>${fmtNum(cuts[i + 1], 2)}</b></li>`).reverse()}</ol>`;
  }
  const toNumber = (v) => (String(v).trim() === '' ? NaN : Number(String(v).replace(',', '.')));

  function page(state, store) {
    const { app, ai, off } = TT.settings;
    const at = app.limits;
    return html`
      <header class="page-head"><div><h1>Cài đặt</h1><p>Áp dụng cho mọi đợt và mọi máy đăng nhập vào công cụ.</p></div></header>
      ${off ? html`<p class="warn">Chưa lưu được cài đặt: quy tắc Firestore mới chưa được triển khai. Công cụ đang chạy bằng thông số mặc định.</p>` : ''}
      <form data-form="settings" class="settings">
        ${section('Chung', 'Tên và màu hiện trên mọi trang, kể cả màn hình đăng nhập.', html`<label>Tên công cụ<input name="name" value="${app.name}" maxlength="40"></label>
          <fieldset class="colors"><legend>Màu chủ đạo</legend>${Object.entries(TT.COLORS).map(([hex, label]) => html`<label><input type="radio" name="color" value="${hex}" ${hex === app.color ? html`checked` : ''}><i style="background:${hex}"></i>${label}</label>`)}
            <label><input type="radio" name="color" value="other" ${app.color in TT.COLORS ? '' : html`checked`}><input type="color" name="otherColor" value="${app.color}" aria-label="Chọn màu khác">Màu khác</label></fieldset>
          <p class="muted" role="status" data-color-note>Bấm để xem thử. Lưu cài đặt thì mọi người mới thấy.</p>`)}
        ${section('Xếp loại', 'Điểm thấp nhất để đạt mỗi loại. Đổi ở đây thì kết quả của các đợt cũ cũng xếp loại lại.', html`
          <div class="set-row">${app.grades.map((g, i) => num('grade', TT.GRADES[i], g, 'trở lên'))}</div><div data-ruler>${ruler(app.grades)}</div>`)}
        ${section('Hạn nộp', 'Số ngày chỉ là gợi ý khi giao việc, bạn vẫn sửa được từng hạn.', html`
          <div class="set-row">${num('dueDays', 'Hạn khi giao việc', app.dueDays, 'ngày')}${num('redueDays', 'Hạn sửa bài khi trả lại', app.redueDays, 'ngày')}</div>
          ${check('allowLate', 'Cho nộp trễ', app.allowLate, 'Bỏ chọn thì qua hết ngày hạn là khóa nộp. Muốn mở lại cho một bạn, chấm "Cần sửa" kèm hạn nộp lại.')}
          ${check('missedZero', 'Quá hạn mà chưa nộp thì tính 0 điểm', app.missedZero, 'Áp dụng khi tổng hợp điểm cả kỳ. Nộp trễ rồi được chấm thì lấy điểm chấm. Bỏ chọn thì việc chưa nộp không ảnh hưởng tới điểm.')}`)}
        ${section('Mẫu báo cáo mặc định', 'Điền sẵn khi giao việc mới. Việc đã giao giữ nguyên mẫu của nó.', TT.reportViews.editor(app.report, true))}
        ${section('Cảnh báo', html`Khi nào một bạn hiện ở trang <a href="#/canh-bao">Cảnh báo</a>.`, html`
          <h3>Cần liên hệ ngay</h3><div class="set-row">
            ${num('overdueTasksNow', 'Số việc quá hạn từ', at.overdueTasksNow, 'việc')}${num('overdueNow', 'Một việc quá hạn trên', at.overdueNow, 'ngày')}
            ${num('quietNow', 'Không cập nhật trên', at.quietNow, 'ngày')}${num('weeksNow', 'Thiếu nhật ký tuần từ', at.weeksNow, 'tuần')}
            ${num('absentNow', 'Vắng không phép từ', at.absentNow, 'buổi')}${num('lowScore', 'Điểm trung bình dưới', at.lowScore, 'điểm')}</div>
          <h3>Nên nhắc</h3><div class="set-row">${num('quietSoon', 'Không cập nhật trên', at.quietSoon, 'ngày')}${num('dueSoon', 'Chưa bắt đầu khi còn', at.dueSoon, 'ngày')}</div>`)}
        ${section('AI', 'Điểm AI luôn là đề xuất, bạn duyệt mới thành điểm.', html`
          <label>Mẫu AI<select name="model">${Object.entries(TT.MODELS).map(([id, label]) => html`<option value="${id}" ${id === ai.model ? html`selected` : ''}>${label}</option>`)}</select></label>
          ${TT.ai.ready ? html`<p class="actions set-test"><button type="button" data-act="ai-test">Kiểm tra AI</button><button type="button" data-act="ai-key">Đổi khóa</button><span class="muted" role="status" data-ai-result>Đang dùng khóa có đuôi ${TT.settings.key.slice(-4)}. Gọi thử không gửi dữ liệu sinh viên.</span></p>`
            : html`<p class="actions set-test"><button type="button" data-act="ai-key" ${off ? html`disabled` : ''}>Nhập khóa AI</button><span class="muted">AI đang tắt vì chưa có khóa. Khóa của Groq miễn phí, không cần thẻ.</span></p>`}
          ${check('auto', 'Tự chấm bài mới nộp khi bạn mở trang', ai.auto, 'Bỏ chọn thì AI chỉ chấm khi bạn bấm nút ở trang Theo dõi.')}
          <div class="set-row">${num('pass', 'Duyệt nhanh từ', ai.pass, 'điểm')}</div>
          <label>Yêu cầu thêm khi tách việc<textarea name="splitNote" rows="3" maxlength="2000" placeholder="Ví dụ: mỗi việc không quá 5 ngày, luôn có một việc viết tài liệu">${ai.splitNote}</textarea></label>${TT.suggest.bar('splitNote')}
          <label>Yêu cầu thêm khi chấm bài<textarea name="gradeNote" rows="3" maxlength="2000" placeholder="Ví dụ: không có số liệu minh chứng thì mục Kết quả tối đa nửa số điểm">${ai.gradeNote}</textarea><small>Sinh viên không thấy phần này.</small></label>${TT.suggest.bar('gradeNote')}`)}
        <div class="set-save"><p class="form-error" role="alert"></p><button class="primary" ${off ? html`hidden` : ''}>Lưu cài đặt</button><button type="button" class="link quiet" data-act="settings-reset" ${off ? html`hidden` : ''}>Khôi phục mặc định</button></div>
      </form>
      <section class="set"><div><h2>Hệ thống</h2><p class="muted">Chỉ để xem.</p></div>
        <dl class="info"><div><dt>Dữ liệu nằm ở</dt><dd>${store.kind === 'local' ? 'Trình duyệt này' : `Firebase, ${window.TT_FIREBASE.projectId}`}</dd></div><div><dt>Số đợt</dt><dd>${state.batches.length}</dd></div><div><dt>Tài khoản Admin</dt><dd>${state.user.username}</dd></div></dl></section>`;
  }

  const pickedColor = (f) => (f.get('color') === 'other' ? f.get('otherColor') : f.get('color'));
  /** Đổi màu cả trang để xem thử; màu quá nhạt thì chỉ báo, không đổi. */
  function tryColor(form) {
    const note = form.querySelector('[data-color-note]');
    try {
      TT.paint(TT.check.color(pickedColor(new FormData(form))));
      note.className = 'muted';
      note.textContent = 'Đang xem thử. Bấm "Lưu cài đặt" để áp dụng cho mọi người.';
    } catch (e) { note.className = 'stamp'; note.textContent = e.message; }
  }

  /** Nối thước điểm và phần soạn mẫu báo cáo sau mỗi lần vẽ. */
  function wire(root) {
    const form = root.querySelector('.settings');
    if (!form) return;
    TT.reportViews.wire(form);
    form.addEventListener('input', (e) => {
      if (e.target.name === 'otherColor') form.querySelector('[name=color][value=other]').checked = true;
      if (e.target.name === 'color' || e.target.name === 'otherColor') tryColor(form);
      if (e.target.name === 'grade') form.querySelector('[data-ruler]').innerHTML = TT.render(ruler([...form.querySelectorAll('[name=grade]')].map((i) => toNumber(i.value))));
    });
  }

  const read = (f, form) => ({
    app: {
      name: f.get('name'), color: pickedColor(f), grades: f.getAll('grade'), dueDays: f.get('dueDays'), redueDays: f.get('redueDays'), allowLate: f.has('allowLate'), missedZero: f.has('missedZero'),
      report: TT.reportViews.read(form), limits: Object.fromEntries(Object.keys(TT.DEFAULTS.app.limits).map((k) => [k, f.get(k)])),
    },
    ai: { model: f.get('model'), auto: f.has('auto'), pass: f.get('pass'), splitNote: f.get('splitNote'), gradeNote: f.get('gradeNote') },
  });

  const keyForm = () => html`
    <ol class="steps"><li>Mở ${TT.ui.link('https://console.groq.com/keys')} và đăng ký bằng email hoặc tài khoản Google.</li>
      <li>Bấm <strong>Create API Key</strong>, đặt tên bất kỳ, rồi bấm <strong>Submit</strong>.</li><li>Chép dòng bắt đầu bằng <code>gsk_</code> và dán vào đây.</li></ol>
    <label>Khóa AI<input name="key" type="password" autocomplete="off" spellcheck="false" autofocus></label>
    <p class="muted">Chỉ tài khoản Admin đọc được khóa. Đừng gửi khóa cho ai hay dán vào chỗ khác.</p>
    ${TT.settings.key ? html`<label class="check"><input type="checkbox" name="remove"> <span>Xóa khóa đang dùng và tắt AI</span></label>` : ''}`;

  TT.settingsViews = { page, wire, read, keyForm };
})(window.TT);
