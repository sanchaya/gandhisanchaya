// Gathers news about Gandhi into data/news.json, which the News tab loads.
// Today's press (Google News in many languages, GDELT's worldwide monitor) is added to on every run
// and kept for KEEP_DAYS; old newspapers (sources marked "old") are read afresh each time.
// Run: node scripts/news.mjs [source-id ...]   (ids limit the run to those sources)
import { readFile, writeFile } from 'node:fs/promises';
import { item, text, httpUrl, get, READERS, loadBlocker } from './sources.mjs';
const UA = 'GandhiSanchaya/1.0 (+https://github.com/sanchaya/gandhisanchaya)';
import { merge } from './harvest.mjs';

const KEEP_DAYS = 60, KEEP = 2000;
const first = v => (Array.isArray(v) ? v[0] : v);
// Headlines that name Gandhi but are about other Gandhis, the rural jobs scheme or MG Road.
const OFF = /\b(rahul|sonia|priyanka|indira|rajiv|varun|maneka|sanjay|feroze)\b|nrega|\bm\.?\s?g\.? road\b|gandhi road|employment guarantee|राहुल|सोनिया|प्रियंका|इंदिरा|राजीव|मनरेगा|ರಾಹುಲ್|ಸೋನಿಯಾ|ಪ್ರಿಯಾಂಕಾ|ಇಂದಿರಾ|ರಾಜೀವ್|ನರೇಗಾ|ராகுல்|சோனியா|பிரியங்கா|இந்திரா|ராஜீவ்|రాహుల్|సోనియా|ప్రియాంక|ఇందిరా|రాజీవ్|രാഹുൽ|സോണിയ|പ്രിയങ്ക|ഇന്ദിര|രാജീവ്|রাহুল|সোনিয়া|প্রিয়াঙ্কা|ইন্দিরা|রাজীব|રાહુલ|સોનિયા|પ્રિયંકા|ઇન્દિરા|રાજીવ|ৰাহুল|ガンジー乳|ガンジー牛|ਰਾਹੁਲ|ਸੋਨੀਆ|ਪ੍ਰਿਯੰਕਾ|ਇੰਦਰਾ|ਰਾਜੀਵ|راہول|سونیا|پریانکا|اندرا|راجیو/i;
// Feeds match words anywhere in a story, so a headline must itself name Gandhi, and not only a place or school named after him.
const MUST = /gandhi|गांधी|गाँधी|ಗಾಂಧಿ|ಗಾಂಧೀ|காந்தி|గాంధీ|ഗാന്ധി|ગાંધી|গান্ধী|ਗਾਂਧੀ|گاندھی|ガンジー|ガンディー/i;
const NAMED = /gandhi (school|college|university|hospital|colony|nagar|road|marg|stadium|institute|medical|vidyalaya)|गांधी (स्कूल|कॉलोनी|विश्वविद्यालय|केंद्रीय|अस्पताल|मार्ग|नगर|संस्थान|शिक्षण|कॉलेज|चौक|विद्यालय|स्टेडियम|सेतु)/i;

// Any date a source gives, as YYYY-MM-DD (or YYYY when only the year is known).
export function day(v) {
  const s = text(first(v));
  const m = /^(\d{4})(\d\d)(\d\d)T/.exec(s) || /\b(1[89]\d\d|20\d\d)[.-](\d\d)[.-](\d\d)\b/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const t = /^[A-Z][a-z]{2}, \d/.test(s) ? Date.parse(s) : NaN; // RFC 822 (RSS); Date.parse guesses wildly on other text
  return Number.isNaN(t) ? /\b(1[89]\d\d|20\d\d)\b/.exec(s)?.[1] : new Date(t).toISOString().slice(0, 10);
}

export const relevant = t => MUST.test(t) && !OFF.test(t) && !NAMED.test(t);

const site = u => { try { return new URL(u).hostname.replace(/^www\./, '') || undefined; } catch { return undefined; } };

