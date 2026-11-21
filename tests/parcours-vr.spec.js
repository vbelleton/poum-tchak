// Parcours dans le casque : le bouton « Jouer en VR » n'apparaît qu'avec un casque, la leçon démarre toute
// seule dans la scène, le résultat compte dans le parcours, et les réglages VR sont rendus en sortant.
const { test, expect, rubrique } = require('./outils/base');

test('sans casque, pas de bouton VR dans le parcours', async ({ page }) => {
  await rubrique(page, 'Parcours');
  await expect(page.locator('#pcGo')).toBeVisible();
  await expect(page.locator('#pcVr')).toHaveCount(0);
});

test('aperçu VR : une leçon de jeu du parcours se joue dans le casque', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Parcours');
  await page.locator('.pc-st').nth(3).click(); // Jeu : le rock (peu de notes), 60 BPM
  await page.locator('#pcVr').click();
  await expect(page.locator('#vrPreview')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => window.__pc.gm())).toMatchObject({ game: 'vr', rh: 'rock', lvl: 'facile', bpm: 60 });
  expect(await page.evaluate(() => window.__gm.vrApi.title())).toBe('Parcours · Jeu : le rock (peu de notes)');
  // la partie finit bien : l'étape est réussie, et la suivante (le boss) est prête dans le casque
  await page.evaluate(() => { Object.assign(window.__gm.sc(), { perfect: 30, good: 0, approx: 0, miss: 0, extra: 0 }); window.__gm.pls.fin(); });
  expect(await page.evaluate(() => window.__pc.active())).toBe('c0b');
  expect(await page.evaluate(() => window.__pc.gm())).toMatchObject({ rh: 'disco', bpm: 70 });
  await expect(page.locator('#pcBar')).toHaveClass(/ok/);
});

test('aperçu VR : une leçon de mains du parcours, puis les réglages VR sont rendus', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await page.evaluate(() => localStorage.setItem('poumtchak.vr.mains', JSON.stringify({ l: 2, r: 3, chain: false })));
  await page.reload();
  await rubrique(page, 'Parcours');
  await page.locator('#pcVr').click(); // étape 1 : main droite seule, 1 coup
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => window.__gm.vrApi.mainsNow())).toMatchObject({ l: -1, r: 1 });
  const lanes = await page.evaluate(() => [...new Set(window.__gm.notes().map((x) => x.lane))]);
  expect(lanes).toEqual([4]);
  await page.evaluate(() => { window.__gm.pls.fin(); window.__gm.vrApi.setVR(false); });
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('poumtchak.vr.mains')))).toMatchObject({ l: 2, r: 3 });
});
