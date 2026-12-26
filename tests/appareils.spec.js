const { test, expect, rubrique } = require('./outils/base');
const { fichierChant } = require('./outils/chant');
// Mes autres appareils : chants importés et progression passent d'un appareil à l'autre avec un code à 6 chiffres.
// Deux appareils = deux contextes de navigateur (mémoires séparées). PeerJS est remplacé par un faux
// dont les messages passent par le test (les morceaux de son voyagent en base64).

const fauxPeer = () => {
  const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const enc = (d) => (d && d.b instanceof ArrayBuffer ? { ...d, b: { __ab: b64(new Uint8Array(d.b)) } } : d);
  const dec = (d) => (d && d.b && d.b.__ab ? { ...d, b: Uint8Array.from(atob(d.b.__ab), (c) => c.charCodeAt(0)).buffer } : d);
  class Bus { constructor() { this.h = {}; } on(e, f) { (this.h[e] = this.h[e] || []).push(f); } emit(e, ...a) { (this.h[e] || []).forEach((f) => f(...a)); } }
  const peers = {};
  class Conn extends Bus {
    constructor(peer, remote) { super(); this.peer = peer; this.remote = remote; peer.conns.push(this); }
    send(d) { window.__fpOut({ t: 'data', to: this.remote, from: this.peer.id, d: enc(d) }); }
    close() {}
  }
  class Peer extends Bus {
    constructor(id) { super(); this.id = id || 'anon-' + Math.random(); this.conns = []; peers[this.id] = this; window.__fpOut({ t: 'reg', id: this.id }); setTimeout(() => this.emit('open', this.id), 10); }
    connect(id) { const c = new Conn(this, id); setTimeout(() => window.__fpOut({ t: 'connect', to: id, from: this.id }), 20); return c; }
    destroy() { delete peers[this.id]; }
  }
  window.__fpIn = (m) => {
    const p = peers[m.to]; if (!p) return;
    if (m.t === 'nope') { p.emit('error', { type: 'peer-unavailable' }); return; }
    if (m.t === 'connect') { const c = new Conn(p, m.from); p.emit('connection', c); setTimeout(() => { c.emit('open'); window.__fpOut({ t: 'ok', to: m.from, from: p.id }); }, 10); }
    else if (m.t === 'ok') { const c = p.conns.find((x) => x.remote === m.from); if (c) c.emit('open'); }
    else if (m.t === 'data') { const c = p.conns.find((x) => x.remote === m.from); if (c) c.emit('data', dec(m.d)); }
  };
  window.peerjs = { Peer };
};

async function relier(pages) {
  const ou = {};
  for (const p of pages) {
    await p.exposeFunction('__fpOut', async (m) => {
      if (m.t === 'reg') { ou[m.id] = p; return; }
      const cible = ou[m.to];
      if (!cible) { if (m.t === 'connect') await p.evaluate((x) => window.__fpIn(x), { t: 'nope', to: m.from }); return; }
      await cible.evaluate((x) => window.__fpIn(x), m).catch(() => {});
    });
    await p.addInitScript(fauxPeer);
  }
}

