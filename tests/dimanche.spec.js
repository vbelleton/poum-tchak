// Accueil : « Prêt pour dimanche », les chants du prochain culte et les chants réguliers, avec où j'en suis.
const { test, expect, rubrique } = require('./outils/base');
const { fichierChant } = require('./outils/chant');

test('un chant régulier : % venu des mesures jouées, passage à travailler lancé en boucle', async ({ page }) => {
  await rubrique(page, 'Pratique');
  await page.locator('#gmFile').setInputFiles(fichierChant('Mon chant'));
  await expect(page.locator('#lpMsg')).toContainText('1 chant importé');
  await rubrique(page, 'Accueil');
  const card = page.locator('#dmCard');
  await expect(card).toContainText('reviennent souvent');
  await card.locator('.dm-add select').selectOption('essai');
  await expect(card.locator('.dm-row')).toContainText('Pas encore joué');
  await expect(card.locator('.dm-star')).toHaveAttribute('aria-pressed', 'true');

  // une partie : les mesures 1 et 2 réussies, la 3 ratée, la 4 pas atteinte
  await card.locator('.dm-row').click();
  await expect(page.locator('#gm')).toBeVisible({ timeout: 10_000 });
  const r = await page.evaluate(() => { window.__dm.jouer(2); return window.__dm.stat('essai'); });
  expect(r.played).toBe(true);
  expect(r.pct).toBe(50);
  expect(r.a).toBe(0);
  await page.keyboard.press('Escape');
  await rubrique(page, 'Accueil');
  await expect(card.locator('.dm-row')).toContainText('50 %');
  await expect(card.locator('.dm-row')).toContainText('mesures 1 à 4');

  // un appui : la partie part sur le passage, en boucle
  await card.locator('.dm-row').click();
  await expect(page.locator('#gm')).toBeVisible({ timeout: 10_000 });
  expect(await page.evaluate(() => window.__dm.ab())).toEqual([0, 4]);
  await page.keyboard.press('Escape');
});

test('le prochain culte : rien d\'office, puis la playlist choisie passe en tête', async ({ page }) => {
  await rubrique(page, 'Pratique');
  await page.locator('#gmFile').setInputFiles(fichierChant('Chant du culte'));
  await expect(page.locator('#lpMsg')).toContainText('1 chant importé');
  await page.evaluate(() => window.__dm.addPl('p1', 'Culte 28 décembre', ['chant:essai']));
  await rubrique(page, 'Accueil');
  const card = page.locator('#dmCard');
  await expect(card.locator('#dmPl')).toHaveValue('');
  await expect(card.locator('.dm-row')).toHaveCount(0);
  await card.locator('#dmPl').selectOption('p1');
  await expect(card.locator('.dm-sec').first()).toHaveText('Au prochain culte : Culte 28 décembre');
  await expect(card).toContainText('Prochain culte : ');
  await expect(card).toContainText('En préparation : 0 chant prêt sur 1.');
  await expect(card.locator('#dmDate')).toBeVisible();
  await expect(card.locator('.dm-duo')).toHaveCount(1);
});
