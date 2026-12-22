// VR : les notes peuvent partir toutes d'un même point, en haut au loin, puis s'écarter vers leur pad
// (Effets › Départ des notes). Les couloirs vont alors du pad à ce point, en pointe.
const { test, expect, rubrique } = require('./outils/base');

test('aperçu VR : départ des notes d\'un seul point', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await page.evaluate(() => localStorage.setItem('poumtchak.vr.decor', 'nuit'));
  await rubrique(page, 'Jeux');
  await page.locator('#gmGames [data-v="couloirs"]').click();
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => (window.__gm.vr() ? window.__gm.vr().debug() : {}));
  await expect.poll(async () => (await vr()).placed).toBe(true);
  // « D'un seul point » est le départ par défaut ; « Chacune son couloir » reste au menu
  expect((await vr()).depart).toBe('point');
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('affmenu'); v.menuPress('depart:couloirs'); });
  const d0 = await vr();
  expect(d0.depart).toBe('couloirs');
  expect(new Set(d0.laneLen)).toEqual(new Set([4.6]));
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('depart:point'); });
  const d1 = await vr();
  expect(d1.depart).toBe('point');
  expect(d1.laneLen.every((l) => l > 2 && l < 6)).toBe(true);
  expect(new Set(d1.laneLen).size).toBeGreaterThan(2); // chaque pad a sa distance jusqu'au point
  expect(await page.evaluate(() => localStorage.getItem('poumtchak.vr.depart'))).toBe('point');
  // une partie se lance et les notes arrivent bien sur les pads
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('back'); v.menuPress('play'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  await expect.poll(async () => (await vr()).notes, { timeout: 10_000 }).toBeGreaterThan(0);
});

// Couché, ou pads placés à hauteur des yeux : les notes ne doivent jamais arriver dans l'axe du regard,
// cachées derrière leur pad.
test('aperçu VR : couché, les notes arrivent à côté du regard, pas derrière les pads', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await page.evaluate(() => localStorage.setItem('poumtchak.vr.decor', 'nuit'));
  await rubrique(page, 'Jeux');
  await page.locator('#gmGames [data-v="couloirs"]').click();
  await page.locator('#gmVR').click();
  await expect.poll(() => page.evaluate(() => !!(window.__gm.vr() && window.__gm.vr().debug().placed))).toBe(true);
  const angles = (pos, at, up) => page.evaluate(([pos, at, up]) => {
    const v = window.__gm.vr(), h = v.debug().padH;
    const f = (a) => [a[0], a[1] + h, a[2]];
    v.simEye(f(pos), f(at), up);
    return v.laneView();
  }, [pos, at, up]);
  for (const mode of ['point', 'couloirs']) {
    await page.evaluate((m) => { const v = window.__gm.vr(); v.menuPress('affmenu'); v.menuPress('depart:' + m); v.menuPress('back'); }, mode);
    // debout, comme avant
    expect(Math.min(...(await angles([0, 0.62, 0.1], [0, 0, -0.45], [0, 1, 0])))).toBeGreaterThan(35);
    // pads à hauteur des yeux : avant, les couloirs « droit devant » passaient derrière les pads (≈ 15°)
    expect(Math.min(...(await angles([0, 0, 0.5], [0, 0, -0.45], [0, 1, 0])))).toBeGreaterThan(35);
    // allongé sur le dos, pads au-dessus de la poitrine, haut de la tête vers l'avant
    expect(Math.min(...(await angles([0, -0.55, 0.0], [0, 0, -0.35], [0, 0, -1])))).toBeGreaterThan(35);
  }
});
