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
  expect(await page.evaluate(() => window.__gm.vr().menuIds())).toEqual(expect.arrayContaining(['ssd:5', 'ssd:10', 'ssd:15']));
  await shot('1-seance-duree');
  const xp0 = await page.evaluate(() => window.__pc.xp());
  // un seul geste : la durée choisie lance tout de suite l'échauffement (les mains, 4 mesures)
  await page.evaluate(() => window.__gm.vr().menuPress('ssd:10'));
  const ss0 = (await vr()).ss;
  expect(ss0).toMatchObject({ dur: 10, i: 0, fin: false });
  expect(ss0.done).toHaveLength(6);
  await shot('2-seance-etapes');
  const keys = await page.evaluate(() => window.__gm.vrApi.ssVr().keys.map((x) => x.k));
  expect(keys.slice(0, 3)).toEqual(['mains', 'tempo', 'parcours']);
  expect(keys[4]).toBe('chant');
  const bien = () => page.evaluate(() => { Object.assign(window.__gm.sc(), { perfect: 30, good: 0, approx: 0, miss: 0, extra: 0 }); window.__gm.pls.end(); });
  for (let j = 0; j < keys.length; j++) {
    if (j > 0) await page.evaluate(() => window.__gm.vr().menuPress('ssgo'));
    if (keys[j] === 'rebond' || keys[j] === 'spin') { await expect.poll(async () => (await vr()).ss.i).not.toBe(j); continue; }
    await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
    if (keys[j] === 'parcours') expect(await page.evaluate(() => window.__gm.vrApi.title())).toMatch(/^Parcours/);
    if (keys[j] === 'tempo') expect(await page.evaluate(() => !!window.__gm.vrApi.exoNow())).toBe(true);
    await bien();
    await expect.poll(async () => (await vr()).sub).toBe('seance');
    if (j === 0) expect(await page.evaluate(() => window.__gm.vrApi.ssVr().last.prog)).toMatch(/1\/3/);
    if (j === 2) await shot('3-seance-apres-lecon');
  }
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
  await page.evaluate(() => { const v = window.__gm.vr(); window.__gm.vrApi.ssStart(10); v.menuPress('ssmenu'); v.menuPress('ssskip'); });
  expect((await vr()).ss).toMatchObject({ dur: 10, i: 1, done: ['skip', false, false, false, false, false] });
  // l'étape de tempo stable : un exercice à mots au-dessus de la batterie
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('ssj:1'); v.menuPress('ssgo'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => !!window.__gm.vrApi.exoNow())).toBe(true);
  // quitter l'étape en cours : elle n'est pas cochée
  await page.evaluate(() => window.__gm.vr().menuPress('back'));
  await page.evaluate(() => window.__gm.vr().exit());
  await page.locator('#gmVR').click();
  await expect.poll(async () => (await vr()).placed).toBe(true);
  await page.evaluate(() => window.__gm.vr().menuPress('ssmenu'));
  expect((await vr()).ss).toMatchObject({ dur: 10, i: 1, done: ['skip', false, false, false, false, false] });
});

test('aperçu VR : le casque s\'ouvre sur la séance, durées en un geste, batterie, reprise le lendemain', async ({ page }) => {
  test.setTimeout(60_000);
  await page.evaluate(() => localStorage.removeItem('poumtchak.vr.accueil'));
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => (window.__gm.vr() ? window.__gm.vr().debug() : {}));
  await expect.poll(async () => (await vr()).placed).toBe(true);
  expect((await vr()).sub).toBe('seance');
  expect(await page.evaluate(() => window.__gm.vr().menuIds())).toEqual(expect.arrayContaining(['ssd:5', 'ssd:10', 'ssd:15', 'midigo', 'micgo', 'back']));
  expect((await vr()).focus).toBe('ssd:5'); // 5 minutes par défaut : le plus court d'abord
  // une séance commencée hier se reprend là où on s'était arrêté
  await page.evaluate(() => window.__gm.vr().exit());
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('poumtchak.seance'));
    const y = new Date(Date.now() - 864e5), d = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
    s.day = d; s.vr = { day: d, dur: 10, keys: ['mains', 'tempo', 'parcours', 'lire', 'chant'], done: [true, true, false, false, false], i: 2, fin: false };
    localStorage.setItem('poumtchak.seance', JSON.stringify(s));
  });
  await page.reload();
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect.poll(async () => (await vr()).placed).toBe(true);
  expect((await vr()).sub).toBe('seance');
  expect((await vr()).ss).toMatchObject({ dur: 10, i: 2, done: [true, true, false, false, false] });
  expect((await vr()).focus).toBe('ssgo');
});

