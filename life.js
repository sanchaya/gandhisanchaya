// Life & travels: a map and a timeline of where Gandhi was, from data/life.json (built by
// scripts/life.mjs from the Collected Works) and data/milestones.json (written by hand).
// Data text goes into the page only as text.
import { t, num, lang, apply, switcher } from './i18n/i18n.js';

const $ = id => document.getElementById(id);
const el = (tag, { href, ...props } = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (href) e.href = href; e.append(...kids.filter(k => k != null)); return e; };
const fold = s => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
const TABS = ['', 'book', 'manuscript', 'audio', 'video', 'photo', 'stamp', 'article', 'orgs', 'contribute'];
const NAMES = { en: 'Gandhi Sanchaya', kn: 'ಗಾಂಧಿ ಸಂಚಯ', hi: 'गांधी संचय' };
const ERAS = [[1869, 1948], [1869, 1893], [1893, 1914], [1915, 1919], [1920, 1929], [1930, 1935], [1936, 1941], [1942, 1948]];
const fmt = d => { const [y, m, day] = d.split('-').map(Number); return !m ? String(y) : new Date(Date.UTC(y, m - 1, day || 1)).toLocaleDateString(`${lang}-IN`, { timeZone: 'UTC', month: 'short', ...(day && { day: 'numeric' }) }); };

const writings = n => (n === 1 ? t('life_writing1') : t('life_writings', { n: num(n) }));

let life = { events: [], places: {}, volumes: [] }, milestones = [], places = {}, era = 0, place = '', map, layer;

apply(); switcher();
document.title = t('life_title');
$('othernames').textContent = Object.entries(NAMES).filter(([l]) => l !== lang).map(([, n]) => n).join(' · ');
$('tabs').replaceChildren(...TABS.map(id => el('a', { href: './#' + id }, t(`tab_${id || 'all'}`), el('small', {}, ''))),
  el('a', { href: 'life.html', ariaCurrent: 'page' }, t('tab_life'), el('small', {}, '1869–1948')));
$('tabs').querySelector('[aria-current]').scrollIntoView({ inline: 'center', block: 'nearest' });
$('eras').setAttribute('aria-label', t('life_all'));
$('eras').replaceChildren(...ERAS.map((_, i) => el('button', { type: 'button', textContent: t(i ? `era_${i}` : 'life_all'), onclick: () => { era = i; render(true); } })));

try {
  const get = u => fetch(u, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null));
  const [l, m, p] = await Promise.all([get('data/life.json'), get('data/milestones.json'), get('data/places.json')]);
  if (!m || !p) throw new Error();
  if (l) life = l;
  milestones = m;
  places = { ...Object.fromEntries(Object.entries(p).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.slice(0, 2)])), ...life.places };
} catch {
  $('status').textContent = t('life_failed');
  throw new Error('life data did not load');
}
for (const e of life.events) e.f = fold(e[2]);

map = L.map('map', { worldCopyJump: true, scrollWheelZoom: false }).setView([20, 40], 2);
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
  maxZoom: 12, subdomains: 'abcd',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
}).addTo(map);
layer = L.layerGroup().addTo(map);

let timer;
$('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => render(false), 250); });
$('placeoff').addEventListener('click', () => { place = ''; render(false); });
render(true);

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
  const [a, b] = ERAS[era], words = fold($('q').value.trim()).split(/\s+/).filter(Boolean);
  const inEra = d => { const y = +d.slice(0, 4); return y >= a && y <= b; };
  const events = life.events.filter(e => inEra(e[0]) && words.every(w => e.f.includes(w)) && (!place || e[1] === place));
  const ms = words.length ? [] : milestones.filter(m => inEra(m.d) && (!place || m.p === place));
  for (const [i, btn] of [...$('eras').children].entries()) btn.setAttribute('aria-pressed', String(i === era));
  $('placeoff').hidden = !place;
  $('placeoff').textContent = `${t('life_place', { place })} ×`;
  $('placeoff').title = t('life_clear');

  const counts = Object.groupBy(events.filter(e => e[1] && places[e[1]]), e => e[1]);
  $('status').textContent = !life.events.length ? t('life_first')
    : `${t('life_status', { n: num(events.length), p: num(Object.keys(counts).length) })} · ${t('life_source', { n: num(life.volumes.length) })}`;
  drawMap(events, counts, ms, fit);
  drawTimeline(events, ms);
}

