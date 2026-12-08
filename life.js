// Life & travels: a year ruler, a map and story cards of where Gandhi was, from data/life.json
// (built by scripts/life.mjs from the Collected Works) and data/milestones.json (written by hand).
// The map is drawn from outline files in data/, so the page needs no tile server or key.
// Data text goes into the page only as text.
import { t, num, lang, apply, switcher } from './i18n/i18n.js';
import { nav } from './nav.js';

const $ = id => document.getElementById(id);
const el = (tag, { href, ...props } = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (href) e.href = href; e.append(...kids.filter(k => k != null)); return e; };
const svg = (tag, attrs = {}, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
const fold = s => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
const MIN = 1869, MAX = 1948;
const ERAS = [[1869, 1893], [1893, 1914], [1915, 1919], [1920, 1929], [1930, 1935], [1936, 1941], [1942, 1948]]
  .map(([from, to], i) => ({ from, to, label: t(`era_${i + 1}`).replace(/\s*\d{4}–\d{4}$/, '') }));
const fmt = d => { const [y, m, day] = d.split('-').map(Number); return !m ? String(y) : new Date(Date.UTC(y, m - 1, day || 1)).toLocaleDateString(`${lang}-IN`, { timeZone: 'UTC', month: 'short', ...(day && { day: 'numeric' }) }); };
const at = d => { const [y, m = 1, day = 1] = d.split('-').map(Number); return y + (m - 1) / 12 + (day - 1) / 365; }; // a date as a point on the ruler
const writings = n => (n === 1 ? t('life_writing1') : t('life_writings', { n: num(n) }));
const SHAPE = { land: { stroke: false, fillColor: '#f1efe8', fillOpacity: 1 }, border: { color: '#c9c6bd', weight: 0.7, fill: false },
  claimed: { stroke: false, fillColor: '#f1efe8', fillOpacity: 1 }, outline: { color: '#7d7a72', weight: 1.1, fill: false }, state: { color: '#dad7cf', weight: 0.6, fill: false } };
// A life event's photo is a Wikimedia Commons file name in milestones.json ("photo"); Commons serves it at any width.
const when = x => `${x.d.length > 4 ? fmt(x.d) + ' ' : ''}${x.d.slice(0, 4)}`;
const commons = name => `https://commons.wikimedia.org/wiki/${encodeURIComponent(`File:${name}`.replace(/ /g, '_'))}`;
const photo = (name, w) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name.replace(/ /g, '_'))}?width=${w}`;
const img = (name, w) => { const i = el('img', { src: photo(name, w), alt: '', loading: 'lazy', decoding: 'async', referrerPolicy: 'no-referrer' }); i.onerror = () => (i.closest('figure') || i).remove(); return i; };
const HALF = w => Math.max(8, Math.min(40, w * 0.028)); // years either side of the needle grow with the ruler's width

let life = { events: [], places: {}, volumes: [] }, milestones = [], places = {};
let year = Math.min(MAX, Math.max(MIN, +location.hash.slice(1) || 1930)), whole = false, place = '', picked = null, map, layer;

apply(); switcher();
document.title = t('life_title');
nav('life');

const get = u => fetch(u, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
const [l, m, p, world, india, states, visit, games] = await Promise.all(['data/life.json', 'data/milestones.json', 'data/places.json', 'data/world.geojson', 'data/india-boundary.geojson', 'data/south-asia-states.geojson', 'data/visit.json', 'data/games.json'].map(get));
const pname = x => games?.places?.[x]?.[lang] || x; // life-event places in Kannada and Hindi, from the games' place list
if (!m || !p) { $('status').textContent = t('life_failed'); throw new Error('life data did not load'); }
if (l) life = l;
milestones = m.map(x => ({ ...x, t: x[lang] || x.t, at: at(x.d) }));
places = { ...Object.fromEntries(Object.entries(p).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.slice(0, 2)])), ...life.places };
for (const e of life.events) e.f = fold(e[2]);

map = L.map('map', { worldCopyJump: true, scrollWheelZoom: false, minZoom: 2, maxZoom: 9, zoomSnap: 0.5 }).setView([20, 40], 2);
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
map.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com" title="India’s boundary as on the official map of India">Natural Earth</a>');
const outline = (gj, kind) => gj && L.geoJSON(gj, { interactive: false, style: f => SHAPE[kind || f.properties.kind] || SHAPE.state }).addTo(map);
outline(world);
outline(states && { ...states, features: states.features.filter(f => f.properties.country === 'IN') }, 'state');
outline(india);
layer = L.layerGroup().addTo(map);
// Places to visit today (from Wikidata, scripts/visit.mjs): their own layer, shown over every year.
const GLYPH = { ashram: '⌂', museum: '▣', archive: '▤', memorial: '✦', statue: '♟', garden: '❀' }, local = o => o?.[lang] || o?.en || '';
const pins = (visit || []).map(v => [v.kind, L.marker(v.ll, { title: local(v.name), icon: L.divIcon({ className: 'vpin', html: GLYPH[v.kind] || '•', iconSize: [20, 20] }) })
  .on('click', () => { picked = { visit: v }; render(false); })]);
const visitLayer = L.layerGroup().addTo(map), have = Object.groupBy(visit || [], v => v.kind);
$('visit').hidden = !visit?.length;
$('visit').replaceChildren(new Option(`${t('visit_all')} (${num(visit?.length || 0)})`, 'all'),
  ...Object.keys(GLYPH).filter(k => have[k]).map(k => new Option(`${t(`visit_${k}`)} (${num(have[k].length)})`, k)), new Option(t('visit_off'), ''));
const showVisit = () => { const k = $('visit').value; visitLayer.clearLayers(); for (const [kind, m] of pins) if (k === 'all' || k === kind) visitLayer.addLayer(m); };
$('visit').addEventListener('change', showVisit);
showVisit();
// The ruler, tools and cards float over the full-screen map: fit places into the part left clear.
const fitOpts = () => { const r = $('map').getBoundingClientRect(), top = $('yearev').getBoundingClientRect().bottom - r.top, bottom = r.bottom - $('rail').getBoundingClientRect().top;
  return { paddingTopLeft: [40, Math.max(40, top + 20)], paddingBottomRight: [40, Math.max(40, bottom + 20)], maxZoom: 6 }; };
const story = { on: false, i: 0, speed: 1, voice: false, playing: false, timer: 0 };
let lastFit = null; // the map's box settles after fonts and the ruler load: fit the year's places again when it does
new ResizeObserver(() => { map.invalidateSize(); if (lastFit && !picked) map.fitBounds(lastFit, fitOpts()); }).observe($('map'));
map.on('dragstart', () => { lastFit = null; });
map.zoomControl.setPosition('bottomright');
// Place names that would overlap one already shown are hidden; the event label and the biggest places come first.
const declutter = () => requestAnimationFrame(() => {
  const shown = [];
  for (const e of [...document.querySelectorAll('.leaflet-tooltip.mslabel'), ...document.querySelectorAll('.leaflet-tooltip.plabel')]) {
    e.style.visibility = '';
    const r = e.getBoundingClientRect();
    if (shown.some(o => r.left < o.right + 2 && r.right > o.left - 2 && r.top < o.bottom && r.bottom > o.top)) e.style.visibility = 'hidden'; else shown.push(r);
  }
});
map.on('zoomend moveend', declutter);
// Arrow keys pan and +/- zoom from anywhere on the page, except while typing, on the year ruler
// (its arrows change the year) or on the map itself (Leaflet already handles keys there).
const STEP = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input, select, textarea, [contenteditable], [role="slider"], #map')) return;
  if (e.key in STEP) { e.preventDefault(); lastFit = null; map.panBy(STEP[e.key].map(v => v * 150)); }
  else if (e.key === '+' || e.key === '=') map.zoomIn();
  else if (e.key === '-' || e.key === '_') map.zoomOut();
});
const fs = $('fullscreen');
if (document.fullscreenEnabled) {
  fs.hidden = false;
  fs.onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  document.addEventListener('fullscreenchange', () => fs.setAttribute('aria-pressed', !!document.fullscreenElement));
}

let timer;
$('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { picked = null; render(true); }, 250); });
$('whole').addEventListener('click', () => { whole = !whole; picked = null; render(true); });
$('placeoff').addEventListener('click', () => { place = ''; picked = null; render(true); });
addEventListener('hashchange', () => { const y = +location.hash.slice(1); if (y >= MIN && y <= MAX && y !== year) { year = y; whole = false; picked = null; render(true); } });
ruler();
render(true);

// ——— Year ruler: the needle stays in the middle and the years slide beneath it ———
function ruler() {
  const box = $('ruler'), H = 66, RULE = 40;
  const read = el('div', { className: 'time-ruler-read' }), s = svg('svg', { role: 'slider', tabindex: 0, height: H, 'aria-valuemin': MIN, 'aria-valuemax': MAX, 'aria-label': t('life_ruler') });
  box.replaceChildren(read, s);
  let width = box.clientWidth || 900, drag = null;
  const set = v => { const y = Math.max(MIN, Math.min(MAX, Math.round(v))); if (y !== year || whole) { year = y; whole = false; picked = null; render(true); } };
  function draw() {
    const half = HALF(width), ppy = (width / 2 - 10) / half, cx = width / 2;
    const lo = Math.max(MIN, year - half), hi = Math.min(MAX + 1, year + 1 + half), era = ERAS.find(e => year >= e.from && year <= e.to);
    const Xm = y => cx + (y - year - 0.5) * ppy; // the needle sits in the middle of the chosen year
    read.replaceChildren(el('strong', { textContent: whole ? `${MIN}–${MAX}` : year }), el('span', { textContent: whole ? t('life_all') : era?.label || '' }));
    s.setAttribute('viewBox', `0 0 ${width} ${H}`);
    s.setAttribute('aria-valuenow', year);
    s.setAttribute('aria-valuetext', whole ? `${MIN}–${MAX}` : `${year} ${era?.label || ''}`);
    const kids = [];
    for (const [i, e] of ERAS.entries()) {
      if (e.to + 1 < lo || e.from > hi) continue;
      const x0 = Xm(Math.max(e.from, lo)), x1 = Xm(Math.min(e.to + 1, hi));
      if (i % 2) kids.push(svg('rect', { class: 'tr-band', x: x0, y: 2, width: Math.max(0, x1 - x0), height: RULE - 2 }));
      const lw = e.label.length * 7.4 + 24, mid = (x0 + x1) / 2;
      if (x1 - x0 > lw && Math.abs(mid - cx) > lw / 2 + 6) kids.push(svg('text', { class: 'tr-era', x: mid, y: 13, 'text-anchor': 'middle' }, e.label));
    }
    kids.push(svg('line', { class: 'tr-rule', x1: Xm(lo), x2: Xm(hi), y1: RULE, y2: RULE }));
    const label = [1, 2, 5, 10, 20].find(n => n * ppy >= (width < 600 ? 44 : 60)) || 20;
    for (let y = Math.ceil(lo); y <= hi; y++) {
      const major = y % label === 0;
      if (!major && ppy < 5 && y % 5) continue;
      kids.push(svg('line', { class: major ? 'tr-major' : 'tr-tick', x1: Xm(y), x2: Xm(y), y1: RULE, y2: RULE + (major ? 9 : y % 5 ? 3.5 : 6) }));
      if (major && Math.abs(y - year) * ppy > 26 && y <= MAX) kids.push(svg('text', { class: 'tr-num', x: Xm(y + 0.5), y: 58, 'text-anchor': 'middle' }, y));
    }
    const shown = milestones.filter(x => x.at >= lo && x.at <= hi);
    for (const x of shown) {
      const mark = svg('line', { class: 'tr-mark', x1: Xm(x.at), x2: Xm(x.at), y1: RULE - 9, y2: RULE });
      mark.append(svg('title', {}, `${x.d.slice(0, 4)}: ${x.t}`));
      mark.addEventListener('pointerdown', e => e.stopPropagation());
      mark.addEventListener('click', () => set(Math.floor(x.at)));
      kids.push(mark);
    }
    // Name at most two life events: the nearest on each side that clear the needle and each other.
    if (width >= 600) {
      const taken = [];
      for (const x of [...shown].sort((a, b) => Math.abs(a.at - year - 0.5) - Math.abs(b.at - year - 0.5))) {
        if (taken.length >= 2) break;
        const px = Xm(x.at), w = x.t.length * 6.4 + 8, left = px < cx, a = left ? px - w : px, b = left ? px : px + w;
        if ((a < cx + 8 && b > cx - 8) || a < width * 0.08 || b > width * 0.92 || taken.some(r => a < r.b + 14 && b > r.a - 14)) continue;
        taken.push({ a, b });
        kids.push(svg('text', { class: 'tr-name', x: px + (left ? -4 : 4), y: 30, 'text-anchor': left ? 'end' : 'start' }, x.t));
      }
    }
    if (!whole) kids.push(svg('line', { class: 'tr-needle', x1: cx, x2: cx, y1: 2, y2: RULE + 14 }), svg('path', { class: 'tr-needle-head', d: `M${cx - 5} 0h10l-5 7z` }));
    s.replaceChildren(...kids);
  }
  const ppy = () => (width / 2 - 10) / HALF(width);
  s.addEventListener('pointerdown', e => { drag = { x: e.clientX, year, moved: false }; s.setPointerCapture(e.pointerId); box.classList.add('dragging'); });
  s.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 3) drag.moved = true; if (drag.moved) set(drag.year - dx / ppy()); });
  s.addEventListener('pointerup', e => {
    const d = drag; drag = null; box.classList.remove('dragging');
    if (d && !d.moved) { const r = s.getBoundingClientRect(); set(Math.floor(year + 0.5 + (e.clientX - r.left - width / 2) / ppy())); } // a tap moves the needle to the tapped year
  });
  s.addEventListener('pointercancel', () => { drag = null; box.classList.remove('dragging'); });
  s.addEventListener('keydown', e => {
    const keys = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 };
    if (e.key in keys) { e.preventDefault(); set(year + keys[e.key] * (e.shiftKey ? 5 : 1)); }
    else if (e.key === 'Home') { e.preventDefault(); set(MIN); } else if (e.key === 'End') { e.preventDefault(); set(MAX); }
  });
  new ResizeObserver(() => { width = box.clientWidth || width; draw(); }).observe(box);
  ruler.draw = draw;
}

// Consecutive writings from one place make a stay; writings with no place stay with the one before.
function stays(events) {
  const out = [];
  for (const e of events) {
    const last = out.at(-1);
    if (last && (!e[1] || !last.p || e[1] === last.p) && e[0].slice(0, 4) === last.from.slice(0, 4)) { last.list.push(e); last.to = e[0]; last.p ||= e[1]; }
    else out.push({ p: e[1], from: e[0], to: e[0], list: [e] });
  }
  return out;
}

function render(fit) {
  const words = fold($('q').value.trim()).split(/\s+/).filter(Boolean), all = whole || words.length > 0;
  const inYear = d => all || +d.slice(0, 4) === year;
  const events = life.events.filter(e => inYear(e[0]) && words.every(w => e.f.includes(w)) && (!place || e[1] === place));
  const ms = words.length ? [] : milestones.filter(x => inYear(x.d) && (!place || x.p === place));
  const st = stays(events);
  $('whole').setAttribute('aria-pressed', String(whole));
  $('placeoff').hidden = !place;
  $('placeoff').textContent = `${t('life_place', { place })} ×`;
  $('placeoff').title = t('life_clear');
  ruler.draw?.();
  if (!all) history.replaceState(null, '', `#${year}`);

  const counts = Object.groupBy(events.filter(e => e[1] && places[e[1]]), e => e[1]);
  $('status').textContent = !life.events.length ? t('life_first')
    : `${t('life_status', { n: num(events.length), p: num(Object.keys(counts).length) })} · ${t('life_source', { n: num(life.volumes.length) })}`;
  drawEvents(ms);
  drawMap(st, counts, ms, fit);
  drawRail(st, ms);
}

