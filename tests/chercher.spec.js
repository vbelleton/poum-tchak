// Chercher une fonction : on écrit avec ses mots, l'appli emmène au bon endroit.
const { test, expect, rubrique } = require('./outils/base');

test.beforeEach(async ({ page }) => {
  // plis fermés, comme au premier lancement
  await page.evaluate(() => { localStorage.removeItem('poumtchak.plis'); localStorage.removeItem('poumtchak.jeux.plus'); });
  await page.reload();
  await page.locator('#grid .cell').first().waitFor({ state: 'attached' });
});

test('« importer » mène au bouton Importer des chants, plis ouverts', async ({ page }) => {
  await page.locator('#g-cherche').click();
  await expect(page.locator('#fsBox')).toBeVisible();
  await expect(page.locator('#fsQ')).toBeFocused();
  await page.locator('#fsQ').fill('importer');
  const first = page.locator('#fsRes button').first();
  await expect(first).toContainText('Importer des chants');
  await expect(first).toContainText('Jeux');
  await first.click();
  await expect(page.locator('#fsBox')).toBeHidden();
  await expect(page.locator('#p-jeux')).toBeVisible();
  await expect(page.locator('#gmImp')).toBeVisible();
  await expect(page.locator('#gmImp')).toHaveClass(/fs-hit/);
});

test('synonymes, accents et petites fautes', async ({ page }) => {
  const s = (q) => page.evaluate((q) => window.__fs.search(q).map((x) => x.t), q);
  expect((await s('playlist'))[0]).toBe('Créer une playlist');
  expect(await s('latence')).toContain('Régler le retard du son');
  expect(await s('MIDI')).toContain('Ma batterie électronique');
  expect(await s('tempo')).toContain('Vitesse du jeu');
  expect(await s('sauvgarder')).toContain('Sauvegarder ma progression');
  expect(await s('xyzzy')).toEqual([]);
});

test('questions en phrase, familles de mots, Réglages', async ({ page }) => {
  const s = (q) => page.evaluate((q) => window.__fs.search(q).map((x) => x.t), q);
  expect((await s('casque bluetooth'))).toContain('Régler le retard du son');
  expect((await s('comment je règle le retard du son'))[0]).toBe('Régler le retard du son');
  expect(await s('caler')).toContain('Régler le retard du son');
  expect(await s('pédale')).toContain('Ma batterie électronique');
  expect(await s('relais')).toContain('Partager ma batterie (casque VR)');
  expect(await s('partition')).toContain('Mes chants');
  expect((await s('charley'))).not.toContain('Importer des chants');
  // le bouton est aussi dans Réglages
  await rubrique(page, 'Réglages');
  await page.locator('#rgCal').click();
  await expect(page.locator('#calib')).toBeVisible();
});

test('accueil : la barre « Je cherche » ; Échap ferme', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await page.locator('#acAll').evaluate((d) => { d.open = true; });
  await page.locator('#acFind').click();
  await page.locator('#fsEx button', { hasText: 'Créer une playlist' }).click();
  await expect(page.locator('#fsRes button').first()).toContainText('Créer une playlist');
  await page.keyboard.press('Escape');
  await expect(page.locator('#fsBox')).toBeHidden();
});

test('Jeux : « Mes playlists » ouvre directement les playlists', async ({ page }) => {
  await rubrique(page, 'Jeux');
  await expect(page.locator('#gmQImp')).toBeVisible();
  await page.locator('#gmQPl').click();
  await expect(page.locator('#gmPlNew')).toBeVisible();
});
