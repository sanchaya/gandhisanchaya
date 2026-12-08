// "On this day with Gandhi" and share cards. The address says what to show:
//   day              today (India time)       day#04-06      a calendar day, from data/days/MM-DD.json (scripts/today.mjs)
//   day#1930-04-06   one date, from life.json  day#c/<id>     a catalogue item (photo, stamp, book…), id from id.js
// A "/n" on a day picks which entry the card shows. The card can be shared as a picture drawn on a canvas.
// Data text goes into the page only as text, and links only as https.
import { t, num, lang, apply, switcher } from './i18n/i18n.js';
import { itemId } from './id.js';

const $ = id => document.getElementById(id);
const el = (tag, { href, ...props } = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (href) e.href = href; e.append(...kids.filter(k => k != null)); return e; };
const safe = u => (/^https:\/\//.test(u || '') ? u : null);
const TABS = ['', 'news', 'book', 'manuscript', 'audio', 'video', 'photo', 'stamp', 'article', 'orgs', 'contribute'];
const LOCALE = `${lang}-IN`, SITE = 'https://sanchaya.github.io/gandhisanchaya/';
const commons = name => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name.replace(/ /g, '_'))}?width=900`;
const volume = (id, title) => id && `https://archive.org/details/${encodeURIComponent(id)}/mode/1up?q=${encodeURIComponent(`"${title}"`)}`;
const dayName = md => new Date(Date.UTC(2024, +md.slice(0, 2) - 1, +md.slice(3))).toLocaleDateString(LOCALE, { timeZone: 'UTC', day: 'numeric', month: 'long' });
const fullDate = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(LOCALE, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
const todayMD = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(5, 10); // India time
const get = u => fetch(u, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);

apply(); switcher();
document.title = t('day_title');
$('tabs').replaceChildren(el('a', { href: 'life' }, t('tab_life'), el('small', {}, '1869–1948')), el('a', { href: 'photos' }, t('tab_photos'), el('small', {}, '')), el('a', { href: 'papers' }, t('tab_papers'), el('small', {}, '1903–1956')), el('a', { href: 'day', ariaCurrent: 'page' }, t('tab_day'), el('small', {}, dayName(todayMD()))), el('a', { href: 'games' }, t('tab_games'), el('small', {}, '')), el('a', { href: 'watch' }, t('tab_watch'), el('small', {}, '')), el('a', { href: 'shop' }, t('tab_shop'), el('small', {}, '')),
  ...TABS.map(id => el('a', { href: './#' + (id || 'all') }, t(`tab_${id || 'all'}`), el('small', {}, ''))));
$('tabs').querySelector('[aria-current]').scrollIntoView({ inline: 'center', block: 'nearest' });

let view = null; // { key, label, items, n, step } — step is false for a catalogue item, which has no next day
const entry = { // every kind of entry becomes { year, when, place, title, href, img, tag }
  ms: x => ({ year: x.d.slice(0, 4), when: x.d.length === 10 ? fullDate(x.d) : x.d.slice(0, 4), place: x.p, title: x.t, img: x.photo && commons(x.photo), href: x.photo && `https://commons.wikimedia.org/wiki/${encodeURIComponent(`File:${x.photo}`.replace(/ /g, '_'))}`, tag: t('day_event') }),
  writing: ([d, p, title, vol]) => ({ year: d.slice(0, 4), when: fullDate(d), place: p, title, href: volume(vol, title), tag: t('day_writing') }),
};

async function route() {
  const [key, n] = decodeURIComponent(location.hash.slice(1)).split('/');
  if (key === 'c') view = await item(n);
  else if (/^\d{4}-\d\d-\d\d$/.test(key)) view = await exact(key, +n || 0);
  else view = await calendar(/^\d\d-\d\d$/.test(key) ? key : todayMD(), +n || 0);
  show();
}

async function calendar(md, n) {
  const day = await get(`data/days/${md}.json`) || { m: [], l: [], n: 0 };
  return { key: md, label: t('day_label', { date: dayName(md) }), items: [...day.m.map(entry.ms), ...day.l.map(entry.writing)], n, total: day.n, step: true };
}

let life = null, milestones = null;
async function exact(d, n) {
  [life, milestones] = life ? [life, milestones] : await Promise.all([get('data/life.json'), get('data/milestones.json')]);
  // shortcut: n counts the date's life events, then its writings in life.json order (as life.js links them); a rebuilt life.json can shift it
  const ms = (milestones || []).filter(x => x.d === d), ws = (life?.events || []).filter(e => e[0] === d).map(e => [e[0], e[1], e[2], life.volumes[e[3]]?.id]);
  return { key: d, label: t('day_label', { date: fullDate(d) }), items: [...ms.map(entry.ms), ...ws.map(entry.writing)], n, total: ws.length, step: true };
}

async function item(id) {
  const cat = await get('data/catalog.json'), i = cat?.items.find(x => itemId(x.u) === id);
  if (!i) return { key: `c/${id}`, label: '', items: [], n: 0, step: false };
  return { key: `c/${id}`, label: t(`kind_${i.k}`), n: 0, step: false,
    items: [{ year: i.y ? String(i.y) : '', when: [i.c, i.y, i.l].filter(Boolean).join(' · '), title: i.t, href: safe(i.u.replace(/^http:/, 'https:')), img: safe(i.i), tag: t(`kind_${i.k}`) }] };
}

function show() {
  const { label, items, step } = view, n = Math.min(view.n, Math.max(0, items.length - 1)), x = items[n];
  $('dayname').textContent = label;
  for (const b of ['prevday', 'nextday', 'today']) $(b).hidden = !step;
  for (const b of ['share', 'wa', 'copy', 'png', 'embed']) $(b).hidden = !x;
  $('card').replaceChildren(...(x ? [
    x.img ? el('img', { src: x.img, alt: '', decoding: 'async', referrerPolicy: 'no-referrer', onerror() { this.remove(); } }) : null,
    el('p', { className: 'tag', textContent: x.tag }),
    x.year && step ? el('p', { className: 'year', textContent: x.year }) : null,
    el('h2', {}, x.href ? el('a', { href: x.href, target: '_blank', rel: 'noopener', textContent: x.title, title: t('day_open') }) : x.title),
    el('p', { className: 'where', textContent: sub(x) }),
  ].filter(Boolean) : [el('p', { className: 'none', textContent: view.key.startsWith('c/') ? t('day_missing') : t('day_none') })]));
  $('others').replaceChildren(...items.map((y, i) => el('li', {}, el('a', { href: `#${view.key}/${i}`, ariaCurrent: i === n ? 'true' : null },
    el('span', { className: 'when', textContent: y.year }), `${y.title}${y.place ? ` · ${y.place}` : ''}`))));
  if (view.total) $('others').append(el('li', { className: 'more', textContent: t('day_writings', { n: num(view.total) }) }));
  $('others').hidden = items.length < 2;
  $('wa').href = `https://wa.me/?text=${encodeURIComponent(`${text()} ${link()}`)}`;
}

const sub = x => (view.step ? x.place : x.when) || ''; // a day's card already names the date
const link = () => `${SITE}day#${view.key}${view.n ? `/${view.n}` : ''}`;
const text = () => { const x = view.items[Math.min(view.n, view.items.length - 1)]; return x ? `${view.label ? view.label + ' · ' : ''}${x.year && view.step ? x.year + ': ' : ''}${x.title}` : ''; };

function step(dir) {
  if (!view?.step) return;
  const [y, m, d] = view.key.length === 10 ? view.key.split('-').map(Number) : [2024, ...view.key.split('-').map(Number)]; // 2024 has 29 February
  const next = new Date(Date.UTC(y, m - 1, d + dir)).toISOString().slice(0, 10);
  location.hash = view.key.length === 10 ? next : next.slice(5);
}

// ——— The card as a picture, 1080 × 1080, for WhatsApp and other apps ———
const loadImg = src => new Promise(ok => { const i = new Image(); i.crossOrigin = 'anonymous'; i.referrerPolicy = 'no-referrer'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const FONT = "'Noto Serif','Noto Serif Kannada','Noto Serif Devanagari',Georgia,serif";
function wrap(c, s, width, max) {
  const out = [];
  let line = '';
  for (const w of s.split(/\s+/)) { if (line && c.measureText(`${line} ${w}`).width > width) { out.push(line); line = w; } else line = line ? `${line} ${w}` : w; }
  out.push(line);
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/\s*\S*$/, '…'); }
  return out;
}
async function picture() {
  const x = view.items[Math.min(view.n, view.items.length - 1)], S = 1080, P = 80, c = Object.assign(document.createElement('canvas'), { width: S, height: S }).getContext('2d');
  await Promise.all([`700 60px 'Noto Serif'`, `italic 34px 'Noto Serif'`, `600 30px 'JetBrains Mono'`].map(f => document.fonts.load(f).catch(() => null)));
  const [mark, photo] = await Promise.all([loadImg('img/charkha.svg'), x.img ? loadImg(x.img) : null]);
  c.fillStyle = '#fff'; c.fillRect(0, 0, S, S);
  c.fillStyle = '#1a1a1a'; c.fillRect(0, 0, S, 10);
  if (mark) c.drawImage(mark, P, 52, 64, 64);
  c.font = `700 38px ${FONT}`; c.textBaseline = 'middle'; c.fillText(t('name'), P + 80, 86);
  c.font = `600 26px 'JetBrains Mono',${FONT}`; c.fillStyle = '#6b6b6b'; c.fillText(view.label.toLocaleUpperCase(LOCALE), P, 170);
  let y = 210;
  if (photo) { // the whole picture, never cropped
    const box = 420, k = Math.min((S - 2 * P) / photo.width, box / photo.height), w = photo.width * k, h = photo.height * k;
    c.fillStyle = '#f6f5f1'; c.fillRect(P, y, S - 2 * P, box);
    try { c.drawImage(photo, (S - w) / 2, y + (box - h) / 2, w, h); c.getImageData(0, 0, 1, 1); } catch { /* a picture without CORS taints the canvas: leave it out */ c.fillRect(P, y, S - 2 * P, box); }
    y += box + 50;
  } else y += 60;
  c.textBaseline = 'alphabetic'; c.fillStyle = '#1a1a1a';
  if (x.year && view.step) { c.font = `700 ${photo ? 64 : 120}px ${FONT}`; y += photo ? 50 : 100; c.fillText(x.year, P, y); y += 30; }
  const size = photo ? 46 : 60;
  c.font = `700 ${size}px ${FONT}`;
  for (const l of wrap(c, x.title, S - 2 * P, photo ? 3 : 5)) { y += size * 1.25; c.fillText(l, P, y); }
  if (sub(x)) { c.font = `italic 34px ${FONT}`; c.fillStyle = '#6b6b6b'; y += 60; c.fillText(wrap(c, sub(x), S - 2 * P, 1)[0], P, y); }
  c.fillStyle = '#e8e8e8'; c.fillRect(P, S - 130, S - 2 * P, 2);
  c.fillStyle = '#1a1a1a'; c.font = `italic 30px ${FONT}`; c.fillText(t('quote'), P, S - 70);
  c.fillStyle = '#6b6b6b'; c.font = `26px 'JetBrains Mono',monospace`; c.textAlign = 'right'; c.fillText('sanchaya.github.io/gandhisanchaya', S - P, S - 70);
  return new Promise(ok => c.canvas.toBlob(b => ok(new File([b], `gandhi-sanchaya-${view.key.replace('/', '-')}.png`, { type: 'image/png' })), 'image/png'));
}

const flash = (b, key) => { const was = b.textContent; b.textContent = t(key); setTimeout(() => { b.textContent = was; }, 1800); };
const copy = (s, b, key) => navigator.clipboard.writeText(s).then(() => flash(b, key), () => prompt('', s));
$('share').addEventListener('click', async () => {
  const file = await picture(), data = { title: t('day_title'), text: text(), url: link() };
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ ...data, files: [file] }).catch(() => {});
  if (navigator.share) return navigator.share(data).catch(() => {});
  copy(`${text()} ${link()}`, $('share'), 'share_copied');
});
$('copy').addEventListener('click', () => copy(link(), $('copy'), 'share_copied'));
$('png').addEventListener('click', async () => { const f = await picture(), a = el('a', { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
$('embed').addEventListener('click', () => copy(`<iframe src="${SITE}embed?lang=${lang}" title="${t('tab_day')} – ${t('name')}" width="360" height="420" style="border:1px solid #e8e8e8;border-radius:8px" loading="lazy"></iframe>`, $('embed'), 'share_embed_done'));
$('prevday').addEventListener('click', () => step(-1));
$('nextday').addEventListener('click', () => step(1));
addEventListener('keydown', e => { if (!e.target.closest('input, textarea') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) step(e.key === 'ArrowLeft' ? -1 : 1); });
let touch = null; // swipe left for the next day, right for the day before
$('daybody').addEventListener('touchstart', e => { touch = e.touches[0]; }, { passive: true });
$('daybody').addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - touch?.clientX, dy = e.changedTouches[0].clientY - touch?.clientY;
  if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
});
addEventListener('hashchange', route);
route();