function drawMap(st, counts, ms, fit) {
  layer.clearLayers();
  const path = st.map(s => places[s.p]).filter(Boolean);
  if (path.length > 1) L.polyline(path, { color: '#8a8a8a', weight: 1, dashArray: '3 4', opacity: picked ? 0.35 : 1, interactive: false }).addTo(layer);
  const pts = [], top = new Set(Object.entries(counts).sort((a, b) => b[1].length - a[1].length).slice(0, 10).map(([k]) => k)), label = (ll, name, offset) =>
    L.circleMarker(ll, { radius: 0, stroke: false, interactive: false }).bindTooltip(name, { permanent: true, direction: 'right', className: 'plabel', offset }).addTo(layer);
  for (const [p, list] of Object.entries(counts).sort((a, b) => b[1].length - a[1].length)) {
    pts.push(places[p]);
    L.circleMarker(places[p], { radius: Math.min(4 + Math.sqrt(list.length) * 1.4, 26), color: '#1a1a1a', weight: picked?.p === p ? 2.5 : 1, fillColor: '#1a1a1a', fillOpacity: 0.12 })
      .bindPopup(() => popup(p, list.length, list[0][0], list.at(-1)[0])).addTo(layer);
    if (top.has(p) || picked?.p === p) label(places[p], p, [Math.min(4 + Math.sqrt(list.length) * 1.4, 26), 0]);
  }
  // Life events: red pins above every other pin.
  for (const x of ms) if (places[x.p]) {
    pts.push(places[x.p]);
    const m = L.marker(places[x.p], { zIndexOffset: 1000, keyboard: false, icon: L.divIcon({ className: 'mspin', iconSize: [14, 14] }) })
      .on('click', () => { picked = { ms: x, p: x.p }; render(false); }).addTo(layer);
    // Only the chosen event is named on the map (the cards above name the rest), so labels never pile up.
    if (picked?.ms === x && innerWidth > 640) m.bindTooltip(`${when(x)} · ${x.t}`, { permanent: true, direction: 'top', offset: [0, -8], className: 'mslabel' });
    else m.bindTooltip(el('div', {}, x.photo ? img(x.photo, 320) : null, `${when(x)} · ${x.t}`), { direction: 'top' });
  }
  declutter();
  const focus = picked && (picked.visit?.ll || places[picked.p]);
  if (focus && story.on) map.flyTo(focus, 5, { duration: 1.6 / story.speed });
  else if (focus) map.setView(focus, Math.max(map.getZoom(), 5));
  else if (fit && pts.length) { lastFit = pts; map.invalidateSize().fitBounds(pts, fitOpts()); }
}

