// Mains : cercle euclidien (k coups sur n cases par main), vue Cercle avec les deux lignes dessous.
const { test, expect, rubrique } = require('./outils/base');

test('cercle euclidien : 3 sur 8 contre 4 sur 8, coups placés au bon endroit', async ({ page }) => {
  await rubrique(page, 'Mains');
  await page.locator('#bpmIn').fill('120');
  await page.locator('#bpmIn').press('Enter');
  await page.locator('#mnEuN button[data-n="8"]').click();
  let st = await page.evaluate(() => window.__mnState());
  expect(st.sel).toEqual({ l: 'e3/8', r: 'e4/8' });
  expect(st.view).toBe('orbites');
  await expect(page.locator('#mnOrbit')).toBeVisible();
  await expect(page.locator('#mnEu .mn-eu-h[data-h="l"] .t')).toHaveText('3 sur 8');
  await expect(page.locator('#mnL .mn-dot')).toHaveCount(3);
  await expect(page.locator('#mnR .mn-dot')).toHaveCount(4);
  // Non : retour aux coups par temps d'avant, puis de nouveau 8 cases
  await page.locator('#mnEuN button[data-n="0"]').click();
  expect(typeof (await page.evaluate(() => window.__mnState())).sel.l).toBe('number');
  await page.locator('#mnEuN button[data-n="8"]').click();
  // + sur la main droite : 5 sur 8 (cinquillo)
  await page.locator('#mnEu .mn-eu-h[data-h="r"] [data-d="1"]').click();
  await expect(page.locator('#mnEu .mn-eu-h[data-h="r"] .t')).toHaveText('5 sur 8');
  await page.locator('#play').click();
  // on note tous les coups programmés pendant 5 s (la liste se vide au fur et à mesure)
  await page.evaluate(() => { window.__seen = { l: new Set(), r: new Set() }; window.__iv = setInterval(() => { const s2 = window.__mnState(); ['l', 'r'].forEach((h) => s2.exp[h].forEach((t) => window.__seen[h].add(Math.round(t * 1000)))); window.__bt = s2.barT; }, 20); });
  await page.waitForTimeout(7000);
  const got = await page.evaluate(() => { clearInterval(window.__iv); return { l: [...window.__seen.l], r: [...window.__seen.r], barT: window.__bt }; });
  await page.locator('#play').click();
  const frac = (h) => { const t0 = got.barT[1] * 1000; return got[h].filter((t) => t >= t0 - 1 && t < t0 + 1999).sort((a, b) => a - b).map((t) => Math.round(((t - t0) / 2000) * 8) + 0); };
  expect(frac('l')).toEqual([0, 3, 6]); // tresillo
  expect(frac('r')).toEqual([0, 2, 4, 5, 7]); // cinquillo
});
