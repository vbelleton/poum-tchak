const { test, expect, rubrique } = require('./outils/base');

test.describe('Retard du son : curseur et essai', () => {
  test('les curseurs de Réglages changent le retard et suivent les Jeux', async ({ page }) => {
    await rubrique(page, 'Réglages');
    const sl = page.locator('#rtScreen');
    await sl.fill('120');
    await expect(page.locator('#rtScreenVal')).toHaveText('+120 ms');
    await page.locator('#rtMidi').fill('-35');
    await expect(page.locator('#rtMidiVal')).toHaveText('-35 ms');
    await rubrique(page, 'Jeux');
    await expect(page.locator('#gmOffVal')).toHaveText('+120 ms');
    await page.locator('#gmOffDown').click();
    await rubrique(page, 'Réglages');
    await expect(page.locator('#rtScreen')).toHaveValue('110');
  });

  test('l\'essai montre l\'écart des coups, recalculé quand on bouge le curseur', async ({ page }) => {
    await rubrique(page, 'Réglages');
    await page.locator('#rtGo').click();
    await expect(page.locator('#rtTry')).toBeVisible();
    const clicks = await page.evaluate(() => window.__rt().clicks);
    expect(clicks.length).toBe(24);
    await page.evaluate(c => { for (let i = 2; i < 8; i++) window.__rtAdd('screen', c[i] + 0.1); }, clicks);
    let r = await page.evaluate(() => window.__rt());
    expect(r.hits).toBe(6);
    expect(Math.round(r.devs[0])).toBe(100);
    await expect(page.locator('#rtRes')).toContainText('en retard de 100 ms');
    await expect(page.locator('#rtG b')).toHaveCount(6);
    await page.locator('#rtScreen').fill('100');
    r = await page.evaluate(() => window.__rt());
    expect(Math.abs(r.devs[0])).toBeLessThan(2);
    await expect(page.locator('#rtRes')).toContainText('bien réglé');
    await page.locator('#rtGo').click();
    expect((await page.evaluate(() => window.__rt())).on).toBe(false);
  });
});
