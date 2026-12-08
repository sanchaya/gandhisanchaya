// Watch & listen: films, TV series, YouTube channels and their latest Gandhi videos, podcasts and websites,
// from data/watch.json (scripts/watch.mjs builds it weekly). Its text is untrusted: shown only as text, links only as https.
import { t, apply, switcher } from './i18n/i18n.js';

const $ = id => document.getElementById(id);
const el = (tag, { href, ...props } = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (href) e.href = href; e.append(...kids.filter(k => k != null)); return e; };
const safe = u => (/^https:\/\//.test(u || '') ? u : null);
const TABS = ['', 'news', 'book', 'manuscript', 'audio', 'video', 'photo', 'stamp', 'article', 'orgs', 'contribute'];
const GROUPS = ['films', 'series', 'youtube', 'podcasts', 'sites'];
const lang = document.documentElement.lang;

apply(); switcher();
document.title = t('watch_title');
$('tabs').replaceChildren(el('a', { href: 'life' }, t('tab_life'), el('small', {}, '1869–1948')), el('a', { href: 'photos' }, t('tab_photos'), el('small', {}, '')), el('a', { href: 'papers' }, t('tab_papers'), el('small', {}, '1903–1956')),
  el('a', { href: 'day' }, t('tab_day'), el('small', {}, '')), el('a', { href: 'games' }, t('tab_games'), el('small', {}, '')),
  el('a', { href: 'watch', ariaCurrent: 'page' }, t('tab_watch'), el('small', {}, '')), el('a', { href: 'shop' }, t('tab_shop'), el('small', {}, '')),
  ...TABS.map(id => el('a', { href: './#' + (id || 'all') }, t(`tab_${id || 'all'}`), el('small', {}, ''))));
$('tabs').querySelector('[aria-current]').scrollIntoView({ inline: 'center', block: 'nearest' });

const data = await fetch('data/watch.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
if (!data) { $('list').textContent = t('life_failed'); throw new Error('watch data did not load'); }
if (data.built) $('updated').textContent = t('watch_updated', { d: data.built });

const link = (u, label, cls) => safe(u) && el('a', { href: u, target: '_blank', rel: 'noopener', className: cls || '' }, label);
const name = x => (typeof x.name === 'string' ? x.name : x.name[lang] || x.name.en);
const about = x => (typeof x.about === 'string' ? x.about : x.about?.[lang] || x.about?.en);
const card = (meta, title, text, links, pic) => el('li', { className: 'book' }, pic && safe(pic) ? el('img', { src: pic, alt: '', loading: 'lazy' }) : null,
  meta ? el('small', {}, meta) : null, el('h2', {}, title), text ? el('p', {}, text) : null, el('div', { className: 'links' }, ...links));
const grid = (items, h) => [h ? el('h3', {}, h) : null, el('ul', { className: 'grid' }, ...items)];
const film = f => card(f.y, name(f), about(f), [link(f.ia || f.commons || f.yt, t('watch_free'), 'free'), link(f.wiki, t('watch_wiki')), link(f.imdb, 'IMDb')]);
const listed = x => card(x.y || x.show, x.name, x.show && x.y ? [x.show, x.about].filter(Boolean).join('. ') : x.about, [link(x.url, t('watch_visit'))]);
const live = list => (list || []).filter(x => !x.gone);

const SHOW = {
  films: () => grid(data.films.map(film)),
  series: () => grid([...live(data.series).map(listed), ...(data.wdSeries || []).map(film)]),
  youtube: () => [...grid(live(data.youtube).map(c => card(t('watch_channel'), c.name, c.about, [link(c.url, t('watch_visit'))]))),
    ...(data.videos?.length ? grid(data.videos.slice(0, 60).map(v => card([v.ch, v.d].filter(Boolean).join(' · '), v.t, null, [link(v.u, t('watch_visit'))], v.i)), t('watch_latest')) : [])],
  podcasts: () => [...grid(live(data.podcasts).map(listed)),
    ...(data.episodes?.length ? grid(data.episodes.slice(0, 60).map(e => card([e.show, e.d].filter(Boolean).join(' · '), e.t, null, [link(e.u, t('watch_visit'))])), t('watch_more_eps')) : [])],
  sites: () => grid(live(data.sites).map(listed)),
};

const pick = $('pick');
pick.replaceChildren(...GROUPS.map(g => el('button', { type: 'button', className: 'chip', textContent: t(`watch_${g}`), onclick: () => { location.hash = g; } })));
function route() {
  const g = GROUPS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'films';
  pick.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', GROUPS[i] === g));
  $('list').replaceChildren(...SHOW[g]().filter(Boolean));
  $('list').scrollTop = 0;
}
addEventListener('hashchange', route);
route();
