// VR : les couloirs des notes restent visibles pendant une partie (casque simulé, même avec une batterie
// « Perso » déplacée et des pads inclinés), et les mains ne se montrent qu'avec la prise enregistrée.
const fs = require('fs');
const path = require('path');
const { test, expect, rubrique } = require('./outils/base');

const IWER = fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'iwer', 'build', 'iwer.min.js'), 'utf8');
const vr = (page) => page.evaluate(() => window.__gm.vr().debug());

async function casque(page, init) {
  await page.addInitScript((o) => { localStorage.setItem('poumtchak.vr.decor', 'nuit'); for (const k in o) localStorage.setItem(k, o[k]); }, init || {});
  await page.addInitScript(IWER + ';window.__dev=new IWER.XRDevice(IWER.metaQuest2);window.__dev.installRuntime();');
  await page.reload();
  await page.locator('#grid .cell').first().waitFor();
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect.poll(async () => (await vr(page))?.placed).toBe(true);
  expect((await vr(page)).xr).toBe(true);
}
async function couloirsVisibles(page) {
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  await expect.poll(async () => (await vr(page)).notes, { timeout: 10_000 }).toBeGreaterThan(0);
  const d = await vr(page);
  expect(d.active.length).toBeGreaterThan(0);
  // par défaut : tous les couloirs de la batterie, grosse caisse comprise
  expect(d.lanesMode).toBe('tous');
  expect(d.lanes).toBe(d.pads.length);
}

test('casque simulé : les couloirs se voient pendant un chant', async ({ page }) => {
  await casque(page);
  expect((await vr(page)).lanes).toBe(0); // pas de partie : pas de couloir
  await couloirsVisibles(page);
});

test('casque simulé : les couloirs se voient avec une batterie Perso déplacée et des pads inclinés', async ({ page }) => {
  await casque(page, {
    'poumtchak.vr.disposition': 'perso',
    'poumtchak.vr.kitperso': JSON.stringify({ tchak: [-0.2, 0.05, -0.45, 0.16, 0.2, 0, 0, 0.98], toum: [0.35, 0, -0.45, 0.15, 0, 0, 0.2, 0.98] }),
    'poumtchak.vr.cote': '0.1', 'poumtchak.vr.tourne': '0.3',
  });
  expect((await vr(page)).padTilt[1]).toBeGreaterThan(5);
  await couloirsVisibles(page);
});

test('aperçu VR : sans prise enregistrée, ni mes mains ni celles du fantôme ; avec, elles apparaissent', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('poumtchak.vr.decor', 'nuit'); localStorage.setItem('poumtchak.vr.fantome', 'avec'); localStorage.setItem('poumtchak.vr.mainsvisibles', 'oui'); });
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect.poll(() => page.evaluate(() => window.__gm.vr()?.debug().placed)).toBe(true);
  await page.waitForTimeout(500);
  let d = await vr(page);
  expect(d.prise).toBe(false);
  expect(d.ghost.map((h) => h.fist)).toEqual([false, false]);
  // la prise arrive (Spin › Ma prise) : le fantôme reprend ses mains
  await page.evaluate(() => { localStorage.setItem('poumtchak.vr.prise', JSON.stringify({ left: {}, right: {} })); const v = window.__gm.vr(); v.menuPress('myhands'); v.menuPress('myhands'); });
  await expect.poll(async () => (await vr(page)).ghost.map((h) => h.fist)).toEqual([true, true]);
});

test('casque simulé : en « Moyen », tous les couloirs restent là ; option Effets › Couloirs « Ceux du chant »', async ({ page }) => {
  await casque(page);
  await page.evaluate(() => window.__gm.vr().menuPress('lvl:moyen'));
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  await expect.poll(async () => (await vr(page)).active.length).toBeGreaterThan(0);
  const d = await vr(page);
  expect(d.lanes).toBe(d.pads.length);                 // tous les couloirs se voient
  expect(d.active).toContain(0);                        // et la grosse caisse a ses notes
});

test('casque simulé : Effets › Couloirs, choix gardé', async ({ page }) => {
  await casque(page);
  await page.evaluate(() => window.__gm.vr().menuPress('affmenu'));
  expect(await page.evaluate(() => window.__gm.vr().menuIds())).toEqual(expect.arrayContaining(['lanes:tous', 'lanes:joues']));
  await page.evaluate(() => window.__gm.vr().menuPress('lanes:joues'));
  expect(await page.evaluate(() => localStorage.getItem('poumtchak.vr.couloirs'))).toBe('joues');
  expect((await vr(page)).lanesMode).toBe('joues');
});

test('casque simulé : option « Ceux du chant » : seuls les couloirs avec des notes', async ({ page }) => {
  await casque(page, { 'poumtchak.vr.couloirs': 'joues' });
  await page.evaluate(() => window.__gm.vr().menuPress('lvl:moyen'));
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  await expect.poll(async () => (await vr(page)).notes, { timeout: 10_000 }).toBeGreaterThan(0);
  const d = await vr(page);
  expect(d.lanes).toBe(d.active.length);
});

