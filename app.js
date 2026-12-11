// Gandhi Sanchaya: loads data/catalog.json (built by scripts/harvest.mjs) and data/news.json (scripts/news.mjs) and lets people browse them.
// Catalogue text is untrusted, so it only ever goes into the page as text, and links only as http(s).
import { t, num, date, apply, switcher, lang } from './i18n/i18n.js';
import { itemId } from './id.js';
import { nav } from './nav.js';
import { icon } from './icons.js';
const $ = id => document.getElementById(id);
const TABS = ['', 'news', 'book', 'manuscript', 'audio', 'video', 'photo', 'stamp', 'article', 'orgs', 'contribute'];
const safe = u => (/^https:\/\//.test(u || '') ? u : null);
const fold = s => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
const el = (tag, { href, ...props } = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (href) e.href = href; e.append(...kids.filter(k => k != null)); return e; };

let cat = { items: [], sources: [] }, orgs = [], places = {}, srcById = {}, tab = '', shown = [];

async function load() {
  try {
    const get = u => fetch(u, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : Promise.reject()));
    let news, dead;
    [cat, orgs, news, dead] = await Promise.all([get('data/catalog.json'), get('data/orgs.json'), get('data/news.json').catch(() => ({ items: [], sources: [] })), get('data/dead.json').catch(() => ({}))]);
    cat.items.push(...news.items); // news items are kind "news", so they get their own tab
    cat.sources.push(...news.sources);
    // the weekly link check (scripts/check-links.mjs) lists pages and pictures that are gone
    const goneItem = new Set(dead.items), goneThumb = new Set(dead.thumbs), goneOrg = new Set(dead.orgs);
    cat.items = cat.items.filter(i => !goneItem.has(i.u));
    for (const i of cat.items) if (goneThumb.has(i.i)) delete i.i;
    ({ orgs, names: places } = orgs); // data/orgs.json, built by scripts/orgs.mjs
    for (const o of orgs) o.gone = goneOrg.has(o.url);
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
  nav('./#' + (tab || 'all'), Object.fromEntries(TABS.map(id => [`./#${id || 'all'}`, id === '' ? num(cat.items.length) : counts[id] ? num(counts[id].length) : ''])));
  $('browse').hidden = tab === 'orgs' || tab === 'contribute';
  $('orgs').hidden = tab !== 'orgs';
  $('contribute').hidden = tab !== 'contribute';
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
  [$('source').value, $('lang').value] = keep;
  $('sort').options[0].textContent = t(tab === 'news' ? 'sort_latest' : 'sort_read'); // news.json is already newest first // a value not in this tab falls back to "All"
}

// Home ("All", nothing searched or filtered): one panel per kind, each a strip of covers.
function panel([k, list]) {
  return el('li', { className: 'panel' },
    el('header', {}, el('h2', {}, el('a', { href: '#' + k }, t(`tab_${k}`)), el('small', {}, num(list.length))), el('a', { href: '#' + k }, t('see_all') + ' →')),
    el('ul', { className: 'strip' }, ...list.slice(0, 14).map(i => el('li', {}, cover(i, true)))));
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
  const home = !tab && !words.length && !src && !lang && !sort;
  if (home) { const by = Object.groupBy(shown, i => i.k); pool = TABS.filter(k => by[k]).map(k => [k, by[k]]); make = panel; }
  else { pool = shown; make = card; }
  $('list').className = home ? 'panels' : `cards ${listView() ? 'rows' : 'icons'}`;
  start = 0; back = [];
  fill();
}

// No page scroll: show only what fits the list's height, then page with the buttons, arrow keys or a swipe.
let pool = [], make = card, start = 0, end = 0, back = [];
function fill() {
  const box = $('list');
  box.replaceChildren();
  let i = start;
  for (; i < pool.length; i++) {
    const n = make(pool[i]);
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

function cover(i, mini) {
  const href = safe(i.u.replace(/^http:/, 'https:')), img = safe(i.i);
  const a = el('a', { className: 'cover' + (['photo', 'stamp', 'video', 'audio', 'news'].includes(i.k) ? ' wide' : ''), href, target: '_blank', rel: 'noopener',
    ...(mini ? { title: i.t, ariaLabel: i.t } : { tabIndex: -1, ariaHidden: 'true' }) },
    el('span', { className: 'ph', textContent: ((!mini && i.k === 'news' && i.c) || i.t).slice(0, 90) }));
  const site = !img && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(i.w || '') && i.w; // news without a picture: the publisher's logo
  if (site) { a.classList.add('haslogo'); a.append(el('img', { className: 'logo', src: `https://www.google.com/s2/favicons?domain=${site}&sz=128`, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onerror() { this.remove(); } })); }
  if (img) {
    const im = el('img', { src: img, alt: '', loading: 'lazy', decoding: 'async', referrerPolicy: 'no-referrer' });
    im.onerror = () => im.remove(); // the title placeholder underneath shows instead
    a.append(im);
  }
  return a;
}

function card(i) {
  const href = safe(i.u.replace(/^http:/, 'https:')), s = srcById[i.s];
  return el('li', { className: 'card' }, cover(i),
    el('h3', {}, el('a', { href, target: '_blank', rel: 'noopener', textContent: i.t })),
    el('p', { className: 'meta' }, el('span', { className: 'tag', textContent: t(`kind_${i.k}`) }), (i.d ? [i.d.length > 4 ? date(i.d + 'T12:00:00') : i.d, i.c, i.l] : [i.c, i.y, i.l]).filter(Boolean).join(' · ')),
    el('p', { className: 'meta' }, i.k === 'news' ? null : el('a', { className: 'share', href: `day#c/${itemId(i.u)}`, textContent: t('share') }), el('span', { className: 'org' }, icon(/archive\.org/.test(i.u) ? 'archive' : /wiki(pedia|source)\.org/.test(i.u) ? 'wikipedia' : /commons\.wikimedia/.test(i.u) ? 'photo' : 'website'), s?.org || s?.name || '')));
}

// Organisations: browse by country, then state, then district; each list counts what the others leave.
const here = o => o?.[lang] || o?.en || '', region = en => (lang !== 'en' && places[en]?.[lang]) || en;
function orgFilter(id, level, pool) {
  const keep = $(id).value, by = Object.entries(Object.groupBy(pool, o => o.loc[level])).filter(([k]) => k)
    .sort((a, b) => (level === 0 && (a[0] === 'India') - (b[0] === 'India')) * -1 || region(a[0]).localeCompare(region(b[0]), lang)); // India first
  $(id).replaceChildren(new Option(t(`all_${id}`), ''), ...by.map(([k, l]) => new Option(`${region(k)} (${num(l.length)})`, k)));
  $(id).value = by.some(([k]) => k === keep) ? keep : '';
  $(id).hidden = !by.length;
  return $(id).value ? pool.filter(o => o.loc[level] === $(id).value) : pool;
}
// The map on the Organisations tab: the home map's key-free outlines (Natural Earth, India's official boundary), one dot per organisation.
const SHAPE = { land: { stroke: false, fillColor: '#f1efe8', fillOpacity: 1 }, border: { color: '#c9c6bd', weight: 0.7, fill: false },
  claimed: { stroke: false, fillColor: '#f1efe8', fillOpacity: 1 }, outline: { color: '#7d7a72', weight: 1.1, fill: false }, state: { color: '#dad7cf', weight: 0.6, fill: false } };
let omap, opins, onMap = [];
async function orgMap() {
  if (omap || !window.L) return;
  omap = L.map('orgmap', { worldCopyJump: true, scrollWheelZoom: false, minZoom: 2, maxZoom: 12, zoomSnap: 0.5 }).setView([20, 40], 2);
  omap.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  omap.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com" title="India’s boundary as on the official map of India">Natural Earth</a>');
  const get = u => fetch(u).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const [world, india, states] = await Promise.all(['data/world.geojson', 'data/india-boundary.geojson', 'data/south-asia-states.geojson'].map(get));
  const outline = (gj, kind) => gj && L.geoJSON(gj, { interactive: false, style: f => SHAPE[kind || f.properties.kind] || SHAPE.state }).addTo(omap);
  outline(world);
  outline(states && { ...states, features: states.features.filter(f => f.properties.country === 'IN') }, 'state');
  outline(india);
  opins = L.layerGroup().addTo(omap);
  pinOrgs(onMap);
}
function pinOrgs(list) {
  onMap = list;
  if (!opins) return;
  omap.invalidateSize();
  opins.clearLayers();
  const at = list.filter(([o]) => o.ll);
  for (const [o, li] of at) L.circleMarker(o.ll, { radius: 5, color: '#fff', weight: 1.5, fillColor: '#b3261e', fillOpacity: 1 })
    .bindTooltip(here(o.name)).on('click', () => { li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); li.classList.add('hit'); setTimeout(() => li.classList.remove('hit'), 1600); }).addTo(opins);
  // follows the country, state and district picked; with none picked it opens on India, where most organisations are
  const view = $('country').value ? at : at.filter(([o]) => o.loc[0] === 'India');
  if (view.length || at.length) omap.fitBounds((view.length ? view : at).map(([o]) => o.ll), { padding: [24, 24], maxZoom: 9 });
}
function showOrgs() {
  const n = Object.groupBy(cat.sources, s => s.org);
  const total = o => (n[o.name.en] || []).reduce((a, s) => a + s.n, 0);
  const q = fold($('orgq').value.trim());
  let pool = orgFilter('country', 0, orgs);
  pool = orgFilter('state', 1, pool);
  pool = orgFilter('district', 2, pool);
  if (q) pool = pool.filter(o => fold(Object.values(o.name).join(' ') + ' ' + (o.place?.en || '') + ' ' + o.loc.join(' ')).includes(q));
  $('orgcount').textContent = t('n_orgs', { n: num(pool.length) });
  const pic = o => (o.photo ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(o.photo.replace(/ /g, '_'))}?width=320` : safe(o.pic));
  const link = (u, ic, label) => safe(u) && el('a', { href: safe(u), target: '_blank', rel: 'noopener', className: 'ilink', title: label, ariaLabel: label }, icon(ic));
  const cards = pool.map(o => [o, el('li', {},
    pic(o) ? el('img', { className: 'orgpic', src: pic(o), alt: '', loading: 'lazy', onerror() { this.remove(); } }) : null,
    el('h3', {}, el('a', { href: safe(o.url) || safe(o.wiki), target: '_blank', rel: 'noopener', textContent: here(o.name) })),
    el('p', { textContent: [here(o.place), ...o.loc.slice(0, 3).reverse().map(region)].filter((x, i, a) => x && a.indexOf(x) === i).join(', ') }),
    total(o) || o.gone ? el('p', { textContent: [total(o) && t('n_indexed', { n: num(total(o)) }), o.gone && t('site_gone')].filter(Boolean).join(' · ') }) : null,
    o.about ? el('p', { textContent: here(o.about) }) : null,
    o.url || o.wiki ? el('p', { className: 'links' }, link(o.url, 'website', t('website')), link(o.wiki, 'wikipedia', 'Wikipedia')) : null)]);
  $('orglist').replaceChildren(...cards.map(([, li]) => li));
  pinOrgs(cards);
  orgMap();
  $('srclist').replaceChildren(...cat.sources.map(s => el('li', {},
    el('a', { href: safe(s.home), target: '_blank', rel: 'noopener', textContent: s.name }),
    el('span', { className: 'n' + (s.ok ? '' : ' bad'), title: s.err || '', textContent: (s.ok ? '' : t('not_responding') + ' · ') + num(s.n) }))));
}

let timer;
$('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 200); });
for (const id of ['source', 'lang', 'sort']) $(id).addEventListener('change', render);
// List or icon view, kept for next time; without a choice, phones get the list and wider screens the icons.
const listView = () => { try { const v = localStorage.getItem('gs-view'); if (v) return v === 'list'; } catch { /* private mode */ } return matchMedia('(max-width: 640px)').matches; };
function viewButton() { const l = listView(); Object.assign($('view'), { textContent: l ? '▦' : '☰', title: t(l ? 'view_icons' : 'view_list'), ariaLabel: t(l ? 'view_icons' : 'view_list') }); }
$('view').addEventListener('click', () => { try { localStorage.setItem('gs-view', listView() ? 'icons' : 'list'); } catch { /* the choice lasts for this page only */ } viewButton(); render(); });
viewButton();
for (const id of ['country', 'state', 'district']) $(id).addEventListener('change', showOrgs);
$('orgq').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(showOrgs, 200); });
$('prev').addEventListener('click', () => page(-1));
$('next').addEventListener('click', () => page(1));
addEventListener('keydown', e => {
  if (e.target.closest('input, select, textarea') || $('browse').hidden) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') page(1);
  if (e.key === 'ArrowLeft' || e.key === 'PageUp') page(-1);
});
let touch = null; // swipe left for the next page, right for the previous
$('list').addEventListener('touchstart', e => { touch = e.touches[0]; }, { passive: true });
$('list').addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - touch?.clientX, dy = e.changedTouches[0].clientY - touch?.clientY;
  if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) page(dx < 0 ? 1 : -1);
});
let resized;
addEventListener('resize', () => { clearTimeout(resized); resized = setTimeout(() => { if (!$('browse').hidden) { back = []; fill(); } }, 150); });
addEventListener('hashchange', route);
apply();
switcher();
load();
