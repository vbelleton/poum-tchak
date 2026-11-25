const { test, expect, rubrique } = require('./outils/base');

test('Accueil : sans MIDI dans le navigateur, un message visible explique pourquoi', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'requestMIDIAccess', { value: undefined, configurable: true }); });
  await page.reload();
  await rubrique(page, 'Accueil');
  await expect(page.locator('#acMidiMsg')).toBeVisible();
  await expect(page.locator('#acMidiMsg')).toContainText('Web MIDI Browser');
  await page.locator('#acMidiBtn').click();
  await expect(page.locator('#acMidiMsg')).toContainText('Web MIDI Browser');
  await expect(page.locator('#acMidiLive')).toBeHidden();
});

test('Recherche : la barre du bas reste visible et utilisable', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await page.locator('#g-cherche').click();
  await expect(page.locator('#fsBox')).toBeVisible();
  await expect(page.locator('.bnav')).toBeInViewport();
  const r = await page.evaluate(() => { const a = document.querySelector('#fsBox').getBoundingClientRect(), b = document.querySelector('.bnav').getBoundingClientRect(); return [a.bottom, b.top]; });
  expect(r[0]).toBeLessThanOrEqual(r[1] + 1);
  await expect(page.locator('#g-cherche')).toHaveAttribute('aria-current', 'page');
  await page.locator('#g-apprendre').click();
  await expect(page.locator('#fsBox')).toBeHidden();
  await expect(page.locator('#g-apprendre')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#g-cherche')).not.toHaveAttribute('aria-current', 'page');
  await page.locator('#g-cherche').click();
  await page.locator('#g-cherche').click();
  await expect(page.locator('#fsBox')).toBeHidden();
});
