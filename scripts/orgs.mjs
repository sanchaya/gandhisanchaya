// Builds data/orgs.json for the Organisations tab: the list in orgs.json (hand-made, plus organisations
// that added themselves through the issue form), then every organisation on Wikidata that Gandhi founded
// or that is named after him (schools, hospitals and companies left out). Each gets a country, state
// and district for browsing, named in English, Kannada and Hindi: data/regions.json first, then Wikidata labels.
// Run: node scripts/orgs.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { text, httpUrl } from './sources.mjs';
import { pagePicture } from './news.mjs';

const UA = 'GandhiSanchaya/1.0 (+https://github.com/sanchaya/gandhisanchaya)';
const LANGS = ['en', 'kn', 'hi'];
const values = (e, p) => (e?.claims?.[p] || []).filter(c => c.rank !== 'deprecated').map(c => c.mainsnak?.datavalue?.value).filter(Boolean);
// "Wardha district" / "ವರ್ಧಾ ಜಿಲ್ಲೆ" / "वर्धा ज़िला" -> "Wardha", so Wikidata and the hand-made list name a district alike
const bare = s => text(s).replace(/\s+(district|ಜಿಲ್ಲೆ|जिला|ज़िला|जनपद)$/i, '');
const labels = e => Object.fromEntries(LANGS.map(l => [l, bare(e?.labels?.[l]?.value).slice(0, 150)]).filter(([, v]) => v));
const https = u => httpUrl(u)?.replace(/^http:/, 'https:'); // the page links only https
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

// Gandhi (Q1001) founded it, or it is named after him and is directly typed as an organisation, foundation, trust-like
// nonprofit, museum, library, archive or institute (a subclass walk times out on the query service).
export const SPARQL = `SELECT DISTINCT ?item WHERE {
  { ?item wdt:P112 wd:Q1001 } UNION { ?item wdt:P138 wd:Q1001 ; wdt:P31 ?t .
    VALUES ?t { wd:Q43229 wd:Q157031 wd:Q163740 wd:Q79913 wd:Q708676 wd:Q33506 wd:Q31855 wd:Q7075 wd:Q166118 wd:Q1664720 wd:Q2085381 } }
  ?item wdt:P17 ?country . ?country wdt:P31 wd:Q3624078 .
}`; // a country that exists today, so events of the British Raj stay out

// Pure: walks "located in" (P131) up from an entity. get(qid) gives a fetched entity or undefined.
// The top of the chain below the country is the state, the one under it (or one called "... district") the district.
export function locate(e, get) {
  const country = get(values(e, 'P17')[0]?.id), chain = [], seen = new Set([e.id]);
  for (let cur = e; chain.length < 8;) {
    const next = get(values(cur, 'P131')[0]?.id);
    if (!next || seen.has(next.id) || next.id === country?.id) break;
    seen.add(next.id); chain.push(next); cur = next;
  }
  const state = chain.at(-1), district = chain.slice(0, -1).find(x => /\sdistrict$/i.test(x.labels?.en?.value || '')) || chain.at(-2);
  return { country: labels(country), state: labels(state), district: labels(district), place: chain[0] && chain[0] !== district && chain[0] !== state ? labels(chain[0]) : {} };
}

// Pure: a hand-made orgs.json entry, with its Wikidata entity when it has one -> an organisation for the page.
export function fromList(o, e, get) {
  const w = e ? locate(e, get) : { country: {}, state: {}, district: {}, place: {} };
  const name = { ...labels(e), en: o.name }, about = Object.fromEntries(LANGS.map(l => [l, text(e?.descriptions?.[l]?.value).slice(0, 200)]).filter(([, v]) => v));
  if (o.about) about.en = o.about;
  const url = https(o.url) || https(values(e, 'P856')[0]), wiki = https(e?.sitelinks?.enwiki?.url);
  const c = values(e, 'P625')[0], ll = o.ll || (Number.isFinite(c?.latitude) && [+c.latitude.toFixed(4), +c.longitude.toFixed(4)]);
  const photo = [o.photo, values(e, 'P154')[0], values(e, 'P18')[0]].find(v => typeof v === 'string'); // a Commons file: logo, else a picture
  return { id: e?.id || 'list-' + slug(o.name), name, ...(Object.keys(about).length && { about }), ...(url && { url }), ...(wiki && { wiki }), ...(photo && { photo: text(photo) }), ...(ll && { ll }),
    loc: [o.country || w.country.en || '', o.state || w.state.en || '', o.district || w.district.en || ''],
    ...(o.place ? { place: { en: o.place } } : w.place.en && { place: w.place }), list: true, _regions: [w.country, w.state, w.district] };
}

// founded by or named after Gandhi on Wikidata, but not a Gandhian organisation
const NOT_ORG = /hospital|medical|college|school|satyagraha|movement|march/i;

// Pure: an entity Wikidata found -> an organisation, or null without an English name or a country.
export function fromWikidata(e, get) {
  const o = fromList({ name: bare(e.labels?.en?.value) }, e, get);
  delete o.list;
  return o.name.en && o.loc[0] && !NOT_ORG.test(o.name.en) ? o : null;
}

// Pure: English region name -> its Kannada and Hindi names, the hand-made ones winning over Wikidata's.
export function regionNames(orgs, hand) {
  const names = {};
  for (const o of orgs) for (const r of o._regions || []) if (r.en && (r.kn || r.hi)) names[r.en] = { ...r, ...names[r.en] };
  for (const v of Object.values(names)) delete v.en;
  return { ...names, ...hand };
}

