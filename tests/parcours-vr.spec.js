// Parcours dans le casque : le bouton « Jouer en VR » n'apparaît qu'avec un casque, la leçon démarre toute
// seule dans la scène, le résultat compte dans le parcours, et les réglages VR sont rendus en sortant.
const { test, expect, rubrique } = require('./outils/base');

test('sans casque, pas de bouton VR dans le parcours', async ({ page }) => {
  await rubrique(page, 'Parcours');
  await expect(page.locator('#pcGo')).toBeVisible();
  await expect(page.locator('#pcVr')).toHaveCount(0);
});

test('aperçu VR : une leçon de jeu du parcours se joue dans le casque', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Parcours');
  await page.locator('.pc-st').nth(3).click(); // Jeu : le rock (peu de notes), 60 BPM
  await page.locator('#pcVr').click();
  await expect(page.locator('#vrPreview')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => window.__pc.gm())).toMatchObject({ game: 'vr', rh: 'rock', lvl: 'facile', bpm: 60 });
  expect(await page.evaluate(() => window.__gm.vrApi.title())).toBe('Parcours · Jeu : le rock (peu de notes)');
  // la partie finit bien : l'étape est réussie, et la suivante (le boss) est prête dans le casque
  await page.evaluate(() => { Object.assign(window.__gm.sc(), { perfect: 30, good: 0, approx: 0, miss: 0, extra: 0 }); window.__gm.pls.fin(); });
  // on reste dans le casque : bilan façon Duolingo, et « Continuer » lance la suite sans sortir
  await expect.poll(() => page.evaluate(() => window.__gm.vr().debug().sub)).toBe('pcend');
  const e = await page.evaluate(() => window.__gm.vr().debug().pcE);
  expect(e).toMatchObject({ ok: true, stars: 3, sug: { t: 'Jeu : le rock (notes moyennes)', vr: true }, bpm: 70 });
  expect(e.xp).toBeGreaterThan(0);
  await page.waitForTimeout(4500);
  await expect(page.locator('#vrPreview')).toBeVisible(); // plus de sortie automatique
  await page.evaluate(() => window.__gm.vr().menuPress('pcnext'));
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => window.__pc.gm())).toMatchObject({ game: 'vr', rh: 'rock', bpm: 70 });
  // en sortant du casque, le téléphone repropose la suite et rend les réglages
  await page.evaluate(() => window.__gm.vr().exit());
  await expect(page.locator('#pcBackTip')).toBeVisible();
  expect(await page.evaluate(() => window.__pc.gm())).toMatchObject({ game: 'couloirs' });
});

test('aperçu VR : le chemin du parcours dans le menu du casque', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect(page.locator('#vrPreview')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__gm.vr().menuIds())).toContain('pcmenu');
  await page.evaluate(() => window.__gm.vr().menuPress('pcmenu'));
  await expect.poll(() => page.evaluate(() => window.__gm.vr().debug().sub)).toBe('parcours');
  const ids = await page.evaluate(() => window.__gm.vr().menuIds());
  expect(ids).toEqual(expect.arrayContaining(['pcch-', 'pcch+', 'pcgo', 'back']));
  expect(ids.filter((x) => x.startsWith('pcs:')).length).toBeGreaterThan(2);
  await page.evaluate(() => window.__gm.vr().menuPress('pcch+'));
  expect(await page.evaluate(() => window.__gm.vr().debug().pcCh)).toBe(1);
  await page.evaluate(() => window.__gm.vr().menuPress('pcch-'));
  // la leçon 4 (jeu : le rock) se lance depuis le casque
  const st = await page.evaluate(() => window.__pc.steps()[3].id);
  await page.evaluate((id) => { window.__gm.vr().menuPress('pcs:' + id); window.__gm.vr().menuPress('pcgo'); }, st);
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => window.__gm.vrApi.title())).toBe('Parcours · Jeu : le rock (peu de notes)');
  // raté de peu : le bilan propose la même plus lente ; « Menu des chants » rend les réglages sans quitter
  await page.evaluate(() => { Object.assign(window.__gm.sc(), { perfect: 4, good: 0, approx: 0, miss: 6, extra: 0 }); window.__gm.pls.fin(); });
  await expect.poll(() => page.evaluate(() => window.__gm.vr().debug().sub)).toBe('pcend');
  expect(await page.evaluate(() => window.__gm.vr().debug().pcE)).toMatchObject({ ok: false, bpm: 55, sug: { same: true } });
  await page.evaluate(() => window.__gm.vr().menuPress('pcmain'));
  expect(await page.evaluate(() => window.__gm.vr().debug().sub)).toBe(false);
  expect(await page.evaluate(() => window.__gm.vrApi.pcActive())).toBe(false);
  expect((await page.evaluate(() => window.__pc.gm())).game).toBe('vr');
});

