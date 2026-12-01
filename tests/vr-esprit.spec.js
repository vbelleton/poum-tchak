// L'Esprit sur les chants de mes enregistrements : il lit la partition de l'enregistrement, repère les passages
// discutables (coups décalés, mesure qui s'écarte du groove des voisines), joue ce que j'ai joué puis sa version,
// et montre les deux dans un tableau « Ton enregistrement » / « L'Esprit conseille ».
const fs = require('fs');
const { test, expect, rubrique } = require('./outils/base');

test('aperçu VR : L\'Esprit explique repère les passages discutables de mon enregistrement', async ({ page }, info) => {
  test.setTimeout(120_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => { const v = window.__gm.vr(); return v && v.debug(); });
  await expect.poll(async () => (await vr())?.placed).toBe(true);
  const id = 'libre-1125484';
  await expect.poll(() => page.evaluate((i) => window.__esp.pick(i) !== false && window.__esp.tag(i), id)).toBe(true);
  await expect.poll(() => page.evaluate((i) => window.__esp.load(i), id), { timeout: 20_000 }).toBe(true);
  // « l'enregistrement » : dans une mesure du milieu, un coup de charley disparaît et un coup est joué 90 ms trop tard
  const bar = await page.evaluate(() => {
    const s = window.__esp.song('libre-1125484'), first = window.__esp.list();
    const B = s.downbeats.length > 2 ? s.downbeats : null;
    const t0 = B ? B[10] : s.notes[Math.floor(s.notes.length / 2)][0];
    const inBar = s.notes.filter((n) => n[0] >= t0 && n[0] < t0 + 240 / s.bpm - 0.05);
    const hh = inBar.find((n) => n[2] === 'tss' && n[0] > t0 + 0.05);
    if (hh) s.notes.splice(s.notes.indexOf(hh), 1);
    const other = inBar.find((n) => n !== hh && n[0] > t0 + 0.2);
    if (other) other[0] += 0.06;
    return { before: first.length, t0 };
  });
  const list = await page.evaluate(() => window.__esp.list());
  expect(list.length).toBeGreaterThan(0);
  expect(list.length).toBeLessThanOrEqual(3);
  const p = list.find((x) => x.cmp.t0 <= bar.t0 + 0.01 && x.cmp.t1 > bar.t0 + 0.01);
  expect(p, 'la mesure abîmée est repérée').toBeTruthy();
  expect(p.cmp.mine.some((n) => n.k !== 'ok') || p.cmp.want.some((n) => n.k !== 'ok')).toBe(true);
  expect(p.lines.length).toBeGreaterThan(0);
  // l'Esprit joue sans qu'il faille jouer avant
  await page.evaluate(() => window.__gm.vr().menuPress('explain'));
  await expect.poll(() => page.evaluate(() => window.__esp.watch())).toBe('explique');
  await expect.poll(async () => (await vr()).espText, { timeout: 15_000 }).toMatch(/Mesure/);
  const png = await page.evaluate(() => window.__gm.vr().espImage());
  expect(png).toMatch(/^data:image\/png/);
  fs.writeFileSync(info.outputPath('esprit-enregistrement.png'), Buffer.from(png.split(',')[1], 'base64'));
  // puis sa version : on passe au 2e tour du même passage
  await expect.poll(async () => (await vr()).hudText, { timeout: 40_000 }).toMatch(/sa version/);
  const png2 = await page.evaluate(() => window.__gm.vr().espImage());
  if (png2) fs.writeFileSync(info.outputPath('esprit-conseille.png'), Buffer.from(png2.split(',')[1], 'base64'));
});
