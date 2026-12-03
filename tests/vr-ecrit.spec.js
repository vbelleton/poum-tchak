// Le mode « Écrit » dans le casque : choisir une suite gardée dans le menu (sans clavier),
// la jouer au tempo (les notes tombent) ou sans tempo, la suite affichée au-dessus de la batterie.
const { test, expect, rubrique } = require('./outils/base');

async function entrer(page) {
  await page.goto('index.html?vr=apercu');
  await page.evaluate(() => localStorage.setItem('poumtchak.ecrit.suites', JSON.stringify([
    { name: 'Rock', text: 'tsoum ts tsah ts tsoum ts tsah ts' },
    { name: 'Noires', text: 'ta tsoum ta tsah' },
  ])));
  await page.reload();
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect.poll(async () => (await page.evaluate(() => window.__gm.vr()?.state()))?.mode).toBe('main');
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('kitmenu'); v.menuPress('decor:nuit'); v.menuPress('back'); v.menuPress('ecritmenu'); });
  await expect.poll(async () => (await page.evaluate(() => window.__gm.vr().state())).mode).toBe('ecrit');
}
const eo = (page) => page.evaluate(() => window.__gm.vrApi.ecOpts());

test('VR Écrit : choisir une suite gardée et la jouer au tempo', async ({ page }) => {
  await entrer(page);
  // la suite en cours (l'exemple) puis les deux suites gardées
  let o = await eo(page);
  expect(o.n).toBe(3);
  expect(o.label).toMatch(/^En cours/);
  await page.evaluate(() => window.__gm.vr().menuPress('ec+'));
  o = await eo(page);
  expect(o.label).toBe('Rock');
  expect(o.lines).toEqual(['tsoum ts tsah ts tsoum ts tsah ts']);
  await page.evaluate(() => window.__gm.vr().menuPress('ec+'));
  expect((await eo(page)).label).toBe('Noires');
  // le choix fait dans le casque devient la suite en cours de la page
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('poumtchak.ecrit'))).text).toBe('ta tsoum ta tsah');
  await page.evaluate(() => window.__gm.vr().menuPress('ec-'));
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('ecrh:tempo'); v.menuPress('ecrep:2'); });
  // le menu se redessine à l'image suivante
  await expect.poll(() => page.evaluate(() => window.__gm.vr().menuIds())).toEqual(expect.arrayContaining(['ec-', 'ec+', 'ecrh:libre', 'ecrh:tempo', 'bpm-', 'bpm+', 'ecrep:1', 'ecrep:4', 'ecplay', 'back']));
  await page.evaluate(() => window.__gm.vr().menuPress('ecplay'));
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  expect(await page.evaluate(() => window.__gm.vrApi.title())).toBe('Écrit : Rock');
  // deux fois la suite : 4 poum, 4 tchak, 16 tss
  const n = await page.evaluate(() => { const c = {}; window.__gm.notes().forEach((x) => { c[x.lane] = (c[x.lane] || 0) + 1; }); return c; });
  expect(n).toEqual({ 0: 4, 1: 4, 2: 16 });
  await expect.poll(() => page.evaluate(() => window.__gm.vrApi.exoNow())).toMatch(/\[(tsoum|ts|tsah)\]/);
  expect(await page.evaluate(() => window.__gm.vrApi.exoNow().replace(/[[\]]/g, ''))).toBe('tsoum ts tsah ts tsoum ts tsah ts');
});

test('VR Écrit sans tempo : la suite au-dessus de la batterie, jouée dans l\'ordre', async ({ page }) => {
  await entrer(page);
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('ec+'); v.menuPress('ecrh:libre'); });
  await expect.poll(() => page.evaluate(() => window.__gm.vr().menuIds())).not.toContain('bpm+');
  await page.evaluate(() => window.__gm.vr().menuPress('ecplay'));
  const dbg = () => page.evaluate(() => window.__gm.vr().debug());
  await expect.poll(async () => (await dbg()).ecFree).toBe(true);
  expect((await page.evaluate(() => window.__gm.vr().state())).mode).toBe('mini');
  expect(await page.evaluate(() => window.__gm.on())).toBe(false);
  await expect.poll(async () => (await dbg()).hudText).toContain('[tsoum] ts tsah ts');
  expect((await dbg()).hud).toBe(true);
  // grosse caisse + charley ensemble : « tsoum » juste, puis le charley seul
  await page.evaluate(() => { const v = window.__gm.vr(); v.simStrike(0); v.simStrike(2); });
  await expect.poll(async () => (await dbg()).hudText).toContain('tsoum✓ [ts]');
  await page.evaluate(() => window.__gm.vr().simStrike(2));
  await expect.poll(async () => (await dbg()).hudText).toContain('ts✓ [tsah]');
  // un mauvais coup est marqué
  await page.evaluate(() => window.__gm.vr().simStrike(0));
  await expect.poll(async () => (await dbg()).hudText).toContain('tsah✗');
  await expect.poll(async () => (await dbg()).hudText).toContain('il fallait « tsah »');
  // le menu revient : le mode s'arrête
  await page.evaluate(() => window.__gm.vr().menuPress('open'));
  await expect.poll(async () => (await dbg()).ecFree).toBe(false);
  expect((await page.evaluate(() => window.__gm.vr().state())).mode).toBe('ecrit');
});
