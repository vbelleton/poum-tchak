const { test, expect, rubrique } = require('./outils/base');

/* Exercice du prof gardé depuis la page Mots : 2 mesures, grosse caisse, caisse claire, charleston */
const z = () => Array(16).fill(0);
const mesure = (k, s, h) => {
  const g = { poum: z(), tchak: z(), tim: z(), doum: z(), toum: z(), tss: z(), tchaa: z(), psch: z() };
  k.forEach((i) => { g.poum[i] = 2; }); s.forEach((i) => { g.tchak[i] = 2; }); h.forEach((i) => { g.tss[i] = 2; });
  return g;
};
const EXO = { name: 'Alexis 1', meter: '44', swing: false,
  bars: [mesure([0, 8], [4, 12], [0, 2, 4, 6, 8, 10, 12, 14]), mesure([0, 6, 8], [4, 12], [0, 4, 8, 12])] };

test.beforeEach(async ({ page }) => {
  await page.evaluate((e) => {
    localStorage.setItem('poumtchak.exos', JSON.stringify([e]));
    localStorage.setItem('poumtchak.jeux', JSON.stringify({ game: 'couloirs', tol: 'sansechec' }));
  }, EXO);
  await page.reload();
});

const vue = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.jeux') || '{}').exoView);

test('Exercice du prof sur l\'ordi : partition par défaut, bouton et touche V changent la vue, choix gardé', async ({ page }) => {
  await rubrique(page, 'Mots');
  await page.locator('#exoList button', { hasText: 'Jouer sur l\'ordi' }).first().click();
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  const bouton = page.locator('#gmView');
  await expect(bouton).toBeVisible();
  await expect(bouton).toHaveText(/Partition/);
  /* le jeu reste Couloirs : mêmes notes, même jugement, même bilan */
  expect(await page.evaluate(() => window.__gm.notes().length)).toBeGreaterThan(20);
  await bouton.click();
  await expect(bouton).toHaveText(/Batterie/);
  expect(await vue(page)).toBe('batterie');
  await page.keyboard.press('v');
  await expect(bouton).toHaveText(/Mains/);
  await page.keyboard.press('v');
  await expect(bouton).toHaveText(/Couloirs/);
  await page.keyboard.press('v');
  await expect(bouton).toHaveText(/Partition/);
  await bouton.click();
  expect(await vue(page)).toBe('batterie');
  await page.reload();
  await rubrique(page, 'Jeux');
  await expect(page.locator('#gmExoView [data-v="batterie"]')).toHaveAttribute('aria-pressed', 'true');
});

test('Les chants et les grooves gardent les couloirs, sans bouton Vue', async ({ page }) => {
  await rubrique(page, 'Jeux');
  await expect(page.locator('#gmExoRow')).toBeHidden();
  await page.locator('#gmGo').click();
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  await expect(page.locator('#gmView')).toBeHidden();
});

test('Mains : deux lignes par défaut, la batterie en option', async ({ page }) => {
  await rubrique(page, 'Mains');
  await expect(page.locator('#mnOrbit')).toBeVisible();
  await page.locator('#mnMore').evaluate((d) => { d.open = true; });
  await expect(page.locator('#mnView [data-v="lignes"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#mnView [data-v="batterie"]').click();
  await expect(page.locator('#mnOrbit')).toBeVisible();
  await expect(page.locator('#mnLaneL')).toBeHidden();
  await page.reload();
  await rubrique(page, 'Mains');
  await page.locator('#mnMore').evaluate((d) => { d.open = true; });
  await expect(page.locator('#mnView [data-v="batterie"]')).toHaveAttribute('aria-pressed', 'true');
});
