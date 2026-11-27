// Rock et Jazz jouent de vrais sons enregistrés, choisis pour leur style ; Électro reste une boîte à rythmes.
const { test, expect, rubrique } = require('./outils/base');

test('Rock et Jazz : sons enregistrés propres à chaque style', async ({ page }) => {
  await rubrique(page, 'Rythme');
  await page.locator('#soundSeg').getByRole('button', { name: 'Jazz' }).click();
  await expect(page.locator('#soundMsg')).toContainText('balais', { timeout: 15_000 });
  const r = await page.evaluate(async () => {
    const out = {};
    for (const st of ['kit', 'rock', 'jazz', 'electro']) {
      out[st] = {};
      for (const id of ['poum', 'tchak', 'tss', 'ding', 'doum', 'psch']) out[st][id] = await window.__voiceRender(id, st);
    }
    return out;
  });
  const sig = (x) => x.env.join(',');
  for (const id of ['poum', 'tchak', 'tss', 'ding']) {
    expect(r.jazz[id].peak, id).toBeGreaterThan(0.02);
    expect(sig(r.jazz[id]), 'jazz ' + id).not.toBe(sig(r.kit[id]));
  }
  for (const id of ['poum', 'tchak']) expect(sig(r.rock[id]), 'rock ' + id).not.toBe(sig(r.kit[id]));
  // balais : la caisse claire jazz est plus douce que le rimshot rock
  expect(r.jazz.tchak.peak).toBeLessThan(r.rock.tchak.peak);
  // Électro : synthèse, rien d'enregistré
  for (const id of ['poum', 'tchak']) expect(r.electro[id].peak, id).toBeGreaterThan(0.01);
  await page.locator('#soundSeg').getByRole('button', { name: 'Rock' }).click();
  await expect(page.locator('#soundMsg')).toContainText('rimshot');
  await page.locator('#soundSeg').getByRole('button', { name: 'Électro' }).click();
  await expect(page.locator('#soundMsg')).toContainText('Boîte à rythmes');
});
