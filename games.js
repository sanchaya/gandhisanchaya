// Games: a quiz, matching events to years, picture puzzles and crosswords, all from data/milestones.json
// and data/games.json. After each answer a link opens that year on the life map, where the event can be checked.
import { t, lang, apply, switcher } from './i18n/i18n.js';
import { shuffle, quiz, match, crossword, same } from './games-core.js';

const $ = id => document.getElementById(id);
const el = (tag, { href, ...props } = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (href) e.href = href; e.append(...kids.filter(k => k != null)); return e; };
const TABS = ['', 'news', 'book', 'manuscript', 'audio', 'video', 'photo', 'stamp', 'article', 'orgs', 'contribute'];
const GAMES = { quiz: playQuiz, match: playMatch, jigsaw: playJigsaw, crossword: playCrossword };
const year = d => d.slice(0, 4);
const check = d => el('a', { href: `life#${year(d)}`, className: 'check' }, t('g_check_map'));
const fmt = d => { const [y, m, day] = d.split('-').map(Number); return !m ? String(y) : new Date(Date.UTC(y, m - 1, day || 1)).toLocaleDateString(`${lang}-IN`, { timeZone: 'UTC', year: 'numeric', month: 'short', ...(day && { day: 'numeric' }) }); };
const photo = (name, w) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name.replace(/ /g, '_'))}?width=${w}`;
const commons = name => `https://commons.wikimedia.org/wiki/${encodeURIComponent(`File:${name}`.replace(/ /g, '_'))}`;
const say = el('p', { className: 'say', role: 'status' });

apply(); switcher();
document.title = t('games_title');
$('tabs').replaceChildren(el('a', { href: 'life' }, t('tab_life'), el('small', {}, '1869–1948')),
  el('a', { href: 'photos' }, t('tab_photos'), el('small', {}, '')), el('a', { href: 'papers' }, t('tab_papers'), el('small', {}, '1903–1956')),
  el('a', { href: 'day' }, t('tab_day'), el('small', {}, '')),
  el('a', { href: 'games', ariaCurrent: 'page' }, t('tab_games'), el('small', {}, '')), el('a', { href: 'watch' }, t('tab_watch'), el('small', {}, '')), el('a', { href: 'shop' }, t('tab_shop'), el('small', {}, '')),
  ...TABS.map(id => el('a', { href: './#' + (id || 'all') }, t(`tab_${id || 'all'}`), el('small', {}, ''))));
$('tabs').querySelector('[aria-current]').scrollIntoView({ inline: 'center', block: 'nearest' });

