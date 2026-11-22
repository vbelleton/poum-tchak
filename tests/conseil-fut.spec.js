const { test, expect } = require('./outils/base');

test('conseil par fût : la caisse claire en avance est signalée', async ({ page }) => {
  const tip = await page.evaluate(() => {
    const sc = { byLane: { 1: [-40, -35, -50, -42, -38, -45, -41, -39], 0: [2, 1, -3, 0, 4, 2, 1, 0] } };
    return window.__gm.laneTip('couloirs', sc);
  });
  expect(tip).toContain('caisse claire');
  expect(tip).toContain('en avance');
  expect(tip).not.toContain('grosse caisse');
});

test('pas de conseil quand le décalage est faible', async ({ page }) => {
  const tip = await page.evaluate(() => {
    return window.__gm.laneTip('couloirs', { byLane: { 1: [5, -4, 3, 2, -6, 1, 0, 4] } });
  });
  expect(tip).toBe('');
});
