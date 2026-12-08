// Builds data/life.json: where and when Gandhi wrote or spoke, read from the document headers of
// The Collected Works of Mahatma Gandhi on Internet Archive. Each document there opens like
//   12. LETTER TO ESTHER FAERING
//   MOTIHARI,
//   April 23, 1917
// so a numbered capital-letter title followed within a few lines by a date gives one dated event,
// and the place line, when there is one, is matched against data/places.json.
// Run: node scripts/life.mjs   (a few hundred MB of text; meant for the GitHub Action)
import { readFile, writeFile } from 'node:fs/promises';

const UA = 'GandhiSanchaya/1.0 (+https://github.com/sanchaya/gandhisanchaya)';
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DATE = new RegExp(`^(.*?)\\b(?:(?:on or )?(?:before|after|about|circa|c\\.)\\s+)?(${MONTHS.join('|')})\\.?\\s+(?:(\\d{1,2})\\s*,?\\s+)?(1[89]\\d\\d)\\b`, 'i');
const TITLE = /^\s*(\d{1,4})\s*[.,]\s+(.{4,})$/;
const MOVING = /\b(TRAIN|BOARD|S\.\s?S\.|STEAMER|EN ROUTE|ON (THE )?WAY|AT SEA)\b/i;
const NOT_PLACE = /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|silence day|prior to|on or|camp|on tour|end of|post|unrevised|not revised|morning|evening|night|diwali|first|second|chaitra|vaishakha?|jeth|jyaishtha|ashadha?|shravana?|bhadrapada?|aso|ashvin|kartika?|magshar|margashirsha|posh|pausha|magha?|phagan|phalguna?|sud|vad|krishna|shukla|\d+)\b[,^]?/gi;
const SMALL = new Set(['a', 'an', 'the', 'to', 'of', 'at', 'in', 'on', 'and', 'or', 'for', 'by', 'from', 'with']);

