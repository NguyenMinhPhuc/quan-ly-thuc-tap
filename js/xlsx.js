/* Đọc .xlsx và .csv ngay trong trình duyệt, không cần thư viện ngoài.
   Kết quả: [{ name, rows: [[ô, ô, ...], ...] }] với mọi ô là chuỗi. */
(function (TT) {
  'use strict';

  const LIMIT = 50 * 1024 * 1024; // chặn file nén bất thường

  async function inflate(bytes) {
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > LIMIT) { reader.cancel(); throw new Error('File quá lớn để đọc.'); }
      chunks.push(value);
    }
    return new Uint8Array(await new Blob(chunks).arrayBuffer());
  }

  /** Đọc mục lục của file zip, trả về hàm lấy nội dung một file bên trong. */
  function openZip(buf) {
    const dv = new DataView(buf);
    const dec = new TextDecoder();
    let end = buf.byteLength - 22;
    while (end >= 0 && dv.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('File không phải định dạng .xlsx hợp lệ.');
    const count = dv.getUint16(end + 10, true);
    let p = dv.getUint32(end + 16, true);
    const files = new Map();
    for (let i = 0; i < count; i++) {
      const nameLen = dv.getUint16(p + 28, true);
      files.set(dec.decode(new Uint8Array(buf, p + 46, nameLen)), {
        method: dv.getUint16(p + 10, true),
        size: dv.getUint32(p + 20, true),
        offset: dv.getUint32(p + 42, true),
      });
      p += 46 + nameLen + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
    }
    return async (name) => {
      const f = files.get(name);
      if (!f) return null;
      const start = f.offset + 30 + dv.getUint16(f.offset + 26, true) + dv.getUint16(f.offset + 28, true);
      const raw = new Uint8Array(buf, start, f.size);
      return dec.decode(f.method === 0 ? raw : await inflate(raw));
    };
  }

  const xml = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const tags = (node, name) => Array.from(node.getElementsByTagNameNS('*', name));
  /** Ghép các đoạn chữ, bỏ phần phiên âm (rPh). */
  const textOf = (node) => tags(node, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
  const colIndex = (ref) => {
    let n = 0;
    for (const c of ref.replace(/\d+/g, '')) n = n * 26 + c.charCodeAt(0) - 64;
    return n - 1;
  };

  async function readXlsx(buf) {
    const get = openZip(buf);
    const wbText = await get('xl/workbook.xml');
    if (!wbText) throw new Error('File không phải bảng tính Excel (.xlsx).');
    const rels = new Map(tags(xml(await get('xl/_rels/workbook.xml.rels')), 'Relationship')
      .map((r) => [r.getAttribute('Id'), r.getAttribute('Target')]));
    const sstText = await get('xl/sharedStrings.xml');
    const sst = sstText ? tags(xml(sstText), 'si').map(textOf) : [];

    const sheets = [];
    for (const s of tags(xml(wbText), 'sheet')) {
      const rid = Array.from(s.attributes).find((a) => a.localName === 'id' && a.name !== 'id');
      const target = rels.get(rid && rid.value) || '';
      const text = await get(target.startsWith('/') ? target.slice(1) : 'xl/' + target);
      if (!text) continue;
      const rows = tags(xml(text), 'row').map((row) => {
        const out = [];
        tags(row, 'c').forEach((c, i) => {
          const ref = c.getAttribute('r');
          const type = c.getAttribute('t');
          const v = tags(c, 'v')[0];
          let val = v ? v.textContent : '';
          if (type === 's') val = sst[Number(val)] ?? '';
          else if (type === 'inlineStr') val = textOf(c);
          else if (type === 'e') val = '';
          else if (!type || type === 'n') val = /e/i.test(val) ? String(Number(val)) : val;
          out[ref ? colIndex(ref) : i] = val;
        });
        return Array.from(out, (x) => x ?? '');
      });
      sheets.push({ name: s.getAttribute('name'), rows });
    }
    return sheets;
  }

  function parseCsv(text) {
    text = text.replace(/^\uFEFF/, '');
    // Excel tiếng Việt thường xuất CSV với dấu ; nên tự nhận dấu phân cách
    const count = (ch) => text.slice(0, 5000).split(ch).length;
    const sep = [',', ';', '\t'].sort((a, b) => count(b) - count(a))[0];
    const rows = [];
    let row = [], cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') quoted = false;
        else cell += c;
      } else if (c === '"' && cell === '') quoted = true;
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c !== '\r') cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  async function readTable(file) {
    if (/\.xls$/i.test(file.name)) {
      throw new Error('File .xls đời cũ chưa đọc được. Mở bằng Excel, chọn Lưu thành .xlsx rồi chép lại.');
    }
    const buf = await file.arrayBuffer();
    if (/\.(csv|tsv|txt)$/i.test(file.name)) return [{ name: file.name, rows: parseCsv(new TextDecoder().decode(buf)) }];
    return readXlsx(buf);
  }

  Object.assign(TT, { readTable, parseCsv });
})(window.TT);
