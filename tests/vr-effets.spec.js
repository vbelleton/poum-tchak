// VR : le pied du charleston du fantôme, le son des coups à côté, et les effets de réussite et d'échec
// (public, musique qui suit, moins de pads), qui marchent aussi en « Sans échec ».
const { test, expect, rubrique } = require('./outils/base');

async function entrer(page) {
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect.poll(() => page.evaluate(() => window.__gm.vr()?.debug().placed)).toBe(true);
}
const vr = (page) => page.evaluate(() => window.__gm.vr().debug());

test('aperçu VR : le charleston seul se joue à la main, et le menu Effets règle tout', async ({ page }) => {
  test.setTimeout(60_000);
  await entrer(page);
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('echo'); v.menuPress('lvl:facile'); v.menuPress('tol:sansechec'); });
  expect((await vr(page)).ghostKick).toBe(true);
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  // le rock : charleston avec la caisse claire au plus, jamais deux autres coups de main en même temps
  await expect.poll(async () => (await vr(page)).hhPedal?.n, { timeout: 10_000 }).toBe(0);
  await page.evaluate(() => window.__gm.vr().menuPress('quit'));

  await entrer(page);
  await page.evaluate(() => window.__gm.vr().menuPress('affmenu'));
  const ids = await page.evaluate(() => window.__gm.vr().menuIds());
  for (const id of ['ambi:sons', 'mixOn:oui', 'thin:oui', 'missSnd:muet', 'missSnd:rate', 'missSnd:doux']) expect(ids).toContain(id);
  await page.evaluate(() => { const v = window.__gm.vr(); for (const id of ['ambi:sons', 'mixOn:oui', 'thin:oui', 'missSnd:rate']) v.menuPress(id); });
  expect(await page.evaluate(() => { const o = window.__gm.vrApi.opts(); return [o.ambi, o.mixOn, o.thin, o.missSnd]; })).toEqual(['sons', true, true, 'rate']);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.jeux.v1') || localStorage.getItem('poumtchak.jeux') || '{}'));
  expect([saved.missSnd, saved.mixOn, saved.thin]).toEqual(['rate', true, true]);
});

test('aperçu VR : en « Sans échec », moins de pads quand ça coince, la musique baisse, puis tout revient', async ({ page }) => {
  test.setTimeout(90_000);
  await entrer(page);
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('affmenu'); v.menuPress('thin:oui'); v.menuPress('mixOn:oui'); v.menuPress('missSnd:muet'); v.menuPress('back'); v.menuPress('lvl:difficile'); window.__gm.vrApi.set('rh', 'rock'); v.menuPress('tol:sansechec'); for (let i = 0; i < 6; i++) v.menuPress('bpm+'); });
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  // on ne joue rien : les ratés font enlever des pads, et la musique baisse
  await expect.poll(() => page.evaluate(() => window.__gm.vrApi.opts().cut), { timeout: 30_000 }).toBeGreaterThan(0);
  const o = await page.evaluate(() => window.__gm.vrApi.opts());
  expect(o.mix).toBeLessThan(0.6);
  const legeres = await page.evaluate(() => window.__gm.chart().notes.filter((n) => n.light).map((n) => n.id));
  expect(legeres.length).toBeGreaterThan(0);
  expect(legeres.filter((id) => id === 'poum' || id === 'tchak')).toEqual([]);
  expect(await page.evaluate(() => window.__gm.on())).toBe(true); // Sans échec : la partie continue
  // on joue juste : les pads reviennent un cran, et la musique remonte
  await page.evaluate(async () => {
    const g = window.__gm, v = g.vr(), ch = g.chart();
    let n = 0;
    for (const note of ch.notes) {
      if (note.t < g.now() - 0.04 || note.light || note.done) continue;
      while (g.on() && g.now() < note.t - 0.005) await new Promise((f) => setTimeout(f, 2));
      if (!g.on() || note.light) continue;
      v.simStrike(note.lane);
      if (++n >= 60 || (g.vrApi.opts().cut === 0 && g.vrApi.opts().mix > 0.95)) break;
    }
  });
  expect(await page.evaluate(() => window.__gm.vrApi.opts().mix)).toBeGreaterThan(0.9);
  const pops = await page.evaluate(() => window.__gm.pops().map((p) => p.txt));
  expect(pops.some((t) => /revien/.test(t))).toBe(true);
});