test('aperçu VR : 5 minutes = échauffement, exercice, chant, défi ; le défi et l\'exercice du prof se lancent dans le casque', async ({ page }) => {
  test.setTimeout(60_000);
  await page.evaluate(() => {
    const IDS = ['poum', 'tchak', 'tim', 'doum', 'toum', 'tss', 'tchaa', 'psch', 'ding', 'pchi'], bar = {};
    IDS.forEach((id) => { bar[id] = new Array(16).fill(0); }); bar.poum[0] = 1; bar.tchak[4] = 1; bar.tss[0] = bar.tss[8] = 1;
    localStorage.setItem('poumtchak.exos', JSON.stringify([{ name: 'Alexis 1', meter: '44', swing: false, bars: [bar] }]));
  });
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => (window.__gm.vr() ? window.__gm.vr().debug() : {}));
  await expect.poll(async () => (await vr()).placed).toBe(true);
  const keys = await page.evaluate(() => window.__gm.vrApi.ssStart(5).keys.map((x) => x.k));
  expect(keys[0]).toBe('mains');
  expect(['prof', 'tempo']).toContain(keys[1]);
  expect(keys.slice(2)).toEqual(['chant', 'defi']);
  if (keys[1] === 'prof') expect(await page.evaluate(() => window.__gm.vrApi.ssVr().keys[1].d)).toContain('Alexis 1');
  // le défi se lance tout de suite, sur le rythme du jour
  await page.evaluate(() => { const v = window.__gm.vr(); window.__gm.vrApi.ssPick(3); v.menuPress('ssmenu'); v.menuPress('ssgo'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect(await page.evaluate(() => window.__ss.rh())).toBe(await page.evaluate(() => window.__pc.gm().rh));
});

test('série douce : un jour de repos ne casse pas la série', async ({ page }) => {
  await page.evaluate(() => {
    const k = (n) => { const y = new Date(Date.now() - n * 864e5); return y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0'); };
    localStorage.setItem('poumtchak.serie', JSON.stringify({ streak: 5, last: k(2), xp: 100, day: k(2), n: 2, goal: 2 }));
  });
  await page.reload();
  await rubrique(page, 'Accueil');
  await expect(page.locator('[data-ser]').first()).toContainText('5');
  await expect(page.locator('.ser-warn').first()).toContainText('Un jour de repos');
});

test('aperçu VR : sans MIDI, le micro juge le moment du coup sur la note attendue', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => (window.__gm.vr() ? window.__gm.vr().debug() : {}));
  await expect.poll(async () => (await vr()).placed).toBe(true);
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  await page.evaluate(() => window.__gm.micHit(0.01));
  const sc = await page.evaluate(() => window.__gm.sc());
  expect(sc.perfect + sc.good).toBe(1);
});

test('aperçu VR : « Jouer 5 minutes » sur l\'accueil entre dans le casque et lance la séance tout seul', async ({ page }) => {
  test.setTimeout(60_000);
  await page.evaluate(() => localStorage.setItem('poumtchak.bienvenue', '1'));
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Accueil');
  await expect(page.locator('#acPlayT')).toContainText('Jouer 5 minutes');
  await page.locator('#acPlay').click();
  const vr = () => page.evaluate(() => (window.__gm.vr() ? window.__gm.vr().debug() : {}));
  await expect.poll(async () => (await vr()).placed, { timeout: 15_000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
  expect((await vr()).ss).toMatchObject({ dur: 5, i: 0 });
});