// The year's life events, in large type over the map: what happened, where, with its photo.
function drawEvents(ms) {
  $('yearev').replaceChildren(...(whole ? [] : story.on ? [picked.ms] : ms.slice(0, 3)).map(x => el('button', { type: 'button', className: 'ev', ariaPressed: String(picked?.ms === x), onclick: () => { picked = { ms: x, p: x.p }; render(false); } },
    x.photo ? img(x.photo, story.on ? 480 : 160) : null, el('span', {}, el('span', { className: 'when', textContent: when(x) }), el('strong', { textContent: x.t }), x.p ? el('em', { textContent: pname(x.p) }) : null))));
}

function popup(p, n, from, to) {
  const span = from.slice(0, 4) === to.slice(0, 4) ? from.slice(0, 4) : `${from.slice(0, 4)}–${to.slice(0, 4)}`;
  return el('div', {}, el('b', { textContent: p }), `${writings(n)} · ${span}`, el('br'),
    el('button', { type: 'button', className: 'chip', textContent: t('life_place', { place: p }), onclick: () => { place = p; picked = null; map.closePopup(); render(true); } }));
}

// ——— Story cards for the year, or for the whole life or a search ———
function drawRail(st, ms) {
  const cards = [...ms.map(x => ({ d: x.d, ms: x })), ...st.map(s => ({ d: s.from, s }))]
    .sort((a, b) => a.d.localeCompare(b.d)).slice(0, 400); // shortcut: the first 400 cards only; page the rail if searches ever need more
  $('rail').replaceChildren(...(cards.length ? cards.map(card) : [el('p', { textContent: t('life_none') })]));
  showDetail();
  $('rail').querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}

