// Gandhian events: days kept every year (next one first, with a countdown) and regular events, from the hand list in
// data/events.json, plus the calendars of organisations that announce programmes.
import { t, lang, apply, switcher } from './i18n/i18n.js';
import { nav } from './nav.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
const tr = o => o[lang] || o.en;

apply(); switcher();
document.title = t('events_title');
nav('events');

const data = await fetch('data/events.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
if (!data) { $('groups').textContent = t('life_failed'); throw new Error('events data did not load'); }
$('intro').textContent = t('events_p');

const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
const next = md => { const [m, d] = md.split('-').map(Number); let n = new Date(today.getFullYear(), m - 1, d); if (n < today) n = new Date(today.getFullYear() + 1, m - 1, d); return n; };
const fmt = new Intl.DateTimeFormat(`${lang}-IN`, { day: 'numeric', month: 'long' });
const card = (e, when, extra) => el('li', {},
  el('p', { className: 'price', textContent: when }),
  el('h3', {}, e.u ? el('a', { href: e.u, rel: 'noopener', textContent: tr(e.t) }) : tr(e.t)),
  el('p', { textContent: tr(e.d) }), extra);

const yearly = data.events.filter(e => e.md).map(e => ({ e, at: next(e.md) })).sort((a, b) => a.at - b.at);
const regular = data.events.filter(e => !e.md);
$('groups').replaceChildren(
  el('section', {}, el('h2', { textContent: t('events_year') }),
    el('ul', { className: 'ways' }, ...yearly.map(({ e, at }) => {
      const days = Math.round((at - today) / 864e5);
      return card(e, fmt.format(at), el('p', { className: 'goal' },
        days ? t('events_in', { n: days }) : t('events_today'), ' · ', el('a', { href: `day#${e.md}`, textContent: t('events_day') })));
    }))),
  el('section', {}, el('h2', { textContent: t('events_regular') }),
    el('ul', { className: 'ways' }, ...regular.map(e => card(e, tr(e.when))))),
  el('section', {}, el('h2', { textContent: t('events_find') }),
    el('ul', {}, ...data.calendars.map(c => el('li', {}, el('a', { href: c.u, rel: 'noopener', textContent: c.name })))),
    el('p', {}, el('a', { className: 'btn', href: 'https://github.com/sanchaya/gandhisanchaya/issues/new?template=add-event.yml', textContent: t('events_add') }))));
