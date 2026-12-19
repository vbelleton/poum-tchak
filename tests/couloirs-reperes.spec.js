const { test, expect, rubrique } = require('./outils/base');

test('Jeux : petite batterie sous les couloirs et « Quand ralentir » se règlent et restent', async ({ page }) => {
  await rubrique(page, 'Jeux');
  const kit = page.locator('#gmKitMap [data-v="non"]');
  await kit.evaluate(b => b.click());
  await expect(kit).toHaveAttribute('aria-pressed', 'true');
  const tard = page.locator('#gmSlowS [data-v="tard"]');
  await tard.evaluate(b => b.click());
  await expect(tard).toHaveAttribute('aria-pressed', 'true');
  const j = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.jeux')));
  expect(j.kitMap).toBe('non');
  expect(j.slowSens).toBe('tard');
});

test('Playlist : choisir directement un chant, puis précédent / suivant et liste déroulante', async ({ page }) => {
  await rubrique(page, 'Jeux');
  await page.locator('#gmPlNew').evaluate(b => b.click());
  const ids = await page.locator('#plAdd option').evaluateAll((l) => l.map((o) => o.value).filter(Boolean));
  for (const i of [0, 1, 2]) await page.locator('#plAdd').selectOption(ids[i]);
  await page.locator('#plOk').click();
  await page.locator('#gmPlSongs [data-i="2"]').evaluate(b => b.click());
  await expect(page.locator('#gmPlSongs [data-i="2"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#gmPlPos')).toContainText('Chant 3 sur 3');
  await page.locator('#gmPlPick').selectOption('1');
  await expect(page.locator('#gmPlPos')).toContainText('Chant 2 sur 3');
  await page.locator('#gmPlNext').click();
  await expect(page.locator('#gmPlPos')).toContainText('Chant 3 sur 3');
  await expect(page.locator('#gmPlPick')).toHaveValue('2');
});

test('Recalage en jeu : des coups tous en retard du même écart recalent le retard du son', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('poumtchak.jeux', JSON.stringify({ game: 'couloirs', tol: 'sansechec' })));
  await page.reload();
  await rubrique(page, 'Jeux');
  await page.locator('#gmGo').evaluate(b => b.click());
  await expect(page.locator('#gm')).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(600);
  for (let i = 0; i < 12; i++) await page.evaluate(() => window.__gm.micHit(0.06));
  await expect.poll(() => page.locator('#gmSay').textContent()).toContain('recalé de +50 ms');
});
