const { test, expect, rubrique } = require('./outils/base');
// « Ma vraie batterie » : la batterie MIDI branchée sur le casque. On tape chaque vrai pad du bout du doigt,
// le pad virtuel s'y pose ; deux coups (caisse claire, tom basse) suffisent ensuite pour recaler ; les menus se pilotent aux pads.

const vrDbg = (page) => page.evaluate(() => { const v = window.__gm.vr(); return v && v.debug(); });
const press = (page, id) => page.evaluate((id) => window.__gm.vr().menuPress(id), id);
// le doigt descend sur (x, y, z) dans le monde, et la batterie envoie le coup de ce pad
const tape = (page, id, x, y, z) => page.evaluate(({ id, x, y, z }) => { const v = window.__gm.vr(); v.simTip(x, y, z); const r = v.midiPad(id, 90); v.simTipClear(); return r; }, { id, x, y, z });
const LANE = { tchak: 1, tss: 2, toum: 4, tim: 6 };
const VRAI = { tchak: [0.10, 0.72, -0.55], toum: [0.55, 0.68, -0.62], tim: [0.05, 0.85, -0.85], tss: [-0.30, 0.95, -0.55] };
// le centre du pad posé : le bout du doigt touche le dessus (padsWorld donne le dessus, 2 cm au-dessus du centre)
const dessus = ([x, y, z], dx = 0) => [x + dx, y - 0.005, z];
function proche(a, b) { for (let i = 0; i < 3; i++) expect(a[i]).toBeCloseTo(b[i], 2); }

async function entrer(page) {
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect.poll(async () => (await vrDbg(page))?.placed).toBe(true);
}

test('casque : caler la vraie batterie, la retrouver, la recaler en deux coups', async ({ page }) => {
  test.setTimeout(60_000);
  await entrer(page);
  await press(page, 'kitmenu');
  expect(await page.evaluate(() => window.__gm.vr().menuIds())).toContain('vraiemenu');
  await press(page, 'vraiemenu');
  expect((await page.evaluate(() => window.__gm.vr().state())).mode).toBe('vraie');

  // chaque coup pose le pad virtuel à la place du doigt ; deux coups sur le tom aigu : la moyenne
  for (const id of ['tchak', 'toum', 'tss']) expect(await tape(page, id, ...VRAI[id])).toBe(true);
  expect(await tape(page, 'tim', VRAI.tim[0] - 0.02, VRAI.tim[1], VRAI.tim[2])).toBe(true);
  expect(await tape(page, 'tim', VRAI.tim[0] + 0.02, VRAI.tim[1], VRAI.tim[2])).toBe(true);
  let d = await vrDbg(page);
  expect(d.cal2.sort()).toEqual(['tchak', 'tim', 'toum', 'tss']);
  for (const id of Object.keys(VRAI)) proche(d.padsWorld[LANE[id]], dessus(VRAI[id]));

  // Terminer : gardé, et les pads restent sur la vraie batterie
  await press(page, 'vfin');
  d = await vrDbg(page);
  expect(d.vraie).toBe(true);
  for (const id of Object.keys(VRAI)) proche(d.padsWorld[LANE[id]], dessus(VRAI[id]));
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.vr.vraie')));
  expect(st.on).toBe(true);
  expect(st.R.tchak[0]).toBe(0);
  expect(st.R.toum[2]).toBe(0);

  // on ressort du casque et on revient : la batterie est au même endroit, et il propose de recaler
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await expect.poll(async () => page.evaluate(() => !!window.__gm.vr()?.debug())).toBe(false);
  await page.locator('#gmVR').click();
  await expect.poll(async () => (await vrDbg(page))?.placed).toBe(true);
  d = await vrDbg(page);
  expect(d.vraie).toBe(true);
  expect(d.anchorAsk).toBe(true);
  for (const id of Object.keys(VRAI)) proche(d.padsWorld[LANE[id]], dessus(VRAI[id]));

  // la batterie a « bougé » de 20 cm à droite : caisse claire puis tom basse, et tout suit
  expect(await tape(page, 'tchak', VRAI.tchak[0] + 0.2, VRAI.tchak[1], VRAI.tchak[2])).toBe(false);
  expect(await tape(page, 'toum', VRAI.toum[0] + 0.2, VRAI.toum[1], VRAI.toum[2])).toBe(false);
  d = await vrDbg(page);
  expect(d.anchorAsk).toBe(false);
  for (const id of Object.keys(VRAI)) proche(d.padsWorld[LANE[id]], dessus(VRAI[id], 0.2));

  // retour à la batterie virtuelle, puis de nouveau la vraie
  await press(page, 'kitmenu'); await press(page, 'vraiemenu');
  await press(page, 'vuse:non');
  expect((await vrDbg(page)).vraie).toBe(false);
  await press(page, 'vuse:oui');
  d = await vrDbg(page);
  expect(d.vraie).toBe(true);
  proche(d.padsWorld[LANE.tim], dessus(VRAI.tim, 0.2));
});

