// Screenshots of the live site for the funder guide (run by shots.yml on its own branch).
const { chromium } = require('playwright');
const B = 'https://sanchaya.github.io/gandhisanchaya/';
const desk = [['life', 'life#1930'], ['photos', 'photos#1930'], ['day', 'day#10-02'], ['library', './#all'], ['papers', 'papers'],
  ['watch', 'watch'], ['tv', 'tv'], ['news', './#news'], ['orgs', './#orgs'], ['games', 'games'], ['shop', 'shop'], ['contribute', './#contribute']];
const phone = [['m-life-kn', 'life?lang=kn#1930'], ['m-day-hi', 'day?lang=hi#01-30'], ['m-games-kn', 'games?lang=kn'], ['m-photos-kn', 'photos?lang=kn#1930']];
const go = async (p, n, u) => {
  try { await p.goto(B + u, { waitUntil: 'networkidle', timeout: 45000 }); } catch { console.log(n, 'slow'); }
  await p.waitForTimeout(6000);
  await p.screenshot({ path: `shots/${n}.png` }); console.log(n);
};
(async () => {
  const b = await chromium.launch();
  const d = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
  for (const [n, u] of desk) await go(d, n, u);
  const m = await b.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  for (const [n, u] of phone) await go(m, n, u);
  await b.close();
})();
