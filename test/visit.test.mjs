import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { place } from '../scripts/visit.mjs';

const e = {
  id: 'Q1', labels: { en: { value: 'Sabarmati Ashram' }, hi: { value: 'साबरमती आश्रम' } }, descriptions: { en: { value: 'ashram <b>in</b> Ahmedabad' } },
  claims: { P625: [{ rank: 'normal', mainsnak: { datavalue: { value: { latitude: 23.060722, longitude: 72.580611 } } } }],
    P18: [{ mainsnak: { datavalue: { value: 'Sabarmati Ashram.jpg' } } }], P856: [{ mainsnak: { datavalue: { value: 'javascript:alert(1)' } } }] },
  sitelinks: { enwiki: { url: 'https://en.wikipedia.org/wiki/Sabarmati_Ashram' } },
};
assert.deepEqual(place(e, { wiki: 'Sabarmati Ashram', kind: 'ashram' }), {
  id: 'Q1', kind: 'ashram', ll: [23.06072, 72.58061], name: { en: 'Sabarmati Ashram', hi: 'साबरमती आश्रम' }, about: { en: 'ashram in Ahmedabad' },
  photo: 'Sabarmati Ashram.jpg', wiki: { en: 'https://en.wikipedia.org/wiki/Sabarmati_Ashram' },
}, 'text made plain, only http(s) links kept');
assert.equal(place({ ...e, claims: {} }, { wiki: 'x', kind: 'museum' }), null, 'no location, no place');

const kinds = ['ashram', 'museum', 'archive', 'memorial'], list = JSON.parse(readFileSync(new URL('../data/visit-places.json', import.meta.url)));
for (const p of list) assert.ok(p.wiki && kinds.includes(p.kind), JSON.stringify(p));
assert.equal(new Set(list.map(p => p.wiki)).size, list.length, 'each place once');
console.log('ok');
