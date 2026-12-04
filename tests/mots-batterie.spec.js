// Batterie branchée dans Mots : un coup remplit la case du coup en cours, comme un clic.
const { test, expect, rubrique } = require('./outils/base');

test('Mots : un coup de batterie (caisse claire) remplit la case du coup en cours', async ({ page }) => {
  await page.addInitScript(() => {
    const entree = { name: 'Alesis Nitro Max', onmidimessage: null };
    window.__frappe = (note, vel = 100) => entree.onmidimessage && entree.onmidimessage({ data: new Uint8Array([0x99, note, vel]), timeStamp: performance.now() });
    navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', entree]]), onstatechange: null });
  });
  await page.reload();
  await rubrique(page, 'Réglages');
  await page.locator('#rgMidi').click();
  await expect(page.locator('#rgMidi')).toHaveAttribute('aria-pressed', 'true');
  await rubrique(page, 'Mots');
  const cell = page.locator('.tr-c[data-id="tchak"][data-s="0"]');
  await expect(cell).toHaveAttribute('aria-pressed', 'false');
  await page.evaluate(() => window.__frappe(38, 100)); // caisse claire
  await expect(cell).toHaveAttribute('aria-pressed', 'true');
});
