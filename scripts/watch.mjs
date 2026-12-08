// Builds data/watch.json for the Watch & listen page from the hand list in watch.json, plus:
// films and TV series about Gandhi from Wikidata (with free copies on Internet Archive, Commons or YouTube),
// new Gandhi videos from the listed YouTube channels' feeds, and Gandhi podcast episodes from the
// Apple Podcasts search. All of these need no key. Every hand-listed link is checked; a gone one is hidden.
// Films with a copy on Internet Archive or Commons also go on TV (player.js reads "play").
// Run: node scripts/watch.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { text, httpUrl } from './sources.mjs';
import { relevant, pagePicture } from './news.mjs';
import { gone } from './check-links.mjs';

const UA = 'GandhiSanchaya/1.0 (+https://github.com/sanchaya/gandhisanchaya)';
const LANGS = ['en', 'kn', 'hi'];
const KEEP = 200; // newest videos and episodes kept; feeds only show their latest, so the lists grow run by run
const values = (e, p) => (e?.claims?.[p] || []).filter(c => c.rank !== 'deprecated').map(c => c.mainsnak?.datavalue?.value).filter(Boolean);
const tr = (e, f, n) => Object.fromEntries(LANGS.map(l => [l, text(e?.[f]?.[l]?.value).slice(0, n)]).filter(([, v]) => v));
const https = u => httpUrl(u)?.replace(/^http:/, 'https:');

// Films, documentaries and TV series whose subject, depicted person or character is Gandhi (Q1001), or where an actor plays him.
export const SPARQL = `SELECT DISTINCT ?item ?series WHERE {
  { ?item wdt:P921 wd:Q1001 } UNION { wd:Q1001 wdt:P1441 ?item } UNION { ?item wdt:P180 wd:Q1001 } UNION { ?item wdt:P674 wd:Q1001 } UNION { ?item p:P161/pq:P453 wd:Q1001 }
  { ?item wdt:P31/wdt:P279* wd:Q11424 . BIND(false AS ?series) } UNION { ?item wdt:P31/wdt:P279* wd:Q5398426 . BIND(true AS ?series) }
}`;

