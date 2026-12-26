// Parcours façon Duolingo : 10 chapitres, chemin verrouillé, boss, coffres, étoiles, compétences, raccourcis.
const { test, expect, rubrique } = require('./outils/base');

test.describe('Parcours en chemin', () => {
  test('au départ, seule la première leçon est ouverte, et la série est à zéro', async ({ page }) => {
    await rubrique(page, 'Parcours');
    await expect(page.locator('.pc-chb')).toHaveCount(10);
    await expect(page.locator('.pc-st.lock')).toHaveCount(57); // 47 leçons + 10 coffres
    await expect(page.locator('.pc-st').first()).not.toHaveClass(/lock/);
    await expect(page.locator('#p-parcours [data-ser]')).toContainText('🔥 0');
    await expect(page.locator('#pcNext .pc-tchaki svg')).toBeVisible(); // la mascotte donne le conseil
    // une leçon verrouillée se choisit quand même
    await page.locator('.pc-st').nth(7).click();
    await expect(page.locator('#pcNext .lockmsg')).toBeVisible();
  });

  test('une leçon réussie donne des points, la série, l\'objectif du jour et des étoiles', async ({ page }) => {
    await rubrique(page, 'Parcours');
    await page.evaluate(() => window.__pc.ok('d1', 50));
    await expect(page.locator('#p-parcours [data-ser]')).toContainText('🔥 1');
    await expect(page.locator('#p-parcours [data-ser]')).toContainText('⭐ 10');
    await expect(page.locator('#p-parcours [data-ser]')).toContainText('🎯 1/2');
    await expect(page.locator('.pc-st.lock')).toHaveCount(56);
    await expect(page.locator('.pc-st.done').first()).toHaveAttribute('aria-label', /1 étoile sur 3/);
    // rejouée à 90 % : 3 étoiles, on garde la meilleure
    await page.evaluate(() => window.__pc.ok('d1', 50, 3));
    await expect(page.locator('.pc-st.done').first()).toHaveAttribute('aria-label', /3 étoiles sur 3/);
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.serie')));
    expect(s).toMatchObject({ streak: 1, xp: 20, n: 2 });
  });

  test('une étape de jeu lance Couloirs avec le bon rythme, validée dès 1 étoile (50 %)', async ({ page }) => {
    await rubrique(page, 'Parcours');
    await page.locator('.pc-st').nth(3).click();
    await expect(page.locator('#pcNext h3')).toHaveText('Jeu : le rock (peu de notes)');
    const avant = await page.evaluate(() => window.__pc.gm());
    await page.locator('#pcGo').click();
    await expect.poll(() => page.evaluate(() => window.__pc.gm())).toMatchObject({ game: 'couloirs', rh: 'rock', lvl: 'facile', bpm: 60, on: true });
    await page.evaluate(() => window.__pc.game(0, 45));
    await expect(page.locator('#pcBar')).toHaveClass(/ko/);
    await expect(page.locator('#pcBar')).toContainText('Il faut 1 étoile (50 %)');
    await page.evaluate(() => window.__pc.game(1, 55));
    await expect(page.locator('#pcBar')).toHaveClass(/ok/);
    await expect(page.locator('#pcBarBtns')).toContainText('Viser 3 étoiles');
    // les réglages des Jeux sont rendus
    expect(await page.evaluate(() => window.__pc.gm())).toMatchObject({ game: avant.game, rh: avant.rh, lvl: avant.lvl, bpm: avant.bpm });
  });

  test('une vraie partie terminée revient au parcours', async ({ page }) => {
    await rubrique(page, 'Parcours');
    await page.locator('.pc-st').nth(3).click();
    await page.locator('#pcGo').click();
    await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
    await page.evaluate(() => { Object.assign(window.__gm.sc(), { perfect: 30, good: 0, approx: 0, miss: 0, extra: 0 }); window.__gm.pls.fin(); });
    await expect(page.locator('#pcBar')).toHaveClass(/ok/);
    await expect(page.locator('.pc-win')).toBeVisible(); // la feuille de victoire du parcours, pas le bilan du jeu
    expect(await page.evaluate(() => window.__pc.xp())).toBe(10);
  });

  test('sauter un chapitre : le boss battu valide tout, puis le coffre s\'ouvre', async ({ page }) => {
    await rubrique(page, 'Parcours');
    await page.getByRole('button', { name: 'Sauter le chapitre 2 avec une épreuve' }).click();
    await expect(page.locator('#p-jeux')).toBeVisible();
    expect(await page.evaluate(() => [window.__pc.skip(), window.__pc.active()])).toEqual([1, 'c1b']);
    expect((await page.evaluate(() => window.__pc.gm())).bpm).toBe(90);
    await page.evaluate(() => window.__pc.ok(null, 90));
    await page.evaluate(() => { if (window.__gm.on()) document.querySelector('#gmQuit').click(); location.hash = '#parcours'; }); // la partie validée sans jouer tourne encore : on la quitte
    await expect(page.locator('#p-parcours')).toBeVisible();
    // chapitres 1 et 2 : 5 + 5 leçons
    await expect(page.locator('.pc-st.done')).toHaveCount(10);
    await expect(page.locator('#pcNext h3')).toContainText('Main droite seule : 2 coups');
    expect(await page.evaluate(() => window.__pc.xp())).toBe(30);
    await expect(page.locator('.pc-chest.ready')).toHaveCount(2);
    await page.getByRole('button', { name: 'Coffre du chapitre 1, à ouvrir' }).click();
    await expect(page.locator('.pc-sk li.ok')).toHaveCount(3);
    expect(await page.evaluate(() => window.__pc.xp())).toBe(55);
  });

  test('mes compétences, chapitre par chapitre', async ({ page }) => {
    await rubrique(page, 'Parcours');
    await page.evaluate(() => window.__pc.ok('d1', 50));
    await page.locator('#pcSkills').click();
    await expect(page.locator('.pc-sk')).toHaveCount(10);
    await expect(page.locator('.pc-sk li.mid')).toHaveCount(3);
    await expect(page.locator('.pc-sk li.ok')).toHaveCount(0);
  });

  test('l\'ancien parcours est repris sur le nouveau chemin', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('poumtchak.parcours', JSON.stringify({ done: { d1: 50, g1: 55 }, cur: 'd1' })));
    await page.reload();
    await rubrique(page, 'Parcours');
    await expect(page.locator('.pc-st.done')).toHaveCount(2);
    await expect(page.locator('#pcNext h3')).toHaveText('Gauche 1 coup, droite 1 coup');
  });

  test('test de niveau raté : l\'app estime le bon chapitre et propose son épreuve', async ({ page }) => {
    await rubrique(page, 'Accueil');
    await page.locator('#acLevel').click();
    await page.locator('.lv-list .btn').nth(3).click(); // jusqu'au chapitre 4
    expect(await page.evaluate(() => [window.__pc.active(), window.__pc.lv()])).toEqual(['c3b', 3]);
    await page.evaluate(() => window.__pc.game(0, 40)); // 40 % : on descend de deux chapitres
    await expect(page.locator('#pcBar')).toContainText('autour du chapitre 2');
    await page.locator('#pcSheetBtns').getByRole('button', { name: 'Épreuve du chapitre 2' }).click();
    expect(await page.evaluate(() => [window.__pc.active(), window.__pc.skip(), window.__pc.lv()])).toEqual(['c1b', 1, 1]);
    await page.evaluate(() => window.__pc.ok(null, 90));
    await page.evaluate(() => { if (window.__gm.on()) document.querySelector('#gmQuit').click(); location.hash = '#parcours'; }); // la partie validée sans jouer tourne encore : on la quitte
    await expect(page.locator('.pc-st.done')).toHaveCount(10);
    expect(await page.evaluate(() => window.__pc.lv())).toBe(null);
  });

  test('test de niveau très raté au premier chapitre : on part du début', async ({ page }) => {
    await rubrique(page, 'Accueil');
    await page.locator('#acLevel').click();
    await page.locator('.lv-list .btn').first().click();
    await page.evaluate(() => window.__pc.game(0, 10));
    await expect(page.locator('#pcBar')).toContainText('partir du début');
    await expect(page.locator('#pcBarBtns')).toContainText('Commencer : Main droite seule');
  });

  test('l\'accueil propose le test de niveau', async ({ page }) => {
    await rubrique(page, 'Accueil');
    await page.locator('#acLevel').click();
    await expect(page.locator('.lv-list .btn')).toHaveCount(10);
    await page.locator('.lv-list .btn').first().click();
    expect(await page.evaluate(() => window.__pc.skip())).toBe(0);
  });
});
