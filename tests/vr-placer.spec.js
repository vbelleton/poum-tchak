const { test, expect, rubrique } = require('./outils/base');
// « Installer ma batterie » : chaque pad se déplace seul, toute la batterie suit les deux mains, et c'est gardé.
test('casque : déplacer un pad, déplacer la batterie, gardé au retour', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => { const v = window.__gm.vr(); return v && v.debug(); });
  await expect.poll(async () => (await vr())?.placed).toBe(true);
  const v = (f) => page.evaluate(f);
  await v(() => window.__gm.vr().menuPress('kitmenu'));
  expect(await v(() => window.__gm.vr().menuIds())).not.toContain('lay:perso');
  await v(() => window.__gm.vr().menuPress('placemenu'));
  expect((await v(() => window.__gm.vr().state())).mode).toBe('place');

  // le tom aigu (couloir 6) : 20 cm à gauche, 10 cm plus haut, plus grand ; les autres ne bougent pas
  const a = await vr();
  expect(await v(() => window.__gm.vr().simPadMove(6, -0.2, 0.1, 0, 0.14))).toBe(true);
  const b = await vr();
  expect(b.padsWorld[6][0]).toBeCloseTo(a.padsWorld[6][0] - 0.2, 2);
  expect(b.padsWorld[6][1]).toBeCloseTo(a.padsWorld[6][1] + 0.1, 2);
  expect(b.padR[6]).toBeCloseTo(0.14, 3);
  expect(b.padsWorld[1]).toEqual(a.padsWorld[1]);
  expect(b.layout).toBe('perso');
  // il répond toujours à la baguette, à sa nouvelle place
  await v(() => window.__gm.vr().simStrike(6));
  await expect.poll(async () => (await vr()).checked).toContain(6);

  // le tom médium (couloir 3) incliné de 40° vers soi et 20° sur le côté : il répond toujours, droit dessus
  expect(await v(() => window.__gm.vr().simPadTilt(3, 40, 20))).toBe(true);
  expect((await vr()).padTilt[3]).toBeGreaterThan(40);
  await v(() => window.__gm.vr().simStrike(3));
  await expect.poll(async () => (await vr()).checked).toContain(3);
  // et une frappe le long de sa peau inclinée (de côté, à 6 cm du centre) touche bien le tom
  await v(() => window.__gm.vr().simPath(3, [[0.06, 0.08, 0, -20], [0.06, 0.02, 0, -5], [0.06, -0.03, 0, 10], [0.06, 0.1, 0, 60]]));
  await expect.poll(async () => v(() => window.__gm.vr().simHits())).toContain('doum');
  expect((await v(() => JSON.parse(localStorage.getItem('poumtchak.vr.kitperso')))).doum.length).toBe(8);

  // toute la batterie : 30 cm plus loin, 10 cm plus haut, tournée de 30°
  await v(() => window.__gm.vr().simKitGrab(0, 0.1, -0.3, 30));
  const c = await vr();
  expect(c.offs[0]).toBeCloseTo(0.1, 2);
  expect(c.yaw).toBeCloseTo(a.yaw + Math.PI / 6, 2);
  expect(c.padsWorld[1][1]).toBeCloseTo(a.padsWorld[1][1] + 0.1, 2);

  // Terminé, puis on ressort et on revient : tout est là
  await page.keyboard.press('Escape');
  expect((await v(() => window.__gm.vr().state())).mode).toBe('kit');
  expect(await v(() => window.__gm.vr().menuIds())).toContain('lay:perso');
  const store = await v(() => JSON.parse(localStorage.getItem('poumtchak.vr.kitperso')));
  expect(store.tim[3]).toBeCloseTo(0.14, 3);
  await v(() => window.__gm.vr().menuPress('lay:standard'));
  expect((await vr()).padR[6]).not.toBeCloseTo(0.14, 3);
  await v(() => window.__gm.vr().menuPress('lay:perso'));
  expect((await vr()).padR[6]).toBeCloseTo(0.14, 3);

  // l'inclinaison revient avec la disposition Perso
  expect((await vr()).padTilt[3]).toBeGreaterThan(40);
  // remettre : pads d'origine, batterie devant soi
  await v(() => window.__gm.vr().menuPress('placemenu'));
  await v(() => window.__gm.vr().menuPress('resetkit'));
  expect((await vr()).offs).toEqual([0, 0, 0, 0]);
  await v(() => window.__gm.vr().menuPress('resetpads'));
  const d = await vr();
  expect(d.layout).toBe('standard');
  expect(d.padTilt[3]).toBe(0);
  expect(d.padsWorld[6][0]).toBeCloseTo(a.padsWorld[6][0], 2);
});

