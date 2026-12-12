// Les salles du casque : un sous-menu « Choisir une salle » dans Ma batterie, quatre salles en plus
// (Louange, Plage, Forêt, Espace), construites seulement quand on les choisit, et qui vivent avec la partie.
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
  // au départ, seule la salle choisie (la chapelle) existe : les autres ne coûtent rien tant qu'on ne les choisit pas
  expect((await vr()).decorsBuilt).toEqual(['chapelle']);

  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('kitmenu'); v.menuPress('decormenu'); });
  await expect.poll(() => page.evaluate(() => window.__gm.vr().menuIds())).toEqual(expect.arrayContaining(['decor:chapelle', 'decor:colline', 'decor:louange', 'decor:plage', 'decor:foret', 'decor:espace', 'decor:nuit', 'back']));

  for (const d of ['colline', 'louange', 'plage', 'foret', 'espace']) {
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
  await page.evaluate(() => window.__gm.vr().menuPress('decor:louange'));
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('back'); v.menuPress('play'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  await page.waitForTimeout(1500);
  expect(erreurs).toEqual([]);
});

test('aperçu VR : un fond calme derrière les notes, qui suit la partie, et rien en « Nuit »', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => (window.__gm.vr() ? window.__gm.vr().debug() : {}));
  await expect.poll(async () => (await vr()).placed).toBe(true);
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('kitmenu'); v.menuPress('decormenu'); v.menuPress('decor:louange'); });
  // hors partie : le fond est léger, on voit la salle
  await expect.poll(async () => (await vr()).calm).toBeGreaterThan(0.4);
  expect((await vr()).calm).toBeLessThan(0.6);
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('back'); v.menuPress('back'); v.menuPress('tol:sansechec'); v.menuPress('play'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  // en partie : plus sombre derrière les notes
  await expect.poll(async () => (await vr()).calm).toBeGreaterThan(0.75);
  // une longue série : le liseré passe au doré ; la jauge vide : au corail
  await page.evaluate(() => window.__gm.vr().simDecor({ streak: 30, gauge: 1 }));
  await expect.poll(async () => (await vr()).calmRim, { timeout: 20_000 }).toBe('#f2bb4a');
  await page.evaluate(() => window.__gm.vr().simDecor({ streak: 0, gauge: 0 }));
  await expect.poll(async () => (await vr()).calmRim, { timeout: 20_000 }).toBe('#ff8a70');
  await page.evaluate(() => window.__gm.vr().simDecor(null));
  // en « Nuit », la scène est déjà sobre : pas de fond en plus
  const mode = async () => (await page.evaluate(() => window.__gm.vr().state())).mode;
  await page.keyboard.press('p');
  await expect.poll(mode).toBe('pause');
  await expect.poll(async () => (await vr()).menu).toBe(true);
  await page.evaluate(() => window.__gm.vr().menuPress('menu'));
  await expect.poll(mode).toBe('main');
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('kitmenu'); v.menuPress('decormenu'); v.menuPress('decor:nuit'); });
  await expect.poll(async () => (await vr()).calm).toBe(0);
});
