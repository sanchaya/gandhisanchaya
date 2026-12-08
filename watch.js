// Watch & listen: films, TV series, YouTube channels and their latest Gandhi videos, podcasts and websites,
// from data/watch.json (scripts/watch.mjs builds it weekly). Its text is untrusted: shown only as text, links only as https.
import { t, apply, switcher } from './i18n/i18n.js';
import { nav } from './nav.js';
import { icon } from './icons.js';

const $ = id => document.getElementById(id);
const el = (tag, { href, ...props } = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (href) e.href = href; e.append(...kids.filter(k => k != null)); return e; };
const safe = u => (/^https:\/\//.test(u || '') ? u : null);
const GROUPS = ['films', 'series', 'youtube', 'podcasts', 'sites'];
const lang = document.documentElement.lang;

apply(); switcher();
document.title = t('watch_title');
nav('watch');

const data = await fetch('data/watch.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
if (!data) { $('list').textContent = t('life_failed'); throw new Error('watch data did not load'); }
if (data.built) $('updated').textContent = t('watch_updated', { d: data.built });

// A link is an icon with its name for screen readers and as a tooltip; the free copy also says so in words.
const link = (u, ic, label, words) => {
  if (!safe(u)) return null;
  const a = el('a', { href: u, target: '_blank', rel: 'noopener', className: words ? 'free' : 'ic', title: label }, icon(ic, words ? undefined : label), words ? el('span', {}, label) : null);
  return a;
};
const name = x => (typeof x.name === 'string' ? x.name : x.name[lang] || x.name.en);
const about = x => (typeof x.about === 'string' ? x.about : x.about?.[lang] || x.about?.en);
// The picture, whole (never cropped); without one, or if it fails to load, the section's icon.
const picture = (pic, ic) => {
  const box = el('span', { className: 'pic' }, icon(ic));
  if (safe(pic)) {
    const img = el('img', { src: pic, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer' });
    img.addEventListener('load', () => box.replaceChildren(img), { once: true });
  }
  return box;
};
const card = (meta, title, text, links, pic, ic) => el('li', { className: 'book' }, picture(pic, ic),
  meta ? el('small', {}, meta) : null, el('h2', {}, title), text ? el('p', {}, text) : null, el('div', { className: 'links' }, ...links));
const grid = (items, h) => [h ? el('h3', {}, h) : null, el('ul', { className: 'grid' }, ...items)];
const FREE = f => (f.ia ? ['archive', f.ia] : f.commons ? ['play', f.commons] : ['youtube', f.yt]);
const film = (f, ic = 'film') => { const [fi, fu] = FREE(f); return card(f.y, name(f), about(f), [link(fu, fi, t('watch_free'), true), link(f.wiki, 'wikipedia', t('watch_wiki')), link(f.imdb, 'imdb', 'IMDb')], f.i, ic); };
// A hand-listed link's icon follows its site: Wikipedia and YouTube by their logos, others by the section's.
const siteIcon = (u, ic) => (/wikipedia\.org\//.test(u) ? 'wikipedia' : /youtube\.com\//.test(u) ? 'youtube' : ic);
const listed = (x, ic) => card(x.y || x.show, x.name, x.show && x.y ? [x.show, x.about].filter(Boolean).join('. ') : x.about,
  [link(x.url, siteIcon(x.url, ic), /wikipedia\.org\//.test(x.url) ? t('watch_wiki') : `${t('watch_visit')}: ${x.name}`)], x.i, ic);
const live = list => (list || []).filter(x => !x.gone);

const SHOW = {
  films: () => grid(data.films.map(f => film(f))),
  series: () => grid([...live(data.series).map(x => listed(x, 'tv')), ...(data.wdSeries || []).map(f => film(f, 'tv'))]),
  youtube: () => [...grid(live(data.youtube).map(c => card(t('watch_channel'), c.name, c.about, [link(c.url, 'youtube', `${t('watch_visit')}: ${c.name}`)], c.i, 'youtube'))),
    ...(data.videos?.length ? grid(data.videos.slice(0, 60).map(v => card([v.ch, v.d].filter(Boolean).join(' · '), v.t, null, [link(v.u, 'youtube', `${t('watch_visit')}: ${v.t}`)], v.i, 'video')), t('watch_latest')) : [])],
  podcasts: () => [...grid(live(data.podcasts).map(x => listed(x, 'podcast'))),
    ...(data.episodes?.length ? grid(data.episodes.slice(0, 60).map(e => card([e.show, e.d].filter(Boolean).join(' · '), e.t, null, [link(e.u, 'podcast', `${t('watch_visit')}: ${e.t}`)], e.i, 'podcast')), t('watch_more_eps')) : [])],
  sites: () => grid(live(data.sites).map(x => listed(x, 'website'))),
};

const pick = $('pick');
const CHIP = { films: 'film', series: 'tv', youtube: 'youtube', podcasts: 'podcast', sites: 'website' };
pick.replaceChildren(...GROUPS.map(g => el('button', { type: 'button', className: 'chip', onclick: () => { location.hash = g; } }, icon(CHIP[g]), ' ', t(`watch_${g}`))));
function route() {
  const g = GROUPS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'films';
  pick.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', GROUPS[i] === g));
  $('list').replaceChildren(...SHOW[g]().filter(Boolean));
  $('list').scrollTop = 0;
}
addEventListener('hashchange', route);
route();
