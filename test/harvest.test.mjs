import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { item, iaItems, wikiItems, parseCsv, listItems, text, READERS, KINDS } from '../scripts/sources.mjs';
import { merge } from '../scripts/harvest.mjs';
import { parseIssue, validate } from '../scripts/add-collection.mjs';

// Untrusted text and links
assert.equal(text('<b>Hind</b> &amp; Swaraj&#x21;'), 'Hind & Swaraj!');
assert.equal(item({ t: 'x', u: 'javascript:alert(1)' }), null, 'only http(s) links');
assert.deepEqual(item({ t: ' Satyagraha ', u: 'https://a.org/1', k: 'Book', y: 'c. 1928-01-01', l: ['eng'], c: ['Gandhi, M. K.', 'x'], i: 'http://a.org/i.jpg' }),
  { t: 'Satyagraha', u: 'https://a.org/1', k: 'book', i: 'https://a.org/i.jpg', y: 1928, c: 'Gandhi, M. K.', l: 'English' });
assert.equal(item({ t: 'a', u: 'https://a.org', k: 'weapon' }).k, 'other');

// Internet Archive
assert.deepEqual(iaItems([{ identifier: 'hind swaraj', title: 'Hind Swaraj', mediatype: 'texts', year: '1909', language: 'hin' }, { identifier: 'x' }]),
  [{ t: 'Hind Swaraj', u: 'https://archive.org/details/hind%20swaraj', k: 'book', i: 'https://archive.org/services/img/hind%20swaraj', y: 1909, l: 'Hindi' }]);
assert.equal(iaItems([{ identifier: 'a', title: 'A', mediatype: 'movies' }], 'audio')[0].k, 'audio', 'source type wins');

// MediaWiki: articles and files
const wp = wikiItems([{ title: 'Salt March', fullurl: 'https://en.wikipedia.org/wiki/Salt_March', thumbnail: { source: 'https://upload.wikimedia.org/s.jpg' } }, { title: 'Gone', missing: true }], { site: 'en.wikipedia.org' });
assert.deepEqual(wp, [{ t: 'Salt March', u: 'https://en.wikipedia.org/wiki/Salt_March', k: 'article', i: 'https://upload.wikimedia.org/s.jpg', l: 'English' }]);
const cm = wikiItems([{ title: 'File:Gandhi_stamp_1948.jpg', imageinfo: [{ descriptionurl: 'https://commons.wikimedia.org/wiki/File:G.jpg', thumburl: 'https://upload.wikimedia.org/t.jpg', extmetadata: { DateTimeOriginal: { value: '15 August 1948' }, Artist: { value: '<a href="x">India Post</a>' } } }] }], { site: 'commons.wikimedia.org', type: 'stamp' });
assert.deepEqual(cm, [{ t: 'Gandhi stamp 1948', u: 'https://commons.wikimedia.org/wiki/File:G.jpg', k: 'stamp', i: 'https://upload.wikimedia.org/t.jpg', y: 1948, c: 'India Post' }]);

// Organisation lists
const rows = parseCsv('Title,URL,Type,Year\r\n"Letter to Tolstoy, 1910",https://o.org/1,manuscript,1910\n"Say ""Hi""",https://o.org/2,,\n,,,\n');
assert.deepEqual(rows[0], { title: 'Letter to Tolstoy, 1910', url: 'https://o.org/1', type: 'manuscript', year: '1910' });
assert.equal(rows[1].title, 'Say "Hi"');
assert.equal(rows.length, 2, 'blank rows dropped');
assert.deepEqual(listItems(rows, 'book').map(i => i.k), ['manuscript', 'book']);

// Merge: failing sources keep old items, duplicates go to the first source
const sources = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
const prev = { items: [{ t: 'old', u: 'https://x/old', k: 'book', s: 'b' }], sources: [{ id: 'c', ok: false, err: 'HTTP 500' }] };
const m = merge(sources, { a: [{ t: '1', u: 'https://x/1', k: 'book' }], b: new Error('HTTP 503') }, prev);
assert.deepEqual(m.items.map(i => [i.u, i.s]), [['https://x/1', 'a'], ['https://x/old', 'b']]);
assert.deepEqual(m.sources.map(s => [s.id, s.n, s.ok, s.err]), [['a', 1, true, undefined], ['b', 1, false, 'HTTP 503'], ['c', 0, false, 'HTTP 500']]);
assert.equal(merge([{ id: 'a' }, { id: 'b' }], { a: [{ t: '1', u: 'https://x/1', k: 'book' }], b: [{ t: '1', u: 'https://x/1', k: 'book' }] }, {}).items.length, 1);

