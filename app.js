// Gandhi Sanchaya: loads data/catalog.json (built by scripts/harvest.mjs) and lets people browse it.
// Catalogue text is untrusted, so it only ever goes into the page as text, and links only as http(s).
import { t, num, date, apply, switcher } from './i18n/i18n.js';
const $ = id => document.getElementById(id);
const TABS = ['', 'book', 'manuscript', 'audio', 'video', 'photo', 'stamp', 'article', 'orgs', 'contribute'];
const PAGE = 48;
const safe = u => (/^https:\/\//.test(u || '') ? u : null);
const fold = s => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
const el = (tag, { href, ...props } = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (href) e.href = href; e.append(...kids.filter(k => k != null)); return e; };

let cat = { items: [], sources: [] }, orgs = [], srcById = {}, tab = '', shown = [], count = 0;

async function load() {
  try {
    [cat, orgs] = await Promise.all(['data/catalog.json', 'orgs.json'].map(u => fetch(u, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : Promise.reject()))));
  } catch {
    $('status').textContent = t('load_failed');
    return;
  }
  for (const it of cat.items) it.f = fold(`${it.t} ${it.c || ''}`);
  srcById = Object.fromEntries(cat.sources.map(s => [s.id, s]));
  const p = new URLSearchParams(location.search);
  $('q').value = p.get('q') || '';
  route();
}

function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  tab = TABS.includes(h) ? h : '';
  const counts = Object.groupBy(cat.items, i => i.k);
  $('tabs').replaceChildren(...TABS.map(id => el('a', { href: '#' + id, ...(id === tab && { ariaCurrent: 'page' }) }, t(`tab_${id || 'all'}`),
    el('small', {}, id === '' ? num(cat.items.length) : counts[id] ? num(counts[id].length) : ''))));
  $('tabs').append(el('a', { href: 'life.html' }, t('tab_life'), el('small', {}, '1869–1948')));
  $('browse').hidden = tab === 'orgs' || tab === 'contribute';
  $('orgs').hidden = tab !== 'orgs';
  $('contribute').hidden = tab !== 'contribute';
  $('tabs').querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  if (tab === 'orgs') return showOrgs();
  if (tab === 'contribute') return;
  fillFilters();
  render();
}

function fillFilters() {
  const pool = cat.items.filter(i => !tab || i.k === tab), keep = [$('source').value, $('lang').value];
  const by = (key) => Object.entries(Object.groupBy(pool, i => i[key] || '')).filter(([k]) => k).sort((a, b) => b[1].length - a[1].length);
  $('source').replaceChildren(new Option(t('all_sources'), ''), ...by('s').map(([id, l]) => new Option(`${srcById[id]?.name || id} (${num(l.length)})`, id)));
  $('lang').replaceChildren(new Option(t('all_langs'), ''), ...by('l').map(([l, x]) => new Option(`${l} (${num(x.length)})`, l)));
  [$('source').value, $('lang').value] = keep; // a value not in this tab falls back to "All"
}

// Home ("All", nothing searched or filtered): one shelf per kind, each with its first few items.
function shelves() {
  const by = Object.groupBy(shown, i => i.k);
  $('shelves').replaceChildren(...TABS.filter(k => by[k]).map(k => el('section', { className: 'shelf' },
    el('header', {}, el('h2', {}, t(`tab_${k}`), el('small', {}, num(by[k].length))), el('a', { href: '#' + k }, t('see_all') + ' →')),
    el('ul', { className: 'cards' }, ...by[k].slice(0, 12).map(card)))));
}

function render() {
  const words = fold($('q').value.trim()).split(/\s+/).filter(Boolean), src = $('source').value, lang = $('lang').value, sort = $('sort').value;
  shown = cat.items.filter(i => (!tab || i.k === tab) && (!src || i.s === src) && (!lang || i.l === lang) && words.every(w => i.f.includes(w)));
  if (sort === 'az') shown.sort((a, b) => a.t.localeCompare(b.t));
  else if (sort) { const dir = sort === 'old' ? 1 : -1; shown = shown.filter(i => i.y).sort((a, b) => dir * (a.y - b.y)).concat(shown.filter(i => !i.y)); }
  const url = new URL(location); words.length ? url.searchParams.set('q', $('q').value.trim()) : url.searchParams.delete('q');
  history.replaceState(null, '', url);
  $('status').textContent = !cat.items.length
    ? t('first_run')
    : t('n_items', { n: num(shown.length) }) + (cat.updated ? ' · ' + t('updated', { date: date(cat.updated) }) : '');
  $('list').replaceChildren();
  const home = !tab && !words.length && !src && !lang && !sort;
  $('shelves').hidden = !home;
  $('list').hidden = home;
  count = 0;
  if (home) { shelves(); $('more').hidden = true; } else more();
}

function more() {
  $('list').append(...shown.slice(count, count + PAGE).map(card));
  count = Math.min(count + PAGE, shown.length);
  $('more').hidden = count >= shown.length;
  $('more').textContent = t('more', { n: num(shown.length - count) });
}

function card(i) {
  const href = safe(i.u.replace(/^http:/, 'https:')), img = safe(i.i), s = srcById[i.s];
  const cover = el('a', { className: 'cover' + (['photo', 'stamp', 'video', 'audio'].includes(i.k) ? ' wide' : ''), href, target: '_blank', rel: 'noopener', tabIndex: -1, ariaHidden: 'true' },
    el('span', { className: 'ph', textContent: i.t.slice(0, 90) }));
  if (img) {
    const im = el('img', { src: img, alt: '', loading: 'lazy', decoding: 'async', referrerPolicy: 'no-referrer' });
    im.onerror = () => im.remove(); // the title placeholder underneath shows instead
    cover.append(im);
  }
  return el('li', { className: 'card' }, cover,
    el('h3', {}, el('a', { href, target: '_blank', rel: 'noopener', textContent: i.t })),
    el('p', { className: 'meta' }, el('span', { className: 'tag', textContent: t(`kind_${i.k}`) }), [i.c, i.y, i.l].filter(Boolean).join(' · ')),
    el('p', { className: 'meta', textContent: s?.org || s?.name || '' }));
}

function showOrgs() {
  const n = Object.groupBy(cat.sources, s => s.org);
  const total = o => (n[o.name] || []).reduce((a, s) => a + s.n, 0);
  $('orglist').replaceChildren(...orgs.map(o => el('li', {},
    el('h3', {}, el('a', { href: safe(o.url), target: '_blank', rel: 'noopener', textContent: o.name })),
    el('p', { textContent: [o.place, total(o) ? t('n_indexed', { n: num(total(o)) }) : t('not_indexed')].filter(Boolean).join(' · ') }),
    o.about && el('p', { textContent: o.about }))));
  $('srclist').replaceChildren(...cat.sources.map(s => el('li', {},
    el('a', { href: safe(s.home), target: '_blank', rel: 'noopener', textContent: s.name }),
    el('span', { className: 'n' + (s.ok ? '' : ' bad'), title: s.err || '', textContent: (s.ok ? '' : t('not_responding') + ' · ') + num(s.n) }))));
}

let timer;
$('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 200); });
for (const id of ['source', 'lang', 'sort']) $(id).addEventListener('change', render);
$('more').addEventListener('click', more);
addEventListener('hashchange', route);
apply();
switcher();
load();
