// Gandhi TV: the video items of the catalogue, one after another, in today's line-up (player.js does the playing).
import { t, apply, switcher } from './i18n/i18n.js';
import { channel, credit, partOf, setSession } from './player.js';

const $ = id => document.getElementById(id);
const el = (tag, { href, ...props } = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (href) e.href = href; e.append(...kids.filter(k => k != null)); return e; };
const safe = u => (/^https:\/\//.test(u || '') ? u : null);
const TABS = ['', 'news', 'book', 'manuscript', 'audio', 'video', 'photo', 'stamp', 'article', 'orgs', 'contribute'];

apply(); switcher();
document.title = t('tv_title');
$('tabs').replaceChildren(el('a', { href: 'life' }, t('tab_life'), el('small', {}, '1869–1948')), el('a', { href: 'photos' }, t('tab_photos'), el('small', {}, '')), el('a', { href: 'papers' }, t('tab_papers'), el('small', {}, '1903–1956')), el('a', { href: 'day' }, t('tab_day'), el('small', {}, '')), el('a', { href: 'games' }, t('tab_games'), el('small', {}, '')), el('a', { href: 'watch' }, t('tab_watch'), el('small', {}, '')), el('a', { href: 'shop' }, t('tab_shop'), el('small', {}, '')),
  ...TABS.map(id => el('a', { href: './#' + (id || 'all') }, t(`tab_${id || 'all'}`), el('small', {}, ''))));

const video = $('video');
const tv = await channel('video', video, ch => {
  if (!ch.item) { $('title').textContent = t(ch.state === 'empty' ? 'ch_empty' : 'loading'); return; }
  $('title').textContent = ch.item.t;
  $('meta').textContent = ch.state === 'failed' ? t('ch_failed') : credit(ch);
  $('part').hidden = ch.parts < 2; $('part').textContent = partOf(ch);
  $('open').href = safe(ch.item.u) || '';
  video.poster = safe(ch.item.i) || '';
  setSession(ch);
  if (ch.state === 'blocked' && !video.muted) { video.muted = true; tv.play(); $('sound').hidden = false; } // no sound before a tap: play silently, as TVs in shop windows do
  $('upnext').replaceChildren(...[1, 2, 3, 4, 5, 6].map(n => {
    const at = (ch.at + n) % ch.list.length, i = ch.list[at];
    const b = el('button', { type: 'button' }, el('span', { className: 'thumb' }, safe(i.i) ? el('img', { src: i.i, alt: '', loading: 'lazy' }) : null), el('span', { className: 'ut' }, i.t), el('span', { className: 'meta' }, credit(ch, i)));
    b.addEventListener('click', () => ch.go(at));
    return el('li', {}, b);
  }));
});
$('skip').addEventListener('click', () => tv.next());
$('sound').addEventListener('click', () => { video.muted = false; $('sound').hidden = true; });
video.addEventListener('volumechange', () => { if (!video.muted) $('sound').hidden = true; });
tv.go(Math.floor(Math.random() * tv.list.length)); // tune in somewhere in today's line-up
