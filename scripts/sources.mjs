// Readers for each kind of source. Each returns plain items: { t, u, k, i?, y?, c?, l? }
// (title, url, kind, thumbnail, year, creator, language). Everything a source returns is untrusted:
// text comes out plain, links only as http(s) URLs.

export const KINDS = ['book', 'manuscript', 'audio', 'video', 'photo', 'stamp', 'article', 'other'];
const UA = 'GandhiSanchaya/1.0 (+https://github.com/sanchaya/gandhisanchaya)';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const text = s => String(s ?? '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(parseInt(e.slice(e[1].toLowerCase() === 'x' ? 2 : 1), e[1].toLowerCase() === 'x' ? 16 : 10) || 32) : ENT[e.toLowerCase()] ?? m)
  .replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim();

export function httpUrl(s) {
  try { const u = new URL(String(s ?? '').trim()); return /^https?:$/.test(u.protocol) && !u.username && !u.password && u.href.length <= 800 ? u.href : null; } catch { return null; }
}
const first = v => (Array.isArray(v) ? v[0] : v);
const year = v => { const m = /\b(1[5-9]\d\d|20\d\d)\b/.exec(text(first(v))); return m ? +m[1] : undefined; };
const kindOf = (k, fallback) => (KINDS.includes(String(k).toLowerCase()) ? String(k).toLowerCase() : fallback);

// Language codes and names sources use, shown as one name.
const LANGS = { es: 'Spanish', spa: 'Spanish', pt: 'Portuguese', por: 'Portuguese', it: 'Italian', ita: 'Italian', nl: 'Dutch', dut: 'Dutch', nld: 'Dutch', ja: 'Japanese', jpn: 'Japanese', en: 'English', eng: 'English', hi: 'Hindi', hin: 'Hindi', gu: 'Gujarati', guj: 'Gujarati', kn: 'Kannada', kan: 'Kannada', ta: 'Tamil', tam: 'Tamil', te: 'Telugu', tel: 'Telugu', ml: 'Malayalam', mal: 'Malayalam', mr: 'Marathi', mar: 'Marathi', bn: 'Bengali', ben: 'Bengali', ur: 'Urdu', urd: 'Urdu', or: 'Odia', ori: 'Odia', pa: 'Punjabi', pan: 'Punjabi', sa: 'Sanskrit', san: 'Sanskrit', fr: 'French', fre: 'French', fra: 'French', de: 'German', ger: 'German', deu: 'German' };
export const lang = v => { const s = text(first(v)); if (!s) return undefined; return LANGS[s.toLowerCase()] || s.replace(/^./, c => c.toUpperCase()).slice(0, 24); };

export function item(o) {
  const t = text(o.t).slice(0, 300), u = httpUrl(o.u);
  if (!t || !u) return null;
  const r = { t, u, k: kindOf(o.k, 'other') };
  const i = httpUrl(o.i); if (i) r.i = i.replace(/^http:/, 'https:');
  const y = year(o.y); if (y) r.y = y;
  const c = text(first(o.c)).slice(0, 120); if (c) r.c = c;
  const l = lang(o.l); if (l) r.l = l;
  return r;
}

export async function get(url, as = 'json') {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: as === 'json' ? 'application/json' : '*/*' }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return as === 'json' ? r.json() : r.text();
}

// Internet Archive advanced search. src: { q, type?, max? }
const IA_KIND = { texts: 'book', audio: 'audio', etree: 'audio', movies: 'video', image: 'photo' };
export function iaItems(docs, type) {
  return docs.map(d => item({
    t: first(d.title), u: `https://archive.org/details/${encodeURIComponent(d.identifier)}`,
    k: type || IA_KIND[d.mediatype] || 'other', i: `https://archive.org/services/img/${encodeURIComponent(d.identifier)}`,
    y: d.year || d.date, c: d.creator, l: d.language,
  })).filter(Boolean);
}
async function ia(src) {
  const max = src.max || 1000, rows = Math.min(max, 500), out = [];
  for (let page = 1; out.length < max; page++) {
    const p = new URLSearchParams({ q: src.q, rows, page, output: 'json' });
    for (const f of ['identifier', 'title', 'creator', 'year', 'date', 'language', 'mediatype']) p.append('fl[]', f);
    p.append('sort[]', 'downloads desc');
    const docs = (await get(`https://archive.org/advancedsearch.php?${p}`)).response?.docs || [];
    out.push(...iaItems(docs, src.type));
    if (docs.length < rows) break;
  }
  return out.slice(0, max);
}

