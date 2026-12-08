// Builds data/visit.json, the "Places to visit" layer of the home map, from Wikidata: the hand-picked list below,
// then Gandhi statues, memorials, museums and gardens worldwide.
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

// Every Gandhi statue, memorial, museum, monument and garden in the world that Wikidata knows with a location:
// anything that commemorates (P547) or depicts (P180) Mahatma Gandhi (Q1001), and museums,
// memorials, monuments, parks and gardens named after him (P138). Roads, schools and the like are left out.
const KIND = { Q179700: 'statue', Q860861: 'statue', Q241045: 'statue', Q33506: 'museum', Q22698: 'garden', Q1107656: 'garden', Q4989906: 'memorial', Q5003624: 'memorial' };
export const SPARQL = `SELECT ?item (SAMPLE(?c) AS ?coord) (SAMPLE(?k) AS ?kind) (SAMPLE(?img) AS ?image) (SAMPLE(?web) AS ?site)
  (SAMPLE(?en) AS ?name_en) (SAMPLE(?kn) AS ?name_kn) (SAMPLE(?hi) AS ?name_hi) (SAMPLE(?den) AS ?about_en) (SAMPLE(?dkn) AS ?about_kn) (SAMPLE(?dhi) AS ?about_hi) (SAMPLE(?wen) AS ?wiki_en) WHERE {
  { ?item wdt:P547 wd:Q1001 } UNION { ?item wdt:P180 wd:Q1001 }
  UNION { ?item wdt:P138 wd:Q1001 . VALUES ?k0 { ${Object.keys(KIND).map(q => 'wd:' + q).join(' ')} } ?item wdt:P31/wdt:P279? ?k0 }
  ?item wdt:P625 ?c .
  OPTIONAL { VALUES ?k { ${Object.keys(KIND).map(q => 'wd:' + q).join(' ')} } ?item wdt:P31/wdt:P279? ?k }
  OPTIONAL { ?item wdt:P18 ?img } OPTIONAL { ?item wdt:P856 ?web }
  OPTIONAL { ?item rdfs:label ?en FILTER(LANG(?en) = "en") } OPTIONAL { ?item rdfs:label ?kn FILTER(LANG(?kn) = "kn") } OPTIONAL { ?item rdfs:label ?hi FILTER(LANG(?hi) = "hi") }
  OPTIONAL { ?item schema:description ?den FILTER(LANG(?den) = "en") } OPTIONAL { ?item schema:description ?dkn FILTER(LANG(?dkn) = "kn") } OPTIONAL { ?item schema:description ?dhi FILTER(LANG(?dhi) = "hi") }
  OPTIONAL { ?wen schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> }
} GROUP BY ?item`;

// Pure: one SPARQL result row -> a place, or null without a usable location or name.
export function fromRow(r) {
  const v = k => r[k]?.value, m = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(v('coord') || ''), id = (v('item') || '').split('/').pop();
  const name = Object.fromEntries(LANGS.map(l => [l, text(v(`name_${l}`)).slice(0, 200)]).filter(([, x]) => x));
  if (!m || !/^Q\d+$/.test(id) || !name.en) return null;
  const about = Object.fromEntries(LANGS.map(l => [l, text(v(`about_${l}`)).slice(0, 200)]).filter(([, x]) => x));
  const photo = decodeURIComponent((v('image') || '').split('/Special:FilePath/')[1] || '').replace(/_/g, ' '), url = httpUrl(v('site')), wen = httpUrl(v('wiki_en'));
  return { id, kind: KIND[(v('kind') || '').split('/').pop()] || 'memorial', ll: [+(+m[2]).toFixed(5), +(+m[1]).toFixed(5)], name, about,
    ...(photo && { photo: text(photo) }), ...(url && { url }), wiki: wen ? { en: wen } : {} };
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
  const listed = out.length;
  // Retry once: the query endpoint times out now and then. On failure keep last week's worldwide places.
  for (let attempt = 1; attempt <= 2; attempt++) try {
    const r = await fetch(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(SPARQL)}`, { headers: { 'user-agent': UA, accept: 'application/sparql-results+json' }, signal: AbortSignal.timeout(120000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const seen = new Set(out.map(p => p.id));
    for (const row of (await r.json()).results.bindings) { const p = fromRow(row); if (p && !seen.has(p.id)) { seen.add(p.id); out.push(p); } }
    console.log(`worldwide from Wikidata: ${out.length - listed} more`);
    break;
  } catch (err) {
    console.log(`worldwide query FAILED ${err.message}`);
    if (attempt === 2) {
      const ids = new Set(out.map(p => p.id)), named = new Set(list.map(e => e.wiki));
      const old = JSON.parse(await readFile('data/visit.json', 'utf8').catch(() => '[]')).filter(p => !ids.has(p.id) && !named.has(p.name?.en));
      out.push(...old); console.log(`kept ${old.length} worldwide places from the last run`);
    }
  }
  if (listed < list.length / 2) throw new Error(`only ${out.length} of ${list.length} places read; keeping the old visit.json`);
  await writeFile('data/visit.json', JSON.stringify(out).replace(/\},\{"id"/g, '},\n{"id"') + '\n');
  console.log(`${out.length} of ${list.length} places`);
}
