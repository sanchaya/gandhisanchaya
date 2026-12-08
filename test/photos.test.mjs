// data/photos.json: each photograph dated within his life, in order, once, with a caption in every language.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const list = JSON.parse(readFileSync(new URL('../data/photos.json', import.meta.url)));
let last = '';
for (const x of list) {
  const at = JSON.stringify(x);
  assert.match(x.d, /^(18[6-9]\d|19[0-4]\d)(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/, at);
  assert.ok(x.d >= '1869-10-02' && x.d <= '1948-01-30' || x.d.length < 10 && x.d.slice(0, 4) >= '1869', `${at}: outside his life`);
  assert.ok(x.d >= last, `${at}: out of order`); last = x.d;
  assert.match(x.file, /^[^/#|\[\]{}<>]+\.(jpe?g|png|gif|tiff?)$/i, `${at}: a Commons file name`);
  for (const k of ['t', 'kn', 'hi']) assert.ok(x[k]?.trim(), `${at}: caption ${k}`);
  if (x.p) assert.ok(x.pkn && x.phi, `${at}: place in Kannada and Hindi`);
}
assert.equal(new Set(list.map(x => x.file)).size, list.length, 'each file once');
console.log('ok', list.length);
