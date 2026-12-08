// One-off survey (ia-collections.yml): which Internet Archive collections hold Gandhi books, how many each,
// and how many of those the catalogue already has. Writes data/ia-collections.json and a table to the job summary.
import { readFile, writeFile, appendFile } from 'node:fs/promises';

const src = JSON.parse(await readFile('sources.json', 'utf8')).find(s => s.id === 'ia-books'); // its query already has the Indic titles below; repeating them is harmless
const INDIC = 'गांधी OR गाँधी OR ગાંધી OR ಗಾಂಧಿ OR காந்தி OR గాంధీ OR ഗാന്ധി OR গান্ধী OR "हिंद स्वराज" OR "सत्य के प्रयोग"';
const q = `(${src.q}) OR (title:(${INDIC}) AND mediatype:texts)`;
const get = async u => { for (let n = 0; ; n++) { const r = await fetch(u); if (r.ok) return r.json(); if (n > 4) throw new Error(`${r.status} ${u}`); await new Promise(w => setTimeout(w, 3000 * (n + 1))); } };

const docs = [];
for (let cursor; ;) {
  const p = new URLSearchParams({ q, fields: 'identifier,collection', count: 10000, ...(cursor && { cursor }) });
  const r = await get(`https://archive.org/services/search/v1/scrape?${p}`);
  docs.push(...r.items); cursor = r.cursor;
  if (!cursor) break;
}
const have = new Set(JSON.parse(await readFile('data/catalog.json', 'utf8')).items.map(i => decodeURIComponent(i.u.replace('https://archive.org/details/', ''))));
const by = {};
for (const d of docs) for (const c of [d.collection].flat().filter(Boolean)) (by[c] ??= { id: c, n: 0, have: 0 }).n++, have.has(d.identifier) && by[c].have++;
const top = Object.values(by).sort((a, b) => b.n - a.n).filter(c => c.n >= 5);
for (let i = 0; i < top.length; i += 50) { // collection titles
  const p = new URLSearchParams({ q: `identifier:(${top.slice(i, i + 50).map(c => `"${c.id}"`).join(' OR ')})`, rows: 50, output: 'json' });
  p.append('fl[]', 'identifier'); p.append('fl[]', 'title');
  for (const d of (await get(`https://archive.org/advancedsearch.php?${p}`)).response.docs) top.find(c => c.id === d.identifier).title = [d.title].flat()[0];
}
const out = { checked: new Date().toISOString(), query: q, total: docs.length, inCatalogue: docs.filter(d => have.has(d.identifier)).length, collections: top };
await writeFile('data/ia-collections.json', JSON.stringify(out, null, 1) + '\n');
const table = [`Gandhi books on IA: ${out.total}, in catalogue: ${out.inCatalogue}`, '', '| collection | title | books | in catalogue |', '|---|---|---|---|',
  ...top.map(c => `| ${c.id} | ${(c.title || '').replace(/\|/g, '/')} | ${c.n} | ${c.have} |`)].join('\n');
console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, table + '\n');
