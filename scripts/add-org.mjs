// Handles an "Add your organisation" issue: validates the form and adds the organisation to orgs.json.
// The issue body is untrusted, read only from the ISSUE_BODY env var. Writes the reply to reply.md;
// exits 0 when added, 1 when not. The weekly scripts/orgs.mjs run (started right after) puts it on the page.
import { readFile, writeFile } from 'node:fs/promises';
import { parseIssue, safeUrl, location, sameOrg } from './add-collection.mjs';

const clean = s => s.replace(/[\u0000-\u001f\u007f<>`"\\[\]*_]/g, '').replace(/\s+/g, ' ').trim();

export function validateOrg(f, orgs) {
  const name = clean(f['Organisation name'] || ''), site = (f['Organisation website'] || '').trim(), url = site && safeUrl(site);
  const about = clean(f['About the organisation'] || '').slice(0, 200), loc = location(f), errs = [];
  if (name.length < 3 || name.length > 100) errs.push('The organisation name must be 3 to 100 characters.');
  if (site && !url) errs.push('The website must be a public `https://` address, or left empty.');
  if (!loc.country) errs.push('Give the country.');
  const org = { name, ...(url && { url }), ...loc, ...(about && { about }) };
  if (!errs.length && orgs.some(o => sameOrg(o, org))) errs.push('This organisation is already listed. If its details are wrong, open an ordinary issue and say what to change.');
  return errs.length ? { errs } : { org };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const reply = async (msg, ok) => { await writeFile('reply.md', msg + '\n'); process.exit(ok ? 0 : 1); };
  const orgs = JSON.parse(await readFile('orgs.json', 'utf8'));
  const v = validateOrg(parseIssue(process.env.ISSUE_BODY || ''), orgs);
  if (v.errs) await reply('❌ ' + v.errs.join('\n❌ ') + '\n\nEdit the issue to fix it and the check runs again.', false);
  orgs.push(v.org);
  await writeFile('orgs.json', '[\n' + orgs.map(o => ' ' + JSON.stringify(o)).join(',\n') + '\n]\n');
  await reply(`✅ Added **${v.org.name}** (${[v.org.district, v.org.state, v.org.country].filter(Boolean).join(', ')}). It appears on the Organisations tab of Gandhi Sanchaya within the hour. Thank you!`, true);
}
