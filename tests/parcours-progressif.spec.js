// Parcours : difficulté croissante par les notes (pads, densité, vitesse), timing toujours indulgent.
const { test, expect, rubrique } = require('./outils/base');

test.describe('Parcours progressif et indulgent', () => {
  test('les parties de jeu montent en pads et en vitesse, sans jamais redescendre au niveau « peu de notes »', async ({ page }) => {
    await rubrique(page, 'Parcours');
    const jeux = (await page.evaluate(() => window.__pc.steps())).filter((s) => s.type === 'jeu');
    const rang = { facile: 1, moyen: 2, difficile: 3 };
    // une seule partie à un seul pad (l'échauffement) ; dès le chapitre 2 on joue au moins 2 pads
    expect(jeux.filter((s) => s.lvl === 'facile').map((s) => s.id)).toEqual(['c0j']);
    // le niveau de notes ne baisse jamais d'un chapitre à l'autre (au plus le niveau du chapitre précédent)
    let max = 0;
    for (const s of jeux) { expect(rang[s.lvl]).toBeGreaterThanOrEqual(Math.min(max, 2)); max = Math.max(max, rang[s.lvl]); }
    // le chapitre 3 et la suite demandent « beaucoup de notes » (tous les pads)
    expect(jeux.filter((s) => s.ch >= 3).every((s) => s.lvl === 'difficile' || s.id === 'c5j')).toBe(true);
    // le dernier boss est plus rapide que le premier
    expect(jeux.at(-1).bpm).toBeGreaterThan(jeux.find((s) => s.id === 'c0b').bpm);
  });

  test('une étape de jeu passe en droit à l\'erreur « Indulgent » et rend le réglage ensuite', async ({ page }) => {
    await rubrique(page, 'Parcours');
    const avant = await page.evaluate(() => window.__pc.gm());
    expect(avant.tol).toBe('normal');
    await page.evaluate(() => window.__pc.ok('d1', 50));
    for (const id of ['g1', 'gd1']) await page.evaluate((x) => window.__pc.ok(x, 50), id);
    await page.locator('.pc-st').nth(3).click();
    await page.locator('#pcGo').click();
    await expect.poll(() => page.evaluate(() => window.__pc.gm())).toMatchObject({ tol: 'indulgent', on: true });
    await page.evaluate(() => window.__pc.game(0, 45));
    // un échec propose de recommencer sans échec, sans punition
    await expect(page.locator('#pcBarBtns')).toContainText('Recommencer sans échec');
    await page.locator('#pcBarBtns button', { hasText: 'Recommencer sans échec' }).dispatchEvent('click');
    await expect.poll(() => page.evaluate(() => window.__pc.gm())).toMatchObject({ tol: 'sansechec' });
    await page.evaluate(() => window.__pc.game(1, 60));
    expect((await page.evaluate(() => window.__pc.gm())).tol).toBe('normal'); // réglage des Jeux rendu
  });
});
