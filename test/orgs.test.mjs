import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateOrg } from '../scripts/add-org.mjs';
import { parseIssue } from '../scripts/add-collection.mjs';
import { locate, fromList, fromWikidata, regionNames } from '../scripts/orgs.mjs';

const ent = (id, en, extra = {}) => ({ id, labels: { en: { value: en }, ...extra.labels }, claims: Object.fromEntries(Object.entries(extra.claims || {}).map(([p, v]) => [p, [{ rank: 'normal', mainsnak: { datavalue: { value: v } } }]])), ...extra.rest });
const db = Object.fromEntries([
  ent('Q668', 'India', { labels: { kn: { value: 'ಭಾರತ' } } }),
  ent('Q1061', 'Gujarat', { claims: { P131: { id: 'Q668' } } }),
  ent('Q1070', 'Ahmedabad district', { labels: { hi: { value: 'अहमदाबाद ज़िला' } }, claims: { P131: { id: 'Q1061' } } }),
  ent('Q1505', 'Ahmedabad', { claims: { P131: { id: 'Q1070' } } }),
].map(e => [e.id, e]));
const get = id => db[id];
const ashram = ent('Q1', 'Sabarmati Ashram', { labels: { kn: { value: 'ಸಾಬರಮತಿ ಆಶ್ರಮ' } }, claims: { P17: { id: 'Q668' }, P131: { id: 'Q1505' }, P856: 'http://gandhiashramsabarmati.org/', P18: 'Hriday Kunj.jpg', P625: { latitude: 23.060722, longitude: 72.580611 } },
  rest: { descriptions: { en: { value: 'ashram <i>in</i> Ahmedabad' } }, sitelinks: { enwiki: { url: 'https://en.wikipedia.org/wiki/Sabarmati_Ashram' } } } });

assert.deepEqual(locate(ashram, get), { country: { en: 'India', kn: 'ಭಾರತ' }, state: { en: 'Gujarat' }, district: { en: 'Ahmedabad', hi: 'अहमदाबाद' }, place: { en: 'Ahmedabad' } }, 'city, district, state, country; "district" dropped');
const loop = ent('Q9', 'Loop', { claims: { P131: { id: 'Q9' } } });
assert.deepEqual(locate(loop, id => (id === 'Q9' ? loop : undefined)).state, {}, 'a place inside itself does not loop');

const o = fromWikidata(ashram, get);
assert.equal(o.url, 'https://gandhiashramsabarmati.org/', 'links made https');
assert.deepEqual(o.loc, ['India', 'Gujarat', 'Ahmedabad']);
assert.equal(o.photo, 'Hriday Kunj.jpg', 'picture from Commons');
assert.deepEqual(o.ll, [23.0607, 72.5806], 'location from Wikidata');
assert.deepEqual(o.about, { en: 'ashram in Ahmedabad' });
assert.equal(o.list, undefined);
assert.equal(fromWikidata({ ...ashram, claims: {} }, get), null, 'no country, not shown');
assert.equal(fromWikidata({ ...ashram, labels: { en: { value: 'Kamala Nehru Memorial Hospital' } } }, get), null, 'hospitals left out');

const l = fromList({ name: 'Kaba Gandhi No Delo', country: 'India', state: 'Gujarat', district: 'Rajkot', place: 'Rajkot', url: 'javascript:alert(1)' }, undefined, get);
assert.deepEqual([l.id, l.loc, l.url, l.list], ['list-kaba-gandhi-no-delo', ['India', 'Gujarat', 'Rajkot'], undefined, true], 'hand-made entry without Wikidata; bad link dropped');
const both = fromList({ name: 'Sabarmati Ashram Trust', district: 'Ahmedabad City' }, ashram, get);
assert.deepEqual([both.id, both.name, both.loc], ['Q1', { en: 'Sabarmati Ashram Trust', kn: 'ಸಾಬರಮತಿ ಆಶ್ರಮ' }, ['India', 'Gujarat', 'Ahmedabad City']], 'the list wins, Wikidata fills in');

assert.deepEqual(regionNames([both], { India: { kn: 'ಭಾರತ', hi: 'भारत' } }), { India: { kn: 'ಭಾರತ', hi: 'भारत' }, Ahmedabad: { hi: 'अहमदाबाद' } }, 'hand-made names win');

// the hand-made list: every organisation has a name, a country, and no duplicate
const list = JSON.parse(readFileSync(new URL('../orgs.json', import.meta.url)));
for (const x of list) assert.ok(x.name && x.country && (!x.ll || (Math.abs(x.ll[0]) <= 90 && Math.abs(x.ll[1]) <= 180)) && (!x.url || x.url.startsWith('https://')), JSON.stringify(x));
assert.equal(new Set(list.map(x => x.name)).size, list.length, 'each organisation once');

// the "Add your organisation" form
const form = (name, site, country) => `### Organisation name\n\n${name}\n\n### Organisation website\n\n${site}\n\n### Country\n\n${country}\n\n### State or province\n\nHaryana\n\n### District\n\nPanipat\n\n### City or place\n\n_No response_\n\n### About the organisation\n\nKhadi <b>and</b> [link](x)`;
assert.deepEqual(validateOrg(parseIssue(form('Gandhi Ashram Samalkha', '_No response_', 'India')), list).org,
  { name: 'Gandhi Ashram Samalkha', country: 'India', state: 'Haryana', district: 'Panipat', about: 'Khadi band/b link(x)' }, 'website optional; markup made harmless');
assert.ok(validateOrg(parseIssue(form('Gandhi Ashram Samalkha', 'http://x.org', 'India')), list).errs, 'http refused');
assert.ok(validateOrg(parseIssue(form('Gandhi Ashram Samalkha', '_No response_', '_No response_')), list).errs, 'country needed');
assert.ok(validateOrg(parseIssue(form('kaba gandhi no delo', '_No response_', 'India')), list).errs, 'already listed');
console.log('ok');
