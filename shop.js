// Book shop: Gandhi's own works, Kannada and Hindi editions and biographies from data/shop.json,
// each linked to its amazon.in product page (or a search when no ASIN is known), carrying the Associates tag in that file.
import { t, apply, switcher } from './i18n/i18n.js';
import { nav } from './nav.js';

const $ = id => document.getElementById(id);
const el = (tag, { href, ...props } = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (href) e.href = href; e.append(...kids.filter(k => k != null)); return e; };
const GROUPS = ['all', 'works', 'indian', 'lives'];

apply(); switcher();
document.title = t('shop_title');
nav('shop');

const data = await fetch('data/shop.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
if (!data) { $('books').textContent = t('life_failed'); throw new Error('shop data did not load'); }

// Books without a known ASIN fall back to an amazon.in search.
const link = b => {
  const u = new URL(b.asin ? `https://www.amazon.in/dp/${b.asin}` : 'https://www.amazon.in/s');
  if (!b.asin) u.searchParams.set('k', b.q || `${b.t} ${b.by}`);
  if (data.tag) u.searchParams.set('tag', data.tag);
  return u.href;
};

// Covers come from Open Library by ISBN (an amazon.in book ASIN is its ISBN-10); Amazon's own images aren't hotlinked.
const cover = b => {
  const box = el('span', { className: 'thumb' }, el('img', { src: 'img/charkha.svg', alt: '', className: 'blank' }));
  if (/^\d{9}[\dX]$/.test(b.asin || '')) {
    const img = el('img', { src: `https://covers.openlibrary.org/b/isbn/${b.asin}-M.jpg?default=false`, alt: '', loading: 'lazy' });
    img.onload = () => box.replaceChildren(img);
  }
  return box;
};

const pick = $('pick');
const langs = el('select', { ariaLabel: t('shop_lang'), onchange: () => route() }, el('option', { value: '' }, t('shop_any_lang')),
  ...Object.entries(data.langs).map(([code, name]) => el('option', { value: code, lang: code }, name)));
pick.replaceChildren(...GROUPS.map(g => el('button', { type: 'button', className: 'chip', textContent: t(`shop_${g}`), onclick: () => { location.hash = g; } })), langs);

function route() {
  const g = GROUPS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'all';
  const l = langs.value;
  pick.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', GROUPS[i] === g));
  $('books').replaceChildren(...data.books.filter(b => (g === 'all' || b.g === g) && (!l || b.l === l)).map(b => el('li', { className: 'book', lang: b.l },
    cover(b),
    el('small', {}, [data.langs[b.l], b.pub].filter(Boolean).join(' · ')),
    el('h2', { dir: 'auto' }, b.t),
    el('p', {}, b.by),
    el('a', { href: link(b), target: '_blank', rel: 'sponsored noopener', lang: document.documentElement.lang }, t('shop_buy')))));
}
addEventListener('hashchange', route);
route();
