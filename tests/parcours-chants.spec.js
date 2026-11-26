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
  await expect.poll(() => page.evaluate(() => window.__pc.gm())).toMatchObject({ game: 'couloirs', on: true });
  expect((await page.evaluate(() => window.__pc.gm())).rh).toMatch(/^chant:/);
});
