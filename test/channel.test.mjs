// TV and Radio: a fixed line-up per day, one format of an item's files in track order, and only playable sources.
import assert from 'node:assert/strict';
import { lineup, iaTracks, where, today, onAir } from '../channel-core.js';

const items = Array.from({ length: 50 }, (_, n) => ({ u: `https://archive.org/details/x${n}` }));
const a = lineup(items, '2026-12-08');
assert.deepEqual(a, lineup([...items].reverse(), '2026-12-08'), 'same day, same order, whatever the catalogue order');
assert.notDeepEqual(a, lineup(items, '2026-12-09'), 'a new order the next day');
assert.equal(new Set(a).size, 50);
assert.equal(today(Date.parse('2026-12-08T19:00:00Z')), '2026-12-09', 'India date');

const meta = { metadata: { identifier: 'talk 1' }, files: [
  { name: 'b.mp3', format: 'VBR MP3', track: '2' }, { name: 'a.mp3', format: 'VBR MP3', track: '1' },
  { name: 'a_64kb.mp3', format: '64Kbps MP3', track: '1' }, { name: 'a.ogg', format: 'Ogg Vorbis' },
  { name: 'c.mp3', format: 'VBR MP3', track: '3', private: 'true' }, { name: 'cover.jpg', format: 'JPEG' },
  { name: 'film.mp4', format: 'h.264' }, { name: 'film.ogv', format: 'Ogg Video' }] };
assert.deepEqual(iaTracks(meta, 'audio').map(x => x.src), ['https://archive.org/download/talk%201/a.mp3', 'https://archive.org/download/talk%201/b.mp3']);
assert.deepEqual(iaTracks(meta, 'video').map(x => x.src), ['https://archive.org/download/talk%201/film.mp4']);
assert.deepEqual(iaTracks({ files: [] }, 'video'), []);
assert.deepEqual(iaTracks(null, 'audio'), []);

assert.deepEqual(where('https://archive.org/details/gandhi_201511'), { ia: 'gandhi_201511' });
assert.deepEqual(where('https://commons.wikimedia.org/wiki/File:Gandhi_speech.ogg'), { src: 'https://commons.wikimedia.org/wiki/Special:FilePath/Gandhi_speech.ogg' });
assert.equal(where('https://example.org/a.mp3'), null);
const c = t => ({ t, u: 'https://commons.wikimedia.org/wiki/File:x.ogg' });
for (const t of ['LL-Q809 (pol)-Olaf-Gandhi', 'De-Gandhis', 'Hi-Gandhi pronunciation', 'Remarks during the state visit of Prime Minister Gandhi of India'])
  assert.equal(onAir(c(t)), false, t);
for (const t of ['Ml-MK Gandhi Part1', "M. K. Gandhi's spiritual message", 'Nl-Mahatma Gandhi-article']) assert.equal(onAir(c(t)), true, t);
console.log('ok');
