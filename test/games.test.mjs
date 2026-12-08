// Games: every question rests on the life data, every word fits its grid, aksharas split as a reader would.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { squares, quiz, match, crossword } from '../games-core.js';
const load = f => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const ms = load('milestones.json'), { places, words } = load('games.json');

assert.deepEqual(squares('ಸತ್ಯಾಗ್ರಹ', 'kn'), ['ಸ', 'ತ್ಯಾ', 'ಗ್ರ', 'ಹ']);
assert.deepEqual(squares('ಟಾಲ್‌ಸ್ಟಾಯ್', 'kn'), ['ಟಾ', 'ಲ್ಸ್ಟಾ', 'ಯ್']);
assert.deepEqual(squares('सत्याग्रह', 'hi'), ['स', 'त्या', 'ग्र', 'ह']);
assert.deepEqual(squares('फ़ीनिक्स', 'hi'), ['फ़ी', 'नि', 'क्स']);
assert.deepEqual(squares('Dandi', 'en'), ['D', 'A', 'N', 'D', 'I']);

for (const m of ms) {
  assert.ok(m.kn && m.hi, `${m.d}: needs Kannada and Hindi text`);
  if (m.p) assert.ok(places[m.p]?.kn && places[m.p]?.hi, `${m.p}: needs Kannada and Hindi names in games.json`);
}
const dates = new Set(ms.map(m => m.d));
for (const w of words) {
  assert.ok(dates.has(w.d), `${w.en}: ${w.d} is not a milestone`);
  for (const l of ['en', 'kn', 'hi']) assert.ok(w[l] && w.clue[l], `${w.en}: missing ${l}`);
}

let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const lang of ['en', 'kn', 'hi']) {
  for (const q of quiz(ms, lang, places, 10, rnd)) {
    assert.ok(q.options.includes(q.answer), 'the answer is one of the options');
    assert.equal(new Set(q.options).size, q.options.length, 'options differ');
    if (q.kind === 'year') assert.equal(q.answer, q.m.d.slice(0, 4));
    if (q.kind === 'place') assert.equal(q.answer, places[q.m.p][lang] || q.m.p);
  }
  const pairs = match(ms, lang, places, 5, rnd);
  assert.equal(new Set(pairs.map(m => m.d.slice(0, 4))).size, 5);
  for (let i = 0; i < 20; i++) {
    const g = crossword(words, lang, { rnd });
    assert.ok(g.words.length >= 5, `${lang}: only ${g.words.length} words placed`);
    for (const w of g.words) w.sq.forEach((s, j) => assert.equal(g.cells.get(`${w.x + (w.dir === 'a' ? j : 0)},${w.y + (w.dir === 'd' ? j : 0)}`), s));
    const used = g.words.reduce((n, w) => n + w.sq.length, 0), crossings = used - g.cells.size;
    assert.ok(crossings >= g.words.length - 1, 'every word crosses another');
  }
}
console.log('ok');