function card({ ms, s }) {
  const on = !!picked && (ms ? picked.ms === ms : picked === s);
  if (ms) return el('button', { type: 'button', className: 'ms', role: 'listitem', ariaPressed: String(on), onclick: () => { picked = { ms, p: ms.p }; render(false); } },
    ms.photo ? img(ms.photo, 320) : null, el('span', { className: 'when', textContent: `${fmt(ms.d)}${ms.d.length > 4 ? ' ' + ms.d.slice(0, 4) : ''}` }), el('strong', { textContent: ms.t }), ms.p ? el('em', { textContent: pname(ms.p) }) : null);
  const when = s.from === s.to ? fmt(s.from) : `${fmt(s.from)} – ${fmt(s.to)}`;
  return el('button', { type: 'button', role: 'listitem', ariaPressed: String(on), onclick: () => { picked = s; render(false); } },
    el('span', { className: 'when', textContent: `${when} ${s.from.slice(0, 4)}` }), el('strong', { textContent: s.p || '—' }), el('em', { textContent: writings(s.list.length) }));
}

function showDetail() {
  const d = $('detail');
  d.hidden = !picked;
  if (!picked) return;
  const fill = (...kids) => d.replaceChildren(...kids.filter(k => k != null)), close = el('button', { type: 'button', className: 'close', ariaLabel: t('life_close'), textContent: '×', onclick: () => { picked = null; render(false); } });
  const v = picked.visit, link = (href, label) => href && el('a', { href, target: '_blank', rel: 'noopener', textContent: label });
  if (v) return fill(close, v.photo ? el('figure', {}, el('a', { href: commons(v.photo), target: '_blank', rel: 'noopener' }, img(v.photo, 760)), el('figcaption', {}, link(commons(v.photo), t('life_photo')))) : null,
    el('h3', { textContent: local(v.name) }), el('p', { className: 'when', textContent: [t(`visit_${v.kind}`), local(v.about)].filter(Boolean).join(' · ') }),
    el('p', { className: 'links' }, ...[link(v.url, t('visit_site')), link(local(v.wiki), t('visit_wiki')) || link(`https://www.wikidata.org/wiki/${v.id}`, 'Wikidata'), link(`https://www.openstreetmap.org/?mlat=${v.ll[0]}&mlon=${v.ll[1]}#map=16/${v.ll[0]}/${v.ll[1]}`, t('visit_map'))].filter(Boolean).flatMap((a, i) => (i ? [' · ', a] : [a]))));
  const ms = picked.ms;
  if (ms) return fill(close, ms.photo ? el('figure', {}, el('a', { href: commons(ms.photo), target: '_blank', rel: 'noopener' }, img(ms.photo, 760)), el('figcaption', {}, el('a', { href: commons(ms.photo), target: '_blank', rel: 'noopener', textContent: t('life_photo') }))) : null,
    el('h3', { textContent: `${fmt(ms.d)}${ms.d.length > 4 ? ' ' + ms.d.slice(0, 4) : ''} · ${ms.t}` }), ms.p ? el('p', { className: 'when', textContent: pname(ms.p) }) : null,
    ms.d.length === 10 ? el('a', { className: 'chip', href: `day#${ms.d}/${milestones.filter(x => x.d === ms.d).indexOf(ms)}`, textContent: t('share') }) : null);
  const s = picked, vols = life.volumes;
  fill(close, el('h3', { textContent: `${s.p || '—'} · ${writings(s.list.length)}` }), el('ul', {}, ...s.list.map(e => {
    const v = vols[e[3]], href = v && `https://archive.org/details/${encodeURIComponent(v.id)}/mode/1up?q=${encodeURIComponent(`"${e[2]}"`)}`;
    // the share card's place among that date's entries, counted the way day.js counts them
    const n = e[0].length === 10 && milestones.filter(x => x.d === e[0]).length + life.events.filter(x => x[0] === e[0]).indexOf(e);
    return el('li', {}, el('span', { className: 'when', textContent: `${fmt(e[0])} ${e[0].slice(0, 4)}` }), href ? el('a', { href, target: '_blank', rel: 'noopener', textContent: e[2], title: v.title }) : e[2],
      n !== false ? el('a', { className: 'share', href: `day#${e[0]}/${n}`, title: t('share'), ariaLabel: t('share'), textContent: ' ↗' }) : null);
  })));
}

