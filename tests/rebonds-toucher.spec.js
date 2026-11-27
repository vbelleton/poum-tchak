// Rebonds (Glisser) : toucher une tuile y pose la balle tout de suite, et le coup compte « Parfait ».
// Séance du jour : on peut rejouer une étape en la touchant, et passer l'échauffement pendant qu'il tourne.
const { test, expect, rubrique } = require('./outils/base');

test('Rebonds Glisser : toucher une tuile y met la balle tout de suite, et chaque tuile compte Parfait', async ({ page }) => {
  test.setTimeout(60_000);
  await rubrique(page, 'Jeux');
  await page.locator('#gmGames [data-v="rebonds"]').click();
  await page.locator('#gmLv').getByRole('button', { name: 'Peu' }).click();
  await page.locator('#gmCtl').getByRole('button', { name: 'Glisser' }).click();
  for (let i = 0; i < 25; i++) await page.locator('#gmUp').click();
  await page.locator('#gmGo').click();
  await expect(page.locator('#gm')).toBeVisible();
  const res = await page.evaluate(async () => {
    const cv = document.querySelector('#gmCv'), r = cv.getBoundingClientRect(), notes = window.__gm.notes();
    const at = (fx, type) => cv.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 5, clientX: r.left + r.width * fx, clientY: r.top + r.height * 0.7 }));
    /* un toucher sur la tuile de gauche, à l'endroit où on la voit : la balle y est aussitôt, pile au milieu */
    at(0.3, 'pointerdown');
    const tap = window.__gm.balle();
    at(0.3, 'pointerup');
    /* puis le doigt glisse de tuile en tuile, n'importe où de son côté de l'écran */
    for (const n of notes) {
      at(n.lane ? 0.55 + Math.random() * 0.4 : 0.05 + Math.random() * 0.4, 'pointermove');
      while (window.__gm.on() && window.__gm.now() < n.t + 0.03) await new Promise((f) => setTimeout(f, 3));
      if (!window.__gm.on()) break;
    }
    const sc = window.__gm.sc();
    return { tap, miss: sc.miss, good: sc.good, perfect: sc.perfect };
  });
  expect(res.tap).toEqual(expect.objectContaining({ sx: -0.5, vx: -0.5 }));
  expect(res.miss).toBe(0);
  expect(res.good).toBe(0);
  expect(res.perfect).toBeGreaterThan(10);
  await expect(page.locator('#mnRes')).toBeVisible({ timeout: 8000 });
});

test('séance : l\'échauffement dure 4 mesures, et pendant qu\'il tourne on peut le passer d\'un geste', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await page.locator('#ssCardGo').click();
  await page.locator('#ssIntroGo').click(); // ton instrument
  await page.locator('#ssNx').click();
  await expect(page.locator('#ssIntroTxt')).toContainText('4 mesures');
  await page.locator('#ssIntroGo').click();
  await expect(page.locator('body')).toHaveClass(/mn-live/);
  await expect(page.locator('#ssBar')).toBeVisible();
  await expect(page.locator('#ssNx')).toHaveText('Passer ›');
  await page.locator('#ssNx').click();
  await expect(page.locator('#mnRes .ss-k')).toHaveText('Étape 3 sur 5');
  expect((await page.evaluate(() => window.__ss.state())).done.slice(0, 2)).toEqual([true, 'skip']);
});

test('séance : toucher une autre étape la fait jouer, et une étape faite peut se rejouer sans perdre son ✓', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await page.locator('#ssCardDur button[data-d="10"]').click();
  await page.locator('#ssCardGo').click();
  await page.locator('#ssIntroSkip').click(); // instrument : passé
  await expect(page.locator('#mnRes .ss-k')).toHaveText('Étape 2 sur 7');
  await page.locator('#ssIntroSkip').click();
  // on saute directement à « Créer » (étape 5) en touchant sa pastille sur la carte de l'étape
  await page.locator('#ssIntroDots [data-j="4"]').click();
  await expect(page.locator('#mnRes .ss-k')).toHaveText('Étape 5 sur 7');
  await page.locator('#ssIntroGo').click();
  await page.locator('#play').click();
  await expect(page.locator('#ssNx')).toHaveText('Continuer ›');
  await page.locator('#play').click();
  await expect(page.locator('#ssDots > .ok')).toHaveCount(1);
  // rejouer « Créer », puis repartir ailleurs sans le refaire : il reste fait
  await page.locator('#ssDots [data-j="4"]').click();
  await expect(page.locator('#mnRes .ss-k')).toHaveText('Étape 5 sur 7');
  expect((await page.evaluate(() => window.__ss.state())).done[4]).toBe(false);
  await page.locator('#ssIntroSkip').click();
  const st = await page.evaluate(() => window.__ss.state());
  expect(st.done[4]).toBe(true);
  expect(st.i).toBe(5); // la suite : l'étape après « Créer » (les étapes sautées viendront après)
  // depuis l'accueil, les pastilles de la carte mènent aussi à leur étape
  await page.locator('#ssIntroGo').click();
  await page.locator('#ssX').click();
  await page.locator('#ssCardDots [data-j="6"]').click();
  await expect(page.locator('#mnRes .ss-k')).toHaveText('Étape 7 sur 7');
  await expect(page.locator('#p-jeux')).toBeVisible();
});

test('séance : refaire une séance moins complète garde la meilleure du jour', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await page.locator('#ssCardGo').click();
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => window.__ss.done(window.__ss.cur()));
    await page.locator('#ssCont').click();
  }
  await expect(page.locator('#mnRes')).toContainText('Séance terminée');
  await page.locator('#ssBye').click();
  await expect(page.locator('#ssCardS')).toContainText('Meilleure séance du jour : 5/5');
  // une deuxième séance, toute passée
  await page.locator('#ssCardGo').click();
  for (let i = 0; i < 4; i++) await page.locator('#ssIntroSkip').click();
  await expect(page.locator('#mnRes')).toContainText('reste gardée : 5/5');
  await page.locator('#ssBye').click();
  await expect(page.locator('#ssCardS')).toContainText('Meilleure séance du jour : 5/5');
  await expect(page.locator('#ssCardDots > .ok')).toHaveCount(5);
});
