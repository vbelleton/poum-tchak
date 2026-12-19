const { test, expect, rubrique } = require('./outils/base');

test('Réglages : « Noms des fûts » remplace les onomatopées sur les pads du haut et dans les jeux', async ({ page }) => {
  await rubrique(page, 'Réglages');
  const pad = page.locator('#kit .ic').first();
  await expect(pad.locator('.w')).toBeVisible();
  await page.locator('#rgWords [data-v="noms"]').click();
  await expect(page.locator('#rgWords [data-v="noms"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(pad.locator('.w')).toBeHidden();
  await expect(pad.locator('.n')).toBeVisible();
  await expect(pad.locator('.n')).toHaveText('Grosse caisse');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.jeux')).words)).toBe('noms');
  await rubrique(page, 'Jeux');
  await expect(page.locator('#gmWords [data-v="noms"]')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-noms', '');
});
