// Le chemin d'abord : la bulle « Commencer » s'ouvre sous la leçon choisie, la barre de série reste en haut.
const { test, expect, rubrique } = require('./outils/base');

test('la bulle de la leçon s\'ouvre sous la leçon choisie et la suit', async ({ page }) => {
  await rubrique(page, 'Parcours');
  await expect(page.locator('.pc-here #pcNext')).toBeVisible();
  await expect(page.locator('.pc-here > .pc-st')).toHaveAttribute('aria-current', 'step');
  await expect(page.locator('#pcGo')).toHaveText('Commencer');
  await page.locator('.pc-st').nth(3).click();
  await expect(page.locator('.pc-steps li').nth(3)).toHaveClass(/pc-here/);
  await expect(page.locator('.pc-steps li').nth(3).locator('#pcNext h3')).toHaveText('Jeu : le rock (peu de notes)');
  await expect(page.locator('#pcNext')).toBeInViewport();
  // la page ne déborde pas sur le côté
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('la série reste visible en haut du chemin, et on revient à la leçon du jour', async ({ page }) => {
  await rubrique(page, 'Parcours');
  for (const id of ['d1', 'g1', 'gd1', 'c0j', 'c0b', 'c1j']) await page.evaluate((x) => window.__pc.ok(x, 60, 2), id);
  await page.reload();
  await rubrique(page, 'Parcours');
  await expect(page.locator('.pc-top [data-ser]')).toBeInViewport();
  await expect(page.locator('.pc-here > .pc-st')).toBeInViewport();
  await expect(page.locator('#pcGo')).toHaveText('Commencer');
  // une leçon déjà réussie se rejoue
  await page.locator('.pc-st').first().click();
  await expect(page.locator('#pcGo')).toHaveText('Rejouer');
});
