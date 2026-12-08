// Every shop book has a title, author, group shown as a chip, and a language the page can label.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { tag, books } = JSON.parse(readFileSync(new URL('../data/shop.json', import.meta.url)));
assert.equal(typeof tag, 'string');
assert.match(tag, /^$|^[\w-]+-21$/, 'amazon.in tags end in -21');
for (const b of books) {
  assert.ok(b.t && b.by, JSON.stringify(b));
  assert.ok(['works', 'indian', 'lives'].includes(b.g), `${b.t}: group ${b.g}`);
  assert.ok(['en', 'kn', 'hi'].includes(b.l), `${b.t}: language ${b.l}`);
  if (b.asin) assert.match(b.asin, /^[A-Z0-9]{10}$/, `${b.t}: asin`);
}
assert.equal(new Set(books.map(b => b.t)).size, books.length, 'no duplicate titles');
console.log('ok');