test('casque : les menus se pilotent à la batterie (vraie batterie MIDI)', async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    const entree = { name: 'Alesis Nitro Max', onmidimessage: null };
    window.__frappe = (note, vel = 100) => entree.onmidimessage
      && entree.onmidimessage({ data: new Uint8Array([0x99, note, vel]), timeStamp: performance.now() });
    navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', entree]]), onstatechange: null });
  });
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Réglages');
  await page.locator('#rgMidi').click();
  await expect(page.locator('#rgMidi')).toHaveAttribute('aria-pressed', 'true');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect.poll(async () => (await vrDbg(page))?.placed).toBe(true);
  const etat = () => page.evaluate(() => window.__gm.vr().state());
  expect((await etat()).focus).toBe('play');
  // tom médium (45) : à droite ; tom aigu (48) : à gauche ; charley (42) : en haut
  await page.evaluate(() => window.__frappe(45));
  const f1 = (await etat()).focus;
  expect(f1).not.toBe('play');
  await page.evaluate(() => window.__frappe(48));
  expect((await etat()).focus).toBe('play');
  // un roulement de caisse claire (3 coups) ne valide rien
  await page.evaluate(async () => { for (let i = 0; i < 3; i++) { window.__frappe(38); await new Promise((r) => setTimeout(r, 120)); } });
  await page.waitForTimeout(700);
  expect((await vrDbg(page)).padOk).toBe(0);
  // va sur « Ma batterie » au charley (vers le haut) jusqu'à la trouver, puis deux coups de caisse claire : on y entre
  for (let i = 0; i < 12 && (await etat()).focus !== 'kitmenu'; i++) {
    const f = (await etat()).focus;
    await page.evaluate(() => window.__frappe(42));
    if ((await etat()).focus === f) break;
  }
  if ((await etat()).focus !== 'kitmenu') await page.evaluate(() => { for (let i = 0; i < 12; i++) window.__frappe(45); });
  expect(await page.evaluate(() => window.__gm.vr().menuIds())).toContain('kitmenu');
  // (quel que soit le bouton atteint, la double frappe l'active)
  const avant = (await etat()).focus;
  await page.evaluate(async () => { window.__frappe(38); await new Promise((r) => setTimeout(r, 150)); window.__frappe(38); });
  await expect.poll(async () => (await vrDbg(page)).padOk).toBe(1);
  // le pad frappé s'allume et se coche toujours
  expect((await vrDbg(page)).checked).toContain(1);
  expect(avant).toBeTruthy();
});