test('aperçu VR : leçon ratée de peu, on propose la même plus lente', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Parcours');
  await page.locator('.pc-st').nth(3).click();
  await page.locator('#pcVr').click();
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  await page.evaluate(() => { Object.assign(window.__gm.sc(), { perfect: 4, good: 0, approx: 0, miss: 6, extra: 0 }); window.__gm.pls.fin(); });
  await expect.poll(() => page.evaluate(() => window.__gm.vr().debug().sub)).toBe('pcend');
  expect(await page.evaluate(() => window.__gm.vr().debug().pcE)).toMatchObject({ ok: false, bpm: 55, why: 'Presque ! La même, un peu plus lente :' });
  await page.evaluate(() => window.__gm.vrApi.setVR(false));
  await expect(page.locator('#pcBackTip')).toContainText('La même, un peu plus lente');
  await expect(page.locator('#pcBackTip')).toContainText('55 BPM');
});

test('aperçu VR : une leçon de mains du parcours, puis les réglages VR sont rendus', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await page.evaluate(() => localStorage.setItem('poumtchak.vr.mains', JSON.stringify({ l: 2, r: 3, chain: false })));
  await page.reload();
  await rubrique(page, 'Parcours');
  await page.locator('#pcVr').click(); // étape 1 : main droite seule, 1 coup
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => window.__gm.vrApi.mainsNow())).toMatchObject({ l: -1, r: 1 });
  const lanes = await page.evaluate(() => [...new Set(window.__gm.notes().map((x) => x.lane))]);
  expect(lanes).toEqual([4]);
  await page.evaluate(() => { window.__gm.pls.fin(); window.__gm.vrApi.setVR(false); });
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('poumtchak.vr.mains')))).toMatchObject({ l: 2, r: 3 });
});

test('aperçu VR : leçon à cœurs, un mot par mesure, et plus de cœurs = bilan « on recommence »', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Parcours');
  await page.locator('.pc-st').nth(3).click();
  await page.locator('#pcVr').click();
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__gm.vr().debug().hudText)).toContain('❤❤❤');
  // personne ne joue : les notes passent, la mesure est « oubliée » et les cœurs tombent un à un
  await expect.poll(() => page.evaluate(() => window.__gm.vr().debug().banners), { timeout: 15_000 }).toContain('Des notes oubliées');
  expect(await page.evaluate(() => window.__gm.vr().debug().banners)).toContain('Cœur perdu');
  await expect.poll(() => page.evaluate(() => window.__gm.vr().debug().sub), { timeout: 15_000 }).toBe('pcend');
  expect(await page.evaluate(() => window.__gm.vr().debug().pcE)).toMatchObject({ ok: false, fell: true, h: 0 });
  expect(await page.evaluate(() => window.__gm.vr().menuIds())).toContain('pcagain');
});

test('aperçu VR : toutes les leçons se jouent dans le casque (lecture, 1 → 4)', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect.poll(() => page.evaluate(() => (window.__gm.vr() ? window.__gm.vr().menuIds() : []))).toContain('pcmenu');
  const path = await page.evaluate(() => window.__gm.vrApi.pcPath());
  expect(path.ch.flatMap((c) => c.steps).every((x) => x.vr)).toBe(true);
  // leçon de lecture : les mots au-dessus de la batterie, pas de notes qui tombent
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('pcmenu'); v.menuPress('pcs:t1'); v.menuPress('pcgo'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => window.__gm.vrApi.title())).toBe('Parcours · Traduire 3 consignes (facile)');
  expect(await page.evaluate(() => window.__gm.chart().read)).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__gm.vrApi.exoNow())).not.toBeNull();
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__gm.vr().debug().notes)).toBe(0);
  await page.evaluate(() => { Object.assign(window.__gm.sc(), { perfect: 30, good: 0, approx: 0, miss: 0, extra: 0 }); window.__gm.pls.fin(); });
  await expect.poll(() => page.evaluate(() => window.__gm.vr().debug().sub)).toBe('pcend');
  expect(await page.evaluate(() => window.__gm.vr().debug().pcE)).toMatchObject({ ok: true, t: 'Traduire 3 consignes (facile)' });
  // « 1 → 4 » : la droite fait 1, 2, 3 puis 4 coups, un nombre par temps
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('pcpath'); v.menuPress('pcs:g1dv'); v.menuPress('pcgo'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => window.__gm.vrApi.mainsNow())).toMatchObject({ l: 1, r: '1 → 4' });
  const n = await page.evaluate(() => { const c = window.__gm.chart(); return c.notes.filter((x) => x.lane === 4 && x.t < c.barDur - 0.01).length; });
  expect(n).toBe(10);
});
