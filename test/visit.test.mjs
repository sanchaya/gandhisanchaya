import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { place, fromRow } from '../scripts/visit.mjs';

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

const row = { item: { value: 'http://www.wikidata.org/entity/Q123' }, coord: { value: 'Point(-0.1291 51.5246)' }, kind: { value: 'http://www.wikidata.org/entity/Q179700' },
  image: { value: 'http://commons.wikimedia.org/wiki/Special:FilePath/Gandhi%20statue_Tavistock.jpg' }, name_en: { value: 'Statue of Mahatma Gandhi, Tavistock Square' }, about_en: { value: 'statue in London' } };
assert.deepEqual(fromRow(row), { id: 'Q123', kind: 'statue', ll: [51.5246, -0.1291], name: { en: 'Statue of Mahatma Gandhi, Tavistock Square' }, about: { en: 'statue in London' }, photo: 'Gandhi statue Tavistock.jpg', wiki: {} }, 'WKT is longitude first');
assert.equal(fromRow({ ...row, name_en: undefined }), null, 'no English name, not shown');
assert.equal(fromRow({ ...row, coord: { value: 'nonsense' } }), null);

const kinds = ['ashram', 'museum', 'archive', 'memorial'], list = JSON.parse(readFileSync(new URL('../data/visit-places.json', import.meta.url)));
for (const p of list) assert.ok(p.wiki && kinds.includes(p.kind), JSON.stringify(p));
assert.equal(new Set(list.map(p => p.wiki)).size, list.length, 'each place once');
console.log('ok');