const letters = s => s.replace(/[^A-Za-z]/g, '');
const caps = s => { const l = letters(s); return l.length >= 4 && l.replace(/[^A-Z]/g, '').length / l.length > 0.85; };
const titleCase = s => s.toLowerCase().replace(/[a-z][a-z'’.]*/g, (w, i) => (i && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1))).replace(/\s+/g, ' ').trim();
const clean = s => s.replace(/[[\]{}()|_*"“”]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '');
const pad = n => String(n).padStart(2, '0');

// Gazetteer lookup: the longest known name or spelling that occurs as whole words in the place text.
// Edit distance between two strings (OCR reads SEGAON as SEOAON, SABARMATI as SABARMATT).
export function near(text, pat) {
  let prev = Array.from({ length: text.length + 1 }, (_, j) => j);
  for (let i = 1; i <= pat.length; i++) {
    const row = [i];
    for (let j = 1; j <= text.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (pat[i - 1] === text[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[text.length];
}

// Gazetteer lookup: the longest known name or spelling that occurs as whole words in the place text;
// failing that, a part of the place text that is a name of 6 letters or more misread by a letter (two for 9 or more), spaces ignored.
export function gazetteer(places) {
  const names = [];
  for (const [key, v] of Object.entries(places)) if (Array.isArray(v)) for (const n of [key, ...v.slice(2)]) names.push([n.toUpperCase().replace(/[^A-Z]+/g, ' ').trim(), key]);
  names.sort((a, b) => b[0].length - a[0].length);
  const fuzzy = names.map(([n, key]) => [n.replace(/ /g, ''), key]).filter(([n]) => n.length >= 6);
  const one = part => {
    const s = ` ${part.toUpperCase().replace(/[^A-Z]+/g, ' ')} `, flat = s.replace(/ /g, '');
    return names.find(([n]) => s.includes(` ${n} `))?.[1] || fuzzy.find(([n]) => near(flat, n) <= (n.length >= 9 ? 2 : 1))?.[1] || '';
  };
  // "SEGAON, WARDHA": the first part that names a place wins, so the village beats the district after it.
  return raw => (!String(raw).trim() || MOVING.test(raw) ? '' : String(raw).split(',').map(one).find(Boolean) || '');
}

// Pure: text of one volume -> [{ d, t, p }] (date yyyy-mm[-dd], title, raw place text).
export function parseVolume(txt) {
  const lines = txt.split(/\r?\n/).map(l => l.trim()), out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = TITLE.exec(lines[i]);
    if (!m || !caps(m[2])) continue;
    let title = m[2], mid = [], j = i + 1, seen = 0;
    for (; j < lines.length && seen < 6; j++) {
      const l = lines[j];
      if (!l) continue;
      seen++;
      if (TITLE.test(l)) break;
      const d = l.length < 80 && DATE.exec(l.replace(/[[\]]/g, ''));
      if (d) {
        const day = +d[3], mon = MONTHS.indexOf(d[2].toLowerCase()) + 1, yr = +d[4];
        if (yr < 1869 || yr > 1948 || day > 31) break;
        // The place sits just before the date, on its line or the lines above (each ending in a comma, or the last one);
        // other lines between it and the title continue the title. Weekdays and notes before the date are not places.
        const before = d[1].replace(NOT_PLACE, ' ');
        const place = letters(before).length > 1 ? [before] : [];
        while (mid.length && (!place.length || /,\s*\]?$/.test(mid.at(-1)))) place.unshift(mid.pop().replace(NOT_PLACE, ' '));
        out.push({ d: `${yr}-${pad(mon)}${day ? '-' + pad(day) : ''}`, t: titleCase(clean([title, ...mid].join(' ').replace(/\b(un|not )revised\b/gi, ' '))), p: clean(place.join(' ')) });
        break;
      }
      if (l.length > 60 || /^[a-z]/.test(l)) break; // body text: this was not a header
      mid.push(l);
    }
    i = j - 1;
  }
  return out;
}

const roman = s => { let n = 0, prev = 0; for (const c of s.toUpperCase().split('').reverse()) { const v = { I: 1, V: 5, X: 10, L: 50, C: 100 }[c] || 0; n += v < prev ? -v : v; prev = Math.max(prev, v); } return n; };
export const volumeOf = title => { const m = /\bvol(?:ume)?\.?\s*-?\s*(\d{1,3}|[ivxlc]{1,8})\b/i.exec(title || ''); return m ? (/\d/.test(m[1]) ? +m[1] : roman(m[1])) : null; };

// Pure: per-volume parse results -> life.json. vols: [{ id, title, events }]
export function build(vols, places) {
  const where = gazetteer(places), best = new Map(), unmatched = {};
  for (const v of vols) { // several scans of one volume: keep the one that yields the most dated documents
    const key = volumeOf(v.title) ?? v.id;
    if ((best.get(key)?.events.length || 0) < v.events.length) best.set(key, v);
  }
  const kept = [...best.values()].filter(v => v.events.length).sort((a, b) => (volumeOf(a.title) ?? 999) - (volumeOf(b.title) ?? 999));
  const seen = new Set(), events = [];
  kept.forEach((v, vi) => {
    for (const e of v.events) {
      const k = e.d + e.t.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      // no place line: "Speech at Prayer Meeting, New Delhi" or "Speech at Madras" still name one
      const p = where(e.p) || (e.p ? '' : where(e.t.includes(',') ? e.t.split(',').pop() : /\b(?:at|in)\s+(.+)$/i.exec(e.t)?.[1] || ''));
      if (e.p && !p && !MOVING.test(e.p)) unmatched[e.p.toUpperCase()] = (unmatched[e.p.toUpperCase()] || 0) + 1;
      events.push([e.d, p, e.t.slice(0, 160), vi]);
    }
  });
  events.sort((a, b) => a[0].localeCompare(b[0]));
  const used = new Set(events.map(e => e[1]));
  return {
    updated: new Date().toISOString(),
    volumes: kept.map(v => ({ id: v.id, title: v.title, n: v.events.length })),
    places: Object.fromEntries(Object.entries(places).filter(([k, v]) => Array.isArray(v) && used.has(k)).map(([k, v]) => [k, v.slice(0, 2)])),
    events,
    unmatched: Object.entries(unmatched).sort((a, b) => b[1] - a[1]).slice(0, 200),
  };
}

async function get(url, as = 'json') {
  const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return as === 'json' ? r.json() : r.text();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const places = JSON.parse(await readFile('data/places.json', 'utf8'));
  const q = 'title:("collected works of mahatma gandhi") AND mediatype:texts';
  const found = await get(`https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier&fl[]=title&rows=1000&output=json`);
  const vols = [];
  for (const { identifier: id, title } of found.response.docs) {
    try {
      const meta = await get(`https://archive.org/metadata/${encodeURIComponent(id)}`);
      if (meta.metadata?.['access-restricted-item'] === 'true' || meta.is_dark) continue;
      const f = meta.files?.find(f => f.name.endsWith('_djvu.txt'));
      if (!f) continue;
      const events = parseVolume(await get(`https://archive.org/download/${encodeURIComponent(id)}/${encodeURIComponent(f.name)}`, 'text'));
      console.log(`${id} (vol ${volumeOf(title) ?? '?'}): ${events.length}`);
      vols.push({ id, title: String(title).slice(0, 200), events });
    } catch (e) { console.log(`${id}: FAILED ${e.message}`); }
  }
  const life = build(vols, places);
  if (life.events.length < 1000) throw new Error(`only ${life.events.length} dated documents found; keeping the old life.json`);
  await writeFile('data/life.json', JSON.stringify(life).replace(/\],\["/g, '],\n["') + '\n');
  console.log(`${life.events.length} dated documents from ${life.volumes.length} volumes; ${life.events.filter(e => e[1]).length} placed`);
  console.log('Most common places not in data/places.json:', life.unmatched.slice(0, 40).map(([p, n]) => `${p} (${n})`).join(', '));
}
