import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseVolume, gazetteer, volumeOf, build } from '../scripts/life.mjs';

const places = JSON.parse(readFileSync(new URL('../data/places.json', import.meta.url)));
const sample = `
THE COLLECTED WORKS OF MAHATMA GANDHI
12. LETTER TO DADABHAI NAOROJI
[DURBAN,]
July 5, 1894
DEAR SIR,
I am sorry to trouble you. 3. In 1893 I was at Pretoria.
13. SPEECH AT PUBLIC MEETING,
AHMEDABAD
February 14, 1918
14. LETTER TO ESTHER FAERING
MOTIHARI,
April 23, 1917
15. LETTER TO C. F. ANDREWS
SABARMATI ASHRAM, March 12, 1928
16. LETTER TO MIRABEHN
ON THE TRAIN,
[Before] January 3, 1932
17. INTERVIEW TO THE PRESS
May 1946
18. NOTES
The weather on July 5, 1894 was fine and this paragraph is body text with a date in it.
19. SPEECH AT PRAYER MEETING, NEW DELHI
January 29, 1948
20. LETTER TO G. D. BIRLA
SATYAGRAHA ASHRAM,
SABARMATI,
Wednesday, January 4, 1928
21. LETTER TO JAWAHARLAL NEHRU
[Unrevised]
SEOAON, WARDHA,
Silence Day, April 20, 1936
`;
const ev = parseVolume(sample);
assert.deepEqual(ev, [
  { d: '1894-07-05', t: 'Letter to Dadabhai Naoroji', p: 'DURBAN' },
  { d: '1918-02-14', t: 'Speech at Public Meeting', p: 'AHMEDABAD' },
  { d: '1917-04-23', t: 'Letter to Esther Faering', p: 'MOTIHARI' },
  { d: '1928-03-12', t: 'Letter to C. F. Andrews', p: 'SABARMATI ASHRAM' },
  { d: '1932-01-03', t: 'Letter to Mirabehn', p: 'ON THE TRAIN' },
  { d: '1946-05', t: 'Interview to the Press', p: '' },
  { d: '1948-01-29', t: 'Speech at Prayer Meeting, New Delhi', p: '' },
  { d: '1928-01-04', t: 'Letter to G. D. Birla', p: 'SATYAGRAHA ASHRAM, SABARMATI' },
  { d: '1936-04-20', t: 'Letter to Jawaharlal Nehru', p: 'SEOAON, WARDHA' },
]);

const where = gazetteer(places);
assert.equal(where('SABARMATI ASHRAM'), 'Sabarmati');
assert.equal(where('NEW DELHI'), 'New Delhi', 'longest name wins');
assert.equal(where('YERAVDA CENTRAL PRISON'), 'Yeravda');
assert.equal(where('ON THE TRAIN TO MADRAS'), '', 'travelling is no place');
assert.equal(where('SOMEWHERE'), '');
assert.equal(where('SEOAON'), 'Sevagram', 'one OCR slip in a long name');
assert.equal(where('J OHANNESBURG'), 'Johannesburg', 'stray space');
assert.equal(where('SATYAORAHA ASHRAM, SABARMATT'), 'Sabarmati');
assert.equal(where('POONA'), 'Poona');
assert.equal(where('PATNA'), 'Patna', 'short names match exactly only');
assert.equal(where('NATAL'), '');
assert.equal(where('AZAMGARH'), 'Azamgarh', 'not Ramgarh inside it');
assert.equal(where('SAMBALPUR'), 'Sambalpur');

assert.equal(volumeOf('Collected Works Of Mahatma Gandhi Vol 13'), 13);
assert.equal(volumeOf('The Collected Works Of Mahatma Gandhi Vol. XLVIII'), 48);
assert.equal(volumeOf('Collected works'), null);

const life = build([
  { id: 'a', title: 'CWMG Vol 1', events: ev.slice(0, 2) },
  { id: 'b', title: 'CWMG Vol. I', events: ev }, // a better scan of the same volume wins
  { id: 'c', title: 'CWMG Vol 2', events: [ev[0], { d: '1920-01-01', t: 'Letter', p: 'XANADU' }] },
], places);
assert.deepEqual(life.volumes.map(v => v.id), ['b', 'c']);
assert.equal(life.events.length, 10, 'the same document in two volumes counted once');
assert.deepEqual(life.events[0], ['1894-07-05', 'Durban', 'Letter to Dadabhai Naoroji', 0]);
assert.equal(life.events.find(e => e[2].endsWith('New Delhi'))[1], 'New Delhi', 'place taken from the title');
assert.deepEqual(life.unmatched, [['XANADU', 1]]);
assert.deepEqual(Object.keys(life.places).sort(), ['Ahmedabad', 'Durban', 'Motihari', 'New Delhi', 'Sabarmati', 'Sevagram', 'Wardha'].sort().filter(k => k !== 'Wardha'));

// Every milestone place is on the map
for (const m of JSON.parse(readFileSync(new URL('../data/milestones.json', import.meta.url)))) {
  assert.match(m.d, /^1[89]\d\d(-\d\d){0,2}$/, m.t);
  assert.ok(!m.p || Array.isArray(places[m.p]), `${m.p}: not in places.json`);
  assert.ok(!m.photo || /^[^/:]+\.(jpe?g|png|gif|tiff?|webp)$/i.test(m.photo), `${m.photo}: a Commons file name, not a link`);
}
console.log('ok');