const get = u => fetch(u, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
const [ms, data] = await Promise.all([get('data/milestones.json'), get('data/games.json')]);
if (!ms || !data) { $('game').textContent = t('life_failed'); throw new Error('game data did not load'); }

const pick = $('pick');
pick.replaceChildren(...Object.keys(GAMES).map(g => el('button', { type: 'button', className: 'chip', textContent: t(`g_${g}`), onclick: () => { location.hash = g; } })));

function route() {
  const g = location.hash.slice(1) in GAMES ? location.hash.slice(1) : 'quiz';
  for (const b of pick.children) b.setAttribute('aria-pressed', b.textContent === t(`g_${g}`));
  say.textContent = '';
  GAMES[g]();
}
function show(...kids) { $('game').replaceChildren(...kids, say); }

function playQuiz() {
  const qs = quiz(ms, lang, data.places);
  let i = 0, score = 0;
  const ask = () => {
    if (i === qs.length) return show(el('div', { className: 'end' }, el('p', { className: 'big', textContent: t('g_done', { n: score, m: qs.length }) }), el('button', { className: 'btn', textContent: t('g_again'), onclick: playQuiz })));
    const q = qs[i], next = el('button', { className: 'btn', textContent: t('g_next'), hidden: true, onclick: () => { i++; say.textContent = ''; ask(); } });
    const note = el('p', { className: 'note', hidden: true }, `${fmt(q.m.d)} · ${q.m.text}${q.m.place ? ` · ${q.m.place}` : ''} · `, check(q.m.d));
    const opts = q.options.map(o => el('button', { type: 'button', className: 'opt', textContent: o, onclick: () => {
      const right = o === q.answer; if (right) score++;
      for (const b of opts) { b.disabled = true; if (b.textContent === q.answer) b.classList.add('right'); else if (b.textContent === o) b.classList.add('wrong'); }
      say.textContent = right ? t('g_right') : t('g_wrong', { a: q.answer });
      note.hidden = next.hidden = false; next.focus();
    } }));
    const text = q.kind === 'year' ? t('q_year') : q.kind === 'place' ? t('q_place') : t('q_first');
    show(el('p', { className: 'count', textContent: `${t('q_n', { n: i + 1, m: qs.length })} · ${t('g_score', { n: score })}` }),
      el('h2', { className: 'ask' }, text, q.kind === 'first' ? null : el('span', { textContent: q.m.text })),
      el('div', { className: `opts${q.kind === 'first' ? ' two' : ''}` }, ...opts), note, next);
  };
  ask();
}

function playMatch() {
  const pairs = match(ms, lang, data.places);
  let chosen = null, wrong = 0, left = pairs.length;
  const evs = pairs.map(m => el('button', { type: 'button', className: 'opt ev', textContent: m.text, onclick: () => { chosen = m; for (const b of evs) b.setAttribute('aria-pressed', b === evs[pairs.indexOf(m)]); } }));
  const ys = shuffle(pairs).map(m => el('button', { type: 'button', className: 'opt yr', textContent: year(m.d), onclick: e => {
    if (!chosen) return;
    const b = evs[pairs.indexOf(chosen)];
    if (year(chosen.d) !== e.target.textContent) { wrong++; say.textContent = t('g_wrong_try'); e.target.classList.add('shake'); setTimeout(() => e.target.classList.remove('shake'), 400); return; }
    b.disabled = e.target.disabled = true; b.classList.add('right'); e.target.classList.add('right'); b.removeAttribute('aria-pressed');
    b.append(el('small', {}, ` ${year(chosen.d)}`)); chosen = null; say.textContent = t('g_right');
    if (!--left) show(el('div', { className: 'end' }, el('p', { className: 'big', textContent: t('m_done', { n: wrong }) }),
      el('ul', { className: 'facts' }, ...[...pairs].sort((a, b) => a.d.localeCompare(b.d)).map(m => el('li', {}, `${fmt(m.d)} · ${m.text} · `, check(m.d)))),
      el('button', { className: 'btn', textContent: t('g_again'), onclick: playMatch })));
  } }));
  show(el('p', { className: 'count', textContent: t('m_help') }), el('div', { className: 'pairs' }, el('div', { className: 'col' }, ...evs), el('div', { className: 'col years' }, ...ys)));
}

let lastPic = '';
function playJigsaw(n = 3) {
  const pics = ms.filter(m => m.photo), pic = shuffle(pics.filter(m => m.photo !== lastPic || pics.length === 1))[0];
  lastPic = pic.photo;
  const m = { ...pic, text: pic[lang] || pic.t }, src = photo(pic.photo, 900), img = new Image();
  let order = [], sel = null, moves = 0;
  const board = el('div', { className: 'board' }), peek = el('img', { className: 'peek', src, alt: '', hidden: true });
  const draw = () => board.replaceChildren(...order.map((p, at) => el('button', { type: 'button', className: `tile${sel === at ? ' sel' : ''}`, ariaLabel: `${at + 1}`,
    style: `background-image:url("${src}");background-position:${(p % n) / (n - 1) * 100}% ${Math.floor(p / n) / (n - 1) * 100}%`, onclick: () => tap(at) })));
  const tap = at => {
    if (sel === null) { sel = at; return draw(); }
    [order[sel], order[at]] = [order[at], order[sel]]; if (sel !== at) moves++; sel = null; draw();
    board.children[at]?.focus();
    if (order.every((p, k) => p === k)) {
      board.classList.add('whole'); board.replaceChildren(el('img', { src, alt: m.text }));
      say.replaceChildren(t('j_done', { n: moves }), ' ', el('strong', {}, `${fmt(m.d)} · ${m.text}`), ' · ', check(m.d), ' · ', el('a', { href: commons(pic.photo) }, t('life_photo')));
    }
  };
  img.onload = () => {
    board.style.setProperty('--ar', img.naturalWidth / img.naturalHeight); board.style.setProperty('--n', n);
    do order = shuffle([...Array(n * n).keys()]); while (order.every((p, k) => p === k));
    draw();
  };
  img.onerror = () => { say.textContent = t('life_failed'); };
  img.referrerPolicy = 'no-referrer'; img.src = src;
  const size = k => el('button', { type: 'button', className: 'chip', textContent: `${k}×${k}`, ariaPressed: String(k === n), onclick: () => playJigsaw(k) });
  show(el('p', { className: 'count' }, t('j_help'), ' ', size(3), ' ', size(4), ' ', el('button', { type: 'button', className: 'chip', textContent: t('j_peek'), onclick: () => { peek.hidden = !peek.hidden; } })),
    el('div', { className: 'stage' }, board, peek));
}

function playCrossword() {
  const g = crossword(data.words, lang), k = (x, y) => `${x},${y}`, inputs = new Map(), latin = lang === 'en';
  let dir = 'a';
  const grid = el('div', { className: 'xw', style: `--w:${g.w};--h:${g.h}` });
  const starts = new Map(g.words.map(w => [k(w.x, w.y), w.n]));
  const wordsAt = (x, y) => g.words.filter(w => (w.dir === 'a' ? w.y === y && x >= w.x && x < w.x + w.sq.length : w.x === x && y >= w.y && y < w.y + w.sq.length));
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const want = g.cells.get(k(x, y));
    if (!want) { grid.append(el('span', { className: 'blank' })); continue; }
    const inp = el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, ariaLabel: wordsAt(x, y).map(w => `${w.n} ${t(w.dir === 'a' ? 'c_across' : 'c_down')}: ${w.clue}`).join('; ') });
    Object.assign(inp.dataset, { x, y });
    inp.addEventListener('focus', () => { if (!wordsAt(x, y).some(w => w.dir === dir)) dir = dir === 'a' ? 'd' : 'a'; light(x, y); });
    inp.addEventListener('input', () => {
      inp.classList.remove('bad');
      if (!latin) return done(); // an akshara takes several keystrokes: stay in the square
      inp.value = inp.value.slice(-1).toUpperCase();
      if (inp.value) step(x, y, 1);
      done();
    });
    inp.addEventListener('keydown', e => {
      const mv = { ArrowRight: ['a', 1], ArrowLeft: ['a', -1], ArrowDown: ['d', 1], ArrowUp: ['d', -1] }[e.key];
      if (mv) { e.preventDefault(); dir = mv[0]; step(x, y, mv[1]); }
      if (e.key === 'Backspace' && !inp.value) { e.preventDefault(); step(x, y, -1); }
    });
    inp.addEventListener('click', () => { if (wordsAt(x, y).length > 1 && document.activeElement === inp && inp.dataset.clicked) { dir = dir === 'a' ? 'd' : 'a'; light(x, y); } inp.dataset.clicked = 1; });
    const cell = el('label', { className: 'sq' }, starts.has(k(x, y)) ? el('b', { textContent: starts.get(k(x, y)) }) : null, inp);
    inputs.set(k(x, y), inp); grid.append(cell);
  }
  const step = (x, y, d) => { const nx = dir === 'a' ? x + d : x, ny = dir === 'd' ? y + d : y; inputs.get(k(nx, ny))?.focus(); };
  const light = (x, y) => {
    const w = wordsAt(x, y).find(w => w.dir === dir);
    for (const i of inputs.values()) i.parentElement.classList.remove('on');
    for (const li of clues.querySelectorAll('li')) li.classList.toggle('on', li.word === w);
    if (w) w.sq.forEach((_, j) => inputs.get(k(w.x + (w.dir === 'a' ? j : 0), w.y + (w.dir === 'd' ? j : 0))).parentElement.classList.add('on'));
  };
  const clueList = d => el('div', {}, el('h3', { textContent: t(d === 'a' ? 'c_across' : 'c_down') }),
    el('ol', {}, ...g.words.filter(w => w.dir === d).map(w => Object.assign(el('li', { value: w.n }, el('button', { type: 'button', textContent: `${w.clue} (${w.sq.length})`, onclick: () => { dir = d; inputs.get(k(w.x, w.y)).focus(); } }), ' ', check(w.d)), { word: w }))));
  const clues = el('div', { className: 'clues' }, clueList('a'), clueList('d'));
  const each = f => { for (const [key, inp] of inputs) f(inp, g.cells.get(key)); };
  const done = () => { let all = true; each((inp, want) => { all &&= same(inp.value, want); }); if (all) { say.textContent = t('c_done'); grid.classList.add('solved'); } };
  const bar = el('p', { className: 'count' }, t(latin ? 'c_help' : 'c_help_ak'), ' ',
    el('button', { type: 'button', className: 'chip', textContent: t('c_check'), onclick: () => each((inp, want) => inp.classList.toggle('bad', !!inp.value && !same(inp.value, want))) }), ' ',
    el('button', { type: 'button', className: 'chip', textContent: t('c_reveal'), onclick: () => { each((inp, want) => { inp.value = want; inp.classList.remove('bad'); }); done(); } }), ' ',
    el('button', { type: 'button', className: 'chip', textContent: t('c_new'), onclick: () => { say.textContent = ''; playCrossword(); } }));
  show(bar, el('div', { className: 'xwrap' }, grid, clues));
}

addEventListener('hashchange', route);
route();
