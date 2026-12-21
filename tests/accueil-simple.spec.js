const { test, expect, rubrique } = require('./outils/base');

test('Accueil : « Jouer maintenant » en gros, trois portes, le reste replié ; compteurs à zéro cachés', async ({ page }) => {
  await page.evaluate(() => { localStorage.removeItem('poumtchak.plis'); localStorage.removeItem('poumtchak.serie'); localStorage.setItem('poumtchak.bienvenue', '1'); });
  await page.reload();
  await rubrique(page, 'Accueil');
  await expect(page.locator('#acPlay')).toBeVisible();
  await expect(page.locator('#acDoorLearn')).toBeVisible();
  await expect(page.locator('#acAll')).not.toHaveAttribute('open', '');
  await expect(page.locator('#p-accueil [data-ser]')).toBeHidden();
  await page.locator('#acDoorEx').click();
  await expect(page.locator('#acAll')).toHaveAttribute('open', '');
  await expect(page.locator('.ac-tile[data-go="mains"]')).toBeVisible();
  await page.locator('#acDoorLearn').click();
  await expect(page.locator('#pgT')).toHaveText('Parcours');
});

test('Première visite : la caisse claire dit « Tape-moi ! » jusqu\'au premier pad touché', async ({ page }) => {
  await page.evaluate(() => localStorage.removeItem('poumtchak.tapemoi'));
  await page.reload();
  const sn = page.locator('#kit .ic.tape-moi');
  await expect(sn).toHaveCount(1);
  await expect(sn.locator('.tape-tip')).toHaveText('Tape-moi !');
  await page.locator('#kit .ic').first().click();
  await expect(page.locator('#kit .tape-moi')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#kit .tape-moi')).toHaveCount(0);
});
