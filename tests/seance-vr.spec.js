// Séance du jour dans le casque : choisir la durée, enchaîner les étapes sans sortir, bonus du jour, réglages rendus.
const { test, expect, rubrique } = require('./outils/base');
const fs = require('fs');

test('aperçu VR : la séance du jour se joue étape par étape dans le casque', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => (window.__gm.vr() ? window.__gm.vr().debug() : {}));
  await expect.poll(async () => (await vr()).placed).toBe(true);
  const shot = async (n) => { if (!process.env.SHOT) return; const u = await page.evaluate(() => window.__gm.vr().menuPng()); fs.writeFileSync(process.env.SHOT + '/' + n + '.png', Buffer.from(u.split(',')[1], 'base64')); };
  expect(await page.evaluate(() => window.__gm.vr().menuIds())).toContain('ssmenu');
  await page.evaluate(() => window.__gm.vr().menuPress('ssmenu'));
  expect((await vr()).sub).toBe('seance');
  expect(await page.evaluate(() => window.__gm.vr().menuIds())).toEqual(expect.arrayContaining(['ssd:5', 'ssd:10', 'ssd:20']));
  await shot('1-seance-duree');
  await page.evaluate(() => window.__gm.vr().menuPress('ssd:5'));
  expect((await vr()).ss).toMatchObject({ dur: 5, i: 0, fin: false, done: [false, false, false] });
  await shot('2-seance-etapes');
  const xp0 = await page.evaluate(() => window.__pc.xp());
  // 1. échauffement : les mains, 4 mesures
  await page.evaluate(() => window.__gm.vr().menuPress('ssgo'));
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => window.__gm.vrApi.mainsNow && !!window.__gm.vrApi.mainsNow())).toBe(true);
  await page.evaluate(() => { Object.assign(window.__gm.sc(), { perfect: 30, good: 0, approx: 0, miss: 0, extra: 0 }); window.__gm.pls.end(); });
  await expect.poll(async () => (await vr()).sub).toBe('seance');
  expect((await vr()).ss).toMatchObject({ i: 1, done: [true, false, false], last: 'mains' });
  // 2. la leçon du parcours : elle compte dans le parcours
  await page.evaluate(() => window.__gm.vr().menuPress('ssgo'));
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => window.__gm.vrApi.title())).toMatch(/^Parcours/);
  await page.evaluate(() => { Object.assign(window.__gm.sc(), { perfect: 30, good: 0, approx: 0, miss: 0, extra: 0 }); window.__gm.pls.end(); });
  await expect.poll(async () => (await vr()).sub).toBe('seance');
  expect((await vr()).ss).toMatchObject({ i: 2, done: [true, true, false], last: 'parcours' });
  await shot('3-seance-apres-lecon');
  // 3. le jeu sur le rythme du jour, en couloirs
  await page.evaluate(() => window.__gm.vr().menuPress('ssgo'));
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => window.__pc.gm())).toMatchObject({ game: 'vr' });
  await page.evaluate(() => { Object.assign(window.__gm.sc(), { perfect: 30, good: 0, approx: 0, miss: 0, extra: 0 }); window.__gm.pls.end(); });
  await expect.poll(async () => (await vr()).ss && (await vr()).ss.fin).toBe(true);
  await shot('4-seance-finie');
  expect(await page.evaluate(() => window.__pc.xp())).toBeGreaterThanOrEqual(xp0 + 20);
  // en sortant, les réglages des Jeux reviennent
  await page.evaluate(() => window.__gm.vr().menuPress('back'));
  expect((await vr()).sub).toBe(false);
  await page.evaluate(() => window.__gm.vr().exit());
  expect(await page.evaluate(() => window.__pc.gm())).toMatchObject({ game: 'couloirs' });
});

test('aperçu VR : passer une étape, puis la séance reprend où on en était', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => (window.__gm.vr() ? window.__gm.vr().debug() : {}));
  await expect.poll(async () => (await vr()).placed).toBe(true);
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('ssmenu'); v.menuPress('ssd:10'); v.menuPress('ssskip'); });
  expect((await vr()).ss).toMatchObject({ dur: 10, i: 1, done: ['skip', false, false, false] });
  // l'étape de lecture : les mots au-dessus de la batterie
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('ssj:2'); v.menuPress('ssgo'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => !!window.__gm.vrApi.exoNow())).toBe(true);
  // quitter l'étape en cours : elle n'est pas cochée
  await page.evaluate(() => window.__gm.vr().menuPress('back'));
  await page.evaluate(() => window.__gm.vr().exit());
  await page.locator('#gmVR').click();
  await expect.poll(async () => (await vr()).placed).toBe(true);
  await page.evaluate(() => window.__gm.vr().menuPress('ssmenu'));
  expect((await vr()).ss).toMatchObject({ dur: 10, i: 2, done: ['skip', false, false, false] });
});
