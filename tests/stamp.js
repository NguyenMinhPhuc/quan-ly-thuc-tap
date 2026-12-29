/* Gắn dấu theo nội dung (?v=...) cho css/js trong index.html, để trình duyệt tự lấy bản mới sau mỗi lần cập nhật.
   Chạy "node tests/stamp.js" sau khi sửa css hoặc js. */
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const root = path.join(__dirname, '..');
const page = path.join(root, 'index.html');
const read = (file) => fs.readFileSync(file, 'utf8');
const mark = (file) => createHash('sha256').update(read(path.join(root, file)).replace(/\r/g, '')).digest('hex').slice(0, 8);
const stamp = (html) => html.replace(/(src|href)="((?:js|css)\/[^"?]+)(?:\?v=\w*)?"/g, (_, attr, file) => `${attr}="${file}?v=${mark(file)}"`);

module.exports = { stamp, page: () => read(page) };
if (require.main === module) fs.writeFileSync(page, stamp(read(page)));
