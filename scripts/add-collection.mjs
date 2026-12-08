// Handles an "Index your collection" issue: validates the form, reads the collection once,
// and adds it to sources.json (and the organisation to orgs.json, whose Organisations tab scripts/orgs.mjs builds). The issue body is untrusted,
// read only from the ISSUE_BODY env var. Writes the reply to reply.md; exits 0 when added, 1 when not.
import { readFile, writeFile } from 'node:fs/promises';
import { harvest } from './sources.mjs';

export function parseIssue(body) {
  const f = {};
  for (const [, label, value] of body.replace(/\r/g, '').matchAll(/^### (.+)\n+([\s\S]*?)(?=\n### |$)/gm)) f[label.trim()] = value.trim() === '_No response_' ? '' : value.trim();
  return f;
}

export function safeUrl(s) {
  let u;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password || s.length > 500 || /\s/.test(s)) return null;
  const h = u.hostname;
  if (/^(localhost|.*\.local|.*\.internal)$/i.test(h) || /^\[/.test(h) || /^\d+\.\d+\.\d+\.\d+$/.test(h)) return null;
  return u.href;
}

const clean = s => s.replace(/[\u0000-\u001f\u007f<>`"\\[\]*_]/g, '').replace(/\s+/g, ' ').trim();
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'org';
// The organisation's country, state and district (optional on the collection form), for browsing the Organisations tab.
export const location = f => Object.fromEntries(['Country', 'State or province', 'District', 'City or place'].map((k, i) => [['country', 'state', 'district', 'place'][i], clean(f[k] || '').slice(0, 60)]).filter(([, v]) => v));
export const sameOrg = (a, b) => (a.url && b.url && a.url.replace(/\/+$/, '') === b.url.replace(/\/+$/, '')) || a.name.toLowerCase() === b.name.toLowerCase();

export const WHERE = { 'Internet Archive collection': 'ia', 'Wikimedia Commons category': 'commons', 'A list we publish (CSV or JSON link)': 'list' };
export const TYPES = { 'Books': 'book', 'Manuscripts and letters': 'manuscript', 'Audio': 'audio', 'Video': 'video', 'Photographs': 'photo', 'Stamps': 'stamp', 'Articles': 'article', 'Mixed (decide per item)': '' };

export function validate(f, sources) {
  const org = clean(f['Organisation name'] || ''), home = safeUrl(f['Organisation website'] || '');
  const where = WHERE[f['Where is the collection?']], type = TYPES[f['Kind of material']];
  const ref = (f['Collection identifier or link'] || '').trim(), about = clean(f['About the collection'] || '').slice(0, 200);
  const errs = [];
  if (org.length < 3 || org.length > 100) errs.push('The organisation name must be 3 to 100 characters.');
  if (!home) errs.push('The website must be a public `https://` address.');
  if (!where) errs.push('Pick where the collection is from the list.');
  if (type === undefined) errs.push('Pick the kind of material from the list.');
  const src = { org, home, name: `${org}${about ? ' · ' + about.slice(0, 60) : ''}`, type: type || undefined, max: 5000 };
  if (where === 'ia') {
    const id = ref.replace(/^https:\/\/archive\.org\/details\//, '').replace(/[/?#].*$/, '');
    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{1,99}$/.test(id)) errs.push('Give the Internet Archive collection identifier, for example `gandhi-ashram-collection` or its archive.org/details link.');
    Object.assign(src, { kind: 'ia', q: `collection:(${id})` });
  } else if (where === 'commons') {
    const cat = clean(decodeURIComponent(ref.replace(/^https:\/\/commons\.wikimedia\.org\/wiki\//, '')).replace(/^Category:/i, '').replace(/_/g, ' '));
    if (cat.length < 2 || cat.length > 150 || /[|#{}]/.test(cat)) errs.push('Give the Commons category name, for example `Mahatma Gandhi on stamps`.');
    Object.assign(src, { kind: 'wiki', site: 'commons.wikimedia.org', ns: 6, category: cat });
  } else if (where === 'list') {
    const url = safeUrl(ref);
    if (!url) errs.push('The list link must be a public `https://` address of a CSV or JSON file.');
    Object.assign(src, { kind: 'list', url });
  }
  const key = JSON.stringify([src.q, src.category, src.url]);
  if (sources.some(s => JSON.stringify([s.q, s.category, s.url]) === key)) errs.push('This collection is already indexed.');
  if (errs.length) return { errs };
  const base = `org-${slug(org)}`;
  let id = base, n = 1;
  while (sources.some(s => s.id === id)) id = `${base}-${++n}`;
  return { src: { id, ...src }, org: { name: org, url: home, ...location(f), ...(about && { about }) } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const reply = async (msg, ok) => { await writeFile('reply.md', msg + '\n'); process.exit(ok ? 0 : 1); };
  const sources = JSON.parse(await readFile('sources.json', 'utf8')), orgs = JSON.parse(await readFile('orgs.json', 'utf8'));
  const v = validate(parseIssue(process.env.ISSUE_BODY || ''), sources);
  if (v.errs) await reply('❌ ' + v.errs.join('\n❌ ') + '\n\nEdit the issue to fix it and the check runs again.', false);
  let items = [];
  try { items = await harvest(v.src); } catch (e) { await reply(`❌ Could not read the collection (${clean(e.message)}). Edit the issue to try again.`, false); }
  if (!items.length) await reply('❌ We found no items with a title and a link in this collection. For a list, use the columns `title,url,type,year,creator,language,thumbnail`. Edit the issue to try again.', false);
  sources.push(v.src);
  if (!orgs.some(o => sameOrg(o, v.org))) orgs.push(v.org);
  await writeFile('sources.json', '[\n' + sources.map(s => ' ' + JSON.stringify(s)).join(',\n') + '\n]\n');
  await writeFile('orgs.json', '[\n' + orgs.map(o => ' ' + JSON.stringify(o)).join(',\n') + '\n]\n');
  const kinds = Object.entries(Object.groupBy(items, i => i.k)).map(([k, l]) => `${l.length} ${k}`).join(', ');
  await reply(`✅ Indexed **${v.org.name}**: we read ${items.length} items (${kinds}), for example “${clean(items[0].t)}”. They appear on Gandhi Sanchaya after the next update, within the hour. The collection is re-read every day, so new additions show up by themselves. Thank you!`, true);
}
