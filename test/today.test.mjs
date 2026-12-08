import assert from 'node:assert/strict';
import { days, feeds } from '../scripts/today.mjs';
import { itemId } from '../id.js';

const life = { volumes: [{ id: 'volA' }], events: [
  ['1930-04-06', 'Dandi', 'Letter to Mahadev Desai', 0],
  ['1930-04-06', '', 'Letter to Mahadev Desa1', 0], // the same letter from a second scan
  ['1924-04-06', '', 'Letter to ^^the Mtal Mercurv^', 0], // OCR noise
  ['1924-04-06', 'Bombay', 'Telegram to Gopala Kurup', 0],
  ['1930-04', '', 'Undated note', 0],
  ['1932-02-29', 'Yeravda', 'Letter to Mirabehn', 0],
] };
const ms = [{ d: '1930-04-06', p: 'Dandi', t: 'Breaks the salt law at Dandi' }, { d: '1883-05', p: 'Porbandar', t: 'Married' }];
const all = days(life, ms);
assert.equal(Object.keys(all).length, 366);
assert.deepEqual(all['04-06'].l, [['1924-04-06', 'Bombay', 'Telegram to Gopala Kurup', 'volA'], ['1930-04-06', 'Dandi', 'Letter to Mahadev Desai', 'volA']]);
assert.equal(all['04-06'].n, 2);
assert.equal(all['04-06'].m.length, 1);
assert.equal(all['02-29'].l.length, 1);
assert.equal(all['05-01'].l.length, 0);

const { rss, json } = feeds(all, '2026-04-07', 3);
assert.match(rss, /<title>On this day, 6 April · 1930: Breaks the salt law at Dandi<\/title>/);
assert.match(rss, /gandhisanchaya\/day#04-06/);
assert.equal((rss.match(/<item>/g) || []).length, 3);
assert.equal(JSON.parse(json).items[1].id, 'gandhisanchaya-day-2026-04-06');

assert.equal(itemId('https://archive.org/details/x'), itemId('https://archive.org/details/x'));
assert.notEqual(itemId('https://archive.org/details/x'), itemId('https://archive.org/details/y'));
console.log('ok');
