// Écrans courts : au premier passage, l'essentiel est visible et le reste est replié (et s'en souvient).
const { test, expect, rubrique } = require('./outils/base');

test.beforeEach(async ({ page }) => {
  // la base ouvre tous les plis pour les autres tests : ici on repart des réglages d'origine
  await page.evaluate(() => { localStorage.removeItem('poumtchak.plis'); localStorage.removeItem('poumtchak.jeux.plus'); });
  await page.reload();
  await page.locator('#grid .cell').first().waitFor({ state: 'attached' });
});

test('Jeux : la partie est déjà choisie, un seul gros Jouer', async ({ page }) => {
  await rubrique(page, 'Jeux');
  await expect(page.locator('#gmPick')).not.toHaveAttribute('open', '');
  await expect(page.locator('#gmPickT')).toHaveText('Couloirs');
  await expect(page.locator('#gmPickS')).toContainText('Rock');
  await expect(page.locator('#gmGames')).toBeHidden();
  await expect(page.locator('#gmGo')).toBeInViewport();
  // changer de jeu : la carte s'ouvre, le choix se voit sur la carte, et le pli reste ouvert
  await page.locator('#gmPick > summary').click();
  await page.locator('#gmGames [data-v="rebonds"]').click();
  await expect(page.locator('#gmPickT')).toHaveText('Rebonds');
  await page.reload();
  await rubrique(page, 'Jeux');
  await expect(page.locator('#gmGames')).toBeVisible();
});

test('Mains, Rythme, Écoute : l\'essentiel d\'abord, le reste replié', async ({ page }) => {
  await rubrique(page, 'Mains');
  await expect(page.locator('.stage')).toBeHidden();
  await expect(page.locator('#mnColL')).toBeVisible();
  await expect(page.locator('#mnWay')).toBeHidden();
  await rubrique(page, 'Rythme');
  await expect(page.locator('#patterns')).toBeVisible();
  await expect(page.locator('#meterSeg')).toBeHidden();
  await expect(page.locator('#solfSeg')).toBeHidden();
  await rubrique(page, 'Écoute');
  await expect(page.locator('#liveBtn')).toHaveText('Écouter');
  await expect(page.locator('#ecFile label.file')).toBeHidden();
  await expect(page.locator('#calPick')).toBeHidden();
});
