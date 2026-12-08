import assert from 'node:assert/strict';
import { PAPERS, scans } from '../scripts/papers.mjs';
const P = Object.fromEntries(PAPERS.map(p => [p.id, p]));
const is = (id, t, l) => P[id].is(t, l);

assert.ok(is('young-india', 'Young India 1924-1926'));
assert.ok(!is('young-india', 'Young India, a series of letters written for the Pall Mall gazette'));
assert.ok(!is('young-india', 'Builders of Young India'), 'name must start the title');
assert.ok(is('harijan', 'Harijan Vol 5') && is('harijan', 'HindSwaraj.Harijan.vol5'));
assert.ok(!is('harijan', 'Harijan Sevak 1934') && !is('harijan', 'Harijan Sevak Sangh report') && !is('harijan', 'Harijanbandhu'));
assert.ok(is('harijan-sevak', 'हरिजन सेवक 1940') && !is('harijan-sevak', 'Harijan Sevak Sangh annual report'));
assert.ok(is('harijanbandhu', 'હરિજનબંધુ ૧૯૩૫') && is('harijanbandhu', 'Harijan Bandhu Vol 2'));
assert.ok(is('navajivan', 'Navajivan 1920', 'Gujarati') && !is('navajivan', 'Navajivan 1922', 'Hindi'));
assert.ok(is('navajivan-hindi', 'नवजीवन १९२२') && is('navajivan-hindi', 'Navajivan 1922', 'Hindi'));
assert.ok(is('indian-opinion', 'Indian Opinion, Volume 2'));

const yi = { ...P['young-india'] };
assert.deepEqual(scans([
  { t: 'Young India Vol 10', u: 'https://archive.org/details/b', y: 1928, i: 'https://archive.org/services/img/b' },
  { t: 'Young India Vol 2', u: 'https://archive.org/details/a', y: 1920 },
  { t: 'Young India Vol 2', u: 'https://archive.org/details/a', y: 1920 },
  { t: 'Young India reprint', u: 'https://archive.org/details/c', y: 1981, l: 'English' },
  { t: 'Something else', u: 'https://archive.org/details/d', y: 1925 },
], yi), [
  { t: 'Young India Vol 2', u: 'https://archive.org/details/a', y: 1920 },
  { t: 'Young India Vol 10', u: 'https://archive.org/details/b', i: 'https://archive.org/services/img/b', y: 1928 },
  { t: 'Young India reprint', u: 'https://archive.org/details/c', l: 'English' },
]);
for (const p of PAPERS) assert.ok(p.name.kn && p.name.hi && p.about.kn && p.about.hi && p.ghp.length, `${p.id}: names in three languages and a Heritage Portal link`);
console.log('ok');
