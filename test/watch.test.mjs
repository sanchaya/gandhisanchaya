// Watch & listen: Wikidata films with their free copies, TV gets only IA/Commons ones, feeds keep only Gandhi items.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fromWikidata, playable, ytVideos, episodes, merge } from '../scripts/watch.mjs';

const v = x => [{ mainsnak: { datavalue: { value: x } } }];
const f = fromWikidata({ id: 'Q1', labels: { en: { value: 'Mahatma' }, hi: { value: 'महात्मा' } }, descriptions: { en: { value: '1968 documentary' } },
  claims: { P577: v({ time: '+1968-01-01T00:00:00Z' }), P724: v('mahatma1968'), P1651: v('abcdefghijk'), P345: v('tt0083987'), P18: v('Mahatma poster.jpg') }, sitelinks: { enwiki: { url: 'https://en.wikipedia.org/wiki/Mahatma' } } });
assert.deepEqual(f, { id: 'Q1', name: { en: 'Mahatma', hi: 'महात्मा' }, about: { en: '1968 documentary' }, y: '1968', i: 'https://commons.wikimedia.org/wiki/Special:FilePath/Mahatma_poster.jpg?width=400', wiki: 'https://en.wikipedia.org/wiki/Mahatma', imdb: 'https://www.imdb.com/title/tt0083987/',
  ia: 'https://archive.org/details/mahatma1968', yt: 'https://www.youtube.com/watch?v=abcdefghijk' });
assert.equal(fromWikidata({ id: 'Q2', labels: { kn: { value: 'x' } } }), null);
assert.deepEqual(fromWikidata({ id: 'Q4', labels: { mul: { value: 'Gandhi' }, hi: { value: 'गांधी' } } }).name, { en: 'Gandhi', hi: 'गांधी' });
const c = fromWikidata({ id: 'Q3', labels: { en: { value: 'Clip' } }, claims: { P10: v('Gandhi at Dandi.webm'), P724: v('bad id/../x') } });
assert.equal(c.commons, 'https://commons.wikimedia.org/wiki/File:Gandhi_at_Dandi.webm');
assert.equal(c.ia, undefined, 'odd IA ids are dropped');
assert.deepEqual(playable([f, c, { name: { en: 'Gandhi' }, yt: 'https://www.youtube.com/watch?v=x' }]).map(p => p.u), [f.ia, c.commons], 'YouTube-only films stay off TV');

const xml = `<feed><entry><yt:videoId>aaaaaaaaaaa</yt:videoId><title>Mahatma Gandhi at the Round Table (1931)</title><published>2026-11-01T00:00:00+00:00</published></entry>
<entry><yt:videoId>bbbbbbbbbbb</yt:videoId><title>Rahul Gandhi rally</title></entry><entry><yt:videoId>ccccccccccc</yt:videoId><title>Coronation 1953</title></entry></feed>`;
assert.deepEqual(ytVideos(xml, { name: 'British Pathé' }), [{ t: 'Mahatma Gandhi at the Round Table (1931)', u: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', i: 'https://i.ytimg.com/vi/aaaaaaaaaaa/mqdefault.jpg', d: '2026-11-01', ch: 'British Pathé' }]);

const eps = episodes({ results: [{ trackName: 'Gandhi and the Salt March', trackViewUrl: 'https://podcasts.apple.com/x', collectionName: 'History', releaseDate: '2025-01-30T08:00:00Z', artworkUrl160: 'https://is1-ssl.mzstatic.com/a.jpg' },
  { trackName: 'Indira Gandhi', trackViewUrl: 'https://podcasts.apple.com/y' }, { trackName: 'Dating in Midlife with Bela Gandhi', trackViewUrl: 'https://podcasts.apple.com/z' },
  { trackName: 'Mahatma Gandhi (Part 1)', trackViewUrl: 'https://podcasts.apple.com/s', collectionName: 'Skipped Show' }, { trackName: 'Gandhi', trackViewUrl: 'javascript:alert(1)' }] }, ['Skipped Show']);
assert.deepEqual(eps, [{ t: 'Gandhi and the Salt March', u: 'https://podcasts.apple.com/x', show: 'History', d: '2025-01-30', i: 'https://is1-ssl.mzstatic.com/a.jpg' }]);
assert.deepEqual(merge([{ u: 'a', d: '2026-01-02', t: 'new' }], [{ u: 'a', d: '2026-01-02', t: 'old' }, { u: 'b', d: '2026-02-01' }]).map(x => x.t || x.u), ['b', 'new']);

// The hand list: every entry has a name and an https link, and the films are English Wikipedia titles.
const hand = JSON.parse(readFileSync(new URL('../watch.json', import.meta.url)));
for (const s of ['sites', 'series', 'podcasts']) for (const x of hand[s]) { assert.ok(x.name, s); assert.match(x.url, /^https:\/\//, x.name); }
for (const x of hand.youtube) assert.match(x.yt, /^(@[\w.-]+|UC[\w-]{22}|(c|user)\/[\w.-]+)$/, x.name);
assert.ok(hand.skip.every(x => typeof x === 'string'));
assert.ok(hand.films.every(t => typeof t === 'string' && !t.includes('|')));
console.log('ok');
