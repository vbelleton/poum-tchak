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
  // on enlève les 3 pads du pouce gauche (plus de minimum)
  for (let i = 0; i < 3; i++) await page.locator('.in-row[data-th="g"] .in-slot').first().click();
  await expect(page.locator('.in-row[data-th="g"] .in-slot')).toHaveCount(0);
  // sans pad, on ne peut pas jouer
  await page.locator('#inPlay').click();
  await expect(page.locator('#inMsg')).toContainText("n'a aucun pad");
  // le pouce gauche reste choisi : on touche des pads, ils s'ajoutent dans l'ordre
  await page.locator('#inPal .in-pad[data-id="ding"]').click();
  await page.locator('#inPal .in-pad[data-id="tchak"]').click();
  // un pad du pouce droit peut aussi aller au pouce gauche : il sert aux deux
  await page.locator('#inPal .in-pad[data-id="poum"]').click();
  await expect(page.locator('.in-row[data-th="g"] .in-slot')).toHaveCount(3);
  await expect(page.locator('.in-row[data-th="g"] .in-slot').nth(0)).toHaveAttribute('data-id', 'ding');
  await expect(page.locator('.in-row[data-th="d"] .in-slot')).toHaveCount(4);
  await expect(page.locator('#inPal .in-pad[data-id="poum"]')).toHaveAttribute('data-by', 'gd');
  // on choisit le pouce droit ; toucher un de ses pads l'enlève, un autre l'ajoute
  await page.locator('.in-row[data-th="d"] .in-hd').click();
  await page.locator('#inPal .in-pad[data-id="tss"]').click();
  await page.locator('#inPal .in-pad[data-id="tim"]').click();
  const a = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.indep')).a);
  expect(a).toEqual({ g: ['ding', 'tchak', 'poum'], d: ['poum', 'toum', 'psch', 'tim'] });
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