// ——— Play his story: the map travels from one life event to the next, drawing the journey ———
// Every step is a life event from data/milestones.json; the caption is its title, place and photo,
// with that year's count of dated writings from the Collected Works in the status line.
story.trail = L.layerGroup().addTo(map);
const chapters = milestones.filter(x => places[x.p]);
const ctl = (txt, key, fn) => { const b = el('button', { type: 'button', className: 'btn chip', textContent: txt, title: t(key), ariaLabel: t(key), onclick: fn }); return b; };
const sb = $('storybar'), sx = {
  prev: ctl('⏮', 'life_prev', () => go(story.i - 1)), play: ctl('⏸', 'life_pause', () => (story.playing ? pause() : resume())),
  next: ctl('⏭', 'life_next', () => go(story.i + 1)), voice: ctl('🔈', 'life_voice', () => { story.voice = !story.voice; speechSynthesis.cancel(); paint(); if (story.voice && story.playing) go(story.i); }),
  stop: ctl('×', 'life_stop', () => stopStory()), info: el('span', { className: 'sinfo' }),
  speed: el('select', { className: 'chip', title: t('life_speed'), ariaLabel: t('life_speed'), onchange: e => { story.speed = +e.target.value; if (story.playing) schedule(); } },
    ...[0.5, 1, 2].map(v => el('option', { value: v, textContent: `${v}×`, selected: v === 1 }))),
};
if (!('speechSynthesis' in window)) sx.voice.hidden = true;
sb.append(sx.stop, sx.prev, sx.play, sx.next, sx.speed, sx.voice, sx.info);
function paint() {
  const x = chapters[story.i], era = ERAS.find(e => +x.d.slice(0, 4) >= e.from && +x.d.slice(0, 4) <= e.to);
  sx.info.textContent = `${t('life_chapter', { i: num(story.i + 1), n: num(chapters.length) })} · ${era?.label || ''}`;
  sx.play.textContent = story.playing ? '⏸' : '▶'; sx.play.title = sx.play.ariaLabel = t(story.playing ? 'life_pause' : 'life_play');
  sx.voice.textContent = story.voice ? '🔊' : '🔈'; sx.voice.setAttribute('aria-pressed', story.voice);
  sx.prev.disabled = story.i === 0; sx.next.disabled = story.i === chapters.length - 1;
}
function schedule(ms = 7000) { clearTimeout(story.timer); story.timer = setTimeout(() => (story.i < chapters.length - 1 ? go(story.i + 1) : pause()), ms / story.speed); }
// Draw the journey to this event over a second and a half, then leave it on the trail.
function travel(from, to) {
  if (!from || (from[0] === to[0] && from[1] === to[1])) return;
  const line = L.polyline([from], { color: '#b3261e', weight: 2.5, opacity: 0.8, dashArray: '6 5', interactive: false }).addTo(story.trail), t0 = performance.now(), dur = 1500 / story.speed;
  const step = now => { const k = Math.min(1, (now - t0) / dur); line.setLatLngs([from, [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k]]); if (k < 1 && story.on) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function go(i) {
  if (i < 0 || i >= chapters.length) return;
  const back = i < story.i; story.i = i;
  const x = chapters[i];
  if (back) { story.trail.clearLayers(); chapters.slice(0, i + 1).map(c => places[c.p]).reduce((a, b) => (L.polyline([a, b], { color: '#b3261e', weight: 2.5, opacity: 0.8, dashArray: '6 5', interactive: false }).addTo(story.trail), b)); }
  else travel(i && places[chapters[i - 1].p], places[x.p]);
  year = +x.d.slice(0, 4); whole = false; place = ''; $('q').value = ''; picked = { ms: x, p: x.p };
  render(false); paint();
  speechSynthesis?.cancel();
  if (story.voice && story.playing) {
    const u = new SpeechSynthesisUtterance(`${when(x)}. ${x.t}. ${pname(x.p)}.`), v = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-').startsWith(lang));
    u.lang = v?.lang || `${lang}-IN`; if (v) u.voice = v; u.rate = Math.min(2, story.speed);
    u.onend = () => story.playing && schedule(1500); u.onerror = () => story.playing && schedule();
    clearTimeout(story.timer); speechSynthesis.speak(u);
  } else if (story.playing) schedule();
}
function resume() { story.playing = true; paint(); go(story.i === chapters.length - 1 ? 0 : story.i); }
function pause() { story.playing = false; clearTimeout(story.timer); speechSynthesis?.cancel(); paint(); }
function startStory() {
  Object.assign(story, { on: true, i: 0, playing: true }); story.trail.clearLayers();
  document.body.classList.add('storymode'); sb.hidden = false; $('play').hidden = true;
  go(0); sx.play.focus();
}
function stopStory() {
  pause(); story.on = false; story.trail.clearLayers();
  document.body.classList.remove('storymode'); sb.hidden = true; $('play').hidden = false; picked = null; render(true); $('play').focus();
}
$('play').hidden = !chapters.length;
$('play').addEventListener('click', startStory);
document.addEventListener('keydown', e => { if (story.on && e.key === 'Escape') stopStory(); });
