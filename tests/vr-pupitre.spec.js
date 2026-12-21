// Exercices du prof dans le casque : pupitre avec la mesure sur portée, anneaux bleus/orange sur les 3 prochains pads,
// trajet numéroté de chaque main pendant le décompte.
const { test, expect, rubrique } = require('./outils/base');

test('casque : pupitre, pads allumés par main et trajet au décompte', async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    if (sessionStorage.getItem('pupitre')) return; sessionStorage.setItem('pupitre', '1');
    localStorage.setItem('poumtchak.mainsexo', JSON.stringify({ 'Toms Alexis': { tchak: 'l', tim: 'r', doum: 'r', toum: 'r' } }));
  });
  await page.goto('index.html?vr=apercu');
  await page.evaluate(() => {
    const g = (o) => { const r = {}; ['poum', 'tchak', 'tss', 'tim', 'doum', 'toum', 'psch', 'tchaa', 'ding', 'pchi'].forEach((id) => { r[id] = Array(16).fill(0); }); Object.entries(o).forEach(([id, s]) => s.forEach((i) => { r[id][i] = 2; })); return r; };
    localStorage.setItem('poumtchak.exos', JSON.stringify([{ name: 'Toms Alexis', meter: '44', swing: false, bars: [g({ poum: [0, 8], tchak: [0, 4], tim: [6], doum: [8, 10], toum: [12, 14] })] }]));
  });
  await page.reload();
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect.poll(async () => (await page.evaluate(() => window.__gm.vr()?.state()))?.mode).toBe('main');
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('kitmenu'); v.menuPress('decor:nuit'); v.menuPress('back'); v.menuPress('exomenu'); });
  const eo = () => page.evaluate(() => window.__gm.vrApi.exoOpts());
  for (let i = 0; i < 40 && (await eo()).label !== 'Toms Alexis'; i++) await page.evaluate(() => window.__gm.vr().menuPress('ex+'));
  expect((await eo()).label).toBe('Toms Alexis');
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('rep:2'); v.menuPress('explay'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  // décompte : pupitre, anneaux, et trajet des deux mains
  await expect.poll(() => page.evaluate(() => window.__gm.vr().debug().exoGuide.stand)).toBe(true);
  const d = await page.evaluate(() => window.__gm.vr().debug().exoGuide);
  expect(d.halos.length).toBeGreaterThan(0);
  expect(d.halos[0]).toMatch(/@1$/);
  expect(d.route[0]).toBeGreaterThan(0); // main gauche (caisse claire)
  expect(d.route[1]).toBeGreaterThan(0); // main droite (toms)
  // la main droite joue les toms comme réglé sur l'ordinateur
  const v = await page.evaluate(() => window.__gm.vrApi.exoView());
  const toms = v.next.filter((n) => ['tim', 'doum', 'toum'].includes(n.id));
  expect(toms.length).toBeGreaterThan(0);
  expect(toms.every((n) => n.h === 'r')).toBe(true);
  expect(v.g.length).toBeGreaterThan(3);
});
