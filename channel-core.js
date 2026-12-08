// Pure helpers for TV and Radio (player.js), kept apart so test/channel.test.mjs can run them in Node.

// Today's running order (India date): the same for everyone on a day, different the next day, like a channel's schedule.
export const today = (now = Date.now()) => new Date(now + 5.5 * 3600e3).toISOString().slice(0, 10);
export function lineup(items, day = today()) {
  let s = [...day].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32; }; // mulberry32
  const a = [...items].sort((x, y) => (x.u < y.u ? -1 : 1));
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// The playable files of an Internet Archive item, from its /metadata answer, in track order.
// Items carry the same tracks in several formats; keep one format, the preferred one.
const PREFER = { audio: [/vbr mp3/i, /mp3/i, /ogg/i], video: [/h\.264/i, /mpeg4/i, /ogg video/i, /webm/i] };
const EXT = { audio: /\.(mp3|ogg|oga|opus)$/i, video: /\.(mp4|ogv|webm)$/i };
export function iaTracks(meta, kind) {
  const files = (meta?.files || []).filter(f => EXT[kind].test(f.name) && !f.private && !/_sample\./i.test(f.name));
  const formats = Object.groupBy(files, f => f.format || '');
  const best = PREFER[kind].map(re => Object.keys(formats).find(k => re.test(k))).find(Boolean) ?? Object.keys(formats)[0];
  const num = f => parseInt(f.track, 10) || 0;
  return (formats[best] || [])
    .sort((a, b) => num(a) - num(b) || a.name.localeCompare(b.name, 'en', { numeric: true }))
    .map(f => ({ src: `https://archive.org/download/${encodeURIComponent(meta.metadata?.identifier || '')}/${f.name.split('/').map(encodeURIComponent).join('/')}`, title: f.title || '' }));
}

// Where an item's media lives: an Internet Archive identifier, or a Commons file served through Special:FilePath.
export function where(u) {
  const ia = /^https:\/\/archive\.org\/details\/([^/?#]+)/.exec(u || '');
  if (ia) return { ia: decodeURIComponent(ia[1]) };
  const c = /^https:\/\/commons\.wikimedia\.org\/wiki\/File:([^?#]+)/.exec(u || '');
  if (c) return { src: `https://commons.wikimedia.org/wiki/Special:FilePath/${c[1]}` };
  return null;
}

// Commons audio holds many spoken pronunciations of the name and recordings about other Gandhis: not for the air.
const CLIP = /pronunc|^LL-Q\d|^[a-z]{2}-(gandhis?|mahatma gandhi|mohandas karamchand gandhi)$|prime minister gandhi|\bp ?m gandhi\b/i;
export const onAir = i => !CLIP.test(i.t) && !!where(i.u);
