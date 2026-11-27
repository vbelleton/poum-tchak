// Deux exercices tirés de vidéos de batteurs : « Hosanna » (90 BPM) et l'intro « À jamais tu es saint » (98 BPM).
const { test, expect, rubrique, cellule } = require('./outils/base');

test('Hosanna : quatre mesures à 90 BPM, crash sur le 1, charley en croches', async ({ page }) => {
  await page.locator('#patterns [data-v="hosanna"]').click();
  await expect(page.locator('#bpmIn')).toHaveValue('90');
  await expect(cellule(page, 'psch', 0)).toHaveClass(/\blv[123]\b/);
  await expect(cellule(page, 'tss', 0)).not.toHaveClass(/\blv[123]\b/); // le crash prend la place du charley
  await expect(cellule(page, 'tss', 2)).toHaveClass(/\blv[123]\b/);
  await expect(cellule(page, 'poum', 8)).toHaveClass(/\blv[123]\b/);
  await expect(cellule(page, 'tchak', 12)).toHaveClass(/\blv[123]\b/);
  await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.v2')).bars.length))).toBe(4);
});

test("l'intro « À jamais tu es saint » : 98 BPM, ride en croches, la ride à droite", async ({ page }) => {
  await page.locator('#patterns [data-v="saint"]').click();
  await expect(page.locator('#bpmIn')).toHaveValue('98');
  await expect(cellule(page, 'psch', 0)).toHaveClass(/\blv[123]\b/);
  await expect(cellule(page, 'ding', 2)).toHaveClass(/\blv[123]\b/);
  await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.v2')).bars.length))).toBe(4);
});

test('dans Jeux, choisir Hosanna règle aussi le tempo du jeu', async ({ page }) => {
  await rubrique(page, 'Jeux');
  await page.locator('#gmRh [data-v="hosanna"]').click();
  await expect(page.locator('#gmBpm')).toHaveText('90 BPM');
  await page.locator('#gmRh [data-v="saint"]').click();
  await expect(page.locator('#gmBpm')).toHaveText('98 BPM');
});
