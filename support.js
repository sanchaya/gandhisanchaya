// Support page: the activities from data/support.json (the same list and costs as the funder guide), each with a
// "Contact us to sponsor" email link, since there is no payment channel yet.
import { t, lang, apply, switcher } from './i18n/i18n.js';
import { nav } from './nav.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };

apply(); switcher();
document.title = t('support_title');
nav('support');

const data = await fetch('data/support.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
if (!data) { $('groups').textContent = t('life_failed'); throw new Error('support data did not load'); }
$('intro').textContent = t('support_p', { goal: data.goal });
const mail = it => `mailto:${data.email}?subject=${encodeURIComponent(`Gandhi Sanchaya: ${it.t.en} (${it.price})`)}`;
$('groups').replaceChildren(...data.groups.map(g => el('section', {},
  el('h2', { textContent: t(`support_${g.id}`) }),
  el('ul', { className: 'ways' }, ...g.items.map(it => el('li', {},
    el('h3', { textContent: it.t[lang] || it.t.en }),
    el('p', { className: 'price', textContent: it.price }),
    el('p', { textContent: it.d[lang] || it.d.en }),
    el('p', { className: 'goal', textContent: it.goal ? `${t('support_goal')}: ${it.goal}` : it.note[lang] || it.note.en }), // running costs have a note, not a goal
    el('a', { className: 'btn', href: mail(it), textContent: t('support_contact') })))))));
