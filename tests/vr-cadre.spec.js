// Réglage VR avant une partie : fenêtres flottantes et point d'horizon, puis verrouillage pendant le jeu.
const { test, expect, rubrique } = require('./outils/base');

test('aperçu VR : fenêtres et horizon se règlent avant le jeu, puis restent verrouillés', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => (window.__gm.vr() ? window.__gm.vr().debug() : {}));
  await expect.poll(async () => (await vr()).placed).toBe(true);
  await expect.poll(async () => (await vr()).menu).toBe(true);
  const a = await vr();
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('affmenu'); v.menuPress('fenmenu'); });
  expect((await page.evaluate(() => window.__gm.vr().state())).mode).toBe('fen');
  expect(await page.evaluate(() => window.__gm.vr().menuIds())).toEqual(expect.arrayContaining(['fx+', 'fy+', 'hzup+', 'back']));
  // Les couloirs sont visibles pendant le réglage, pour voir où part le point de fuite.
  expect(a.lanes).toBe(0);
  expect((await vr()).lanes).toBeGreaterThan(0);

  // Fenêtres : +5 cm sur le côté, le panneau et ses panneaux annexes se déplacent, et c'est gardé.
  await page.evaluate(() => window.__gm.vr().menuPress('fx+'));
  let b = await vr();
  expect(b.frame[0]).toBeCloseTo(0.05, 2);
  expect(b.menuPos[0]).not.toBeCloseTo(a.menuPos[0], 2);
  expect(await page.evaluate(() => localStorage.getItem('poumtchak.vr.fenetres.cote'))).toBe('0.05');

  // Horizon : +20 cm vers le haut, les couloirs sont recalculés, et c'est gardé.
  const len0 = b.laneLen[1];
  await page.evaluate(() => window.__gm.vr().menuPress('hzup+'));
  b = await vr();
  expect(b.horizon[0]).toBeCloseTo(0.2, 2);
  expect(b.laneLen[1]).not.toBeCloseTo(len0, 2);
  expect(await page.evaluate(() => localStorage.getItem('poumtchak.vr.horizon.haut'))).toBe('0.2');

  // Point de fuite libre : plus loin et moins haut au-delà des anciennes limites, et à la main (poignée).
  for (let i = 0; i < 12; i++) await page.evaluate(() => window.__gm.vr().menuPress('hzfar+'));
  for (let i = 0; i < 14; i++) await page.evaluate(() => window.__gm.vr().menuPress('hzup-'));
  b = await vr();
  expect(b.horizon[2]).toBeCloseTo(3.6, 1);
  expect(b.horizon[0]).toBeCloseTo(-2.6, 1);
  expect(b.hzMark).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('poumtchak.vr.horizon.loin'))).toBe('3.6');
  const len1 = b.laneLen[1];
  expect(await page.evaluate(() => window.__gm.vr().simHzGrab(0.1, 0.1, -0.1))).toBe(true);
  b = await vr();
  expect(b.horizon).not.toEqual([-2.6, 0, 3.6]);
  expect(b.laneLen[1]).not.toBeCloseTo(len1, 2);

  // Remise d'origine, puis on refait un petit réglage avant de lancer une partie.
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('resetfen'); v.menuPress('resethor'); });
  b = await vr();
  expect(b.frame).toEqual([0, 0]);
  expect(b.horizon).toEqual([0, 0, 0]);
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('fx+'); v.menuPress('hzup+'); });
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('back'); v.menuPress('back'); v.menuPress('play'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  const before = await vr();
  expect(before.lanes).toBeGreaterThan(0);
  expect(before.uiLocked).toBe(true);

  // Pendant la partie : ni déplacement direct, ni réglage, même en pause.
  expect(await page.evaluate(() => window.__gm.vr().simMenuMove(1, 0, 0))).toBe(false);
  expect(await page.evaluate(() => window.__gm.vr().simFrameMove(0.1, 0))).toBe(false);
  expect(await page.evaluate(() => window.__gm.vr().simHorizonMove(0.2, 0))).toBe(false);
  let after = await vr();
  expect(after.menuPos).toEqual(before.menuPos);
  expect(after.frame).toEqual(before.frame);
  expect(after.horizon).toEqual(before.horizon);
  await page.keyboard.press('p');
  await expect.poll(async () => (await vr()).menu).toBe(true);
  await page.evaluate(() => window.__gm.vr().menuPress('fx+'));
  after = await vr();
  expect(after.frame).toEqual(before.frame);
  expect(after.horizon).toEqual(before.horizon);

  // Une fois arrêté, le réglage redevient disponible.
  await page.evaluate(() => window.__gm.vr().menuPress('menu'));
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(false);
  expect(await page.evaluate(() => window.__gm.vr().simFrameMove(0.05, 0))).toBe(true);
  expect((await vr()).frame[0]).toBeCloseTo(0.1, 2);
});