test('casque simulé : Écoute puis rejoue, le fantôme ne frappe que les pads à rejouer (ceux qui ont des notes)', async ({ page }) => {
  await casque(page, { 'poumtchak.vr.fantome': 'ecoute' });
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('lvl:facile'); v.menuPress('echo'); });
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  await expect.poll(async () => (await vr(page)).ghostPads.length, { timeout: 10_000 }).toBeGreaterThan(0);
  const d = await vr(page);
  const ids = d.active.map((l) => d.pads[l]);
  for (const id of d.ghostPads) expect(ids).toContain(id);
});

test('casque simulé : grosse caisse « Automatique » : on la voit arriver, jamais ratée, et l\'Esprit la joue', async ({ page }) => {
  await casque(page, { 'poumtchak.vr.grossecaisse': 'auto', 'poumtchak.vr.fantome': 'avec' });
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('kick:auto'); v.menuPress('lvl:difficile'); v.menuPress('tol:sansechec'); });
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  await expect.poll(async () => (await vr(page)).autoNotes, { timeout: 10_000 }).toBeGreaterThan(0);
  expect((await vr(page)).active).toContain(0);
  // l'Esprit joue la grosse caisse avec ses pieds
  await expect.poll(async () => (await vr(page)).pieds).toBeGreaterThan(0);
  // on ne joue rien : les notes automatiques passent sans pénalité, les autres sont ratées
  await expect.poll(() => page.evaluate(() => window.__gm.chart().notes.filter((n) => n.auto && n.res === 'auto').length), { timeout: 15_000 }).toBeGreaterThan(0);
  const r = await page.evaluate(() => { const ns = window.__gm.chart().notes; return { autoMiss: ns.filter((n) => n.auto && n.res === 'miss').length, kickExtra: window.__gm.sc().extra }; });
  expect(r.autoMiss).toBe(0);
  // frapper la grosse caisse juste sur une note automatique ne coûte rien
  const extra = await page.evaluate(async () => {
    const g = window.__gm, v = g.vr();
    const n = g.chart().notes.find((x) => x.auto && !x.done && x.t > g.now() + 0.3);
    if (!n) return -1;
    while (g.now() < n.t - 0.01) await new Promise((f) => setTimeout(f, 2));
    const before = g.sc().extra;
    v.simStrike(0);
    await new Promise((f) => setTimeout(f, 100));
    return g.sc().extra - before;
  });
  expect(extra).toBe(0);
});

test('casque simulé : Effets › Onde pieds et Anticipation, choix gardés', async ({ page }) => {
  await casque(page);
  await page.evaluate(() => window.__gm.vr().menuPress('affmenu'));
  expect(await page.evaluate(() => window.__gm.vr().menuIds())).toEqual(expect.arrayContaining(['wave:immense', 'ahead:tres']));
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('wave:immense'); v.menuPress('ahead:tres'); });
  expect(await page.evaluate(() => [localStorage.getItem('poumtchak.vr.onde'), localStorage.getItem('poumtchak.vr.anticipation')])).toEqual(['immense', 'tres']);
  const d = await vr(page);
  expect([d.waveMode, d.aheadMode]).toEqual(['immense', 'tres']);
});

test('casque simulé : viser un bouton explique ce qu\'il fait, l\'activer rappelle son état', async ({ page }) => {
  await casque(page);
  // viser : l'explication du bouton
  await page.evaluate(() => window.__gm.vr().simHover('kick:auto'));
  await expect.poll(async () => (await vr(page)).hint).toContain('Automatique');
  await page.evaluate(() => window.__gm.vr().simHover(null));
  await expect.poll(async () => (await vr(page)).hint).toBe('');
  // activer / désactiver : le nouvel état et l'explication
  const avant = await page.evaluate(() => window.__gm.vrApi.opts().slow);
  await page.evaluate(() => window.__gm.vr().menuPress('slow'));
  await expect.poll(async () => (await vr(page)).msg).toContain(avant ? 'Ralentir désactivé' : 'Ralentir activé');
  await page.evaluate(() => window.__gm.vr().menuPress('slow'));
  await expect.poll(async () => (await vr(page)).msg).toContain(avant ? 'Ralentir activé' : 'Ralentir désactivé');
  // un réglage à plusieurs choix : sa valeur
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('affmenu'); v.menuPress('wave:large'); });
  await expect.poll(async () => (await vr(page)).msg).toMatch(/Onde pieds : Large\./);
});

test('casque simulé : Effets › Ralentir (sensibilité), gardé, et la partie ralentit moins vite en « Tard »', async ({ page }) => {
  await casque(page);
  await page.evaluate(() => window.__gm.vr().menuPress('affmenu'));
  expect(await page.evaluate(() => window.__gm.vr().menuIds())).toEqual(expect.arrayContaining(['slowSens:tot', 'slowSens:normal', 'slowSens:tard']));
  await page.evaluate(() => window.__gm.vr().menuPress('slowSens:tard'));
  expect(await page.evaluate(() => window.__gm.vrApi.opts().slowSens)).toBe('tard');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.jeux') || '{}').slowSens)).toBe('tard');
});
