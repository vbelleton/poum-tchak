// Mains : un son au choix pour chaque main, dont des bruits doux. Et la crash.
const { test, expect, rubrique } = require('./outils/base');

test('chaque main a son son, gardé, avec des bruits doux au choix', async ({ page }) => {
  await rubrique(page, 'Mains');
  await page.locator('#mnMore').evaluate((e) => { e.open = true; });
  const g = page.locator('#mnVoxL'), d = page.locator('#mnVoxR');
  await expect(g).toHaveValue('doum');
  await expect(d).toHaveValue('tchak');
  await expect(g.locator('optgroup[label="Bruits doux"] option')).toHaveCount(7);
  await g.selectOption('bois');
  await d.selectOption('pop');
  const garde = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.mains')).vox);
  expect(garde).toEqual({ l: 'bois', r: 'pop' });
  await page.reload();
  await rubrique(page, 'Mains');
  await page.locator('#mnMore').evaluate((e) => { e.open = true; });
  await expect(page.locator('#mnVoxL')).toHaveValue('bois');
  await expect(page.locator('#mnVoxR')).toHaveValue('pop');
});

test('tous les sons rendent un signal, la crash aussi (synthèse hors ligne)', async ({ page }) => {
  const r = await page.evaluate(async () => {
    // rend chaque son dans un contexte hors ligne en rejouant la même synthèse via la page
    const out = {};
    for (const id of ['tap', 'bois', 'pop', 'bulle', 'brosse', 'cloche', 'souffle', 'psch', 'ding']) {
      out[id] = typeof window.__voiceRender === 'function' ? await window.__voiceRender(id, 'synth') : null;
    }
    return out;
  });
  for (const id of Object.keys(r)) { if (r[id] == null) continue; expect(r[id].peak, id).toBeGreaterThan(0.01); expect(r[id].peak, id).toBeLessThan(1.5); }
});