test('les chants et la progression passent d\'un appareil à l\'autre, sans rien perdre', async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000);
  test.skip(test.info().project.name !== 'telephone', 'le premier appareil est un téléphone');
  // le téléphone : un chant importé, une playlist, deux leçons du parcours, une petite série
  const tel = page;
  const ctxB = await browser.newContext({ baseURL, locale: 'fr-FR', isMobile: false, hasTouch: false, viewport: { width: 1280, height: 900 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36' });
  const pc = await ctxB.newPage();
  const erreursPc = []; pc.on('pageerror', (e) => erreursPc.push(e.message));
  await relier([tel, pc]);
  // ce que chaque appareil affiche sous « Mes autres appareils » (le message reste peu de temps : l'appli redémarre)
  const dit = { tel: [], pc: [] };
  for (const [n, p] of [['tel', tel], ['pc', pc]]) {
    p.on('console', (m) => { if (m.text().startsWith('SY ')) dit[n].push(m.text().slice(3)); });
    await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const m = document.getElementById('syMsg'); new MutationObserver(() => console.log('SY ' + m.textContent)).observe(m, { childList: true, characterData: true, subtree: true }); }));
  }
  await tel.evaluate(() => {
    localStorage.setItem('poumtchak.parcours', JSON.stringify({ done: { d1: 1, g1: 1 }, cr: { d1: 2, g1: 3 }, chest: {}, cur: 'gd1', nf: false }));
    localStorage.setItem('poumtchak.serie', JSON.stringify({ streak: 3, last: '2026-12-25', xp: 120, day: '2026-12-25', n: 2, goal: 2 }));
    localStorage.setItem('poumtchak.calib', '{"x":1}');
  });
  await tel.reload();
  await rubrique(tel, 'Jeux');
  await tel.locator('#gmFile').setInputFiles(fichierChant('Chant du téléphone', false, { id: 'chant_tel' }));
  await expect(tel.locator('#gmMsg')).toContainText('1 chant importé');

  // l'ordinateur : un autre chant, plus de points mais une série plus ancienne, une 3e étoile ailleurs
  await pc.goto('index.html');
  await pc.evaluate(() => {
    localStorage.setItem('poumtchak.parcours', JSON.stringify({ done: { d1: 1 }, cr: { d1: 3 }, chest: { 0: 1 }, cur: 'g1', nf: false }));
    localStorage.setItem('poumtchak.serie', JSON.stringify({ streak: 9, last: '2026-12-20', xp: 500, day: '2026-12-20', n: 1, goal: 3 }));
  });
  await pc.reload();
  await rubrique(pc, 'Jeux');
  await pc.locator('#gmFile').setInputFiles(fichierChant('Chant de l\'ordinateur', false, { id: 'chant_pc' }));
  await expect(pc.locator('#gmMsg')).toContainText('1 chant importé');

  // le téléphone affiche un code, l'ordinateur le tape
  await tel.locator('#gmSyGo').click();
  await expect(tel.locator('#pgT')).toHaveText('Réglages');
  await tel.locator('#syShow').click();
  await expect(tel.locator('#syBig')).toBeVisible();
  const code = (await tel.locator('#syBig').textContent()).replace(/\D/g, '');
  expect(code).toMatch(/^\d{6}$/);
  await rubrique(pc, 'Réglages');
  await pc.locator('#syCode').fill(code);
  // la progression a changé des deux côtés : chacun le dit, puis redémarre pour la relire
  const recharges = Promise.all([tel.waitForEvent('load', { timeout: 30_000 }), pc.waitForEvent('load', { timeout: 30_000 })]);
  await pc.locator('#syJoin').click();
  await recharges;
  expect(dit.pc.join('\n')).toContain('Terminé ✓ 1 chant reçu du téléphone. Progression mise à jour');
  expect(dit.tel.join('\n')).toContain('Terminé ✓ 1 chant reçu de l\'ordinateur. Progression mise à jour');

  for (const p of [tel, pc]) {
    const m = await p.evaluate(() => ({ pc: JSON.parse(localStorage.getItem('poumtchak.parcours')), ser: JSON.parse(localStorage.getItem('poumtchak.serie')), calib: localStorage.getItem('poumtchak.calib') }));
    expect(Object.keys(m.pc.done).sort()).toEqual(['d1', 'g1']);
    expect(m.pc.cr).toMatchObject({ d1: 3, g1: 3 });
    expect(m.ser.xp).toBe(500);
    expect(m.ser.last).toBe('2026-12-25');
    expect(m.ser.streak).toBe(3);
    await rubrique(p, 'Jeux');
    await expect(p.locator('#gmCh [data-v="chant:chant_tel"]')).toHaveCount(1);
    await expect(p.locator('#gmCh [data-v="chant:chant_pc"]')).toHaveCount(1);
  }
  // le calage du son reste propre à chaque appareil
  expect(await pc.evaluate(() => localStorage.getItem('poumtchak.calib'))).toBeNull();
  // l'objectif du jour reste celui de chaque appareil
  expect(await pc.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.serie')).goal)).toBe(3);
  expect(erreursPc).toEqual([]);
  await ctxB.close();
});