// The Wikidata query service answers 500/504 now and then, so a failed call is tried three times.
async function getJson(url, accept = 'application/json') {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, accept }, signal: AbortSignal.timeout(120000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (err) {
      if (attempt === 3) throw err;
      console.log(`${new URL(url).host}: ${err.message}, trying again`);
      await new Promise(ok => setTimeout(ok, attempt * 20000));
    }
  }
}

// Organisations with a website but no Commons picture get the picture their home page gives for sharing.
async function addPictures(orgs) {
  const todo = orgs.filter(o => o.url && !o.photo);
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let o; (o = todo.shift());) {
      try {
        const r = await fetch(o.url, { headers: { 'user-agent': UA, accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(15000) });
        const p = r.ok && /html/.test(r.headers.get('content-type') || '') && pagePicture(await r.text(), r.url);
        if (p) o.pic = p.replace(/^http:/, 'https:');
      } catch { /* stays without a picture */ }
    }
  }));
}

const cache = new Map(), get = id => cache.get(id);
async function fetchEntities(params) {
  const q = new URLSearchParams({ action: 'wbgetentities', props: 'labels|descriptions|claims|sitelinks/urls', languages: LANGS.join('|'), sitefilter: 'enwiki', format: 'json', ...params });
  const r = await getJson(`https://www.wikidata.org/w/api.php?${q}`);
  if (r.error) throw new Error(r.error.info || r.error.code);
  const found = Object.values(r.entities || {}).filter(e => !e.missing && e.id);
  for (const e of found) cache.set(e.id, e);
  return found;
}
// fetches the entities, then the places they are in, level by level, so locate() finds them all in the cache
async function withPlaces(ids) {
  for (let level = 0, want = ids; want.length && level < 8; level++) {
    for (let i = 0; i < want.length; i += 50) await fetchEntities({ ids: want.slice(i, i + 50).join('|') });
    const got = want.map(get).filter(Boolean);
    want = [...new Set(got.flatMap(e => [...values(e, 'P131'), ...values(e, 'P17')].map(v => v.id)))].filter(id => id && !cache.has(id));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const list = JSON.parse(await readFile('orgs.json', 'utf8')), hand = JSON.parse(await readFile('data/regions.json', 'utf8'));
  const old = JSON.parse(await readFile('data/orgs.json', 'utf8').catch(() => '{"orgs":[]}'));
  const byTitle = {};
  try {
    const titles = list.filter(o => o.wiki).map(o => o.wiki);
    for (let i = 0; i < titles.length; i += 50) {
      for (const e of await fetchEntities({ sites: 'enwiki', titles: titles.slice(i, i + 50).join('|') })) {
        const t = e.sitelinks?.enwiki?.title;
        if (t) byTitle[t] = e;
      }
    }
    await withPlaces(Object.values(byTitle).map(e => e.id));
  } catch (err) { console.log(`listed organisations on Wikidata: FAILED ${err.message}`); }
  for (const o of list) if (o.wiki && !byTitle[o.wiki]) console.log(`${o.wiki}: not on Wikidata under this English Wikipedia title`);
  const orgs = list.map(o => fromList(o, byTitle[o.wiki], get)), seen = new Set(orgs.map(o => o.id)), urls = new Set(orgs.map(o => o.url).filter(Boolean));
  try {
    const ids = (await getJson(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(SPARQL)}`, 'application/sparql-results+json')).results.bindings
      .map(b => b.item.value.split('/').pop()).filter(id => /^Q\d+$/.test(id) && !seen.has(id));
    await withPlaces(ids);
    const names = new Set(orgs.map(o => o.name.en.toLowerCase()));
    const found = ids.map(id => get(id) && fromWikidata(get(id), get)).filter(o => o && !urls.has(o.url) && !names.has(o.name.en.toLowerCase()));
    orgs.push(...found);
    console.log(`from Wikidata: ${found.length} more`);
  } catch (err) {
    const keep = old.orgs.filter(o => !o.list && !seen.has(o.id));
    orgs.push(...keep);
    console.log(`Wikidata query FAILED ${err.message}; kept the ${keep.length} found last time`);
  }
  // for the map: organisations with no location of their own sit at their town or district, when data/places.json knows it
  const gaz = JSON.parse(await readFile('data/places.json', 'utf8'));
  for (const o of orgs) if (!o.ll) { const g = [o.place?.en, o.loc[2]].map(k => gaz[k]).find(Array.isArray); if (g) o.ll = g.slice(0, 2); }
  await addPictures(orgs);
  console.log(`on the map: ${orgs.filter(o => o.ll).length}; pictures: ${orgs.filter(o => o.photo).length} from Commons, ${orgs.filter(o => o.pic).length} from websites`);
  const names = { ...old.names, ...regionNames(orgs, hand) };
  for (const o of orgs) delete o._regions;
  const per = Object.groupBy(orgs, o => o.loc[0]); // countries with most organisations first (India), then by state and district
  orgs.sort((a, b) => per[b.loc[0]].length - per[a.loc[0]].length || a.loc.join('|').localeCompare(b.loc.join('|')) || a.name.en.localeCompare(b.name.en));
  await writeFile('data/orgs.json', '{"names":' + JSON.stringify(names) + ',\n"orgs":[\n' + orgs.map(o => JSON.stringify(o)).join(',\n') + '\n]}\n');
  console.log(`${orgs.length} organisations in ${new Set(orgs.map(o => o.loc[0])).size} countries`);
}
