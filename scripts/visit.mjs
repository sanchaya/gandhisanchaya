// Builds data/visit.json, the "Places to visit" layer of the home map, from Wikidata.
// data/visit-places.json lists each place by its English Wikipedia article and a kind (ashram, museum,
// archive, memorial); Wikidata gives its names and descriptions in English, Kannada and Hindi, its
// location, photo and website, so the layer stays up to date as Wikidata improves.
// Run: node scripts/visit.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { text, httpUrl } from './sources.mjs';

const UA = 'GandhiSanchaya/1.0 (+https://github.com/sanchaya/gandhisanchaya)';
const LANGS = ['en', 'kn', 'hi'];
const claim = (e, p) => e.claims?.[p]?.find(c => c.rank !== 'deprecated')?.mainsnak?.datavalue?.value;

// Pure: one Wikidata entity and its list entry -> a place, or null when Wikidata has no location for it.
export function place(e, { wiki, kind }) {
  const ll = claim(e, 'P625');
  if (!ll || !Number.isFinite(ll.latitude) || !Number.isFinite(ll.longitude)) return null;
  const pick = o => Object.fromEntries(LANGS.map(l => [l, text(o?.[l]?.value).slice(0, 200)]).filter(([, v]) => v));
  const image = claim(e, 'P18'), url = httpUrl(claim(e, 'P856'));
  return {
    id: e.id, kind, ll: [+ll.latitude.toFixed(5), +ll.longitude.toFixed(5)],
    name: { en: wiki, ...pick(e.labels) }, about: pick(e.descriptions),
    ...(typeof image === 'string' && { photo: text(image) }),
    ...(url && { url }),
    wiki: Object.fromEntries(LANGS.map(l => [l, httpUrl(e.sitelinks?.[`${l}wiki`]?.url)]).filter(([, v]) => v)),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const list = JSON.parse(await readFile('data/visit-places.json', 'utf8')), out = [];
  for (const entry of list) {
    const q = new URLSearchParams({ action: 'wbgetentities', sites: 'enwiki', titles: entry.wiki, normalize: '1', props: 'labels|descriptions|claims|sitelinks/urls', languages: LANGS.join('|'), sitefilter: LANGS.map(l => `${l}wiki`).join('|'), format: 'json' });
    try {
      const r = await fetch(`https://www.wikidata.org/w/api.php?${q}`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000) });
      const e = Object.values((await r.json()).entities || {})[0];
      const p = e && !e.missing && place(e, entry);
      console.log(`${entry.wiki}: ${p ? p.id : 'not found or no location on Wikidata'}`);
      if (p) out.push(p);
    } catch (err) { console.log(`${entry.wiki}: FAILED ${err.message}`); }
  }
  if (out.length < list.length / 2) throw new Error(`only ${out.length} of ${list.length} places read; keeping the old visit.json`);
  await writeFile('data/visit.json', JSON.stringify(out).replace(/\},\{"id"/g, '},\n{"id"') + '\n');
  console.log(`${out.length} of ${list.length} places`);
}
