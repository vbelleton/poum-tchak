const { test, expect, rubrique } = require('./outils/base');

test('un seul interrupteur MIDI pour toute l\'appli', async ({ page }) => {
  await page.addInitScript(() => {
    const entree = { name: 'Alesis Nitro Max', onmidimessage: null };
    navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', entree]]), onstatechange: null });
  });
  await page.reload();
  await rubrique(page, 'Réglages');
  await page.locator('#rgMidi').click();
  await expect(page.locator('#rgMidiMsg')).toContainText('Alesis Nitro Max');
  await expect(page.locator('#rgMidi')).toHaveAttribute('aria-pressed', 'true');
  // allumé aux Réglages : les boutons des Jeux et des Mains le sont aussi
  await rubrique(page, 'Jeux');
  await expect(page.locator('#gmMidi')).toHaveAttribute('aria-pressed', 'true');
  await rubrique(page, 'Mains');
  await expect(page.locator('#mnMidi')).toHaveAttribute('aria-pressed', 'true');
  // éteint depuis les Mains : tout s'éteint
  await page.locator('#mnMidi').click();
  await rubrique(page, 'Jeux');
  await expect(page.locator('#gmMidi')).toHaveAttribute('aria-pressed', 'false');
  await rubrique(page, 'Réglages');
  await expect(page.locator('#rgMidi')).toHaveAttribute('aria-pressed', 'false');
});
