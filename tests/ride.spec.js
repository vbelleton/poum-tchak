// La ride (ding) : arrivée après les autres fûts, comme le tom aigu.
const { test, expect, rubrique, cellule, memoire } = require('./outils/base');

test('la ride a sa ligne dans la grille, son mot, et elle est gardée', async ({ page }) => {
  await expect(page.locator('#grid .cell[data-id="ding"]')).toHaveCount(16);
  await cellule(page, 'ding', 2).click();
  await expect(cellule(page, 'ding', 2)).toHaveClass(/\blv[123]\b/);
  await expect.poll(async () => (await memoire(page)).bars?.[0]?.split(';').length).toBe(10);
  await expect.poll(async () => ((await memoire(page)).entries || []).some((e) => e.w === 'ding')).toBe(true);
  await page.reload();
  await expect(cellule(page, 'ding', 2)).toHaveClass(/\blv[123]\b/);
});

test('un rythme gardé avant la ride (8 lignes) se lit toujours', async ({ page }) => {
  const ligne = (pas) => Array.from({ length: 16 }, (_, i) => (pas.includes(i) ? '2' : '0')).join('');
  // ordre d'avant : poum, tchak, doum, toum, tss, tchaa, psch, tim
  const vieux = [ligne([0, 8]), ligne([4, 12]), ligne([]), ligne([]), ligne([2]), ligne([]), ligne([]), ligne([6])].join(';');
  await page.addInitScript((v) => {
    if (sessionStorage.getItem('graine')) return;
    sessionStorage.setItem('graine', '1');
    localStorage.setItem('poumtchak.v2', JSON.stringify({ v: 3, meter: '44', bpm: 90, bars: [v],
      entries: [{ w: 'poum', ids: ['poum'] }, { w: 'tchak', ids: ['tchak'] }, { w: 'tss', ids: ['tss'] }, { w: 'tim', ids: ['tim'] }] }));
  }, vieux);
  await page.reload();
  await page.locator('#grid .cell').first().waitFor();
  await expect(cellule(page, 'poum', 0)).toHaveClass(/\blv[123]\b/);
  await expect(cellule(page, 'tss', 2)).toHaveClass(/\blv[123]\b/);
  await expect(cellule(page, 'tim', 6)).toHaveClass(/\blv[123]\b/);
  await expect(page.locator('#grid .cell[data-id="ding"].on')).toHaveCount(0);
});

test("la ride dans « Jouer sur l'écran », à droite, sans chevaucher les autres", async ({ page }) => {
  await rubrique(page, 'Pratique');
  await page.getByRole('button', { name: "Jouer sur l'écran" }).first().click();
  await expect(page.locator('#kitView')).toBeVisible();
  const box = async (id) => page.locator(`.pad[data-id="${id}"]`).boundingBox();
  const r = await box('ding');
  expect(r).not.toBeNull();
  for (const id of ['psch', 'toum', 'doum']) {
    const o = await box(id);
    const cx = (b) => b.x + b.width / 2, cy = (b) => b.y + b.height / 2;
    const d = Math.hypot(cx(r) - cx(o), cy(r) - cy(o));
    expect(d, id).toBeGreaterThanOrEqual((r.width + o.width) / 2 - 2);
  }
});
