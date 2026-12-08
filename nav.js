// The site's menus, the same on every page: Life, Library, Watch & listen, News, Join in.
// nav(here, notes) fills <nav id="tabs">: `here` is the current link's href, `notes` an optional { href: small text } (counts, dates).
// Menus are buttons with aria-expanded (keyboard and touch alike); on phones they fold into one Menu button.
import { t } from './i18n/i18n.js';

const MENUS = [
  ['menu_life', [['life', 'tab_life'], ['photos', 'tab_photos'], ['day', 'tab_day']]],
  ['menu_library', [['./#all', 'tab_all'], ['./#book', 'tab_book'], ['./#manuscript', 'tab_manuscript'], ['papers', 'tab_papers'], ['./#photo', 'tab_photo'], ['./#stamp', 'tab_stamp'], ['./#article', 'tab_article']]],
  ['menu_watch', [['tv', 'tv'], ['#radio', 'radio'], ['./#audio', 'tab_audio'], ['./#video', 'tab_video'], ['watch', 'menu_films']]],
  ['./#news', 'tab_news'],
  ['menu_join', [['./#orgs', 'tab_orgs'], ['./#contribute', 'tab_contribute'], ['games', 'tab_games'], ['shop', 'tab_shop']]],
];

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };

export function nav(here, notes = {}) {
  const bar = document.getElementById('tabs');
  bar.setAttribute('aria-label', t('menu'));
  const link = (href, key) => {
    const a = el('a', { href }, t(key), notes[href] && href !== './#news' ? el('small', {}, notes[href]) : null); // the bar has no room for a count
    if (href === here) a.setAttribute('aria-current', 'page');
    if (href === '#radio') a.addEventListener('click', e => { e.preventDefault(); close(); document.querySelector('.onair button.air')?.click(); }); // player.js's header button
    return a;
  };
  const buttons = [];
  const close = (except) => { for (const b of buttons) if (b !== except) { b.setAttribute('aria-expanded', 'false'); } };
  const list = el('ul', { id: 'menus', className: 'menus' }, ...MENUS.map(([key, items], n) => {
    if (typeof items === 'string') return el('li', { className: 'menu' }, link(key, items));
    const drop = el('ul', { id: `menu-${n}`, className: 'drop' }, ...items.map(([h, k]) => el('li', {}, link(h, k))));
    const b = el('button', { type: 'button', className: 'mbtn' }, t(key));
    b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', drop.id);
    b.addEventListener('click', () => { const open = b.getAttribute('aria-expanded') !== 'true'; close(b); b.setAttribute('aria-expanded', open); });
    buttons.push(b);
    return el('li', { className: 'menu' + (items.some(([h]) => h === here) ? ' here' : '') }, b, drop);
  }));
  const toggle = el('button', { type: 'button', className: 'menubtn' }, el('span', { ariaHidden: 'true' }, '☰ '), t('menu'));
  toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-controls', 'menus');
  toggle.addEventListener('click', () => { const open = !bar.classList.contains('open'); bar.classList.toggle('open', open); toggle.setAttribute('aria-expanded', open); });
  const current = list.querySelector('[aria-current]');
  if (current) toggle.append(el('small', {}, current.firstChild.textContent));
  // search the collection from any page; the collection page has its own search box
  const find = document.getElementById('browse') ? null : el('form', { className: 'find', action: './', role: 'search' },
    el('input', { type: 'search', name: 'q', placeholder: t('search'), ariaLabel: t('search'), autocomplete: 'off' }));
  bar.replaceChildren(...[toggle, list, find].filter(Boolean));
  if (bar.dataset.ready) return; // the collection page calls nav() on every route
  bar.dataset.ready = 1;
  const shut = () => { bar.querySelectorAll('[aria-expanded]').forEach(b => b.setAttribute('aria-expanded', 'false')); bar.classList.remove('open'); };
  document.addEventListener('click', e => { if (!bar.contains(e.target)) shut(); });
  bar.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const open = bar.querySelector('.mbtn[aria-expanded="true"]') || bar.querySelector('.menubtn');
    shut(); open.focus();
  });
  addEventListener('hashchange', shut);
}
