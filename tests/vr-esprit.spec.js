// L'Esprit sur les chants de mes enregistrements : après une partie ratée par endroits,
// « L'Esprit explique » montre, passage par passage, ce que j'ai joué et ce qu'il fallait jouer.
const fs = require('fs');
const { test, expect, rubrique } = require('./outils/base');

test('aperçu VR : L\'Esprit explique montre ce que j\'ai joué et ce qu\'il fallait jouer', async ({ page }, info) => {
  test.setTimeout(120_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => { const v = window.__gm.vr(); return v && v.debug(); });
  await expect.poll(async () => (await vr())?.placed).toBe(true);
  const id = 'libre-1125484';
  await expect.poll(() => page.evaluate((i) => window.__esp.pick(i) !== false && window.__esp.tag(i), id)).toBe(true);
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('lvl:facile'); v.menuPress('play'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  // je joue juste au début, puis je saute des notes et je tape à côté
  await page.evaluate(async () => {
    const g = window.__gm, v = g.vr(), ns = g.notes();
    for (let i = 0; i < ns.length && g.on() && ns[i].t < 40; i++) {
      const note = ns[i];
      while (g.on() && g.now() < note.t - 0.008) await new Promise((f) => setTimeout(f, 2));
      if (i < 6 || i % 3 === 0) v.simStrike(note.lane);
      else if (i % 3 === 1) v.simStrike((note.lane + 1) % g.voies());
    }
  });
  await page.evaluate(() => window.__gm.vr().togglePause());
  await expect.poll(async () => (await vr()).menu).toBe(true);
  await page.evaluate(() => window.__gm.vr().menuPress('menu'));
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(false);
  const list = await page.evaluate(() => window.__esp.list());
  expect(list.length).toBeGreaterThan(0);
  const cmp = list[0].cmp;
  expect(cmp.rows.length).toBeGreaterThan(0);
  expect(cmp.want.some((n) => n.miss)).toBe(true);
  expect(cmp.mine.some((n) => n.k === 'extra')).toBe(true);
  await page.evaluate(() => window.__gm.vr().menuPress('explain'));
  await expect.poll(() => page.evaluate(() => window.__esp.watch())).toBe('explique');
  await expect.poll(async () => (await vr()).espText, { timeout: 15_000 }).toMatch(/Mesure/);
  const png = await page.evaluate(() => window.__gm.vr().espImage());
  expect(png).toMatch(/^data:image\/png/);
  fs.writeFileSync(info.outputPath('esprit-explique.png'), Buffer.from(png.split(',')[1], 'base64'));
});
