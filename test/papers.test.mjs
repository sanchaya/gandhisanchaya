import assert from 'node:assert/strict';
import { PAPERS, scans } from '../scripts/papers.mjs';
const P = Object.fromEntries(PAPERS.map(p => [p.id, p]));
const is = (id, t, l) => P[id].is(t, l);

assert.ok(is('young-india', 'Young India 1924-1926'));
assert.ok(!is('young-india', 'Builders of Young India'), 'name must start the title');
assert.ok(is('harijan', 'Harijan Vol 5') && is('harijan', 'HindSwaraj.Harijan.vol5'));
assert.ok(!is('harijan', 'Harijan Sevak 1934') && !is('harijan', 'Harijan Sevak Sangh report') && !is('harijan', 'Harijanbandhu'));
assert.ok(is('harijan-sevak', 'हरिजन सेवक 1940') && !is('harijan-sevak', 'Harijan Sevak Sangh annual report'));
assert.ok(is('harijanbandhu', 'હરિજનબંધુ ૧૯૩૫') && is('harijanbandhu', 'Harijan Bandhu Vol 2'));
assert.ok(is('navajivan', 'Navajivan 1920', 'Gujarati') && is('navajivan', 'નવજીવન ૧૯૨૦') && !is('navajivan', 'Navajivan 1922', 'Hindi'));
assert.ok(is('navajivan-hindi', 'नवजीवन १९२२') && is('navajivan-hindi', 'Navajivan 1922', 'Hindi'));
assert.ok(is('indian-opinion', 'Indian Opinion, Volume 2'));
assert.ok(is('young-india', 'Young India, Vol. 2, No. 01') && is('young-india', 'Young India') && is('young-india', 'Young India Vol-vi'));
for (const t of ['Young India Gujarati, Hindustani & Urdu August 1937', 'Young India Records - Marathi', 'Young India; an interpretation and a history', 'Young India : an interpretation and a history', 'New Schools For Young India'])
  assert.ok(!is('young-india', t), t);
for (const t of ['Harijan Welfare Schools', 'Harijan Hostel at Embal', 'Harijan and Girijan Hostels']) assert.ok(!is('harijan', t), t);
assert.ok(is('harijan', 'Harijan April 14 1946') && is('harijan', 'Harijan') && !is('harijan', 'Harijan Mandir Pravesh Ac 510') && is('harijan', 'Harijan, Volume 14'));
assert.ok(is('navajivan', 'Navajivan Ane Satya-2', 'Gujarati') && !is('navajivan', 'Navjivan Rastogi Introduction To The Tantraloka') && !is('navajivan', 'Hindi Navjivan (1924)ac 2482'));
assert.ok(is('navajivan-hindi', 'Hindi Navjivan (1924)ac 2482'));
assert.ok(is('harijan-sevak', 'Harijan Sewak (1934) Vol 2 Ac2496') && !is('harijanbandhu', 'Harijanbandhu Weekly As a Source for Historiography'));

const yi = { ...P['young-india'] };
assert.deepEqual(scans([
  { t: 'Young India Vol 10', u: 'https://archive.org/details/b', y: 1928, i: 'https://archive.org/services/img/b' },
  { t: 'Young India Vol 2', u: 'https://archive.org/details/a', y: 1920 },
  { t: 'Young India Vol 2', u: 'https://archive.org/details/a', y: 1920 },
  { t: 'Young India, 1924-1926', u: 'https://archive.org/details/c', y: 1981, l: 'English' },
  { t: 'Something else', u: 'https://archive.org/details/d', y: 1925 },
], yi), [
  { t: 'Young India Vol 2', u: 'https://archive.org/details/a', y: 1920 },
  { t: 'Young India, 1924-1926', u: 'https://archive.org/details/c', y: 1924, l: 'English' }, // year from the title, not the 1981 scan date
  { t: 'Young India Vol 10', u: 'https://archive.org/details/b', i: 'https://archive.org/services/img/b', y: 1928 },
]);
for (const p of PAPERS) assert.ok(p.name.kn && p.name.hi && p.about.kn && p.about.hi && p.ghp.length, `${p.id}: names in three languages and a Heritage Portal link`);
console.log('ok');
