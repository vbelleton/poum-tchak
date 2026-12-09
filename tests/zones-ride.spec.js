// Zones de frappe, prototype sur la ride : la cloche au centre, le bord sur le pourtour, le corps entre les deux.
// Le son change, le coup compte toujours pour la ride.
const { test, expect, rubrique } = require('./outils/base');

async function ouvrirBatterie(page) {
  await rubrique(page, 'Pratique');
  await page.getByRole('button', { name: "Jouer sur l'écran" }).first().click();
  await expect(page.locator('#kvPads .pad[data-id="ding"]')).toBeVisible();
}

test('sur l’écran, l’endroit touché sur la ride choisit la zone', async ({ page }) => {
  await ouvrirBatterie(page);
  const ride = page.locator('#kvPads .pad[data-id="ding"]');
  const b = await ride.boundingBox();
  const R = Math.min(b.width, b.height) / 2, cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  const touche = async (dx) => {
    await ride.dispatchEvent('pointerdown', {
      pointerId: 1, pointerType: 'touch', isPrimary: true, pressure: 1, bubbles: true, cancelable: true,
      clientX: cx + dx * R, clientY: cy,
    });
    await page.waitForTimeout(150);
    return page.evaluate(() => window.__zones.last && window.__zones.last.zone);
  };
  expect(await touche(0.1)).toBe('cloche');
  expect(await touche(0.55)).toBe('corps');
  expect(await touche(-0.9)).toBe('bord');
});

test('les sons de la ride par zone se chargent et sonnent différemment', async ({ page }) => {
  await rubrique(page, 'Rythme');
  await page.locator('#soundSeg').getByRole('button', { name: 'Batterie' }).click();
  await expect.poll(() => page.evaluate(() => window.__zones.state), { timeout: 15_000 }).toBe('ok');
  expect(await page.evaluate(() => window.__zones.count)).toBe(18);
  const r = await page.evaluate(async () => {
    const out = {};
    for (const z of ['corps', 'cloche', 'bord']) out[z] = await window.__voiceRender('ding', 'kit', z);
    out.avant = await window.__voiceRender('ding', 'kit');
    return out;
  });
  const sig = (x) => x.env.join(',');
  for (const z of ['corps', 'cloche', 'bord']) expect(r[z].peak, z).toBeGreaterThan(0.02);
  expect(sig(r.cloche)).not.toBe(sig(r.corps));
  expect(sig(r.bord)).not.toBe(sig(r.corps));
  // sans zone, la ride garde son son d'avant
  expect(r.avant.peak).toBeGreaterThan(0.02);
});
