const { test, expect, rubrique } = require('./outils/base');

test('Accueil : la carte batterie branche le MIDI puis allume les pads frappés', async ({ page }) => {
  await page.addInitScript(() => {
    const entree = { name: 'Alesis Nitro Max', onmidimessage: null };
    window.__frappe = (note, vel = 100) => entree.onmidimessage && entree.onmidimessage({ data: new Uint8Array([0x99, note, vel]), timeStamp: performance.now() });
    navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', entree]]), onstatechange: null });
  });
  await page.reload();
  await rubrique(page, 'Accueil');
  await expect(page.locator('#acMidiLive')).toBeHidden();
  await page.locator('#acMidiBtn').click();
  await expect(page.locator('#acMidiLive')).toBeVisible();
  await expect(page.locator('#acMidiHit')).toContainText('Alesis Nitro Max');
  await page.evaluate(() => window.__frappe(38, 120));
  await expect(page.locator('#acMidiPads [data-id="tchak"]')).toHaveClass(/hit/);
  await expect(page.locator('#acMidiHit')).toContainText('Caisse claire · force 120');
  await page.evaluate(() => window.__frappe(36, 30));
  await expect(page.locator('#acMidiHit')).toContainText('tout doux');
  // l'interrupteur des Réglages est le même
  await rubrique(page, 'Réglages');
  await expect(page.locator('#rgMidi')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#rgMidi').click();
  await rubrique(page, 'Accueil');
  await expect(page.locator('#acMidiLive')).toBeHidden();
});
