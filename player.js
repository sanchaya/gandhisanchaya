// TV and Radio: the harvested video and audio items (Internet Archive, Wikimedia Commons), plus free films from Watch & listen, played one after another like a
// channel, in today's running order (channel-core.js). Every page loads this module: it puts the TV and Radio buttons in
// the header and keeps the radio's mini player at the foot of the page. The radio remembers what it was playing and where
// (localStorage), so it carries on, from the same second, on the next page. tv.js uses channel() for the TV page.
// Catalogue text is untrusted: it goes into the page only as text, and links only as https.
import { t } from './i18n/i18n.js';
import { icon } from './icons.js';
import { lineup, iaTracks, where, onAir } from './channel-core.js';

const el = (tag, { href, ...props } = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (href) e.href = href; e.append(...kids.filter(k => k != null)); return e; };
const safe = u => (/^https:\/\//.test(u || '') ? u : null);
const get = u => fetch(new URL(u, import.meta.url)).then(r => (r.ok ? r.json() : null)).catch(() => null);
let data;
const catalogue = () => (data ??= Promise.all([get('data/catalog.json'), get('data/dead.json'), get('data/watch.json')]).then(([c, d, w]) => {
  const gone = new Set(d?.items), have = new Set((c?.items || []).map(i => i.u));
  // films about Gandhi with a free copy (Watch & listen) join the catalogue's video
  const items = [...(c?.items || []), ...(w?.play || []).filter(i => !have.has(i.u))];
  return { items: items.filter(i => !gone.has(i.u) && onAir(i)), sources: Object.fromEntries((c?.sources || []).map(s => [s.id, s.name])) };
}));

// Playing on one player pauses the other (the TV page has both).
const air = media => { media.addEventListener('play', () => dispatchEvent(new CustomEvent('gs-air', { detail: media }))); addEventListener('gs-air', e => e.detail !== media && media.pause()); };

// A channel plays `kind` items on `media`, item after item, every part of an item in turn, and skips what will not play.
// show(ch) is called whenever the item, part or state changes.
export async function channel(kind, media, show) {
  const { items, sources } = await catalogue();
  const ch = { kind, list: lineup(items.filter(i => i.k === kind)), at: 0, part: 0, parts: 0, item: null, state: 'loading', sources };
  let token = 0, fails = 0;
  const tell = state => { if (state) ch.state = state; show(ch); };
  ch.go = async (i, part = 0, time = 0, autoplay = true) => {
    if (!ch.list.length) return tell('empty');
    const my = ++token;
    ch.at = (i + ch.list.length) % ch.list.length; ch.item = ch.list[ch.at]; ch.part = part; ch.parts = 0;
    tell('loading');
    const w = where(ch.item.u);
    let tracks = [];
    try { tracks = w.ia ? iaTracks(await fetch(`https://archive.org/metadata/${encodeURIComponent(w.ia)}`).then(r => r.json()), kind) : [{ src: w.src }]; } catch { /* unreachable: skipped below */ }
    if (my !== token) return; // skipped again while this one was loading
    if (!tracks[part]) return part ? ch.next() : ch.fail();
    ch.tracks = tracks; ch.parts = tracks.length;
    media.src = tracks[part].src;
    if (time) media.addEventListener('loadedmetadata', () => { media.currentTime = time; }, { once: true });
    if (autoplay) ch.play(); else tell('paused');
  };
  ch.play = () => media.play().catch(e => tell(e?.name === 'NotAllowedError' ? 'blocked' : null)); // browsers may want a tap before sound
  ch.next = () => ch.go(ch.at + 1);
  ch.fail = () => (++fails > 12 ? tell('failed') : ch.next());
  media.addEventListener('ended', () => (ch.part + 1 < ch.parts ? ch.go(ch.at, ch.part + 1) : ch.next()));
  media.addEventListener('error', () => media.getAttribute('src') && ch.fail());
  media.addEventListener('playing', () => { fails = 0; tell('playing'); });
  media.addEventListener('pause', () => !media.ended && tell('paused'));
  air(media);
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('nexttrack', () => ch.next());
  }
  return ch;
}

export const credit = (ch, i = ch.item) => [i.c, i.y, ch.sources[i.s]].filter(Boolean).join(' · ');
export const partOf = ch => (ch.parts > 1 ? t('ch_part', { n: ch.part + 1, m: ch.parts }) : '');
export const setSession = ch => {
  if ('mediaSession' in navigator && ch.item) navigator.mediaSession.metadata = new MediaMetadata({ title: ch.item.t, artist: credit(ch), album: t('name'), artwork: safe(ch.item.i) ? [{ src: ch.item.i }] : [] });
};

