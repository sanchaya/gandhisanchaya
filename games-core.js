// Game logic with no page in it, so test/games.test.mjs can run it in Node.
// Questions come only from data/milestones.json and data/games.json; every one carries the date of the
// event it rests on (d), so the page can link it to the life map for checking.

export const shuffle = (a, rnd = Math.random) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const year = d => d.slice(0, 4);

// One crossword square per letter in English, per akshara (consonant cluster + vowel signs) in Kannada and Hindi.
const C = '[ಕ-ಹೞक-हक़-य़][಼़]?', V = '್्';
const AKSHARA = new RegExp(`(?:${C}(?:[${V}]${C})*|.)[ಀ-಄ಾ-ೖऀ-ःा-ॏ॑-ॗॢॣ]*`, 'gu');
export const squares = (word, lang) => (lang === 'en' ? [...word.toUpperCase().replace(/[^A-Z]/g, '')] : word.normalize('NFC').replace(/[\s‌‍-]/g, '').match(AKSHARA) || []);
export const same = (typed, want) => typed.normalize('NFC').replace(/[\s‌‍]/g, '').toUpperCase() === want;

// A milestone in the reader's language: its text and its place name.
export const local = (m, lang, names = {}) => ({ ...m, text: m[lang] || m.t, place: m.p && (names[m.p]?.[lang] || m.p) });

// Ten questions of three kinds: which year, where, which came first.
export function quiz(milestones, lang, names, n = 10, rnd = Math.random) {
  const ms = milestones.map(m => local(m, lang, names)), years = [...new Set(ms.map(m => year(m.d)))], where = [...new Set(ms.filter(m => m.p).map(m => m.place))];
  const pickOthers = (pool, right, k = 3) => shuffle(pool.filter(x => x !== right), rnd).slice(0, k);
  const qs = shuffle(ms, rnd).slice(0, n).map((m, i) => {
    const kind = ['year', 'place', 'first'][i % 3];
    if (kind === 'place' && m.p) return { kind, m, options: shuffle([m.place, ...pickOthers(where, m.place)], rnd), answer: m.place };
    if (kind === 'first') {
      const other = shuffle(ms.filter(x => year(x.d) !== year(m.d)), rnd)[0], first = other.d < m.d ? other : m;
      return { kind, m: first, options: shuffle([m.text, other.text], rnd), answer: first.text };
    }
    const near = years.filter(y => y !== year(m.d)).sort((a, b) => Math.abs(a - year(m.d)) - Math.abs(b - year(m.d))).slice(0, 8);
    return { kind: 'year', m, options: shuffle([year(m.d), ...pickOthers(near, year(m.d))], rnd).sort(), answer: year(m.d) };
  });
  return qs;
}

// Events to pair with their years: k events, no two in the same year.
export function match(milestones, lang, names, k = 5, rnd = Math.random) {
  const seen = new Set();
  return shuffle(milestones, rnd).filter(m => !seen.has(year(m.d)) && seen.add(year(m.d))).slice(0, k).map(m => local(m, lang, names));
}

// Lay words on a grid, each crossing one already placed. Returns { w, h, cells: Map("x,y" → square), words: [{ x, y, dir, sq, clue, d, n }] }.
export function crossword(entries, lang, { max = 10, size = 13, tries = 30, rnd = Math.random } = {}) {
  const list = entries.map(e => ({ sq: squares(e[lang], lang), clue: e.clue[lang] || e.clue.en, d: e.d })).filter(e => e.sq.length > 1 && e.sq.length <= size);
  let best = null;
  for (let t = 0; t < tries; t++) {
    const g = layout(shuffle(list, rnd), max, size, rnd);
    if (!best || g.words.length > best.words.length) best = g;
    if (best.words.length >= max) break;
  }
  return number(best);
}

function layout(list, max, size, rnd) {
  const cells = new Map(), dirs = new Set(), words = [], k = (x, y) => `${x},${y}`;
  const fits = (sq, x, y, dir) => {
    const [dx, dy] = dir === 'a' ? [1, 0] : [0, 1];
    if (cells.has(k(x - dx, y - dy)) || cells.has(k(x + dx * sq.length, y + dy * sq.length))) return -1;
    let cross = 0;
    for (let i = 0; i < sq.length; i++) {
      const cx = x + dx * i, cy = y + dy * i, here = cells.get(k(cx, cy));
      if (here) { if (here !== sq[i] || dirs.has(k(cx, cy) + dir)) return -1; cross++; continue; }
      if (cells.has(k(cx + dy, cy + dx)) || cells.has(k(cx - dy, cy - dx))) return -1; // would touch a word running alongside
    }
    const xs = [...cells.keys()].map(s => s.split(',').map(Number)), all = [...xs, [x, y], [x + dx * (sq.length - 1), y + dy * (sq.length - 1)]];
    const w = Math.max(...all.map(p => p[0])) - Math.min(...all.map(p => p[0])), h = Math.max(...all.map(p => p[1])) - Math.min(...all.map(p => p[1]));
    return w < size && h < size ? cross : -1;
  };
  const put = (e, x, y, dir) => { e.sq.forEach((s, i) => { const key = k(x + (dir === 'a' ? i : 0), y + (dir === 'd' ? i : 0)); cells.set(key, s); dirs.add(key + dir); }); words.push({ ...e, x, y, dir }); };
  for (const e of list) {
    if (words.length >= max) break;
    if (!words.length) { put(e, 0, 0, 'a'); continue; }
    const spots = [];
    for (const [key, s] of cells) {
      const [cx, cy] = key.split(',').map(Number);
      e.sq.forEach((q, i) => {
        if (q !== s) return;
        for (const dir of ['a', 'd']) {
          const x = dir === 'a' ? cx - i : cx, y = dir === 'd' ? cy - i : cy, c = fits(e.sq, x, y, dir);
          if (c > 0) spots.push([c + rnd() / 2, x, y, dir]);
        }
      });
    }
    if (spots.length) { const [, x, y, dir] = spots.sort((a, b) => b[0] - a[0])[0]; put(e, x, y, dir); }
  }
  return { cells, words };
}

function number({ cells, words }) {
  const ps = [...cells.keys()].map(s => s.split(',').map(Number)), x0 = Math.min(...ps.map(p => p[0])), y0 = Math.min(...ps.map(p => p[1]));
  const moved = new Map([...cells].map(([key, s]) => { const [x, y] = key.split(',').map(Number); return [`${x - x0},${y - y0}`, s]; }));
  words.forEach(w => { w.x -= x0; w.y -= y0; });
  const starts = [...new Set(words.map(w => `${w.x},${w.y}`))].sort((a, b) => { const [ax, ay] = a.split(',').map(Number), [bx, by] = b.split(',').map(Number); return ay - by || ax - bx; });
  words.forEach(w => { w.n = starts.indexOf(`${w.x},${w.y}`) + 1; });
  words.sort((a, b) => a.n - b.n);
  return { w: Math.max(...ps.map(p => p[0])) - x0 + 1, h: Math.max(...ps.map(p => p[1])) - y0 + 1, cells: moved, words };
}
