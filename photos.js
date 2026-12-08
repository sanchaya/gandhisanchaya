// Gandhi through the years: one dated photograph at a time, from data/photos.json (written by hand from
// Wikimedia Commons files). Swipe, the arrow keys or the year strip move through his life; the address
// (#1930) keeps the year. Licence and author come live from Commons, so they always match the file page.
// Data text goes into the page only as text.
import { t, num, lang, apply, switcher } from './i18n/i18n.js';

const $ = id => document.getElementById(id);
const el = (tag, { href, ...props } = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (href) e.href = href; e.append(...kids.filter(k => k != null)); return e; };
const TABS = ['', 'news', 'book', 'manuscript', 'audio', 'video', 'photo', 'stamp', 'article', 'orgs', 'contribute'];
const photo = (name, w) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name.replace(/ /g, '_'))}?width=${w}`;
const commons = name => `https://commons.wikimedia.org/wiki/${encodeURIComponent(`File:${name}`.replace(/ /g, '_'))}`;
const fmt = d => { const [y, m, day] = d.split('-').map(Number); return !m ? String(y) : new Date(Date.UTC(y, m - 1, day || 1)).toLocaleDateString(`${lang}-IN`, { timeZone: 'UTC', year: 'numeric', month: 'long', ...(day && { day: 'numeric' }) }); };
// Born 2 October 1869. A year alone can't say whether his birthday had passed, so that age is "about".
const age = x => { if (x.age) return t('photos_age', { n: num(x.age) }); const [y, m, d] = x.d.split('-').map(Number);
  return m ? t('photos_age', { n: num(y - 1869 - (m < 10 || (m === 10 && (d || 1) < 2))) }) : t('photos_about', { n: num(y - 1869) }); };
const plain = html => new DOMParser().parseFromString(html || '', 'text/html').body.textContent.replace(/\s+/g, ' ').trim();

apply(); switcher();
document.title = t('photos_title');
$('tabs').replaceChildren(el('a', { href: 'life' }, t('tab_life'), el('small', {}, '1869–1948')), el('a', { href: 'photos', ariaCurrent: 'page' }, t('tab_photos'), el('small', {}, '')), el('a', { href: 'papers' }, t('tab_papers'), el('small', {}, '1903–1956')),
  el('a', { href: 'day' }, t('tab_day'), el('small', {}, '')), el('a', { href: 'games' }, t('tab_games'), el('small', {}, '')), el('a', { href: 'watch' }, t('tab_watch'), el('small', {}, '')), el('a', { href: 'shop' }, t('tab_shop'), el('small', {}, '')),
  ...TABS.map(id => el('a', { href: './#' + (id || 'all') }, t(`tab_${id || 'all'}`), el('small', {}, ''))));
$('tabs').querySelector('[aria-current]').scrollIntoView({ inline: 'center', block: 'nearest' });

const photos = await fetch('data/photos.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => null);
if (!photos?.length) { $('card').textContent = t('life_failed'); throw new Error('photos did not load'); }
let n = 0, credits = {};

const strip = $('strip');
strip.replaceChildren(...photos.map((x, i) => el('button', { type: 'button', onclick: () => go(i), ariaLabel: `${x.d.slice(0, 4)} – ${x[lang] || x.t}` },
  el('img', { src: photo(x.file, 120), alt: '', loading: 'lazy', decoding: 'async', referrerPolicy: 'no-referrer' }), el('span', {}, x.d.slice(0, 4)))));

function show() {
  const x = photos[n], y = x.d.slice(0, 4), c = credits[x.file], place = lang === 'en' ? x.p : x[`p${lang}`] || x.p;
  const img = el('img', { src: photo(x.file, 1000), alt: x[lang] || x.t, decoding: 'async', referrerPolicy: 'no-referrer' });
  $('card').replaceChildren(
    el('figure', {}, img),
    el('div', { className: 'info' },
      el('p', { className: 'year' }, fmt(x.d)),
      el('p', { className: 'age' }, [age(x), place].filter(Boolean).join(' · ')),
      el('h2', {}, x[lang] || x.t),
      el('p', { className: 'credit' }, el('a', { href: commons(x.file), target: '_blank', rel: 'noopener' },
        c ? [c.who && t('photos_by', { who: c.who }), c.licence, 'Wikimedia Commons'].filter(Boolean).join(' · ') : 'Wikimedia Commons')),
      el('a', { className: 'chip', href: `life#${y}` }, t('photos_map', { year: y }))));
  $('count').textContent = `${num(n + 1)} / ${num(photos.length)}`;
  $('prev').disabled = n === 0; $('next').disabled = n === photos.length - 1;
  for (const [i, b] of [...strip.children].entries()) b.toggleAttribute('aria-current', i === n);
  strip.children[n].scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  history.replaceState(null, '', `#${y}`);
}
const go = i => { if (i >= 0 && i < photos.length && i !== n) { n = i; show(); } };
const fromHash = () => { const y = location.hash.slice(1), i = photos.findIndex(x => x.d.startsWith(y)); return y && i >= 0 ? i : 0; };

$('prev').addEventListener('click', () => go(n - 1));
$('next').addEventListener('click', () => go(n + 1));
addEventListener('keydown', e => { if (e.target.closest('input, select, textarea')) return; if (e.key === 'ArrowLeft') go(n - 1); if (e.key === 'ArrowRight') go(n + 1); });
addEventListener('hashchange', () => go(fromHash()));
let x0 = null; // a swipe across the photo turns the page
$('card').addEventListener('pointerdown', e => { x0 = e.clientX; });
$('card').addEventListener('pointerup', e => { if (x0 != null && Math.abs(e.clientX - x0) > 50) go(n + (e.clientX < x0 ? 1 : -1)); x0 = null; });
n = fromHash(); show();

// Author and licence for every file in one call; without them the credit is a plain link to the file page.
const q = new URLSearchParams({ action: 'query', prop: 'imageinfo', iiprop: 'extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName', format: 'json', origin: '*',
  titles: photos.map(x => `File:${x.file}`).join('|') });
fetch(`https://commons.wikimedia.org/w/api.php?${q}`).then(r => r.json()).then(r => {
  for (const p of Object.values(r.query?.pages || {})) {
    const m = p.imageinfo?.[0]?.extmetadata, who = plain(m?.Artist?.value);
    if (m) credits[p.title.slice(5)] = { who: /^unknown/i.test(who) ? '' : who.slice(0, 80), licence: plain(m.LicenseShortName?.value) };
  }
  const back = Object.fromEntries((r.query?.normalized || []).map(o => [o.to.slice(5), o.from.slice(5)])); // Commons may tidy a title
  for (const k in back) credits[back[k]] = credits[k];
  show();
}).catch(() => {});