test('la fusion ne baisse jamais rien', async ({ page }) => {
  const r = await page.evaluate(() => {
    const m = (a, b) => window.__sy.merge(a, b);
    const J = JSON.stringify;
    return {
      absent: m({}, { 'poumtchak.exos': '[{"name":"A"}]' }),
      local: m({ 'poumtchak.jeux': '{"bpm":90}' }, { 'poumtchak.jeux': '{"bpm":120}' }),
      record: m({ 'poumtchak.record': J({ k1: { pts: 900, d: 1 }, k2: { pts: 10, d: 1 } }) }, { 'poumtchak.record': J({ k1: { pts: 500, d: 2 }, k2: { pts: 50, d: 2 }, k3: { pts: 5, d: 2 } }) }),
      prog: m({ 'poumtchak.prog': J({ x: { bpm: 100, wins: 1 } }) }, { 'poumtchak.prog': J({ x: { bpm: 90, wins: 3 }, y: { bpm: 70, wins: 0 } }) }),
      pls: m({ 'poumtchak.playlists': J([{ id: 'p1', name: 'Culte', items: ['chant:a'] }]) }, { 'poumtchak.playlists': J([{ id: 'p1', name: 'Culte', items: ['chant:b', 'chant:a'] }, { id: 'p2', name: 'Noël', items: ['chant:c'] }]) }),
      prog2: m({ 'poumtchak.progres': J({ s: [{ d: 1, g: 'mains' }], trad: { 1: 4 }, place: [] }) }, { 'poumtchak.progres': J({ s: [{ d: 2, g: 'jeux' }, { d: 1, g: 'mains' }], trad: { 1: 2, 2: 1 }, place: [] }) }),
      grv: m({ 'poumtchak.v2': J({ bpm: 80, grooves: [{ n: 'A' }] }) }, { 'poumtchak.v2': J({ bpm: 140, grooves: [{ n: 'A', x: 1 }, { n: 'B' }] }) }),
      rw: m({ 'poumtchak.recompenses': J({ got: { 'son-percus': 1 }, eq: { theme: 'aube', fete: '' }, midi: 3, days: 5, dl: '2026-12-20', lv: 2 }) }, { 'poumtchak.recompenses': J({ got: { 'vr-or': 1 }, eq: { theme: 'nuit', fete: 'notes' }, midi: 12, days: 2, dl: '2026-12-25', lv: 1 }) }),
      src: m({ 'poumtchak.progres': J({ s: [{ d: 1, g: 'jeux', src: 'ecran' }], place: [] }) }, { 'poumtchak.progres': J({ s: [{ d: 2, g: 'jeux', src: 'batterie' }], place: [] }) }),
      skip: m({}, { 'poumtchak.calib': '1', 'poumtchak.relais.code': '123456', 'poumtchak.plis': '{}', autre: 'x' }),
    };
  });
  expect(r.absent).toEqual({ 'poumtchak.exos': '[{"name":"A"}]' });
  expect(r.local).toEqual({});
  expect(JSON.parse(r.record['poumtchak.record'])).toEqual({ k1: { pts: 900, d: 1 }, k2: { pts: 50, d: 2 }, k3: { pts: 5, d: 2 } });
  expect(JSON.parse(r.prog['poumtchak.prog'])).toEqual({ x: { bpm: 100, wins: 1 }, y: { bpm: 70, wins: 0 } });
  expect(JSON.parse(r.pls['poumtchak.playlists'])).toEqual([{ id: 'p1', name: 'Culte', items: ['chant:a', 'chant:b'] }, { id: 'p2', name: 'Noël', items: ['chant:c'] }]);
  const pg = JSON.parse(r.prog2['poumtchak.progres']);
  expect(pg.s).toEqual([{ d: 1, g: 'mains' }, { d: 2, g: 'jeux' }]);
  expect(pg.trad).toEqual({ 1: 4, 2: 1 });
  expect(JSON.parse(r.grv['poumtchak.v2'])).toEqual({ bpm: 80, grooves: [{ n: 'A' }, { n: 'B' }] });
  // récompenses (PR 167) : rien de gagné ne se perd, les couleurs portées restent celles de l'appareil
  expect(JSON.parse(r.rw['poumtchak.recompenses'])).toEqual({ got: { 'vr-or': 1, 'son-percus': 1 }, eq: { theme: 'aube', fete: '' }, midi: 12, days: 5, dl: '2026-12-25', lv: 2 });
  // parties marquées écran / batterie (PR 164) : la marque suit la partie
  expect(JSON.parse(r.src['poumtchak.progres']).s.map((x) => x.src)).toEqual(['ecran', 'batterie']);
  expect(r.skip).toEqual({});
});
