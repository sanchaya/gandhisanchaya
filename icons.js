// One icon set for every page: simple line drawings in the ink colour (currentColor), 24×24.
// icon(name) is decorative (aria-hidden); icon(name, label) is read out by screen readers as `label`.
const P = {
  life: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>', // a place on the life map (not a wheel, so it never doubles the logo)
  library: '<path d="M4 4.5h5a3 3 0 0 1 3 3V20a2.5 2.5 0 0 0-2.5-2.5H4zM20 4.5h-5a3 3 0 0 0-3 3V20a2.5 2.5 0 0 1 2.5-2.5H20z"/>',
  watch: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="m10 8.5 4.5 2.5-4.5 2.5zM8 21h8"/>',
  news: '<path d="M4 5h13v13a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2zM17 9h3v9a2 2 0 0 1-2 2"/><path d="M7 9h7M7 12.5h7M7 16h4"/>',
  join: '<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.5"/><path d="M2.5 19a5.5 5.5 0 0 1 11 0M13.5 14.5a4.5 4.5 0 0 1 8 3.5"/>',
  language: '<text x="1" y="13" font-size="12" font-family="Noto Sans Devanagari,Nirmala UI,sans-serif" fill="currentColor" stroke="none">अ</text><text x="11" y="22" font-size="12" font-weight="700" font-family="Arial,Helvetica,sans-serif" fill="currentColor" stroke="none">A</text><path d="M13 3.5h6a2 2 0 0 1 2 2v4M3 15v3.5a2 2 0 0 0 2 2h4"/>', // the language switch: अ and A
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  tv: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="m8 2.5 4 3.5 4-3.5"/>',
  radio: '<rect x="3" y="8" width="18" height="12" rx="2"/><circle cx="15.5" cy="14" r="3"/><path d="M6 12h4M6 16h4M6 8l11-5"/>',
  map: '<path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20"/>',
  website: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3z"/>',
  archive: '<path d="M3 20h18M4 17h16M12 3 3 7.5h18zM6 9.5v7M10 9.5v7M14 9.5v7M18 9.5v7"/>', // Internet Archive's columned building
  wikipedia: '<path d="M2.5 6h4M9 6h4.5M17 6h4.5M4.5 6l4.5 12 3-7.5M11 6l5 12 4-12" stroke-width="1.5"/>', // the "W"
  imdb: '<rect x="1.5" y="6" width="21" height="12" rx="2.5" fill="currentColor" stroke="none"/><text x="12" y="15.6" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="8.6" fill="#fff" stroke="none">IMDb</text>',
  wikidata: '<path d="M4 6v12M7 6v12M10 6v12M14 6v12M18 6v12M20.5 6v12" stroke-width="1.8"/>',
  youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="m10 9 5 3-5 3z" fill="currentColor"/>',
  podcast: '<circle cx="12" cy="10" r="2.5"/><path d="M12 13v8M7.5 15a6.5 6.5 0 1 1 9 0M5 17.5a9.5 9.5 0 1 1 14 0"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>',
  book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-9 8"/>',
  stamp: '<path d="M5 3h14v18H5z" stroke-dasharray="2 1.6"/><rect x="8" y="6.5" width="8" height="8"/><path d="M8 17.5h8"/>',
  audio: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  video: '<rect x="2.5" y="6" width="13" height="12" rx="2"/><path d="m15.5 10.5 6-3.5v10l-6-3.5z"/>',
  letter: '<path d="M14 3H6a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5V8.5zM14 3v5.5h5.5M8 13c1.5-1.5 2.5 1 4 0s2.5 1 4 0M8 17h5"/>',
  paper: '<path d="M3 5h18v14H3zM3 9h18M7 12.5h5v4H7zM14 12.5h3.5M14 15h3.5"/>',
  article: '<path d="M6 3h9l4 4v14H6zM9 10h7M9 13.5h7M9 17h4"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.4" fill="currentColor"/>',
  years: '<rect x="3" y="4" width="8" height="7" rx="1"/><rect x="13" y="4" width="8" height="7" rx="1"/><rect x="3" y="13" width="8" height="7" rx="1"/><rect x="13" y="13" width="8" height="7" rx="1"/>',
  games: '<path d="M7 9.5h10a4 4 0 0 1 4 4v1a3.5 3.5 0 0 1-6.2 2.2L14 16h-4l-.8.7A3.5 3.5 0 0 1 3 14.5v-1a4 4 0 0 1 4-4z"/><path d="M7.5 12v3M6 13.5h3"/><circle cx="15.5" cy="12.5" r=".9" fill="currentColor"/><circle cx="17.5" cy="14.5" r=".9" fill="currentColor"/>',
  support: '<path d="M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/>',
  shop: '<path d="M5 8h14l-1 12.5H6zM9 8V6.5a3 3 0 0 1 6 0V8"/>',
  orgs: '<path d="M3 21h18M5 21V10l7-5 7 5v11M9.5 21v-6h5v6"/>',
  contribute: '<path d="M12 5v14M5 12h14"/><circle cx="12" cy="12" r="9.5"/>',
  all: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
};

export const ICONS = Object.keys(P);

export function icon(name, label) {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', `icon icon-${name}`);
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.6');
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  if (label) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); } else s.setAttribute('aria-hidden', 'true');
  s.innerHTML = P[name] || ''; // our own markup, never catalogue text
  return s;
}
