// Shared interface text for every page. Strings live in i18n/<lang>.json; a key missing in a
// language falls back to English. In HTML, data-i18n="key" sets the text, data-i18n-html="key"
// the markup (translation files are ours, so their few links and <code> tags are trusted),
// data-i18n-attr="placeholder:key aria-label:key" sets attributes.
// Clean addresses: GitHub Pages serves day.html at /day, so an old .html link shows without it.
if (/\.html$/.test(location.pathname)) history.replaceState(null, '', location.pathname.replace(/(index)?\.html$/, '') + location.search + location.hash);

// Links that leave the portal open in a new tab, wherever they come from (markup, scripts, translations).
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href]');
  if (a && !a.target && /^https?:$/.test(a.protocol) && a.origin !== location.origin) { a.target = '_blank'; a.rel = (a.rel + ' noopener').trim(); }
}, true);

export const LANGS = { en: 'English', kn: 'ಕನ್ನಡ', hi: 'हिन्दी' };
const LOCALE = { en: 'en-IN', kn: 'kn-IN', hi: 'hi-IN' };
const base = new URL('.', import.meta.url);
import { icon } from '../icons.js';

const pick = () => {
  const saved = (() => { try { return localStorage.getItem('gs-lang'); } catch { return null; } })();
  const asked = new URLSearchParams(location.search).get('lang');
  return [asked, saved, ...navigator.languages.map(l => l.slice(0, 2))].find(l => l in LANGS) || 'en';
};

export const lang = pick();
const [en, here] = await Promise.all(['en', lang].map(l => fetch(new URL(`${l}.json`, base)).then(r => r.json()).catch(() => ({}))));
const strings = { ...en, ...here };

export const t = (key, vars = {}) => (strings[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
export const num = n => n.toLocaleString(LOCALE[lang]);
export const date = d => new Date(d).toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'short', year: 'numeric' });

export function setLang(l) {
  try { localStorage.setItem('gs-lang', l); } catch { /* private mode: the choice lasts for this page only */ }
  const u = new URL(location); u.searchParams.delete('lang'); history.replaceState(null, '', u);
  location.reload(); // not location.replace(u): with a #hash in the address that only scrolls, and the page stays in the old language
}

export function apply(root = document) {
  document.documentElement.lang = lang;
  for (const e of root.querySelectorAll('[data-i18n]')) e.textContent = t(e.dataset.i18n);
  for (const e of root.querySelectorAll('[data-i18n-html]')) e.innerHTML = t(e.dataset.i18nHtml);
  for (const e of root.querySelectorAll('[data-i18n-attr]'))
    for (const pair of e.dataset.i18nAttr.split(' ')) { const [a, k] = pair.split(':'); e.setAttribute(a, t(k)); }
  if (strings.title) document.title = t('title');
}

// The language switch: put <nav class="langs" data-langs></nav> anywhere on a page. One button (अ/A mark + the current
// language) opens a short list of the three languages, each in its own script.
const SHORT = { en: 'EN', kn: 'ಕ', hi: 'हि' };
export function switcher(root = document) {
  for (const nav of root.querySelectorAll('[data-langs]')) {
    const label = 'Language · ಭಾಷೆ · भाषा';
    nav.setAttribute('aria-label', label);
    const btn = document.createElement('button'), list = document.createElement('ul');
    btn.type = 'button'; btn.className = 'langbtn'; btn.title = label; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', `${label}: ${LANGS[lang]}`);
    btn.append(icon('language'), Object.assign(document.createElement('span'), { className: 'lname', textContent: LANGS[lang] }), Object.assign(document.createElement('span'), { className: 'lshort', textContent: SHORT[lang] }));
    list.className = 'langlist'; list.hidden = true;
    list.append(...Object.entries(LANGS).map(([code, name]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.lang = code; b.textContent = name;
      if (code === lang) b.setAttribute('aria-current', 'true');
      b.addEventListener('click', () => (code !== lang ? setLang(code) : toggle(false)));
      const li = document.createElement('li'); li.append(b); return li;
    }));
    const toggle = open => { btn.setAttribute('aria-expanded', open); list.hidden = !open; if (open) list.querySelector('[aria-current]').focus(); };
    btn.addEventListener('click', () => toggle(list.hidden));
    document.addEventListener('click', e => { if (!nav.contains(e.target)) toggle(false); });
    nav.addEventListener('keydown', e => { if (e.key === 'Escape' && !list.hidden) { toggle(false); btn.focus(); } });
    nav.replaceChildren(btn, list);
  }
}
