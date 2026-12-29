// Parcours d'entraînement : durées, échauffement d'abord, puis l'exercice conseillé par le prof.
const { test, expect, rubrique } = require('./outils/base');

test('séance : les quatre durées annoncent leur parcours, toujours échauffement puis prof puis jeu', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await expect(page.locator('#ssCardDur button')).toHaveText(['5 min', '10 min', '15 min', '20 min']);
  const plans = await page.evaluate(() => [5, 10, 15, 20].map((d) => window.__ss.plan(d)));
  expect(plans).toEqual([
    ['setup', 'mains', 'prof', 'jeux'],
    ['setup', 'mains', 'prof', 'parcours', 'jeux'],
    ['setup', 'mains', 'prof', 'parcours', 'pratique', 'jeux'],
    ['setup', 'mains', 'prof', 'parcours', 'mots', 'rythme', 'pratique', 'ecoute', 'jeux'],
  ]);
  for (const plan of plans) {
    expect(plan[0]).toBe('setup');
    expect(plan[1]).toBe('mains');
    expect(plan[2]).toBe('prof');
    expect(plan[plan.length - 1]).toBe('jeux');
  }
  await page.locator('#ssCardDur button[data-d="15"]').click();
  await expect(page.locator('#ssCardDots span')).toHaveCount(6); // ton instrument + les 5 étapes
});

test('séance de 5 minutes : l\'exercice du prof choisi est prêt à être lancé', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await page.evaluate(() => {
    const ids = ['poum', 'tchak', 'tim', 'doum', 'toum', 'tss', 'tchaa', 'psch', 'ding', 'pchi'];
    const bar = {};
    ids.forEach((id) => { bar[id] = new Array(16).fill(0); });
    bar.poum[0] = 1; bar.poum[8] = 1; bar.tchak[4] = 1; bar.tchak[12] = 1;
    localStorage.setItem('poumtchak.exos', JSON.stringify([{ name: 'Alexis 1', meter: '44', swing: false, bars: [bar] }]));
    localStorage.removeItem('poumtchak.seance');
  });
  await page.reload();
  await rubrique(page, 'Accueil');
  await page.locator('#ssCardDur button[data-d="5"]').click();
  await page.locator('#ssCardGo').click();
  await page.locator('#ssIntroSkip').click(); // ton instrument (première séance)
  await expect(page.locator('#mnRes h3')).toContainText('Échauffement');
  await page.locator('#ssIntroSkip').click();
  await expect(page.locator('#mnRes .ss-k')).toHaveText('Étape 3 sur 4');
  await expect(page.locator('#mnRes h3')).toContainText('Exercice du prof');
  await expect(page.locator('#ssIntroTxt')).toContainText('Alexis 1');
  expect(await page.evaluate(() => window.__ss.state().keys[2])).toBe('prof');
  await page.locator('#ssIntroGo').click();
  await expect(page.locator('#p-jeux')).toBeVisible();
  expect(await page.evaluate(() => window.__ss.game())).toEqual({ rh: 'exo:Alexis 1', game: 'couloirs' });
});

test('séance de 5 minutes sans exercice gardé : le rythme du jour prend la place du prof', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await page.locator('#ssCardDur button[data-d="5"]').click();
  await page.locator('#ssCardGo').click();
  await page.locator('#ssIntroSkip').click();
  await page.locator('#ssIntroSkip').click();
  await expect(page.locator('#mnRes .ss-k')).toHaveText('Étape 3 sur 4');
  await expect(page.locator('#mnRes h3')).toContainText('Le rythme du jour');
  await expect(page.locator('#ssIntroTxt')).toContainText('rythme du jour');
});
