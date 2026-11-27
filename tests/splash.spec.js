// La splash (pchi) : arrivée après la ride, comme le tom aigu et la ride.
const { test, expect, rubrique, cellule, memoire } = require('./outils/base');

test('la splash a sa ligne dans la grille, son mot, et elle est gardée', async ({ page }) => {
  await expect(page.locator('#grid .cell[data-id="pchi"]')).toHaveCount(16);
  await cellule(page, 'pchi', 4).click();
  await expect(cellule(page, 'pchi', 4)).toHaveClass(/\blv[123]\b/);
  await expect.poll(async () => (await memoire(page)).bars?.[0]?.split(';').length).toBe(10);
  await expect.poll(async () => ((await memoire(page)).entries || []).some((e) => e.w === 'pchi')).toBe(true);
  await page.reload();
  await expect(cellule(page, 'pchi', 4)).toHaveClass(/\blv[123]\b/);
});

test('un rythme gardé avant la splash (9 lignes) se lit toujours', async ({ page }) => {
  const ligne = (pas) => Array.from({ length: 16 }, (_, i) => (pas.includes(i) ? '2' : '0')).join('');
  // ordre d'avant : poum, tchak, doum, toum, tss, tchaa, psch, tim, ding
  const vieux = [ligne([0, 8]), ligne([4, 12]), ligne([]), ligne([]), ligne([]), ligne([]), ligne([]), ligne([]), ligne([2])].join(';');
  await page.addInitScript((v) => {
    if (sessionStorage.getItem('graine')) return;
    sessionStorage.setItem('graine', '1');
    localStorage.setItem('poumtchak.v2', JSON.stringify({ v: 3, meter: '44', bpm: 90, bars: [v],
      entries: [{ w: 'poum', ids: ['poum'] }, { w: 'tchak', ids: ['tchak'] }, { w: 'ding', ids: ['ding'] }] }));
  }, vieux);
  await page.reload();
  await page.locator('#grid .cell').first().waitFor();
  await expect(cellule(page, 'ding', 2)).toHaveClass(/\blv[123]\b/);
  await expect(page.locator('#grid .cell[data-id="pchi"].on')).toHaveCount(0);
});

test("la splash dans « Jouer sur l'écran », sans chevaucher les autres", async ({ page }) => {
  await rubrique(page, 'Pratique');
  await page.getByRole('button', { name: "Jouer sur l'écran" }).first().click();
  await expect(page.locator('#kitView')).toBeVisible();
  const box = async (id) => page.locator(`.pad[data-id="${id}"]`).boundingBox();
  const r = await box('pchi');
  expect(r).not.toBeNull();
  for (const id of ['tchaa', 'tim', 'doum', 'psch']) {
    const o = await box(id);
    const cx = (b) => b.x + b.width / 2, cy = (b) => b.y + b.height / 2;
    expect(Math.hypot(cx(r) - cx(o), cy(r) - cy(o)), id).toBeGreaterThanOrEqual((r.width + o.width) / 2 - 2);
  }
});

test('Batterie : la splash joue son échantillon, plus courte que la crash', async ({ page }) => {
  await rubrique(page, 'Rythme');
  await page.locator('#soundSeg').getByRole('button', { name: 'Batterie' }).click();
  await expect(page.locator('#soundMsg')).toContainText('batterie enregistrée', { timeout: 15_000 });
  const r = await page.evaluate(async () => ({ pchi: await window.__voiceRender('pchi', 'kit'), psch: await window.__voiceRender('psch', 'kit'), synth: await window.__voiceRender('pchi', 'synth') }));
  expect(r.pchi.peak).toBeGreaterThan(0.05);
  expect(r.synth.peak).toBeGreaterThan(0.01);
  const fin = (e) => e.slice(6).reduce((a, b) => a + b, 0);
  expect(fin(r.pchi.env)).toBeLessThan(fin(r.psch.env));
});
