// Parcours : choisir les chants à bosser, les retrouver et les lancer.
const { test, expect, rubrique } = require('./outils/base');

test('je choisis mes chants à bosser, ils restent dans le Parcours et se lancent en Couloirs', async ({ page }) => {
  await rubrique(page, 'Parcours');
  await expect(page.locator('#pcSongs')).toContainText('Choisis les chants');
  await page.locator('#pcsEdit').click();
  const cases = page.locator('#pcsList input[type=checkbox]');
  expect(await cases.count()).toBeGreaterThan(1);
  await cases.nth(0).check();
  await cases.nth(1).check();
  await page.locator('#pcsOk').click();
  await expect(page.locator('#pcSongs li')).toHaveCount(2);
  await page.reload();
  await rubrique(page, 'Parcours');
  await expect(page.locator('#pcSongs li')).toHaveCount(2);
  await page.locator('#pcSongs li .btn').first().click();
  await expect(page.locator('#p-jeux')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__pc.gm())).toMatchObject({ game: 'ecoute', lvl: 'facile', tol: 'indulgent', on: true });
  expect((await page.evaluate(() => window.__pc.gm())).rh).toMatch(/^chant:/);
});

test('avec des chants choisis, Continuer, le Parcours et la séance ne travaillent que ces chants', async ({ page }) => {
  await rubrique(page, 'Parcours');
  await expect(page.locator('#pcList')).toBeVisible();
  await page.locator('#pcsEdit').click();
  await page.locator('#pcsList input[type=checkbox]').nth(1).check();
  await page.locator('#pcsOk').click();
  // le chemin d'étapes se range, la prochaine marche du chant passe devant
  await expect(page.locator('#pcList')).toBeHidden();
  await expect(page.locator('#pcsGo')).toContainText('Travailler');
  const id = (await page.evaluate(() => window.__pc.pcs())).next.id;
  expect(await page.evaluate(() => window.__pc.pcs())).toMatchObject({ only: true, next: { i: 0 } });
  // l'accueil et la séance parlent du chant
  await rubrique(page, 'Accueil');
  await expect(page.locator('#acCont')).toContainText('Travailler mes chants');
  expect(await page.evaluate(() => window.__ss.rh())).toBeTruthy();
  // une marche réussie fait avancer le chant à la marche suivante, 4 marches au total
  await page.evaluate(([i]) => window.__pc.pcsDone(i, 0, 2, 80), [id]);
  expect(await page.evaluate(() => window.__pc.pcs())).toMatchObject({ next: { id, i: 1 } });
  await expect(page.locator('#pcsBtns')).toContainText('Continuer');
  await page.locator('#pcsBtns button', { hasText: 'Retour au Parcours' }).click();
  // « Ne travailler que mes chants » décoché : on retrouve le chemin d'étapes
  await rubrique(page, 'Parcours');
  await page.locator('#pcsOnly').uncheck();
  await expect(page.locator('#pcList')).toBeVisible();
});
