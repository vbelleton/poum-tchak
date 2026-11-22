const { test, expect, rubrique } = require('./outils/base');

test('mode simple : il ne reste que Jouer, Parcours et Réglages', async ({ page }) => {
  await rubrique(page, 'Réglages');
  await page.locator('#rgSimple').click();
  await expect(page.locator('#rgSimple')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#g-creer')).toBeHidden();
  await expect(page.locator('#g-jouer')).toBeVisible();
  await page.locator('.grp', { hasText: 'Apprendre' }).click();
  await expect(page.getByRole('tab', { name: 'Parcours', exact: true })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Mains', exact: true })).toBeHidden();
  await expect(page.getByRole('tab', { name: 'Mots', exact: true })).toBeHidden();
  // gardé après un rechargement, et on peut le couper
  await page.reload();
  await expect(page.locator('#g-creer')).toBeHidden();
  await rubrique(page, 'Réglages');
  await page.locator('#rgSimple').click();
  await expect(page.locator('#g-creer')).toBeVisible();
});
