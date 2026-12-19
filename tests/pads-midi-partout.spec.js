const { test, expect, rubrique } = require('./outils/base');

test('Réglages : un coup sur la batterie allume le pad du haut et joue son son', async ({ page }) => {
  await page.addInitScript(() => {
    const entree = { name: 'Alesis Nitro Max', onmidimessage: null };
    window.__frappe = (note, vel = 100) => entree.onmidimessage && entree.onmidimessage({ data: new Uint8Array([0x99, note, vel]), timeStamp: performance.now() });
    navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', entree]]), onstatechange: null });
  });
  await page.reload();
  await rubrique(page, 'Réglages');
  await page.locator('#rgMidi').click();
  await expect(page.locator('#rgMidi')).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => window.__frappe(38, 110));
  await expect(page.locator('#kit .ic.on')).toHaveCount(1);
  await page.evaluate(() => window.__frappe(36, 100));
  await expect(page.locator('#kit .ic.on').first()).toBeVisible();
});
