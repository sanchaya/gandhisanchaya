// Every language file has the same keys and placeholders as English, so nothing shows a raw key.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('../i18n/', import.meta.url), load = f => JSON.parse(readFileSync(new URL(f, dir)));
const en = load('en.json'), vars = s => (s.match(/\{\w+\}/g) || []).sort().join();
for (const f of readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'en.json')) {
  const l = load(f);
  assert.deepEqual(Object.keys(l).sort(), Object.keys(en).sort(), `${f}: keys differ from en.json`);
  for (const k in en) assert.equal(vars(l[k]), vars(en[k]), `${f}: ${k} placeholders differ`);
}
console.log('ok');