function drawMap(events, counts, ms, fit) {
  layer.clearLayers();
  const path = stays(events).map(s => places[s.p]).filter(Boolean);
  if (path.length > 1) L.polyline(path, { color: '#9a9a9a', weight: 1, dashArray: '3 4', interactive: false }).addTo(layer);
  const pts = [];
  for (const [p, list] of Object.entries(counts)) {
    pts.push(places[p]);
    L.circleMarker(places[p], { radius: Math.min(4 + Math.sqrt(list.length) * 1.4, 26), color: '#1a1a1a', weight: 1, fillColor: '#1a1a1a', fillOpacity: 0.12 })
      .bindPopup(() => popup(p, list.length, list[0][0], list.at(-1)[0])).addTo(layer);
  }
  for (const m of ms) if (places[m.p]) {
    pts.push(places[m.p]);
    L.circleMarker(places[m.p], { radius: 4, color: '#fff', weight: 1.5, fillColor: '#1a1a1a', fillOpacity: 1 })
      .bindTooltip(`${m.d.length > 4 ? fmt(m.d) + ' ' : ''}${m.d.slice(0, 4)}: ${m.t}`.replace(/[<>&]/g, ''), { direction: 'top' }).addTo(layer);
  }
  if (fit && pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 6 });
}

function popup(p, n, from, to) {
  const span = from.slice(0, 4) === to.slice(0, 4) ? from.slice(0, 4) : `${from.slice(0, 4)}–${to.slice(0, 4)}`;
  return el('div', {}, el('b', { textContent: p }), `${writings(n)} · ${span}`, el('br'),
    el('button', { type: 'button', className: 'chip', textContent: t('life_place', { place: p }), onclick: () => { place = p; map.closePopup(); render(true); $('tl').scrollIntoView({ behavior: 'smooth' }); } }));
}

function drawTimeline(events, ms) {
  const vols = life.volumes, rows = [
    ...ms.map(m => ({ d: m.d, node: el('li', { className: 'ms' }, el('span', { className: 'when', textContent: fmt(m.d) }), m.t, m.p ? el('span', { className: 'where', textContent: ` · ${m.p}` }) : null) })),
    ...stays(events).map(s => ({ d: s.from, node: stayRow(s, vols) })),
  ].sort((x, y) => x.d.localeCompare(y.d));
  const out = [];
  let year = '';
  for (const r of rows) {
    if (r.d.slice(0, 4) !== year) { year = r.d.slice(0, 4); out.push(el('li', { className: 'yr', textContent: year })); }
    out.push(r.node);
  }
  $('tl').replaceChildren(...(out.length ? out : [el('li', { textContent: t('life_none') })]));
}

function stayRow(s, vols) {
  const when = s.from === s.to ? fmt(s.from) : `${fmt(s.from)} – ${fmt(s.to)}`;
  const det = el('details', {}, el('summary', {}, el('span', { className: 'when', textContent: when }),
    el('span', { className: 'place', textContent: s.p || '—' }), ' ', el('span', { className: 'n', textContent: writings(s.list.length) })));
  det.addEventListener('toggle', () => { // the list is built on first open, so a whole life of letters stays light
    if (!det.open || det.querySelector('ul')) return;
    det.append(el('ul', {}, ...s.list.map(e => {
      const v = vols[e[3]], href = v && `https://archive.org/details/${encodeURIComponent(v.id)}/mode/1up?q=${encodeURIComponent(`"${e[2]}"`)}`;
      return el('li', {}, el('span', { className: 'when', textContent: fmt(e[0]) }), href ? el('a', { href, target: '_blank', rel: 'noopener', textContent: e[2], title: v.title }) : e[2]);
    })));
  });
  return el('li', {}, det);
}
