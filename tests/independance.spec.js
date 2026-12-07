// Indépendance : une boucle de pads par pouce (3 contre 4), jugée pad par pad.
const { test, expect, rubrique } = require('./outils/base');

async function ouvrir(page) {
  await page.locator('#g-accueil').click();
  await page.locator('.ac-tile[data-go="indep"]').click();
  await expect(page.locator('#pgT')).toHaveText('Indépendance');
}

test('on voit les pads et on règle 3 pads + 4 pads', async ({ page }) => {
  await ouvrir(page);
  await expect(page.locator('#inPal .in-pad')).toHaveCount(10);
  await expect(page.locator('.in-row[data-th="g"] .in-slot')).toHaveCount(3);
  await expect(page.locator('.in-row[data-th="d"] .in-slot')).toHaveCount(4);
  // on change la 2e place du pouce gauche pour le ride
  await page.locator('.in-row[data-th="g"] .in-slot').nth(1).click();
  await page.locator('#inPal .in-pad[data-id="ding"]').click();
  await expect(page.locator('.in-row[data-th="g"] .in-slot').nth(1)).toHaveAttribute('data-id', 'ding');
  // un pad de l'autre pouce est refusé
  await page.locator('.in-row[data-th="g"] .in-slot').nth(0).click();
  await page.locator('#inPal .in-pad[data-id="poum"]').click();
  await expect(page.locator('.in-row[data-th="g"] .in-slot').nth(0)).toHaveAttribute('data-id', 'tchak');
  // −/+ : nombre de pads
  await page.locator('[data-up="g"]').click();
  await expect(page.locator('.in-row[data-th="g"] .in-slot')).toHaveCount(4);
  await page.locator('[data-dn="g"]').click();
  await page.locator('[data-dn="g"]').click();
  await expect(page.locator('.in-row[data-th="g"] .in-slot')).toHaveCount(2);
});

test('les deux boucles sont jugées, chacune à son pouce', async ({ page }) => {
  await ouvrir(page);
  await page.locator('#inPlay').click();
  const faits = await page.evaluate(async () => {
    const fin = performance.now() + 9000;
    let n = 0;
    const ids = ['tchak', 'tim', 'doum', 'poum', 'tss', 'toum', 'psch'];
    while (performance.now() < fin && n < 14) {
      let best = null, bi = null;
      ids.forEach((id) => { const x = window.__ind && window.__ind.expIn(id); if (x != null && (best == null || x < best)) { best = x; bi = id; } });
      const grp = ids.filter((id) => { const x = window.__ind.expIn(id); return x != null && best != null && x - best < 0.04; });
      if (best == null) { await new Promise((r) => setTimeout(r, 10)); continue; }
      await new Promise((r) => setTimeout(r, best * 1000));
      const tous = ['poum','tchak','tim','doum','toum','tss','tchaa','psch','ding','pchi'];
      grp.forEach((id) => document.querySelectorAll('#kit .ic')[tous.indexOf(id)].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
      n++;
      await new Promise((r) => setTimeout(r, 40));
    }
    return n;
  });
  expect(faits).toBeGreaterThanOrEqual(10);
  const s = await page.evaluate(() => window.__ind.stats());
  expect(s.g.ok).toBeGreaterThanOrEqual(3);
  expect(s.d.ok).toBeGreaterThanOrEqual(3);
  await page.locator('#inPlay').click();
  await expect(page.locator('#inMsg')).toContainText('Pouce gauche');
  await expect(page.locator('#inMsg')).toContainText('Pouce droit');
});