// Pure: a Wikidata entity -> a film or series for the page, or null without an English name.
export function fromWikidata(e) {
  const name = tr(e, 'labels', 150), mul = text(e.labels?.mul?.value).slice(0, 150);
  if (!name.en && mul) name.en = mul; // Wikidata keeps a name shared by many languages, such as "Gandhi", only under "mul"
  if (!name.en) return null;
  const year = values(e, 'P577').map(v => +/^[+-]?(\d{4})/.exec(v.time)?.[1]).filter(Boolean).sort()[0];
  const pic = values(e, 'P18')[0], imdb = values(e, 'P345')[0], ia = values(e, 'P724')[0], commons = values(e, 'P10')[0], yt = values(e, 'P1651')[0];
  const about = tr(e, 'descriptions', 200), wiki = https(e.sitelinks?.enwiki?.url);
  return { id: e.id, name, ...(Object.keys(about).length && { about }), ...(year && { y: String(year) }), ...(typeof pic === 'string' && { i: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(pic.replace(/ /g, '_'))}?width=400` }),
    ...(wiki && { wiki }), ...(/^tt\d+$/.test(imdb || '') && { imdb: `https://www.imdb.com/title/${imdb}/` }),
    ...(/^[\w.-]+$/.test(ia || '') && { ia: `https://archive.org/details/${ia}` }),
    ...(typeof commons === 'string' && { commons: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(commons.replace(/ /g, '_'))}` }),
    ...(/^[\w-]{11}$/.test(yt || '') && { yt: `https://www.youtube.com/watch?v=${yt}` }) };
}

// Pure: films with a free copy TV can play -> catalogue-style video items.
export const playable = films => films.filter(f => f.ia || f.commons).map(f => ({ t: f.name.en, u: f.ia || f.commons, k: 'video', ...(f.y && { y: +f.y }), c: f.ia ? 'Internet Archive' : 'Wikimedia Commons' }));

// Pure: a YouTube channel's feed (videos.xml) -> its Gandhi videos.
export function ytVideos(xml, ch) {
  return xml.split('<entry>').slice(1).map(x => {
    const id = /<yt:videoId>([\w-]{11})</.exec(x)?.[1], t = text(/<title>([\s\S]*?)<\/title>/.exec(x)?.[1]).slice(0, 200);
    return id && t && relevant(t) ? { t, u: `https://www.youtube.com/watch?v=${id}`, i: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, d: /<published>(\d{4}-\d\d-\d\d)/.exec(x)?.[1], ch: ch.name } : null;
  }).filter(Boolean);
}

// Podcast search finds every Gandhi by name, so an episode must name the Mahatma or his world, and crude titles are left out.
const MAHATMA = /mahatma|gandhiji|gandhian|bapu|satyagraha|salt march|non-?violen|ahimsa|godse|ambedkar|nehru|india|गांधी|ಗಾಂಧಿ|gandhi['’]?s (life|legacy|ideas|politics|vision|salt)|^gandhi\b/i;
const CRUDE = /boner|vulva|\bnut\b|scumbag|sex|f\*ck|dark true story/i;
// Pure: an Apple Podcasts search answer -> Gandhi episodes, without the shows or episodes in skip.
export const episodes = (j, skip = []) => (j?.results || []).map(r => {
  const t = text(r.trackName).slice(0, 200), u = https(r.trackViewUrl), show = text(r.collectionName).slice(0, 120);
  return t && u && relevant(t) && MAHATMA.test(t) && !CRUDE.test(t) && !skip.includes(show) && !skip.includes(t) ? { t, u, show, d: String(r.releaseDate || '').slice(0, 10), ...(https(r.artworkUrl160) && { i: https(r.artworkUrl160) }) } : null;
}).filter(Boolean);

// Pure: this run's items over last run's, newest first, one per link, at most KEEP.
export const merge = (fresh, old = []) => [...new Map([...old, ...fresh].map(x => [x.u, x])).values()].sort((a, b) => (b.d || '').localeCompare(a.d || '')).slice(0, KEEP);

async function fetchText(url, ms = 60000) {
  const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'en' }, redirect: 'follow', signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
  return r.text();
}
const json = async u => JSON.parse(await fetchText(u, 120000));

const cache = new Map();
async function entities(params) {
  const q = new URLSearchParams({ action: 'wbgetentities', props: 'labels|descriptions|claims|sitelinks/urls', languages: [...LANGS, 'mul'].join('|'), sitefilter: 'enwiki', format: 'json', ...params });
  const found = Object.values((await json(`https://www.wikidata.org/w/api.php?${q}`)).entities || {}).filter(e => !e.missing && e.id);
  for (const e of found) cache.set(e.id, e);
  return found;
}

// A hand-listed link, and its page's share picture: gone (404, 410, no such host) is hidden; other failures are kept, as in check-links.mjs.
async function look(u) {
  try {
    const html = await fetchText(u, 30000);
    // without og:image (YouTube may leave it out), a channel's avatar
    const avatar = /"avatar":\{"thumbnails":\[\{"url":"(https:\/\/yt3\.[\w.]+\/[\w\/=-]+)/.exec(html)?.[1];
    return { ok: true, about: /gandhi|गांधी|ಗಾಂಧಿ/i.test(html), i: pagePicture(html, u) || avatar };
  } catch (e) {
    return { ok: !gone(/ENOTFOUND/.test(e.cause?.code || '') ? 'nohost' : e.status), why: e.status || e.cause?.code || e.message };
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const hand = JSON.parse(await readFile('watch.json', 'utf8'));
  const old = JSON.parse(await readFile('data/watch.json', 'utf8').catch(() => '{}'));
  const out = { built: new Date().toISOString().slice(0, 10) };

  // Hand-listed links, checked
  for (const sec of ['sites', 'series', 'podcasts', 'youtube']) {
    out[sec] = [];
    for (const x of hand[sec]) {
      const url = x.url || `https://www.youtube.com/${x.yt}`, r = await look(url);
      console.log(`${sec}: ${x.name}: ${r.ok ? (r.about === false ? 'up, but the page does not say Gandhi' : 'ok') : 'GONE'} ${r.why || ''}`);
      out[sec].push({ ...x, url, ...(r.i && { i: r.i.replace(/^http:/, 'https:') }), ...(!r.ok && { gone: 1 }) });
    }
  }

  // Films and series from Wikidata, the hand-listed films always in
  try {
    const listed = [];
    for (let i = 0; i < hand.films.length; i += 50) listed.push(...await entities({ sites: 'enwiki', titles: hand.films.slice(i, i + 50).join('|') }));
    const listedTitles = new Set(listed.map(e => e.sitelinks?.enwiki?.title));
    for (const t of hand.films) if (!listedTitles.has(t)) console.log(`film "${t}": not on Wikidata under this English Wikipedia title`);
    const rows = (await json(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(SPARQL)}`)).results.bindings;
    const series = new Set(rows.filter(b => b.series?.value === 'true').map(b => b.item.value.split('/').pop()));
    const ids = [...new Set(rows.map(b => b.item.value.split('/').pop()))].filter(id => /^Q\d+$/.test(id) && !cache.has(id));
    for (let i = 0; i < ids.length; i += 50) await entities({ ids: ids.slice(i, i + 50).join('|') });
    const all = [...cache.values()].filter(e => !hand.skip.includes(e.id)).map(e => [e.id, fromWikidata(e)]).filter(([, f]) => f);
    const byYear = (a, b) => (a.y || '9999').localeCompare(b.y || '9999') || a.name.en.localeCompare(b.name.en);
    out.films = all.filter(([id]) => !series.has(id)).map(([, f]) => f).sort(byYear);
    const handWiki = new Set(out.series.map(s => s.url));
    out.wdSeries = all.filter(([id, f]) => series.has(id) && !handWiki.has(f.wiki)).map(([, f]) => f).sort(byYear);
    console.log(`Wikidata: ${out.films.length} films (${playable(out.films).length} free to play), ${out.wdSeries.length} series`);
  } catch (err) {
    out.films = old.films || []; out.wdSeries = old.wdSeries || [];
    console.log(`Wikidata FAILED ${err.message}; kept last time's ${out.films.length} films`);
  }
  for (const f of [...out.films, ...out.wdSeries]) if (!f.i && f.wiki) f.i = (await look(f.wiki)).i || old.films?.find(o => o.id === f.id)?.i;
  out.play = playable(out.films);

  // New Gandhi videos from the YouTube channels' feeds
  const fresh = [];
  for (const ch of out.youtube.filter(c => !c.gone)) {
    try {
      const id = /^UC[\w-]{22}$/.test(ch.yt) ? ch.yt : /"(?:externalId|channelId)":"(UC[\w-]{22})"/.exec(await fetchText(ch.url))?.[1];
      if (!id) throw new Error('no channel id on the channel page');
      const v = ytVideos(await fetchText(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`), ch);
      fresh.push(...v);
      console.log(`YouTube ${ch.name}: ${v.length} Gandhi videos in the latest feed`);
    } catch (err) { console.log(`YouTube ${ch.name}: FAILED ${err.message}`); }
  }
  out.videos = merge(fresh, old.videos);

  // Gandhi podcast episodes from Apple Podcasts search
  const eps = [];
  for (const term of ['Mahatma Gandhi', 'Gandhi']) {
    try { eps.push(...episodes(await json(`https://itunes.apple.com/search?${new URLSearchParams({ term, media: 'podcast', entity: 'podcastEpisode', limit: '200' })}`), hand.skip)); } catch (err) { console.log(`Apple Podcasts "${term}": FAILED ${err.message}`); }
  }
  const handEps = new Set(out.podcasts.map(p => p.url));
  out.episodes = merge(eps.filter(e => !handEps.has(e.u)), (old.episodes || []).filter(e => episodes({ results: [{ trackName: e.t, trackViewUrl: e.u, collectionName: e.show }] }, hand.skip).length));
  console.log(`podcasts: ${eps.length} episodes found this run, ${out.episodes.length} kept`);

  await writeFile('data/watch.json', JSON.stringify(out, null, 1) + '\n');
}
