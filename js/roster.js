/* Nhận diện danh sách sinh viên trong một bảng tính bất kỳ:
   tự tìm hàng tiêu đề và khớp cột theo tên, không phụ thuộc thứ tự cột. */
(function (TT) {
  'use strict';
  const { plain, clean } = TT;

  const FIELDS = [
    ['mssv', /mssv|ma so sinh vien|ma (so )?sv|ma sinh vien/],
    ['lastName', /ten dem|ho dem|ho lot|chu lot|^ho$/],
    ['fullName', /^ho (va |& )?ten/],
    ['firstName', /^ten( cua)?( sinh vien| sv)?$/],
    ['batch', /dot thuc tap|^dot$/],
    ['unitType', /loai (don vi|hinh)/],
    ['contact', /lien he/],
    ['company', /cty|cong ty|don vi|doanh nghiep|noi thuc tap/],
    ['role', /^vai tro|^vi tri/],
    ['email', /e-?mail/],
    ['phone', /dien thoai|sdt|zalo|phone|di dong/],
    ['class', /^lop/],
    ['cohort', /^khoa( hoc)?$/],
  ];
  const SKIP = /^(stt|tt|no\.?|timestamp|dau thoi gian)$/;

  function mapHeader(row) {
    const cols = {};
    const extra = {};
    row.forEach((cell, i) => {
      const h = plain(cell);
      if (!h || SKIP.test(h)) return;
      const hit = FIELDS.find(([key, re]) => !(key in cols) && re.test(h));
      if (hit) cols[hit[0]] = i;
      else extra[clean(cell)] = i;
    });
    return { cols, extra };
  }

  const fixPhone = (s) => {
    const d = clean(s).replace(/[.\s-]/g, '');
    return /^[1-9]\d{8}$/.test(d) ? '0' + d : d; // Excel hay làm mất số 0 đầu
  };

  /** "Tháng 01.2027", "01/2027", "tháng 1-2027" → "2027-01-01" */
  function guessStart(name) {
    const m = /(\d{1,2})\s*[./\- ]\s*(20\d\d)/.exec(name || '');
    return m && +m[1] >= 1 && +m[1] <= 12 ? `${m[2]}-${m[1].padStart(2, '0')}-01` : '';
  }

  function parseRoster(sheets) {
    let found = null;
    for (const sheet of sheets) {
      for (let r = 0; r < Math.min(sheet.rows.length, 40) && !found; r++) {
        const { cols, extra } = mapHeader(sheet.rows[r]);
        if ('mssv' in cols && ('fullName' in cols || 'firstName' in cols)) found = { sheet, r, cols, extra };
      }
      if (found) break;
    }
    if (!found) {
      throw new Error('Không tìm thấy hàng tiêu đề. File cần có cột "Mã số sinh viên (MSSV)" và cột họ tên.');
    }
    const { sheet, r, cols, extra } = found;
    const warnings = [];
    const students = new Map();
    const batchCount = new Map();

    sheet.rows.slice(r + 1).forEach((row, i) => {
      const line = r + 2 + i;
      const get = (k) => (k in cols ? clean(row[cols[k]]) : '');
      let lastName = get('lastName');
      let firstName = get('firstName');
      if (!firstName && get('fullName')) {
        const parts = get('fullName').split(' ');
        firstName = parts.pop();
        lastName = parts.join(' ');
      }
      const mssv = get('mssv').replace(/\s/g, '').toUpperCase();
      if (!mssv) {
        if (firstName) warnings.push(`Dòng ${line}: ${clean(lastName + ' ' + firstName)} thiếu MSSV nên bị bỏ qua.`);
        return;
      }
      if (!/^[A-Z0-9._-]{3,30}$/.test(mssv) || !firstName) {
        warnings.push(`Dòng ${line}: "${mssv}" không phải một sinh viên hợp lệ nên bị bỏ qua.`);
        return;
      }
      if (students.has(mssv)) warnings.push(`Dòng ${line}: MSSV ${mssv} bị trùng, lấy theo dòng sau cùng.`);
      const b = get('batch');
      if (b) batchCount.set(b, (batchCount.get(b) || 0) + 1);
      const more = {};
      for (const [k, idx] of Object.entries(extra)) if (clean(row[idx])) more[k] = clean(row[idx]);
      students.set(mssv, {
        mssv, lastName, firstName,
        email: get('email').toLowerCase(), phone: fixPhone(get('phone')), cohort: get('cohort'), class: get('class'),
        unitType: get('unitType'), company: get('company'), contact: get('contact'), extra: more,
        ...('role' in cols ? { roleText: String(row[cols.role] ?? '') } : {}),
      });
    });
    if (!students.size) throw new Error('Tìm thấy hàng tiêu đề nhưng không có sinh viên nào bên dưới.');

    const batches = [...batchCount].sort((a, b) => b[1] - a[1]);
    if (batches.length > 1) {
      warnings.push(`File có ${batches.length} đợt khác nhau (${batches.map((b) => b[0]).join(', ')}). Tất cả sẽ được đưa vào một đợt.`);
    }
    const batchName = batches.length ? batches[0][0] : '';
    return { students: [...students.values()], batchName, start: guessStart(batchName), warnings };
  }

  Object.assign(TT, { parseRoster, guessStart });
})(window.TT);
