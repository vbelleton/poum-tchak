// La séance du jour : un fil rouge qui passe par tous les écrans, de l'accueil au bilan.
const { test, expect, rubrique } = require('./outils/base');

const passer = (page) => page.locator('#ssIntroSkip').click();
const etape = (page, n, total) => expect(page.locator('#mnRes .ss-k')).toHaveText(`Étape ${n} sur ${total}`);

test('la séance de 10 minutes passe par tous les écrans, puis le bilan donne un bonus', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await page.locator('#ssCardDur button[data-d="10"]').click();
  await expect(page.locator('#ssCardDots span')).toHaveCount(7); // la 1re fois : ton instrument en plus
  await page.locator('#ssCardGo').click();
  await etape(page, 1, 7);
  await expect(page.locator('#ssBar')).toBeVisible();
  await expect(page.locator('.navbar .phead')).toBeHidden(); // la séance remplace les onglets
  // étape 1 : Réglages, validée à la main
  await page.locator('#ssIntroGo').click();
  await expect(page.locator('#p-reglages')).toBeVisible();
  await expect(page.locator('#ssNx')).toHaveText("C'est bon ✓");
  await page.locator('#ssNx').click();
  // puis chaque étape ouvre son écran
  const ecrans = ['mains', 'parcours', 'mots', 'rythme', 'pratique', 'jeux'];
  for (let i = 0; i < ecrans.length; i++) {
    await etape(page, i + 2, 7);
    await expect(page.locator('#p-' + ecrans[i])).toBeVisible();
    await passer(page);
  }
  await expect(page.locator('#mnRes')).toContainText('Séance terminée');
  await expect(page.locator('#mnRes')).toContainText('+20');
  await page.locator('#ssBye').click();
  await expect(page.locator('#p-accueil')).toBeVisible();
  await expect(page.locator('#ssBar')).toBeHidden();
  await expect(page.locator('#ssCardT')).toHaveText('Séance du jour terminée ✓');
  await expect(page.locator('#p-accueil [data-ser]')).toContainText('⭐ 20');
});

test('créer : le rythme du jour est déjà là, l\'écouter valide l\'étape, et la suite le fait rejouer', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await page.locator('#ssCardDur button[data-d="10"]').click();
  await page.locator('#ssCardGo').click();
  for (let i = 0; i < 4; i++) await passer(page); // instrument, échauffement, leçon, comprendre
  await etape(page, 5, 7);
  await page.locator('#ssIntroGo').click();
  await expect(page.locator('#grid .cell[aria-pressed="true"]').first()).toBeAttached(); // le rythme du jour est chargé
  await expect(page.locator('#ssNx')).toHaveText('Passer');
  await page.locator('#play').click();
  await expect(page.locator('#ssNx')).toHaveText('Continuer ›');
  await expect(page.locator('#ssDots span.ok')).toHaveCount(1);
  await page.locator('#play').click();
  await page.locator('#ssNx').click();
  await etape(page, 6, 7);
  await expect(page.locator('#mnRes h3')).toContainText('Rejouer ton rythme');
});

test('la leçon du jour se joue, et son « Continuer » mène à l\'étape suivante de la séance', async ({ page }) => {
  test.setTimeout(90_000);
  await rubrique(page, 'Accueil');
  await page.locator('#ssCardGo').click(); // 5 minutes : instrument, échauffement, leçon, découverte, jeu
  await passer(page); await passer(page);
  await expect(page.locator('#mnRes h3')).toContainText('La leçon du jour');
  await expect(page.locator('#ssIntroTxt')).toContainText('Main droite seule');
  await page.locator('#ssIntroGo').click();
  await expect(page.locator('#pcLes')).toBeVisible();
  await page.evaluate(async () => {
    const pad = document.querySelector('#mnPadR');
    const fin = performance.now() + 40000;
    while (performance.now() < fin && !document.querySelector('#pcBar.ok')) {
      const x = window.__mnExp('r');
      if (x != null) {
        await new Promise((r) => setTimeout(r, x * 1000));
        pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 40));
      } else await new Promise((r) => setTimeout(r, 10));
    }
  });
  await expect(page.locator('#mnRes')).toContainText('Leçon réussie');
  await page.locator('#mnRes').getByRole('button', { name: 'Continuer' }).click();
  await etape(page, 4, 5);
  expect((await page.evaluate(() => window.__ss.state())).done).toEqual(['skip', 'skip', true, false, false]);
});

test('un écran de fin ouvert propose « Continuer ma séance », et le jeu reprend le rythme du jour', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await page.locator('#ssCardGo').click();
  for (let i = 0; i < 4; i++) await passer(page);
  await etape(page, 5, 5);
  await page.locator('#ssIntroGo').click();
  await expect(page.locator('#p-jeux')).toBeVisible();
  expect(await page.evaluate(() => window.__ss.rh())).toBe('rock');
  await page.locator('#gmHow').click();
  await page.evaluate(() => window.__ss.done('jeux'));
  await page.locator('#ssCont').click();
  await expect(page.locator('#mnRes')).toContainText('Séance terminée');
});

test('la croix met la séance de côté : l\'accueil propose de la reprendre au même endroit', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await page.locator('#ssCardGo').click();
  await passer(page);
  await page.locator('#ssIntroGo').click(); // échauffement
  await page.locator('#play').click(); // on l'arrête
  await page.locator('#ssX').click();
  await expect(page.locator('#p-accueil')).toBeVisible();
  await expect(page.locator('.navbar .phead')).toBeVisible();
  await expect(page.locator('#ssCardT')).toHaveText('Continuer ma séance');
  await expect(page.locator('#ssCardS')).toContainText('Étape 2 sur 5');
  await page.locator('#ssCardGo').click();
  await etape(page, 2, 5);
});

test('tout partage la même enveloppe : un jeu a sa croix, sa barre et ses 3 cœurs, et son bilan finit par un gros bouton', async ({ page }) => {
  test.setTimeout(60_000);
  await rubrique(page, 'Jeux');
  await page.locator('#gmGo').click();
  await expect(page.locator('#gmQuit')).toHaveAccessibleName('Quitter la partie');
  await expect(page.locator('#gmHearts span:not(.off)')).toHaveCount(3);
  await expect(page.locator('#gm .gm-top .gm-prog')).toBeVisible();
  await page.locator('#gmQuit').click();
  await rubrique(page, 'Jeux');
  // un bilan de partie libre : Tchaki, un gros bouton, le détail replié
  await page.evaluate(() => { document.querySelector('#gmGo').click(); });
  await expect(page.locator('#mnRes:not([hidden]) .pc-end-like')).toBeVisible({ timeout: 40000 });
  await expect(page.locator('#mnRes .pc-tchaki')).toBeVisible();
  await expect(page.locator('#mnRes .pc-end-more')).not.toHaveAttribute('open', '');
  await expect(page.locator('#mnRes .pc-end-btns .btn').first()).toBeVisible();
});
