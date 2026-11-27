const { test, expect, rubrique } = require('./outils/base');

test('mode simple : il ne reste que Accueil, Parcours, Jeux et Réglages', async ({ page }) => {
  await rubrique(page, 'Réglages');
  await page.locator('#rgSimple').click();
  await expect(page.locator('#rgSimple')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.grp:visible')).toHaveText(['Accueil', 'Parcours', 'Jeux', 'Réglages']);
  await page.locator('#g-accueil').click();
  await expect(page.locator('.ac-tile:visible')).toHaveCount(0);
  // gardé après un rechargement, et on peut le couper
  await page.reload();
  await expect(page.locator('#g-rythme')).toBeHidden();
  await rubrique(page, 'Réglages');
  await page.locator('#rgSimple').click();
  await expect(page.locator('#g-rythme')).toBeVisible();
});
