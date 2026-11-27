// Les salles du casque : un sous-menu « Choisir une salle » dans Ma batterie, quatre salles en plus
// (Concert, Plage, Forêt, Espace), construites seulement quand on les choisit, et qui vivent avec la partie.
const { test, expect, rubrique } = require('./outils/base');

test('aperçu VR : choisir chaque salle, elle se construit et s\'anime', async ({ page }) => {
  test.setTimeout(90_000);
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(String(e)));
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmGames [data-v="couloirs"]').click();
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => (window.__gm.vr() ? window.__gm.vr().debug() : {}));
  await expect.poll(async () => (await vr()).placed).toBe(true);
  // au départ, seules la chapelle et la colline existent : les autres salles ne coûtent rien tant qu'on ne les choisit pas
  expect((await vr()).decorsBuilt).toEqual(['chapelle', 'colline']);

  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('kitmenu'); v.menuPress('decormenu'); });
  await expect.poll(() => page.evaluate(() => window.__gm.vr().menuIds())).toEqual(expect.arrayContaining(['decor:chapelle', 'decor:colline', 'decor:concert', 'decor:plage', 'decor:foret', 'decor:espace', 'decor:nuit', 'back']));

  for (const d of ['concert', 'plage', 'foret', 'espace']) {
    await page.evaluate((d) => window.__gm.vr().menuPress('decor:' + d), d);
    const s = await vr();
    expect(s.decor).toBe(d);
    expect(s.decorsBuilt).toContain(d);
    expect(await page.evaluate(() => localStorage.getItem('poumtchak.vr.decor'))).toBe(d);
    await expect.poll(async () => (await vr()).bg).not.toBe('0b0e14');
  }
  // Retour : on revient dans Ma batterie, sur le bouton des salles
  await page.evaluate(() => window.__gm.vr().menuPress('back'));
  await expect.poll(() => page.evaluate(() => window.__gm.vr().menuIds())).toContain('decormenu');

  // en jouant, la salle suit la partie sans erreur
  await page.evaluate(() => window.__gm.vr().menuPress('decor:concert'));
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('back'); v.menuPress('play'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  await page.waitForTimeout(1500);
  expect(erreurs).toEqual([]);
});
