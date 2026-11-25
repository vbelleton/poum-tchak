const { test, expect, rubrique } = require('./outils/base');

test('Alléger : « quand » et « jusqu\'où » se règlent, et se gardent', async ({ page }) => {
  await rubrique(page, 'Jeux');
  await page.locator('#gmThinS [data-v="tot"]').click();
  await page.locator('#gmThinM [data-v="3"]').click();
  await expect(page.locator('#gmThinS [data-v="tot"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#gmThinM [data-v="3"]')).toHaveAttribute('aria-pressed', 'true');
  const o = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.jeux')));
  expect([o.thinSens, o.thinMax]).toEqual(['tot', 3]);
  const v = await page.evaluate(() => { const a = window.__gm.vrApi; a.set('thinSens', 'tard'); a.set('thinMax', '1'); return [a.opts().thinSens, a.opts().thinMax]; });
  expect(v).toEqual(['tard', 1]);
});
