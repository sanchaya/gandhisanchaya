// Shared interface text for every page. Strings live in i18n/<lang>.json; a key missing in a
// language falls back to English. In HTML, data-i18n="key" sets the text, data-i18n-html="key"
// the markup (translation files are ours, so their few links and <code> tags are trusted),
// data-i18n-attr="placeholder:key aria-label:key" sets attributes.
// Clean addresses: GitHub Pages serves day.html at /day, so an old .html link shows without it.
if (/\.html$/.test(location.pathname)) history.replaceState(null, '', location.pathname.replace(/(index)?\.html$/, '') + location.search + location.hash);

export const LANGS = { en: 'English', kn: 'ಕನ್ನಡ', hi: 'हिन्दी' };
const LOCALE = { en: 'en-IN', kn: 'kn-IN', hi: 'hi-IN' };
const base = new URL('.', import.meta.url);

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

// A row of language links; put <nav class="langs" data-langs></nav> anywhere on a page.
export function switcher(root = document) {
  for (const nav of root.querySelectorAll('[data-langs]')) {
    nav.setAttribute('aria-label', 'Language · ಭಾಷೆ · भाषा');
    nav.replaceChildren(...Object.entries(LANGS).map(([code, name]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.lang = code; b.textContent = name;
      if (code === lang) b.setAttribute('aria-current', 'true');
      b.addEventListener('click', () => code !== lang && setLang(code));
      return b;
    }));
  }
}
