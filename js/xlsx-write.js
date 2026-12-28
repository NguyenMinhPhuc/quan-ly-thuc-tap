/* Ghi file .xlsx ngay trong trình duyệt, không cần thư viện ngoài.
   sheets: [{ name, widths: [số ký tự], merges: ['A1:F1'], landscape, rows: [[ô, ...]] }]
   Mỗi ô là giá trị thường, hoặc { v, s } với s là tên kiểu trong STYLES. Số được ghi là số, chữ luôn là chữ (không thành công thức). */
(function (TT) {
  'use strict';

  const STYLES = { plain: 0, title: 1, head: 2, cell: 3, num: 4, bold: 5, center: 6, total: 7, wrap: 8 };
  const BORDER = '<border>' + ['left', 'right', 'top', 'bottom'].map((x) => `<${x} style="thin"><color rgb="FFB9B3C9"/></${x}>`).join('') + '<diagonal/></border>';
  const xf = (font, fill, border, align = '', num = 0) => `<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" ${align}/></xf>`;
  const STYLE_XML = `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="12"/><name val="Times New Roman"/></font><font><b/><sz val="15"/><name val="Times New Roman"/></font><font><b/><sz val="12"/><name val="Times New Roman"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE9E3F5"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${BORDER}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="9">${xf(0, 0, 0)}${xf(1, 0, 0, 'horizontal="center"')}${xf(2, 2, 1, 'horizontal="center" wrapText="1"')}${xf(0, 0, 1, 'wrapText="1"')}${xf(0, 0, 1, 'horizontal="right"', 2)}${xf(2, 0, 0)}${xf(0, 0, 0, 'horizontal="center"')}${xf(2, 0, 1, 'horizontal="right"', 2)}${xf(0, 0, 0, 'wrapText="1" vertical="top"').replace('vertical="center" ', '')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

  // Bỏ các ký tự điều khiển mà XML không cho phép
  const esc = (s) => TT.esc(String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, ''));
  const col = (i) => (i >= 26 ? col(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
  function cellXml(cell, r, c) {
    const { v, s = 'plain' } = cell !== null && typeof cell === 'object' ? cell : { v: cell };
    const at = `r="${col(c)}${r + 1}" s="${STYLES[s]}"`;
    if (v === null || v === undefined || v === '') return s === 'plain' ? '' : `<c ${at}/>`;
    return typeof v === 'number' ? `<c ${at}><v>${v}</v></c>` : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  }
  const sheetXml = ({ rows, widths = [], merges = [], heights = {}, landscape }) => `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
${widths.length ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : ''}<sheetData>${rows.map((row, r) => `<row r="${r + 1}"${heights[r] ? ` ht="${heights[r]}" customHeight="1"` : ''}>${row.map((c, i) => cellXml(c, r, i)).join('')}</row>`).join('')}</sheetData>
${merges.length ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}<pageMargins left="0.6" right="0.6" top="0.7" bottom="0.7" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${landscape ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/></worksheet>`;

  /** Tên trang tính: tối đa 31 ký tự, không có : \ / ? * [ ], không trùng (Excel không phân biệt hoa thường). */
  function sheetNames(sheets) {
    const used = new Set();
    return sheets.map(({ name }) => {
      const base = String(name).replace(/[:\\/?*[\]']/g, ' ').trim().slice(0, 31) || 'Trang';
      let out = base;
      for (let i = 2; used.has(out.toLowerCase()); i++) out = `${base.slice(0, 27)} ${i}`;
      used.add(out.toLowerCase());
      return out;
    });
  }

  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc32 = (bytes) => { let c = 0xffffffff; for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  /** Đóng gói zip không nén: file nhỏ nên không cần, và mọi phần mềm bảng tính đều đọc được. */
  function zip(files) {
    const enc = new TextEncoder();
    const parts = [], index = [];
    let offset = 0;
    const header = (size, fields) => { const dv = new DataView(new ArrayBuffer(size)); fields.forEach(([at, bytes, v]) => (bytes === 2 ? dv.setUint16(at, v, true) : dv.setUint32(at, v, true))); return new Uint8Array(dv.buffer); };
    for (const [name, text] of files) {
      const n = enc.encode(name), data = enc.encode(text), crc = crc32(data);
      const meta = (at) => [[at, 2, 20], [at + 2, 2, 0x0800], [at + 8, 2, 0x21], [at + 10, 4, crc], [at + 14, 4, data.length], [at + 18, 4, data.length], [at + 22, 2, n.length]];
      parts.push(header(30, [[0, 4, 0x04034b50], ...meta(4)]), n, data);
      index.push(header(46, [[0, 4, 0x02014b50], [4, 2, 20], ...meta(6), [42, 4, offset]]), n);
      offset += 30 + n.length + data.length;
    }
    const size = index.reduce((s, p) => s + p.length, 0);
    return new Blob([...parts, ...index, header(22, [[0, 4, 0x06054b50], [8, 2, files.length], [10, 2, files.length], [12, 4, size], [16, 4, offset]])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  function toXlsx(sheets) {
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const P = 'http://schemas.openxmlformats.org/package/2006';
    const M = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const names = sheetNames(sheets);
    return zip([
      ['[Content_Types].xml', `${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${M}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${M}styles+xml"/>${names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${M}worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${X}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="${P}/relationships">${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${names.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', X + STYLE_XML],
      ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, X + sheetXml(s)]),
    ]);
  }

  Object.assign(TT, { toXlsx });
})(window.TT);
