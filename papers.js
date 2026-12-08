// Newspapers Gandhi published and edited, from data/papers.json (scripts/papers.mjs): pick a paper and a year,
// page through its Internet Archive scans; every paper also links to all its issues on the Gandhi Heritage Portal.
// The address keeps the choice: papers#young-india/1925. Data text goes into the page only as text, links only as https.
import { t, num, lang, apply, switcher } from './i18n/i18n.js';

const $ = id => document.getElementById(id);
const el = (tag, { href, ...props } = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (href) e.href = href; e.append(...kids.filter(k => k != null)); return e; };
const safe = u => (/^https:\/\//.test(u || '') ? u : null);
const TABS = ['', 'news', 'book', 'manuscript', 'audio', 'video', 'photo', 'stamp', 'article', 'orgs', 'contribute'];
const name = p => p.name[lang] || p.name.en;

apply(); switcher();
document.title = t('papers_title');
$('tabs').replaceChildren(el('a', { href: 'life' }, t('tab_life'), el('small', {}, '1869–1948')), el('a', { href: 'photos' }, t('tab_photos'), el('small', {}, '')),
  el('a', { href: 'papers', ariaCurrent: 'page' }, t('tab_papers'), el('small', {}, '1903–1956')),
  el('a', { href: 'day' }, t('tab_day'), el('small', {}, '')), el('a', { href: 'games' }, t('tab_games'), el('small', {}, '')), el('a', { href: 'watch' }, t('tab_watch'), el('small', {}, '')), el('a', { href: 'shop' }, t('tab_shop'), el('small', {}, '')),
  ...TABS.map(id => el('a', { href: './#' + (id || 'all') }, t(`tab_${id || 'all'}`), el('small', {}, ''))));
$('tabs').querySelector('[aria-current]').scrollIntoView({ inline: 'center', block: 'nearest' });

const data = await fetch('data/papers.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
if (!data?.papers?.length) { $('paper').textContent = t('life_failed'); throw new Error('papers did not load'); }
const papers = data.papers;

let pool = [], start = 0, end = 0, back = [];
function route() {
  const [id, y] = decodeURIComponent(location.hash.slice(1)).split('/');
  const p = papers.find(x => x.id === id) || papers[0];
  const byYear = Object.groupBy(p.items, i => i.y || 'other'), years = Object.keys(byYear).filter(k => k !== 'other');
  const year = byYear[y] ? y : '';
  $('papers').replaceChildren(...papers.map(x => el('a', { href: `#${x.id}`, ...(x === p && { ariaCurrent: 'page' }) }, name(x), el('small', {}, `${x.from}–${x.to}`))));
  $('papers').querySelector('[aria-current]').scrollIntoView({ inline: 'nearest', block: 'nearest' });
  $('paper').replaceChildren(
    el('h2', {}, name(p), (p.name.native || lang !== 'en') ? el('small', {}, p.name.native || p.name.en) : null),
    el('p', { className: 'meta', textContent: [`${p.from}–${p.to}`, p.lang, p.place].join(' · ') }),
    el('p', { className: 'about', textContent: p.about[lang] || p.about.en }),
    el('p', { className: 'links' }, ...p.ghp.map(([part, url, n]) => el('a', { href: safe(url), target: '_blank', rel: 'noopener' },
      t('papers_ghp', { n: num(n) }) + (part ? ` (${part})` : '') + ' →'))));
  const chip = (k, label, n) => el('a', { href: `#${p.id}${k ? '/' + k : ''}`, ...(k === year && { ariaCurrent: 'true' }) }, label, el('small', {}, num(n)));
  $('years').replaceChildren(chip('', t('papers_all'), p.items.length), ...years.map(k => chip(k, k, byYear[k].length)), byYear.other && chip('other', t('papers_other'), byYear.other.length));
  $('years').querySelector('[aria-current]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  pool = year ? byYear[year] : p.items;
  start = 0; back = [];
  fill();
}

function card(i) {
  const href = safe(i.u), img = safe(i.i);
  const cover = el('a', { className: 'cover', href, target: '_blank', rel: 'noopener', tabIndex: -1, ariaHidden: 'true' }, el('span', { className: 'ph', textContent: i.t.slice(0, 90) }));
  if (img) { const im = el('img', { src: img, alt: '', loading: 'lazy', decoding: 'async', referrerPolicy: 'no-referrer' }); im.onerror = () => im.remove(); cover.append(im); }
  return el('li', { className: 'card' }, cover,
    el('h3', {}, el('a', { href, target: '_blank', rel: 'noopener', textContent: i.t })),
    el('p', { className: 'meta', textContent: [i.y, i.l, 'Internet Archive'].filter(Boolean).join(' · ') }));
}

// No page scroll: show what fits, then page with the buttons, arrow keys or a swipe (as on the collection).
function fill() {
  const box = $('list');
  box.replaceChildren();
  if (!pool.length) box.append(el('li', { className: 'status', textContent: t('papers_none') }));
  let i = start;
  for (; i < pool.length; i++) {
    const n = card(pool[i]);
    box.append(n);
    if (i > start && box.scrollHeight > box.clientHeight + 1) { n.remove(); break; }
  }
  end = i;
  $('prev').disabled = start === 0;
  $('next').disabled = end >= pool.length;
  $('range').textContent = pool.length ? `${num(start + 1)}–${num(end)} / ${num(pool.length)}` : '';
}
function page(dir) {
  if (dir > 0 && end < pool.length) { back.push(start); start = end; }
  else if (dir < 0 && back.length) start = back.pop();
  else return;
  fill();
}
$('prev').addEventListener('click', () => page(-1));
$('next').addEventListener('click', () => page(1));
addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'PageDown') page(1); if (e.key === 'ArrowLeft' || e.key === 'PageUp') page(-1); });
let touch = null;
$('list').addEventListener('touchstart', e => { touch = e.touches[0]; }, { passive: true });
$('list').addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - touch?.clientX, dy = e.changedTouches[0].clientY - touch?.clientY;
  if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) page(dx < 0 ? 1 : -1);
});
let resized;
addEventListener('resize', () => { clearTimeout(resized); resized = setTimeout(() => { back = []; fill(); }, 150); });
addEventListener('hashchange', route);
route();
