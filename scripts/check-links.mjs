// Weekly link check. Asks every item page, thumbnail and organisation website once and writes the
// ones that are gone to data/dead.json; the page then hides those items, pictures and marks the sites.
// Only a definite "gone" (404, 410, or a host that no longer exists) counts: busy servers, rate
// limits and timeouts are skipped, so a bad night never hides anything.
import { readFile, writeFile } from 'node:fs/promises';

const UA = 'GandhiSanchaya/1.0 (+https://github.com/sanchaya/gandhisanchaya)';
export const gone = r => r === 'nohost' || r === 404 || r === 410;

async function ask(url) {
  for (const method of ['HEAD', 'GET']) { // some servers refuse HEAD
    try {
      const r = await fetch(url, { method, redirect: 'follow', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000) });
      r.body?.cancel();
      if (method === 'HEAD' && (r.status === 405 || r.status === 403)) continue;
      return r.status;
    } catch (e) {
      if (/ENOTFOUND/.test(e.cause?.code || '')) return 'nohost';
      return 'error';
    }
  }
  return 'error';
}

// Ask many URLs, a few at a time per host so no archive is hammered.
export async function check(urls, perHost = 3) {
  const byHost = Object.groupBy(urls, u => new URL(u).host), dead = new Set();
  await Promise.all(Object.values(byHost).map(async list => {
    const queue = [...list];
    await Promise.all(Array.from({ length: perHost }, async () => {
      for (let u; (u = queue.shift());) if (gone(await ask(u))) dead.add(u);
    }));
  }));
  return dead;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cat = JSON.parse(await readFile('data/catalog.json', 'utf8')), { orgs } = JSON.parse(await readFile('data/orgs.json', 'utf8'));
  const items = [...new Set(cat.items.map(i => i.u))];
  // archive.org/services/img always answers (with a placeholder), so only other thumbnails are worth asking
  const thumbs = [...new Set(cat.items.map(i => i.i).filter(u => u && !u.startsWith('https://archive.org/services/img/')))];
  const sites = orgs.map(o => o.url).filter(Boolean);
  const dead = await check([...items, ...thumbs, ...sites]);
  const out = { checked: new Date().toISOString(), items: items.filter(u => dead.has(u)), thumbs: thumbs.filter(u => dead.has(u)), orgs: sites.filter(u => dead.has(u)) };
  await writeFile('data/dead.json', JSON.stringify(out, null, 1) + '\n');
  console.log(`checked ${items.length} items, ${thumbs.length} thumbnails, ${sites.length} sites: ${out.items.length}, ${out.thumbs.length}, ${out.orgs.length} gone`);
}
