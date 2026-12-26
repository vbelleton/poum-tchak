// La carte du chant : intro, couplets, refrain et pont devinés d'après la batterie, mon niveau sur chaque partie,
// une partie jouée en boucle, et une carte que l'on corrige soi-même.
const { test, expect, rubrique } = require('./outils/base');
const { fichierChant } = require('./outils/chant');

/* 36 mesures à 120 BPM (2 s) : intro (grosse caisse seule), couplet (charley), refrain (crash, ride, plus de grosse caisse),
   couplet, refrain. drums : 0 poum, 1 tchak, 2 tss, 3 ding, 4 psch */
function chantEnParties() {
  const notes = [], plan = ['intro', 'intro', 'intro', 'intro', ...Array(8).fill('c'), ...Array(8).fill('r'), ...Array(8).fill('c'), ...Array(8).fill('r')];
  plan.forEach((k, m) => {
    const t0 = 2 + m * 2, at = (n, d) => notes.push([t0 + d * 0.25, t0 + d * 0.25, n]);
    if (k === 'intro') { for (let b = 0; b < 4; b++) at(0, b * 2); return; }
    if (k === 'c') { at(0, 0); at(0, 5); at(1, 2); at(1, 6); for (let e = 0; e < 8; e++) at(2, e); return; }
    if (m === 12 || m === 28) at(4, 0);
    for (let b = 0; b < 4; b++) at(0, b * 2);
    at(1, 2); at(1, 6); for (let e = 0; e < 8; e++) at(3, e); at(0, 3); at(0, 7);
  });
  const downbeats = Array.from({ length: plan.length + 1 }, (_, i) => 2 + i * 2);
  return fichierChant('Chant en parties', false, { id: 'parties', drums: ['poum', 'tchak', 'tss', 'ding', 'psch'], notes, downbeats, dur: 2 + plan.length * 2 });
}

async function importer(page) {
  await rubrique(page, 'Pratique');
  await page.locator('#gmFile').setInputFiles(chantEnParties());
  await expect(page.locator('#lpMsg')).toContainText('1 chant importé');
  await rubrique(page, 'Accueil');
  await page.locator('#dmCard .dm-add select').selectOption('parties');
}

test('la carte est devinée, et une partie se joue en boucle', async ({ page }) => {
  await importer(page);
  const strip = page.locator('#dmCard .cm-strip');
  await expect(strip).toBeVisible();
  await expect(strip).toHaveAttribute('aria-label', /Intro.*Couplet 1.*Refrain 1.*Couplet 2.*Refrain 2/);
  await strip.click();
  const parts = page.locator('#cmParts .cm-go');
  await expect(parts).toHaveCount(5);
  await expect(parts.nth(2)).toContainText('Refrain 1');
  await expect(parts.nth(2)).toContainText('Mesures 13 à 20');
  await expect(parts.nth(2)).toContainText('pas encore jouée');
  await parts.nth(2).click();
  await expect(page.locator('#gm')).toBeVisible({ timeout: 10_000 });
  expect(await page.evaluate(() => window.__dm.ab())).toEqual([12, 20]);
  await page.keyboard.press('Escape');
});

test('je corrige un nom et une limite, c\'est gardé, puis je reviens à l\'estimation', async ({ page }) => {
  await importer(page);
  await page.locator('#dmCard .cm-strip').click();
  await page.locator('#cmFix').click();
  const first = page.locator('#cmParts .cm-part').nth(1);
  await first.locator('select').selectOption('pont');
  await page.locator('#cmParts .cm-part').nth(1).getByRole('button', { name: 'Commencer une mesure plus tard' }).click();
  await expect(page.locator('#cmParts .cm-part').nth(1)).toContainText('Mesures 6 à 12');
  await page.locator('#cmAll').click();
  await expect(page.locator('#cmParts .cm-go').nth(1)).toContainText('Pont');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.carte')).parties[1])).toEqual([5, 'pont']);

  await page.reload();
  await rubrique(page, 'Accueil');
  await expect(page.locator('#dmCard .cm-strip')).toHaveAttribute('aria-label', /Intro, Pont, Refrain 1/);
  await page.locator('#dmCard .cm-strip').click();
  await page.locator('#cmFix').click();
  await expect(page.locator('#cmFix')).toHaveText('Revenir à l\'estimation');
  await page.locator('#cmFix').click();
  await expect(page.locator('#cmParts .cm-go').nth(1)).toContainText('Couplet 1');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.carte')).parties)).toBeUndefined();
});

test('mon niveau par partie et le passage nommé par sa partie', async ({ page }) => {
  await importer(page);
  await page.locator('#dmCard .dm-row').click();
  await expect(page.locator('#gm')).toBeVisible({ timeout: 10_000 });
  // les 14 premières mesures réussies, la 15e ratée, la suite pas atteinte
  await page.evaluate(() => window.__dm.jouer(14));
  await page.keyboard.press('Escape');
  await rubrique(page, 'Accueil');
  await expect(page.locator('#dmCard .dm-row small')).toContainText('Refrain 1 (mesures');
  await page.locator('#dmCard .cm-strip').click();
  await expect(page.locator('#cmParts .cm-go').nth(0)).toContainText('100 % ✓');
  await expect(page.locator('#cmParts .cm-go').nth(2)).toContainText('25 %');
});