// Le vrai chemin, dans un Quest 2 simulé : poignée serrée sur un pad, la manette bouge, le pad suit ;
// les deux poignées : toute la batterie monte.
const fs = require('fs');
const path = require('path');
test('casque Quest 2 simulé : prendre un pad à la poignée, puis la batterie à deux mains', async ({ page }) => {
  test.setTimeout(60_000);
  const IWER = fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'iwer', 'build', 'iwer.min.js'), 'utf8');
  await page.addInitScript(() => localStorage.setItem('poumtchak.vr.decor', 'nuit'));
  await page.addInitScript(IWER + ';window.__dev=new IWER.XRDevice(IWER.metaQuest2);window.__dev.installRuntime();');
  await page.goto('index.html');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => window.__gm.vr().debug());
  await expect.poll(async () => (await vr())?.placed).toBe(true);
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('kitmenu'); v.menuPress('placemenu'); });
  const images = (n) => page.evaluate(async (k) => { const f0 = window.__gm.vr().frames(); while (window.__gm.vr().frames() < f0 + k) await new Promise((f) => setTimeout(f, 5)); }, n);

  // la pointe de la baguette droite dans le tom basse (couloir 4)
  const a = await vr();
  await page.evaluate((P) => {
    const d = window.__gm.vr().debug(), c = window.__dev.controllers.right.position;
    const tip = d.tips.find((x) => x.hand === 'right').pos;
    c.set(P[0] - (tip[0] - c.x), P[1] + 0.03 - (tip[1] - c.y), P[2] - (tip[2] - c.z));
  }, a.padsWorld[4]);
  await images(3);
  await page.evaluate(() => window.__dev.controllers.right.updateButtonValue('squeeze', 1));
  await images(3);
  await page.evaluate(() => { const c = window.__dev.controllers.right.position; c.set(c.x + 0.2, c.y + 0.05, c.z); });
  await images(3);
  const b0 = await vr();
  // la main tourne de 30° vers la gauche (autour de l'axe avant) : le pad s'incline avec elle
  await page.evaluate(() => { const q = window.__dev.controllers.right.quaternion, a = Math.PI / 12; q.set(0, 0, Math.sin(a), Math.cos(a)); });
  await images(3);
  await page.evaluate(() => window.__dev.controllers.right.updateButtonValue('squeeze', 0));
  await images(3);
  const b = await vr();
  expect(b.layout).toBe('perso');
  expect(b0.padsWorld[4][0] - a.padsWorld[4][0]).toBeCloseTo(0.2, 1);
  expect(b0.padsWorld[4][1] - a.padsWorld[4][1]).toBeCloseTo(0.05, 1);
  expect(b.padTilt[4]).toBeGreaterThan(20);
  expect(b.padTilt[1]).toBe(0);
  expect(b.padsWorld[1]).toEqual(a.padsWorld[1]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.vr.kitperso')).toum)).toBeTruthy();

  // les deux poignées, mains montées de 10 cm : toute la batterie monte, le menu ne bouge pas
  const m0 = b.menuPos;
  await page.evaluate(() => { for (const k of ['left', 'right']) window.__dev.controllers[k].updateButtonValue('squeeze', 1); });
  await images(3);
  await page.evaluate(() => { for (const k of ['left', 'right']) { const c = window.__dev.controllers[k].position; c.set(c.x, c.y + 0.1, c.z); } });
  await images(3);
  await page.evaluate(() => { for (const k of ['left', 'right']) window.__dev.controllers[k].updateButtonValue('squeeze', 0); });
  await images(3);
  const c = await vr();
  expect(c.offs[0]).toBeCloseTo(0.1, 1);
  expect(c.padsWorld[1][1] - b.padsWorld[1][1]).toBeCloseTo(0.1, 1);
  expect(c.menuPos).toEqual(m0);
  expect(await page.evaluate(() => localStorage.getItem('poumtchak.vr.hauteur'))).toBe(String(c.offs[0]));
});
