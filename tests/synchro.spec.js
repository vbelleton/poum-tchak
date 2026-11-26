const { test, expect } = require('./outils/base');

test.describe('Synchro et hors ligne des jeux', () => {
  test('les chants libres sont gardés puis lus sans réseau', async ({ page, context }) => {
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 15000 }).toBe(true);
    await expect.poll(() => page.evaluate(async () => {
      const k = await caches.keys();
      if (!k.includes('poum-tchak-chants')) return 0;
      return (await (await caches.open('poum-tchak-chants')).keys()).length;
    }), { timeout: 30000 }).toBeGreaterThanOrEqual(11);
    await context.setOffline(true);
    const r = await page.evaluate(async () => { const x = await fetch('chants/libre-1049738.poumtchak'); return [x.ok, (await x.arrayBuffer()).byteLength]; });
    expect(r[0]).toBe(true);
    expect(r[1]).toBeGreaterThan(100000);
    await context.setOffline(false);
  });

  test('le calage du son se règle depuis les Jeux', async ({ page }) => {
    await page.locator('.grp', { hasText: 'Jouer' }).click();
    await page.getByRole('tab', { name: 'Jeux', exact: true }).click();
    await expect(page.locator('#gmOffVal')).toHaveText('0 ms');
    await page.locator('#gmOffDown').click();
    await page.locator('#gmOffDown').click();
    await expect(page.locator('#gmOffVal')).toHaveText('-20 ms');
    await page.locator('#gmOffUp').click();
    await expect(page.locator('#gmOffVal')).toHaveText('-10 ms');
    await page.locator('#gmOffCal').click();
    await expect(page.locator('#calib')).toBeVisible();
  });

  test('changer de sortie audio oublie les anciens calages', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('poumtchak.calib', '{"screen":0}'));
    await page.evaluate(() => navigator.mediaDevices.dispatchEvent(new Event('devicechange')));
    expect(await page.evaluate(() => localStorage.getItem('poumtchak.calib'))).toBeNull();
  });
});
