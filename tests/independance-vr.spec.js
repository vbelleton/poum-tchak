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

test('casque : un même pad dans les deux boucles est allumé pour chaque main', async ({ page }) => {
  test.setTimeout(60_000);
  // gauche : caisse claire, tom aigu ; droite : charley, caisse claire, tom basse
  await page.evaluate(() => localStorage.setItem('poumtchak.indep', JSON.stringify({ a: { g: ['tchak', 'tim'], d: ['tss', 'tchak', 'toum'] } })));
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect.poll(async () => (await page.evaluate(() => window.__gm.vr()?.state()))?.mode).toBe('main');
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('kitmenu'); v.menuPress('decor:nuit'); v.menuPress('back'); v.menuPress('exomenu'); });
  const eo = () => page.evaluate(() => window.__gm.vrApi.exoOpts());
  for (let i = 0; i < 12 && (await eo()).id !== 'indep'; i++) await page.evaluate(() => window.__gm.vr().menuPress('ex+'));
  expect((await eo()).ind).toEqual({ g: 2, d: 3 });
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('rep:2'); v.menuPress('explay'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  await expect.poll(() => page.evaluate(() => (window.__gm.vrApi.exoView() || { next: [] }).next.length)).toBeGreaterThan(7);
  // les 6 premiers temps : la caisse claire tombe à gauche aux temps 1, 3, 5 et à droite au temps 2
  const mains = await page.evaluate(() => window.__gm.vrApi.exoView().next.filter((n) => n.id === 'tchak').map((n) => n.h));
  expect(mains).toContain('l');
  expect(mains).toContain('r');
  const tim = await page.evaluate(() => [...new Set(window.__gm.vrApi.exoView().next.filter((n) => n.id === 'tim').map((n) => n.h))]);
  expect(tim).toEqual(['l']);
});
