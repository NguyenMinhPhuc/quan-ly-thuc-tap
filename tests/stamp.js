/* Gắn dấu theo nội dung (?v=...) cho css/js trong index.html, để trình duyệt tự lấy bản mới sau mỗi lần cập nhật.
   Chạy "node tests/stamp.js" sau khi sửa css hoặc js; thêm sua, chuc-nang hoặc cong-nghe để tăng số phiên bản. */
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const root = path.join(__dirname, '..');
const page = path.join(root, 'index.html');
const read = (file) => fs.readFileSync(file, 'utf8');
const mark = (file) => createHash('sha256').update(read(path.join(root, file)).replace(/\r/g, '')).digest('hex').slice(0, 8);
const stamp = (html) => html.replace(/(src|href)="((?:js|css)\/[^"?]+)(?:\?v=\w*)?"/g, (_, attr, file) => `${attr}="${file}?v=${mark(file)}"`);

const KINDS = ['cong-nghe', 'chuc-nang', 'sua'];
/** Tăng một số, các số đứng sau về 0. */
const bump = (version, kind) => {
  const at = KINDS.indexOf(kind);
  if (at < 0) throw new Error(`Chọn một trong: ${KINDS.join(', ')}`);
  return version.split('.').map((n, i) => (i < at ? n : i === at ? Number(n) + 1 : 0)).join('.');
};

module.exports = { stamp, bump, page: () => read(page) };
if (require.main === module) {
  const file = path.join(root, 'js/version.js');
  const kind = process.argv[2];
  if (kind) fs.writeFileSync(file, read(file).replace(/(VERSION = ')([\d.]+)/, (_, head, v) => head + bump(v, kind)));
  fs.writeFileSync(page, stamp(read(page)));
  console.log(`V${read(file).match(/VERSION = '([\d.]+)/)[1]}`);
}
