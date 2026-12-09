// Exercices en mots (boucles de croches) dans le casque : tsoum ts tsah…, deux mains en parallèle, contretemps.
const { test, expect, rubrique } = require('./outils/base');

test('casque : les quatre exercices en boucle sont dans la liste et se jouent', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect.poll(async () => (await page.evaluate(() => window.__gm.vr()?.state()))?.mode).toBe('main');
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('kitmenu'); v.menuPress('decor:nuit'); v.menuPress('back'); v.menuPress('exomenu'); });
  const eo = () => page.evaluate(() => window.__gm.vrApi.exoOpts());
  const vus = {};
  for (let i = 0; i < 20; i++) { const e = await eo(); vus[e.id] = e; await page.evaluate(() => window.__gm.vr().menuPress('ex+')); }
  for (const id of ['c1', 'c2', 'c3', 'c4']) expect(vus[id], id).toBeTruthy();
  // c1 : 12 mots, la boucle revient à tsoum au bout de 3 mesures (12 croches, ppcm avec 8 = 24)
  expect(vus.c1.lines).toHaveLength(3);
  // c2 : deux lignes qui tournent en même temps, 4 mots et 9 mots : 72 croches, 9 mesures
  expect(vus.c2.lines).toHaveLength(9);
  // c4 : 10 mots, 40 croches, 5 mesures
  expect(vus.c4.lines).toHaveLength(5);
  // on joue c2 : tous les pads de la consigne ont des notes
  while ((await eo()).id !== 'c2') await page.evaluate(() => window.__gm.vr().menuPress('ex+'));
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('rep:2'); v.menuPress('explay'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  const lanes = await page.evaluate(() => [...new Set(window.__gm.notes().map((x) => x.lane))].sort());
  expect(lanes).toEqual([0, 1, 3, 4, 6]); // grosse caisse, caisse claire, tom médium, tom basse, tom aigu
});
