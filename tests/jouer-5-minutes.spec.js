// « Jouer 5 minutes » : un appui sur l'accueil, la séance déjà choisie, chaque bilan propose la suite.
const { test, expect, rubrique } = require('./outils/base');
const IDS = ['poum', 'tchak', 'tim', 'doum', 'toum', 'tss', 'tchaa', 'psch', 'ding', 'pchi'];

async function avecExo(page) {
  await page.evaluate((IDS) => {
    const bar = {}; IDS.forEach((id) => { bar[id] = new Array(16).fill(0); }); bar.poum[0] = bar.poum[8] = 1; bar.tchak[4] = bar.tchak[12] = 1; bar.tss = bar.tss.map((_, i) => (i % 2 ? 0 : 1));
    localStorage.setItem('poumtchak.exos', JSON.stringify([{ name: 'Croches Alexis', meter: '44', swing: false, bars: [bar] }]));
    localStorage.setItem('poumtchak.bienvenue', '1');
  }, IDS);
  await page.reload();
  await rubrique(page, 'Accueil');
}
const finir = (page, p) => page.evaluate((p) => window.__j5.fin(p), p);

test('un appui : échauffement, exercice du prof, chant en boucle, défi, puis un bilan précis', async ({ page }) => {
  await avecExo(page);
  // le gros bouton dit ce qui t'attend, sans rien à choisir
  await expect(page.locator('#acPlayT')).toHaveText('Jouer 5 minutes');
  await expect(page.locator('#acPlayS')).toContainText('Croches Alexis');
  await expect(page.locator('#acPlayS')).toContainText('Défi');
  await expect(page.locator('#acSong')).toBeVisible(); // jouer un chant en un appui reste possible
  const gmPrev = await page.evaluate(() => window.__pc.gm().bpm);
  await page.locator('#acPlay').click();
  // 1. l'échauffement démarre tout de suite : pas de carte avant
  await expect(page.locator('#p-mains')).toBeVisible();
  await expect(page.locator('#ssIntroGo')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.body.classList.contains('mn-live'))).toBe(true);
  expect(await finir(page, 90)).toBe('mains');
  await expect(page.locator('#ssCont')).toContainText('Suite : Exercice « Croches Alexis »');
  await page.locator('#ssCont').click();
  // 2. l'exercice du prof se lance directement
  await expect.poll(() => page.evaluate(() => window.__gm.on && window.__gm.on())).toBeTruthy();
  // raté : on propose plus lentement, sans reproche
  expect(await finir(page, 30)).toBe('jeu');
  await expect(page.locator('#j5Again')).toBeVisible();
  await expect(page.locator('#mnRes')).toContainText('Pas grave');
  await page.locator('#j5Again').click();
  await expect.poll(() => page.evaluate(() => window.__gm.on && window.__gm.on())).toBeTruthy();
  expect(await finir(page, 88)).toBe('jeu');
  await expect(page.locator('#ssCont')).toContainText('en boucle');
  await page.locator('#ssCont').click();
  // 3. le chant : un passage en boucle, ralenti
  await expect.poll(() => page.evaluate(() => window.__j5.lap())).toBeTruthy();
  const lap = await page.evaluate(() => window.__j5.lap());
  expect(lap.top).toBeLessThan(1);
  expect(lap.max).toBe(4);
  expect(await finir(page, 75)).toBe('jeu');
  await expect(page.locator('#ssCont')).toContainText('Défi');
  await page.locator('#ssCont').click();
  // 4. le défi
  await expect.poll(() => page.evaluate(() => window.__gm.on && window.__gm.on())).toBeTruthy();
  expect(await finir(page, 85)).toBe('jeu');
  await expect(page.locator('#ssCont')).toHaveText('Voir mon bilan ›');
  await page.locator('#ssCont').click();
  // le bilan : régularité, progrès précis, prochain petit pas
  const b = page.locator('#mnRes');
  await expect(b).toContainText('Tes 5 minutes');
  await expect(b).toContainText(/Échauffement : \d+ % à \d+ BPM/);
  await expect(b).toContainText('Croches Alexis');
  await expect(b).toContainText('Défi réussi');
  await expect(b).toContainText('Cette semaine');
  await expect(page.locator('#j5Next')).toContainText('Demain');
  // les réglages de jeu d'avant sont rendus
  expect(await page.evaluate(() => window.__pc.gm().bpm)).toBe(gmPrev);
  await page.locator('#ssBye').click();
  await expect(page.locator('#acPlayT')).toHaveText('Encore 5 minutes');
});

test('sans exercice du prof : le rythme du jour prend sa place', async ({ page }) => {
  await page.evaluate(() => { localStorage.removeItem('poumtchak.exos'); localStorage.setItem('poumtchak.bienvenue', '1'); });
  await page.reload();
  await expect(page.locator('#acPlayS')).toContainText('Le rythme du jour');
});

test('chant en boucle : chaque tour réussi remonte le tempo, bilan au bout des tours', async ({ page }) => {
  await avecExo(page);
  await page.locator('#acPlay').click();
  await finir(page, 90); await page.locator('#ssCont').click();
  await expect.poll(() => page.evaluate(() => window.__gm.on && window.__gm.on())).toBeTruthy();
  await finir(page, 90); await page.locator('#ssCont').click();
  await expect.poll(() => page.evaluate(() => window.__j5.lap())).toBeTruthy();
  // on simule un tour parfait : toutes les notes de la boucle justes
  const r = await page.evaluate(() => window.__j5.perfectLap());
  expect(r.after).toBeGreaterThan(r.before);
});