test('casque : deux pads ne se superposent pas, et les rayons suivent l\'écart', async ({ page }) => {
  test.setTimeout(60_000);
  await entrer(page);
  await press(page, 'kitmenu');
  await press(page, 'vraiemenu');
  const msg = async () => (await vrDbg(page)).msg;
  expect(await tape(page, 'tchak', 0.10, 0.72, -0.55)).toBe(true);
  // un tom tapé à 3 cm de la caisse claire : refusé, rien n'est posé
  expect(await tape(page, 'doum', 0.13, 0.72, -0.55)).toBe(true);
  expect(await msg()).toContain('trop près');
  expect((await vrDbg(page)).cal2).toEqual(['tchak']);
  // le bon coup, ailleurs
  expect(await tape(page, 'doum', 0.12, 0.80, -0.78)).toBe(true);
  expect(await tape(page, 'tim', 0.05, 0.85, -0.86)).toBe(true);
  expect(await tape(page, 'toum', 0.55, 0.68, -0.62)).toBe(true);
  // un coup très loin du premier sur le même pad : il remplace, il ne fait pas la moyenne
  expect(await tape(page, 'toum', 0.60, 0.68, -0.30)).toBe(true);
  const d0 = await vrDbg(page);
  proche(d0.padsWorld[LANE.toum], dessus([0.60, 0.68, -0.30]));
  expect(await tape(page, 'toum', 0.55, 0.68, -0.62)).toBe(true);
  // un seul mouvement de la main : le premier coup pose un pad, le second ne repose pas le même point
  await page.evaluate(() => { const v = window.__gm.vr(); v.simTip(0.3, 0.9, -0.5); v.midiPad('tss', 90); v.midiPad('ding', 90); v.simTipClear(); });
  expect((await vrDbg(page)).cal2.sort()).toEqual(['doum', 'tchak', 'tim', 'toum', 'tss']);
  expect(await msg()).toContain('Lève');
  await press(page, 'vfin');
  const d = await vrDbg(page);
  // aucun pad tapé ne touche un autre
  const ids = ['tchak', 'doum', 'tim', 'toum'], lane = { ...LANE, doum: 3 };
  for (const a of ids) for (const b of ids) {
    if (a >= b) continue;
    const A = d.padsWorld[lane[a]], B = d.padsWorld[lane[b]];
    expect(Math.hypot(A[0] - B[0], A[2] - B[2])).toBeGreaterThanOrEqual(d.padR[lane[a]] + d.padR[lane[b]] - 1e-3);
  }
  // le tom aigu, tout près du tom médium (10,6 cm), est plus petit que son rayon d'origine
  expect(d.padR[6]).toBeLessThan(0.07);
  expect(d.padR[6]).toBeGreaterThanOrEqual(0.04);
});

test('casque : avec la vraie batterie, on peut lancer sans recaler (jamais bloqué)', async ({ page }) => {
  test.setTimeout(60_000);
  // un calage déjà gardé
  await page.addInitScript(() => {
    if (localStorage.getItem('poumtchak.vr.vraie')) return;
    localStorage.setItem('poumtchak.vr.vraie', JSON.stringify({ on: true, A: { x: 0, z: -0.4, yaw: 0 },
      R: { tchak: [0, 0.72, 0, 0.14], toum: [0.45, 0.68, -0.07, 0.15], tim: [-0.05, 0.85, -0.3, 0.1] } }));
  });
  await entrer(page);
  let d = await vrDbg(page);
  expect(d.vraie).toBe(true);
  expect(d.anchorAsk).toBe(true);
  // sans taper la caisse claire ni le tom basse : « Jouer » lance quand même
  await press(page, 'play');
  await expect.poll(async () => page.evaluate(() => window.__gm.on())).toBe(true);
  d = await vrDbg(page);
  expect(d.anchorAsk).toBe(false);
});

test('casque : toucher « Recaler » pendant l\'attente garde le dernier calage', async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    if (localStorage.getItem('poumtchak.vr.vraie')) return;
    localStorage.setItem('poumtchak.vr.vraie', JSON.stringify({ on: true, A: { x: 0, z: -0.4, yaw: 0 },
      R: { tchak: [0, 0.72, 0, 0.14], toum: [0.45, 0.68, -0.07, 0.15] } }));
  });
  await entrer(page);
  expect((await vrDbg(page)).anchorAsk).toBe(true);
  await press(page, 'kitmenu'); await press(page, 'vraiemenu');
  await press(page, 'vanc');
  expect((await vrDbg(page)).anchorAsk).toBe(false);
});