// ---- Header buttons and the radio's mini player, on every page ----
const KEY = 'gs-radio';
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = s => { try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* private mode: the radio stops at the next page */ } };

const top = document.querySelector('.top');
let radio, audio, bar, radioBtn;
if (top) {
  radioBtn = el('button', { type: 'button', className: 'air', ariaPressed: 'false' }, el('span', { className: 'dot', ariaHidden: 'true' }), icon('radio'), el('span', { className: 'al' }, t('radio')));
  radioBtn.title = t('radio_hint');
  const tv = el('a', { href: 'tv', className: 'air', title: t('tv_hint') }, el('span', { className: 'dot', ariaHidden: 'true' }), icon('tv'), el('span', { className: 'al' }, t('tv')));
  if (/\/tv$/.test(location.pathname)) tv.setAttribute('aria-current', 'page');
  top.querySelector('.langs')?.before(el('nav', { className: 'onair', ariaLabel: t('onair') }, tv, radioBtn));
  radioBtn.addEventListener('click', () => (radio ? stop() : start(true)));
  if (saved().on) start(saved().playing);
}

async function start(autoplay) {
  audio = el('audio', { preload: 'none' });
  const play = el('button', { type: 'button', className: 'pp' }), skip = el('button', { type: 'button', title: t('ch_skip'), ariaLabel: t('ch_skip') }, '⏭'),
    close = el('button', { type: 'button', title: t('ch_close'), ariaLabel: t('ch_close') }, '✕'),
    pic = el('img', { alt: '', width: 40, height: 40 }), title = el('a', { className: 'rt', target: '_blank', rel: 'noopener' }), meta = el('span', { className: 'rm' }),
    progress = el('span', { className: 'rp' });
  bar = el('section', { className: 'radiobar', ariaLabel: t('radio') }, progress, play, pic, el('div', { className: 'rtext' }, el('span', { className: 'ron' }, t('radio')), title, meta), skip, close, audio);
  document.body.append(bar);
  radioBtn.setAttribute('aria-pressed', 'true');
  let last = 0;
  radio = await channel('audio', audio, ch => {
    const on = ch.state === 'playing';
    radioBtn.classList.toggle('live', on);
    play.textContent = on ? '⏸' : '▶'; play.title = play.ariaLabel = t(on ? 'ch_pause' : 'ch_play');
    if (!ch.item) { title.textContent = t(ch.state === 'empty' ? 'ch_empty' : 'loading'); return; }
    title.textContent = ch.item.t; title.href = safe(ch.item.u) || '';
    meta.textContent = ch.state === 'failed' ? t('ch_failed') : ch.state === 'blocked' ? t('ch_tap') : [partOf(ch), credit(ch)].filter(Boolean).join(' · ');
    pic.src = safe(ch.item.i) || 'img/logo.svg';
    setSession(ch);
    save({ on: true, u: ch.item.u, part: ch.part, time: Math.floor(audio.currentTime || 0), playing: on || (ch.state === 'loading' && saved().playing) });
  });
  play.addEventListener('click', () => (audio.paused ? radio.play() : audio.pause()));
  skip.addEventListener('click', () => radio.next());
  close.addEventListener('click', stop);
  audio.addEventListener('timeupdate', () => {
    progress.style.width = audio.duration ? `${(100 * audio.currentTime) / audio.duration}%` : '0';
    if (Math.abs(audio.currentTime - last) > 5) { last = audio.currentTime; save({ ...saved(), time: Math.floor(last), part: radio.part }); }
  });
  addEventListener('pagehide', () => radio && save({ ...saved(), time: Math.floor(audio.currentTime), playing: !audio.paused }));
  const s = saved(), at = s.u ? radio.list.findIndex(i => i.u === s.u) : -1;
  // A new listener tunes in somewhere in today's line-up; a returning one carries on where they were.
  radio.go(at >= 0 ? at : Math.floor(Math.random() * radio.list.length), at >= 0 ? s.part || 0 : 0, at >= 0 ? s.time || 0 : 0, autoplay);
}

function stop() {
  audio.pause(); audio.removeAttribute('src');
  bar.remove(); radio = null; save(null);
  radioBtn.setAttribute('aria-pressed', 'false'); radioBtn.classList.remove('live');
}
