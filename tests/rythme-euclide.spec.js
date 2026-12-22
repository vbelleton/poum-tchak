// Rythme : le cercle euclidien remplit la mesure (k coups sur 8 ou 16 cases par fût, décalables), annulable.
const { test, expect, cellule } = require('./outils/base');

const coups = (page, id) => page.evaluate((id) => [...document.querySelectorAll(`#grid .cell[data-id="${id}"]`)].filter((c) => /\blv[123]\b/.test(c.className)).map((c) => +c.dataset.s), id);

test('cercle euclidien : tresillo à la grosse caisse, 2 coups décalés à la caisse claire', async ({ page }) => {
  await page.locator('#rhEu').click();
  await expect(page.locator('#mnRes h3')).toHaveText('Cercle euclidien');
  await page.locator('#euN button[data-n="8"]').click();
  await expect(page.locator('#euN button[data-n="8"]')).toHaveAttribute('aria-pressed', 'true');
  for (const id of ['poum', 'tchak', 'tss', 'tim', 'doum', 'toum', 'psch', 'ding']) {
    const r = page.locator(`.eu-row[data-id="${id}"]`);
    for (let i = 0; i < 16 && (await r.locator('.eu-k').textContent()) !== '—'; i++) await r.locator('[data-k="-1"]').click();
  }
  const gc = page.locator('.eu-row[data-id="poum"]');
  for (let i = 0; i < 3; i++) await gc.locator('[data-k="1"]').click();
  await expect(gc.locator('.eu-k')).toHaveText('3 sur 8');
  const cc = page.locator('.eu-row[data-id="tchak"]');
  for (let i = 0; i < 2; i++) await cc.locator('[data-k="1"]').click();
  for (let i = 0; i < 2; i++) await cc.locator('[data-r="1"]').click();
  await page.locator('#euApply').click();
  await expect(page.locator('#mnRes')).toBeHidden();
  expect(await coups(page, 'poum')).toEqual([0, 6, 12]); // croches 0, 3, 6
  expect(await coups(page, 'tchak')).toEqual([4, 12]); // temps 2 et 4
  expect(await coups(page, 'tss')).toEqual([]);
  await expect(cellule(page, 'poum', 6)).toHaveClass(/\blv[123]\b/);
});
