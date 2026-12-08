// "On this day with Gandhi": one small file per calendar day (data/days/MM-DD.json) drawn from data/life.json
// (the dated writings in the Collected Works) and data/milestones.json, plus feed.xml (RSS) and feed.json
// (JSON Feed) carrying the last week of days, for readers, partner sites and anyone posting the daily card.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

export const SITE = 'https://sanchaya.github.io/gandhisanchaya/';
// OCR'd titles: keep the ones that read cleanly. Two scans of one volume give the same document with small slips.
const clean = t => /^[A-Za-z0-9 .,'’&()\-:;!?"]{8,90}$/.test(t) && !/(.)\1\1/.test(t);
const same = t => t.toLowerCase().replace(/[^a-z]/g, '').slice(0, 16);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayName = md => `${+md.slice(3)} ${MONTHS[+md.slice(0, 2) - 1]}`;

// Every calendar day gets its life events and up to `per` writings, one per year where it can, spread across his life.
export function days(life, milestones, per = 6) {
  const out = {};
  for (let d = new Date(Date.UTC(2024, 0, 1)); d.getUTCFullYear() === 2024; d.setUTCDate(d.getUTCDate() + 1)) {
    const md = d.toISOString().slice(5, 10);
    out[md] = { d: md, n: 0, m: [], l: [] };
  }
  for (const x of milestones) if (x.d.length === 10) out[x.d.slice(5)].m.push(x);
  for (const day of Object.values(out)) day.m.sort((a, b) => !a.photo - !b.photo); // an event with a photo makes the better card
  const pool = {}, seen = new Set();
  for (const [d, p, t, v] of life.events) {
    if (d.length !== 10 || !out[d.slice(5)] || !clean(t) || seen.has(d + same(t))) continue;
    seen.add(d + same(t));
    (pool[d.slice(5)] ??= []).push([d, p, t, life.volumes[v]?.id || '']);
  }
  for (const [md, list] of Object.entries(pool)) {
    list.sort((a, b) => a[0].localeCompare(b[0]));
    const years = Object.values(Object.groupBy(list, e => e[0].slice(0, 4))).map(g => g.find(e => e[1]) || g[0]);
    const pick = years.length <= per ? years : Array.from({ length: per }, (_, i) => years[Math.round(i * (years.length - 1) / (per - 1))]);
    pick.push(...list.filter(e => !pick.includes(e)).slice(0, per - pick.length));
    out[md].n = list.length;
    out[md].l = pick.sort((a, b) => a[0].localeCompare(b[0]));
  }
  return out;
}

const lines = day => [
  ...day.m.map(x => `${x.d.slice(0, 4)}${x.p ? `, ${x.p}` : ''}: ${x.t}`),
  ...day.l.map(([d, p, t]) => `${d.slice(0, 4)}${p ? `, ${p}` : ''}: ${t}`),
];
const headline = day => (day.m[0] ? `${day.m[0].d.slice(0, 4)}: ${day.m[0].t}` : day.l[0] ? `${day.l[0][0].slice(0, 4)}: ${day.l[0][2]}` : 'Gandhi Sanchaya');

// The last `n` days up to `today` (YYYY-MM-DD, India time), newest first.
export function feeds(all, today, n = 7) {
  const items = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - i);
    const iso = d.toISOString().slice(0, 10), day = all[iso.slice(5)];
    items.push({ iso, day, url: `${SITE}day.html#${day.d}`, title: `On this day, ${dayName(day.d)} · ${headline(day)}`, text: lines(day).join('\n'),
      date: new Date(`${iso}T06:00:00+05:30`) });
  }
  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>On this day with Gandhi – Gandhi Sanchaya</title>
<link>${SITE}day.html</link>
<atom:link href="${SITE}feed.xml" rel="self" type="application/rss+xml"/>
<description>Where Mahatma Gandhi was and what he wrote on this date, from The Collected Works of Mahatma Gandhi. One card a day.</description>
<language>en-in</language>
${items.map(x => `<item>
<title>${esc(x.title)}</title>
<link>${esc(x.url)}</link>
<guid isPermaLink="false">gandhisanchaya-day-${x.iso}</guid>
<pubDate>${x.date.toUTCString()}</pubDate>
<description>${esc(x.text.split('\n').map(esc).join('<br>'))}</description>
</item>`).join('\n')}
</channel>
</rss>
`;
  const json = { version: 'https://jsonfeed.org/version/1.1', title: 'On this day with Gandhi – Gandhi Sanchaya', home_page_url: `${SITE}day.html`, feed_url: `${SITE}feed.json`,
    language: 'en-IN', items: items.map(x => ({ id: `gandhisanchaya-day-${x.iso}`, url: x.url, title: x.title, content_text: x.text, date_published: x.date.toISOString() })) };
  return { rss, json: JSON.stringify(json, null, 1) + '\n' };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const read = f => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));
  const all = days(read('data/life.json'), read('data/milestones.json'));
  mkdirSync(new URL('../data/days/', import.meta.url), { recursive: true });
  for (const [md, day] of Object.entries(all)) writeFileSync(new URL(`../data/days/${md}.json`, import.meta.url), JSON.stringify(day) + '\n');
  const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10); // India time
  const { rss, json } = feeds(all, today);
  writeFileSync(new URL('../feed.xml', import.meta.url), rss);
  writeFileSync(new URL('../feed.json', import.meta.url), json);
  console.log(`366 days, ${Object.values(all).reduce((a, d) => a + d.l.length, 0)} writings; feed ends ${today}`);
}
