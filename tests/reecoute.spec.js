// Réécouter ma partie : les coups sont notés pendant la partie, on les réentend avec le chant,
// et on peut les envoyer (batterie seule pour un chant importé, crédits pour un chant libre).
const { test, expect, rubrique } = require('./outils/base');
const { fichierChant } = require('./outils/chant');

test.beforeEach(async ({ page }) => {
  // pas de feuille de partage dans le navigateur de test : le fichier est téléchargé
  await page.addInitScript(() => { try { delete Navigator.prototype.canShare; delete Navigator.prototype.share; } catch (e) {} });
});

async function jouer(page, jusqua = Infinity, decale = 0) {
  return page.evaluate(async ([fin, dt]) => {
    const cv = document.querySelector('#gmCv'), r = cv.getBoundingClientRect();
    const notes = window.__gm.notes(), larg = r.width / window.__gm.voies();
    let n = 0;
    for (const note of notes) {
      if (note.t > fin) break;
      while (window.__gm.on() && window.__gm.now() < note.t + dt) await new Promise((f) => setTimeout(f, 2));
      if (!window.__gm.on()) break;
      cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + larg * (note.lane + 0.5), clientY: r.top + 300 }));
      n++;
    }
    return n;
  }, [jusqua, decale]);
}

test('chant importé : réécouter avec le chant, envoyer la batterie seule', async ({ page }) => {
  test.setTimeout(60_000);
  await rubrique(page, 'Jeux');
  await page.locator('#gmFile').setInputFiles(fichierChant());
  await expect(page.locator('#gmMsg')).toContainText('1 chant importé');
  await page.locator('#gmLv').getByRole('button', { name: 'Beaucoup' }).click();
  await page.locator('#gmGo').click();
  await expect(page.locator('#gm')).toBeVisible();
  const n = await jouer(page, Infinity, 0.03);
  await expect(page.locator('#mnRes')).toBeVisible({ timeout: 8000 });
  const take = await page.evaluate(() => window.__rj.take());
  expect(take.hits.length).toBe(n);
  expect(take.buf).toBe(true);
  // les coups sont notés tels que joués : un peu en retard, comme le robot
  const notes = take.hits.map((h) => h.t);
  expect(notes[0]).toBeGreaterThan(2);
  expect(take.hits.every((h) => ['poum', 'tchak'].includes(h.id))).toBe(true);

  await page.locator('#gmResEar').click();
  await expect(page.locator('#rjBox')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__rj.on())).toBe(true);
  await expect(page.locator('#rjMix')).toHaveText('Avec le chant');
  await expect(page.locator('#rjBox')).toContainText('on envoie seulement ta batterie');
  await page.locator('#rjMix').click();
  await expect(page.locator('#rjMix')).toHaveText('Batterie seule');
  await page.locator('#rjPlay').click();
  expect(await page.evaluate(() => window.__rj.on())).toBe(false);

  const dl = page.waitForEvent('download');
  await page.locator('#rjSend').click();
  const d = await dl;
  expect(d.suggestedFilename()).toMatch(/^poum-tchak-.*-batterie\.wav$/);
  const last = await page.evaluate(() => window.__rj.last());
  expect(last.withSong).toBe(false);
  expect(last.dur).toBeGreaterThan(8);
  // fermer le bilan arrête la réécoute
  await page.locator('#rjPlay').click();
  await page.locator('#gmResBack').click();
  expect(await page.evaluate(() => window.__rj.on())).toBe(false);
});

test('chant libre : le fichier garde le chant et cite ses auteurs', async ({ page }) => {
  test.setTimeout(90_000);
  await rubrique(page, 'Jeux');
  await page.locator('#gmFree').selectOption('chant:libre-1125484');
  await page.locator('#gmGo').click();
  await expect(page.locator('#gm')).toBeVisible({ timeout: 10_000 });
  await page.waitForFunction(() => window.__gm.on());
  const t0 = await page.evaluate(() => window.__gm.notes()[0].t);
  expect(await jouer(page, t0 + 6)).toBeGreaterThan(3);
  await page.evaluate(() => window.__gm.pls.end());
  await expect(page.locator('#gmResEar')).toBeVisible();
  await page.locator('#gmResEar').click();
  await expect(page.locator('#rjBox .rj-cred')).toContainText('Offenbach Project');
  await expect(page.locator('#rjBox .rj-cred')).toContainText('CC BY-SA 3.0');
  const r = await page.evaluate(() => window.__rj.render(true));
  expect(r.peak).toBeGreaterThan(0.05);
  const dl = page.waitForEvent('download');
  await page.locator('#rjSend').click();
  const d = await dl;
  expect(d.suggestedFilename()).not.toContain('-batterie');
  const last = await page.evaluate(() => window.__rj.last());
  expect(last.withSong).toBe(true);
  expect(last.cred).toContain('creativecommons.org/licenses/by-sa/3.0');
  // les crédits sont aussi dans le fichier
  const buf = require('fs').readFileSync(await d.path());
  expect(buf.toString('utf8')).toContain('Offenbach Project');
});

test('rythme sans aucun coup : pas de bouton Réécouter', async ({ page }) => {
  await rubrique(page, 'Jeux');
  await page.locator('#gmGo').click();
  await page.waitForFunction(() => window.__gm.on());
  await page.evaluate(() => window.__gm.pls.end());
  await expect(page.locator('#mnRes')).toBeVisible();
  await expect(page.locator('#gmResEar')).toHaveCount(0);
});

test('rythme joué : la réécoute garde l\'accompagnement de l\'appli', async ({ page }) => {
  await rubrique(page, 'Jeux');
  await page.locator('#gmGo').click();
  await page.waitForFunction(() => window.__gm.on());
  await jouer(page, 4);
  await page.evaluate(() => window.__gm.pls.end());
  await expect(page.locator('#gmResEar')).toBeVisible();
  const t = await page.evaluate(() => window.__rj.take());
  expect(t.song).toBe(null);
  expect(t.hits.length).toBeGreaterThan(2);
  const r = await page.evaluate(() => window.__rj.render(false));
  expect(r.peak).toBeGreaterThan(0.05);
});