// Collection submissions
const body = (where, ref, type = 'Books') => `### Organisation name\n\nSevagram Ashram\n\n### Organisation website\n\nhttps://gandhiashramsevagram.org\n\n### District\n\nWardha\n\n### City or place\n\nSevagram\n\n### Where is the collection?\n\n${where}\n\n### Collection identifier or link\n\n${ref}\n\n### Kind of material\n\n${type}\n\n### About the collection\n\n_No response_`;
const known = JSON.parse(readFileSync(new URL('../sources.json', import.meta.url)));
let v = validate(parseIssue(body('Internet Archive collection', 'https://archive.org/details/sevagram-books?tab=about')), known);
assert.deepEqual(v.src, { id: 'org-sevagram-ashram', org: 'Sevagram Ashram', home: 'https://gandhiashramsevagram.org/', name: 'Sevagram Ashram', type: 'book', max: 5000, kind: 'ia', q: 'collection:(sevagram-books)' });
assert.deepEqual(v.org, { name: 'Sevagram Ashram', url: 'https://gandhiashramsevagram.org/', district: 'Wardha', place: 'Sevagram' });
v = validate(parseIssue(body('Wikimedia Commons category', 'https://commons.wikimedia.org/wiki/Category:Sevagram_Ashram', 'Mixed (decide per item)')), [...known, { id: 'org-sevagram-ashram' }]);
assert.equal(v.src.id, 'org-sevagram-ashram-2');
assert.equal(v.src.category, 'Sevagram Ashram');
assert.equal(v.src.type, undefined);
assert.ok(validate(parseIssue(body('Internet Archive collection', 'x) OR (mediatype:texts')), known).errs, 'IA query injection rejected');
assert.ok(validate(parseIssue(body('A list we publish (CSV or JSON link)', 'http://10.0.0.1/x.csv')), known).errs, 'private/plain-http list rejected');
assert.ok(validate(parseIssue(body('A list we publish (CSV or JSON link)', 'https://o.org/list.csv', 'Weapons')), known).errs, 'unknown type rejected');

// Every configured source is readable by the harvester
for (const s of known) {
  assert.ok(READERS[s.kind], `${s.id}: unknown kind`);
  assert.ok(!s.type || KINDS.includes(s.type), `${s.id}: unknown type`);
}
assert.equal(new Set(known.map(s => s.id)).size, known.length, 'source ids are unique');

console.log('ok');

// Title filters for noisy audio and video searches
{
  const { keep } = await import('../scripts/sources.mjs');
  const src = JSON.parse(readFileSync(new URL('../sources.json', import.meta.url))).find(s => s.id === 'ia-video');
  const t = ts => keep(ts.map(t => ({ t, u: 'https://x/' + t })), src).map(i => i.t);
  assert.deepEqual(t(['Glimpses of Gandhiji', 'Książę Małżonek królem Zjednoczonego Królestwa!', 'Rahul Gandhi On Mahatma Gandhi', 'Gandhi Nagar, Bangalore (2024) 01',
    'KALW 91.7 FM : October 02, 2019', 'Satyache Prayog Khanda 1', 'Mahatma Gandhi 1869-1948 (1968)']),
    ['Glimpses of Gandhiji', 'Satyache Prayog Khanda 1', 'Mahatma Gandhi 1869-1948 (1968)']);
  console.log('ok');
}

// Takedown block list
{
  const { blocker } = await import('../scripts/sources.mjs');
  const b = blocker([{ url: 'https://archive.org/details/abc' }, { url: 'https://example.org/coll/*' }]);
  assert.ok(b('https://archive.org/details/abc') && b('https://example.org/coll/1'));
  assert.ok(!b('https://archive.org/details/abcd') && !b('https://example.org/other'), 'exact unless the entry ends in *');
  console.log('ok');
}