// o: { t, u, d, c (publisher), l, i }. Returns a catalogue item of kind "news" with d (date), h: 1 if historical.
export function newsItem(o, src, today = new Date().toISOString().slice(0, 10)) {
  const it = item({ t: o.t, u: o.u, c: o.c, l: o.l, i: o.i });
  if (!it || (!src.old && !relevant(it.t))) return null;
  const d = day(o.d) || (src.old ? undefined : today);
  const w = site(o.w) || (/^https:\/\/news\.google\.com\//.test(it.u) ? undefined : site(it.u)); // publisher, for a logo when there is no picture
  return { ...it, k: 'news', ...(d && { d, y: +d.slice(0, 4) }), ...(src.old && { h: 1 }), ...(!src.old && w && { w }) };
}

// News search RSS from Google (no pictures) and Bing (a thumbnail, and the publisher's own link).
export function rssItems(xml, src) {
  return xml.split(/<item>/).slice(1).map(x => {
    const tag = n => text((new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`).exec(x)?.[1] || '').replace(/^<!\[CDATA\[|\]\]>$/g, ''));
    const pub = tag('source') || tag('News:Source');
    let t = tag('title'), u = tag('link');
    if (pub && t.endsWith(` - ${pub}`)) t = t.slice(0, -pub.length - 3);
    try { const l = new URL(u); if (l.pathname === '/news/apiclick.aspx') u = l.searchParams.get('url') || u; } catch { /* item() drops a bad link */ }
    return newsItem({ t, u, d: tag('pubDate'), c: pub, l: src.l, i: tag('News:Image'), w: /<source[^>]*\burl="([^"]+)"/.exec(x)?.[1] }, src);
  }).filter(Boolean);
}
// Bing News search RSS, past week, three pages. src: { q, mkt, l }
async function bing(src) {
  const out = [];
  for (const first of [1, 11, 21]) out.push(...rssItems(await get(`https://www.bing.com/news/search?${new URLSearchParams({ q: src.q, setmkt: src.mkt, first, qft: 'interval="8"', format: 'RSS' })}`, 'text'), src));
  return out;
}
const gnews = async src => rssItems(await get(`https://news.google.com/rss/search?${new URLSearchParams({ q: src.q, hl: src.hl, gl: src.gl, ceid: src.ceid })}`, 'text'), src);

// GDELT DOC 2.0: news monitored worldwide in 65 languages. src: { q, timespan? }
export const gdeltItems = (j, src) => (j.articles || []).map(a => newsItem({
  t: a.title, u: a.url, d: a.seendate, l: a.language, i: a.socialimage, c: [a.domain, a.sourcecountry].filter(Boolean).join(' · '),
}, src)).filter(Boolean);
const gdelt = async src => gdeltItems(await get(`https://api.gdeltproject.org/api/v2/doc/doc?${new URLSearchParams({ query: src.q, mode: 'artlist', format: 'json', maxrecords: 250, sort: 'datedesc', timespan: src.timespan || '2d' })}`), src);

// Library of Congress, Chronicling America (US newspapers). src: { q, from, to, max }
export const locItems = (j, src) => (j.results || []).map(r => newsItem({
  t: String(r.title || '').replace(/^Image \d+ of /, ''), u: r.url || r.id, d: r.date, c: r.partof_title, l: r.language, i: String(first(r.image_url) || '').replace(/^\/\//, 'https://'),
}, src)).filter(Boolean);
async function loc(src) {
  const out = [], max = src.max || 300;
  for (let sp = 1; out.length < max; sp++) {
    const j = await get(`https://www.loc.gov/collections/chronicling-america/?${new URLSearchParams({ dl: 'page', qs: src.q, ops: 'AND', start_date: src.from, end_date: src.to, c: 100, sp, fo: 'json' })}`);
    out.push(...locItems(j, src));
    if (!j.pagination?.next || !j.results?.length) break;
  }
  return out.slice(0, max);
}

// Gallica (Bibliothèque nationale de France) SRU, press issues. src: { q (CQL), max }
export function gallicaItems(xml, src) {
  return xml.split(/<srw:record>/).slice(1).map(x => {
    const all = n => [...x.matchAll(new RegExp(`<dc:${n}[^>]*>([\\s\\S]*?)</dc:${n}>`, 'g'))].map(m => text(m[1]));
    const u = all('identifier').find(s => /^https?:\/\/gallica\.bnf\.fr\/ark:/.test(s));
    return newsItem({ t: all('title')[0], u, d: all('date')[0], c: all('publisher')[0], l: all('language')[0], i: u && `${u}.thumbnail` }, src);
  }).filter(Boolean);
}
async function gallica(src) {
  const out = [], max = src.max || 200;
  for (let start = 1; out.length < max; start += 50) {
    const xml = await get(`https://gallica.bnf.fr/SRU?${new URLSearchParams({ operation: 'searchRetrieve', version: '1.2', query: src.q, startRecord: start, maximumRecords: 50 })}`, 'text');
    const got = gallicaItems(xml, src);
    out.push(...got);
    if (got.length < 50) break;
  }
  return out.slice(0, max);
}

// Europeana newspapers. src: { q, max }. A free key in EUROPEANA_KEY lifts the shared demo key's limits.
export const europeanaItems = (j, src) => (j.items || []).map(x => newsItem({
  t: first(x.title), u: x.guid, d: first(x.year) || first(x.title), c: first(x.dataProvider), l: first(x.language), i: first(x.edmPreview),
}, src)).filter(Boolean);
async function europeana(src) {
  const out = [], max = src.max || 200;
  for (let start = 1; out.length < max; start += 100) {
    const j = await get(`https://api.europeana.eu/record/v2/search.json?${new URLSearchParams({ wskey: process.env.EUROPEANA_KEY || 'api2demo', query: src.q, theme: 'newspaper', rows: 100, start })}`);
    if (!j.success && j.error) throw new Error(j.error);
    const got = europeanaItems(j, src);
    out.push(...got);
    if ((j.items || []).length < 100) break;
  }
  return out.slice(0, max);
}

// Internet Archive scans (Gandhi's own journals: Indian Opinion, Young India, Navajivan, Harijan).
const ia = async src => (await READERS.ia(src)).map(i => newsItem({ t: i.t, u: i.u, d: String(i.y || ''), c: i.c, l: i.l, i: i.i }, src)).filter(Boolean);

export const NEWS_READERS = { bing, gnews, gdelt, loc, gallica, europeana, ia };

// The preview picture a news page gives for sharing (og:image / twitter:image), as an absolute http(s) link.
export function pagePicture(html, base) {
  for (const tag of html.slice(0, 300000).match(/<meta\b[^>]*>/gi) || []) {
    if (!/(property|name)\s*=\s*["']?(og:image|og:image:url|twitter:image)["'\s>]/i.test(tag)) continue;
    const c = /content\s*=\s*("([^"]*)"|'([^']*)')/i.exec(tag);
    try { const u = httpUrl(new URL(text(c?.[2] ?? c?.[3] ?? ''), base).href); if (u) return u; } catch { /* next tag */ }
  }
}
// Fills in pictures for new items that came without one, a few pages at a time; a page that fails just stays without.
async function addPictures(items, limit = 250) {
  const todo = items.filter(i => !i.i && !/^https:\/\/news\.google\.com\//.test(i.u)).slice(0, limit); // Google's links are redirects with no picture
  const work = async () => {
    for (let it; (it = todo.shift());) {
      try {
        const r = await fetch(it.u, { headers: { 'user-agent': UA, accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(10000) });
        const p = r.ok && /html/.test(r.headers.get('content-type') || '') && pagePicture(await r.text(), r.url);
        if (p) it.i = p.replace(/^http:/, 'https:');
      } catch { /* leave it without a picture */ }
    }
  };
  await Promise.all(Array.from({ length: 8 }, work));
}

// Pure: today's press piles up run after run (newest copy of a headline wins) and ages out after KEEP_DAYS;
// old newspapers are replaced each run, or kept as they were when their source fails.
export function build(sources, results, prev, now = Date.now()) {
  const cutoff = new Date(now - KEEP_DAYS * 864e5).toISOString().slice(0, 10);
  const old = Object.groupBy(prev.items || [], i => i.s);
  const res = { ...results };
  for (const src of sources) if (!src.old && Array.isArray(res[src.id])) res[src.id] = [...res[src.id], ...(old[src.id] || []).filter(i => relevant(i.t))];
  const cat = merge(sources, res, prev), seen = new Set();
  // when two editions carry a headline, the copy with a picture is kept
  const fresh = cat.items.sort((a, b) => !a.i - !b.i).filter(i => !i.h && i.d >= cutoff && !seen.has(i.t.toLowerCase()) && seen.add(i.t.toLowerCase()))
    .sort((a, b) => b.d.localeCompare(a.d)).slice(0, KEEP);
  const past = cat.items.filter(i => i.h).sort((a, b) => (a.d || '9').localeCompare(b.d || '9'));
  cat.items = [...fresh, ...past];
  const n = Object.groupBy(cat.items, i => i.s);
  for (const s of cat.sources) s.n = n[s.id]?.length || 0;
  return cat;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const sources = JSON.parse(await readFile('news-sources.json', 'utf8'));
  const prev = JSON.parse(await readFile('data/news.json', 'utf8').catch(() => '{}'));
  const only = process.argv.slice(2), results = {};
  for (const src of sources) {
    if (only.length && !only.includes(src.id)) continue;
    try { results[src.id] = await NEWS_READERS[src.kind](src); console.log(`${src.id}: ${results[src.id].length}`); }
    catch (e) { results[src.id] = e; console.log(`${src.id}: FAILED ${e.message}`); }
    await new Promise(r => setTimeout(r, 1500)); // gentle on shared free APIs (GDELT asks for 5 s between its own calls; there is one)
  }
  const known = new Set((prev.items || []).map(i => i.u));
  await addPictures(Object.values(results).filter(Array.isArray).flat().filter(i => !i.h && !known.has(i.u)));
  const cat = build(sources, results, prev), blocked = await loadBlocker();
  cat.items = cat.items.filter(i => !blocked(i.u)); // takedown requests
  await writeFile('data/news.json', JSON.stringify(cat).replace(/\},\{"t"/g, '},\n{"t"') + '\n');
  console.log(`${cat.items.length} news items from ${cat.sources.length} sources`);
}
