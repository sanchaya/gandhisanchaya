// Reads every source in sources.json and writes data/catalog.json, which the site loads.
// A source that fails keeps its last items and is marked not responding until it recovers.
// Run: node scripts/harvest.mjs [source-id ...]   (ids limit the run to those sources)
import { readFile, writeFile } from 'node:fs/promises';
import { harvest, loadBlocker } from './sources.mjs';

// Pure: combine this run's results with the previous catalog. results: { [id]: items[] | Error }
export function merge(sources, results, prev) {
  const old = Object.groupBy(prev.items || [], i => i.s), seen = new Set(), items = [];
  const status = sources.map(src => {
    const r = results[src.id], ran = r !== undefined, ok = Array.isArray(r);
    let n = 0;
    for (const it of ok ? r : old[src.id] || []) {
      if (seen.has(it.u)) continue; // the first source listing an item keeps it
      seen.add(it.u); items.push({ ...it, s: src.id }); n++;
    }
    const was = prev.sources?.find(s => s.id === src.id);
    const err = ran ? (ok ? (r.length ? '' : 'no items') : String(r.message).slice(0, 120)) : was?.err || '';
    return { id: src.id, name: src.name, org: src.org, home: src.home, n, ok: !err, ...(err && { err }) };
  });
  return { updated: new Date().toISOString(), sources: status, items };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const sources = JSON.parse(await readFile('sources.json', 'utf8'));
  const prev = JSON.parse(await readFile('data/catalog.json', 'utf8').catch(() => '{}'));
  const only = process.argv.slice(2), results = {};
  for (const src of sources) {
    if (only.length && !only.includes(src.id)) continue;
    try { results[src.id] = await harvest(src); console.log(`${src.id}: ${results[src.id].length}`); }
    catch (e) { results[src.id] = e; console.log(`${src.id}: FAILED ${e.message}`); }
  }
  const cat = merge(sources, results, prev), blocked = await loadBlocker();
  cat.items = cat.items.filter(i => !blocked(i.u));
  await writeFile('data/catalog.json', JSON.stringify(cat).replace(/\},\{"t"/g, '},\n{"t"') + '\n'); // one item a line keeps git diffs small
  console.log(`${cat.items.length} items from ${cat.sources.length} sources`);
}
