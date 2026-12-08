// Gandhi Sanchaya: loads data/catalog.json (built by scripts/harvest.mjs) and lets people browse it.
// Catalogue text is untrusted, so it only ever goes into the page as text, and links only as http(s).
const $ = id => document.getElementById(id);
const TABS = [
  ['', 'All', 'सब'], ['book', 'Books', 'पुस्तकें'], ['manuscript', 'Manuscripts & letters', 'पांडुलिपियाँ'], ['audio', 'Audio', 'श्रव्य'],
  ['video', 'Video', 'चलचित्र'], ['photo', 'Photographs', 'चित्र'], ['stamp', 'Stamps', 'डाक टिकट'], ['article', 'Articles', 'लेख'],
  ['orgs', 'Organisations', 'संस्थाएँ'], ['contribute', 'Contribute', 'योगदान'],
];
const KIND_NAME = { book: 'Book', manuscript: 'Manuscript', audio: 'Audio', video: 'Video', photo: 'Photo', stamp: 'Stamp', article: 'Article', other: 'Other' };
const PAGE = 48;
const safe = u => (/^https:\/\//.test(u || '') ? u : null);
const fold = s => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
const el = (tag, { href, ...props } = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (href) e.href = href; e.append(...kids.filter(k => k != null)); return e; };

let cat = { items: [], sources: [] }, orgs = [], srcById = {}, tab = '', shown = [], count = 0;

async function load() {
  try {
    [cat, orgs] = await Promise.all(['data/catalog.json', 'orgs.json'].map(u => fetch(u, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : Promise.reject()))));
  } catch {
    $('status').textContent = 'Could not load the collection. Check your connection and try again.';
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
  tab = TABS.some(t => t[0] === h) ? h : '';
  const counts = Object.groupBy(cat.items, i => i.k);
  $('tabs').replaceChildren(...TABS.map(([id, en, hi]) => el('a', { href: '#' + id, ...(id === tab && { ariaCurrent: 'page' }) }, en,
    el('small', { lang: id ? 'hi' : 'en' }, id === '' ? cat.items.length.toLocaleString('en-IN') : counts[id] ? counts[id].length.toLocaleString('en-IN') : hi))));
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
  $('source').replaceChildren(new Option('All sources', ''), ...by('s').map(([id, l]) => new Option(`${srcById[id]?.name || id} (${l.length})`, id)));
  $('lang').replaceChildren(new Option('All languages', ''), ...by('l').map(([l, x]) => new Option(`${l} (${x.length})`, l)));
  [$('source').value, $('lang').value] = keep; // a value not in this tab falls back to "All"
}

// "All" with no search: take turns between kinds, so the first screen shows a bit of everything.
function interleave(list) {
  const groups = Object.values(Object.groupBy(list, i => i.k)), out = [];
  for (let i = 0; out.length < list.length; i++) for (const g of groups) if (g[i]) out.push(g[i]);
  return out;
}

function render() {
  const words = fold($('q').value.trim()).split(/\s+/).filter(Boolean), src = $('source').value, lang = $('lang').value, sort = $('sort').value;
  shown = cat.items.filter(i => (!tab || i.k === tab) && (!src || i.s === src) && (!lang || i.l === lang) && words.every(w => i.f.includes(w)));
  if (sort === 'az') shown.sort((a, b) => a.t.localeCompare(b.t));
  else if (sort) { const dir = sort === 'old' ? 1 : -1; shown = shown.filter(i => i.y).sort((a, b) => dir * (a.y - b.y)).concat(shown.filter(i => !i.y)); }
  else if (!tab && !words.length && !src) shown = interleave(shown);
  const url = new URL(location); words.length ? url.searchParams.set('q', $('q').value.trim()) : url.searchParams.delete('q');
  history.replaceState(null, '', url);
  $('status').textContent = !cat.items.length
    ? 'The collection is being gathered for the first time. Please check back in an hour.'
    : `${shown.length.toLocaleString('en-IN')} items` + (cat.updated ? ` · updated ${new Date(cat.updated).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : '');
  $('list').replaceChildren();
  count = 0;
  more();
}

function more() {
  $('list').append(...shown.slice(count, count + PAGE).map(card));
  count = Math.min(count + PAGE, shown.length);
  $('more').hidden = count >= shown.length;
  $('more').textContent = `Show more (${(shown.length - count).toLocaleString('en-IN')} left)`;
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
    el('p', { className: 'meta' }, el('span', { className: 'tag', textContent: KIND_NAME[i.k] || i.k }), [i.c, i.y, i.l].filter(Boolean).join(' · ')),
    el('p', { className: 'meta', textContent: s?.org || s?.name || '' }));
}

function showOrgs() {
  const n = Object.groupBy(cat.sources, s => s.org);
  const total = o => (n[o.name] || []).reduce((a, s) => a + s.n, 0);
  $('orglist').replaceChildren(...orgs.map(o => el('li', {},
    el('h3', {}, el('a', { href: safe(o.url), target: '_blank', rel: 'noopener', textContent: o.name })),
    el('p', { textContent: [o.place, total(o) ? `${total(o).toLocaleString('en-IN')} items indexed` : 'not yet indexed'].filter(Boolean).join(' · ') }),
    o.about && el('p', { textContent: o.about }))));
  $('srclist').replaceChildren(...cat.sources.map(s => el('li', {},
    el('a', { href: safe(s.home), target: '_blank', rel: 'noopener', textContent: s.name }),
    el('span', { className: 'n' + (s.ok ? '' : ' bad'), title: s.err || '', textContent: (s.ok ? '' : 'not responding · ') + s.n.toLocaleString('en-IN') }))));
}

let timer;
$('q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 200); });
for (const id of ['source', 'lang', 'sort']) $(id).addEventListener('change', render);
$('more').addEventListener('click', more);
addEventListener('hashchange', route);
load();