// Any MediaWiki: Wikipedia, Wikisource, Wikimedia Commons. src: { site, search | category | links, ns?, type?, max? }
export function wikiItems(pages, src) {
  const lc = /^([a-z-]+)\.wiki(pedia|source)\.org$/.exec(src.site)?.[1];
  return pages.filter(p => !p.missing).map(p => {
    const ii = p.imageinfo?.[0];
    const md = ii?.extmetadata || {};
    return item({
      t: ii ? p.title.replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' ') : p.title,
      u: ii?.descriptionurl || p.fullurl || `https://${src.site}/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
      k: src.type || (ii ? 'photo' : 'article'),
      i: ii?.thumburl || p.thumbnail?.source,
      y: md.DateTimeOriginal?.value, c: md.Artist?.value, l: lc,
    });
  }).filter(Boolean);
}
async function wiki(src) {
  const max = src.max || 500, out = [], files = (src.ns ?? 0) === 6;
  const p = { action: 'query', format: 'json', formatversion: 2, prop: files ? 'imageinfo' : 'info|pageimages', inprop: 'url', pithumbsize: 240,
    iiprop: 'url|extmetadata', iiurlwidth: 320, iiextmetadatafilter: 'DateTimeOriginal|Artist' };
  if (src.search) Object.assign(p, { generator: 'search', gsrsearch: src.search, gsrnamespace: src.ns ?? 0, gsrlimit: 50 });
  else if (src.category) Object.assign(p, { generator: 'categorymembers', gcmtitle: `Category:${src.category}`, gcmnamespace: src.ns ?? 0, gcmlimit: 50 });
  else if (src.links) Object.assign(p, { generator: 'links', titles: src.links, gplnamespace: src.ns ?? 0, gpllimit: 50 });
  else throw new Error('wiki source needs search, category or links');
  let cont = {};
  do {
    const r = await get(`https://${src.site}/w/api.php?${new URLSearchParams({ ...p, ...cont })}`);
    if (r.error) throw new Error(r.error.info);
    out.push(...wikiItems(r.query?.pages || [], src));
    cont = r.continue || null;
  } while (cont && out.length < max);
  return out.slice(0, max);
}

// An organisation's own list: a CSV (e.g. a published Google Sheet) or JSON array with
// columns title,url,type,year,creator,language,thumbnail. src: { url, type?, max? }
export function parseCsv(s) {
  const rows = [[]]; let f = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '"' && s[i + 1] === '"') { f += '"'; i++; } else if (ch === '"') q = false; else f += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { rows.at(-1).push(f); f = ''; }
    else if (ch === '\n') { rows.at(-1).push(f.replace(/\r$/, '')); f = ''; rows.push([]); }
    else f += ch;
  }
  rows.at(-1).push(f);
  const [head, ...body] = rows.filter(r => r.some(c => c.trim()));
  const keys = (head || []).map(h => h.trim().toLowerCase());
  return body.map(r => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? ''])));
}
export function listItems(rows, type) {
  return rows.map(r => item({ t: r.title, u: r.url, k: r.type || type, y: r.year, c: r.creator, l: r.language, i: r.thumbnail })).filter(Boolean);
}
async function list(src) {
  const body = await get(src.url, 'text');
  let rows;
  if (/^\s*[[{]/.test(body)) { const j = JSON.parse(body); rows = Array.isArray(j) ? j : j.items || []; }
  else rows = parseCsv(body);
  return listItems(rows, src.type).slice(0, src.max || 5000);
}

export const READERS = { ia, wiki, list };
// Takedown requests: links listed in data/blocklist.json are never published. An entry's url matches
// exactly, or as a prefix when it ends in * (a whole collection or site).
export const blocker = list => u => list.some(b => (b.url.endsWith('*') ? u.startsWith(b.url.slice(0, -1)) : u === b.url));
export const loadBlocker = async () => blocker(JSON.parse(await (await import('node:fs/promises')).readFile('data/blocklist.json', 'utf8').catch(() => '[]')));

// Optional per-source title filters (case-insensitive regexes over title and creator): `must` keeps only
// matches, `not` drops matches. Used where an archive's full-text search pulls in namesakes and noise.
export function keep(items, src) {
  const must = src.must && new RegExp(src.must, 'i'), not = src.not && new RegExp(src.not, 'i');
  return items.filter(i => { const s = `${i.t} ${i.c || ''}`; return (!must || must.test(s)) && (!not || !not.test(s)); });
}
export const harvest = async src => keep(await READERS[src.kind](src), src);
