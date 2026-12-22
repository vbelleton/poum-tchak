// Indépendance dans le casque : la boucle de 3 pads et celle de 4 pads, jouées en même temps.
const { test, expect, rubrique } = require('./outils/base');

test('casque : exercice Indépendance, 3 pads contre 4', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect.poll(async () => (await page.evaluate(() => window.__gm.vr()?.state()))?.mode).toBe('main');
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('kitmenu'); v.menuPress('decor:nuit'); v.menuPress('back'); v.menuPress('exomenu'); });
  const eo = () => page.evaluate(() => window.__gm.vrApi.exoOpts());
  // on se place sur Indépendance (juste avant les exercices au hasard)
  for (let i = 0; i < 12 && (await eo()).id !== 'indep'; i++) await page.evaluate(() => window.__gm.vr().menuPress('ex+'));
  let e = await eo();
  expect(e.id).toBe('indep');
  expect(e.ind).toEqual({ g: 3, d: 4 });
  expect(e.lines[0]).toContain('Gauche');
  expect(await page.evaluate(() => window.__gm.vr().menuIds())).toEqual(expect.arrayContaining(['ig+', 'ig-', 'id+', 'id-']));
  // un pad de plus à gauche : 4 contre 4
  await page.evaluate(() => window.__gm.vr().menuPress('ig+'));
  expect((await eo()).ind).toEqual({ g: 4, d: 4 });
  await page.evaluate(() => window.__gm.vr().menuPress('ig-'));
  expect((await eo()).ind).toEqual({ g: 3, d: 4 });
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('rep:2'); v.menuPress('explay'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  expect(await page.evaluate(() => window.__gm.vrApi.title())).toBe('Exercice : Indépendance 3 contre 4');
  // 12 temps, deux boucles, 2 fois : 24 notes par pouce, donc 48 au total (un seul pad par pouce et par temps)
  const n = await page.evaluate(() => window.__gm.notes().length);
  expect(n).toBe(48);
  // chaque pad garde la main de sa boucle : gauche = caisse claire, tom aigu, tom médium ; droite = le reste
  await expect.poll(() => page.evaluate(() => (window.__gm.vrApi.exoView() || { g: [] }).g.length)).toBeGreaterThan(0);
  const mains = await page.evaluate(() => { const v = window.__gm.vrApi.exoView(), o = {}; v.g.forEach((x) => Object.assign(o, x.h)); v.next.forEach((x) => { o[x.id] = x.h; }); return o; });
  for (const [id, h] of Object.entries(mains)) expect([id, h]).toEqual([id, ['tchak', 'tim', 'doum'].includes(id) ? 'l' : 'r']);
});
