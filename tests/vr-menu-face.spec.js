// Le menu du casque revient en face à chaque fois qu'il réapparaît (après un chant, une pause, « Menu »),
// même si on l'avait déplacé ; d'un écran de réglage à l'autre, il reste là où on l'a posé.
const { test, expect, rubrique } = require('./outils/base');

test('aperçu VR : le menu revient en face quand il réapparaît', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmGames [data-v="couloirs"]').click();
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => (window.__gm.vr() ? window.__gm.vr().debug() : {}));
  await expect.poll(async () => (await vr()).placed).toBe(true);
  await expect.poll(async () => (await vr()).menu).toBe(true);
  const p0 = (await vr()).menuPos;
  const ecart = async () => { const p = (await vr()).menuPos; return Math.hypot(p[0] - p0[0], p[2] - p0[2]); };

  // déplacé, puis sous-écran de réglage : il reste où on l'a mis
  await page.evaluate(() => window.__gm.vr().simMenuMove(1.2, 0, 0));
  await page.evaluate(() => window.__gm.vr().menuPress('kitmenu'));
  await page.waitForTimeout(300);
  expect(await ecart()).toBeGreaterThan(1);
  await page.evaluate(() => window.__gm.vr().menuPress('back'));

  // masqué puis rouvert : il revient en face
  await page.evaluate(() => window.__gm.vr().menuPress('mini'));
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__gm.vr().menuPress('open'));
  await expect.poll(ecart).toBeLessThan(0.05);

  // déplacé, puis un chant joué et arrêté : à la fin, il revient en face
  await page.evaluate(() => window.__gm.vr().simMenuMove(1.2, 0, 0));
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  await page.keyboard.press('p');
  await expect.poll(async () => (await vr()).menu).toBe(true);
  await page.evaluate(() => window.__gm.vr().menuPress('menu'));
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(false);
  await expect.poll(ecart).toBeLessThan(0.05);
});
