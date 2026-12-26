// Jouer un chant de mémoire : les notes s'effacent, et une façon de jouer différente mais juste compte.
const { test, expect, rubrique } = require('./outils/base');

async function lancer(page, mode) {
  await rubrique(page, 'Jeux');
  await page.locator('#gmGames [data-v="couloirs"]').click();
  await page.locator('#gmFree').selectOption('chant:libre-1093728');
  await expect(page.locator('#gmMemRow')).toBeVisible();
  await page.locator('#gmMem').getByRole('button', { name: mode }).click();
  await page.locator('#gmLanes').getByRole('button', { name: 'Un par fût' }).click();
  await page.locator('#gmLv').getByRole('button', { name: 'Beaucoup' }).click();
  await page.locator('#gmTol').getByRole('button', { name: 'Sans échec' }).click();
  await page.locator('#gmGo').click();
  await expect(page.locator('#gm')).toBeVisible({ timeout: 10_000 });
}

/* Joue au fil du chant les notes des `sec` premières secondes selon `jeu(note, i)` → {lane,id,dt} ou null, puis laisse passer le temps. */
async function jouer(page, sec, jeu) {
  return page.evaluate(async ({ sec, src }) => {
    const f = new Function('n', 'i', 'L', 'return (' + src + ')(n, i, L)');
    const M = window.__gm.mem, L = M.lanes(), t0 = M.first(), ns = M.notes().filter((n) => n.t >= t0 && n.t < t0 + sec);
    let i = 0;
    for (const n of ns) {
      const h = f(n, i++, L);
      while (window.__gm.now() < n.t - 0.02) await new Promise((r) => setTimeout(r, 5));
      if (h) M.pad(h.lane, n.t + (h.dt || 0), h.id);
    }
    const fin = t0 + sec + 0.6;
    while (window.__gm.now() < fin) await new Promise((r) => setTimeout(r, 50));
    return { ns, notes: M.notes().filter((n) => n.t >= t0 && n.t < t0 + sec), sc: M.st().sc };
  }, { sec, src: jeu.toString() });
}

test('de mémoire : rien ne se voit, une autre cymbale compte, un charley simplifié aussi, la caisse claire sur un tom non', async ({ page }) => {
  test.setTimeout(90_000);
  await lancer(page, 'De mémoire');
  const st = await page.evaluate(() => window.__gm.mem.st());
  expect(st.on).toBe(true);
  expect(st.vis).toBe(0);
  const r = await jouer(page, 10, (n, i, L) => {
    const cym = ['tss', 'tchaa', 'ding', 'psch', 'pchi'];
    if (cym.includes(n.id)) {
      if (i % 2) return null; // une cymbale sur deux, sans perdre la pulse
      const ride = L.indexOf('ding'), crash = L.indexOf('psch');
      const lane = L[n.lane] === 'ding' ? crash : ride;
      return { lane, id: L[lane] };
    }
    if (n.id === 'tchak' && !window.__tomDone) { window.__tomDone = 1; return { lane: L.indexOf('doum'), id: 'doum' }; }
    return { lane: n.lane, id: L[n.lane] };
  });
  const cymN = r.ns.filter((n) => ['tss', 'tchaa', 'ding', 'psch', 'pchi'].includes(n.id)).length;
  expect(cymN).toBeGreaterThan(4);
  expect(r.sc.vari).toBeGreaterThan(1);
  expect(r.sc.simp).toBeGreaterThan(0);
  // la caisse claire jouée sur un tom : une vraie erreur (un coup en trop, la note ratée)
  expect(r.sc.extra).toBeGreaterThanOrEqual(1);
  expect(r.notes.filter((n) => n.id === 'tchak' && n.res === 'miss').length).toBeGreaterThanOrEqual(1);
  await page.evaluate(() => window.__gm.pls.end());
  await expect(page.locator('#mnRes .gm-mem')).toContainText('Joué à ta façon');
  await expect(page.locator('#mnRes .gm-mem')).toContainText('variante');
});

test('un coup en plus dans le rythme est un ajout juste, hors du rythme il est en trop', async ({ page }) => {
  test.setTimeout(90_000);
  await lancer(page, 'De mémoire');
  const r = await page.evaluate(async () => {
    const M = window.__gm.mem, L = M.lanes(), t0 = M.first(), ns = M.notes().filter((n) => n.t >= t0 && n.t < t0 + 6);
    for (const n of ns) { while (window.__gm.now() < n.t - 0.02) await new Promise((r) => setTimeout(r, 5)); M.pad(n.lane, n.t, L[n.lane]); }
    const B = window.__gm.chart().beats, i = B.findIndex((b) => b.t > t0 + 5.6), d = B[i + 1].t - B[i].t, tom = L.indexOf('tim');
    const sc = M.st().sc, o0 = sc.orn, e0 = sc.extra;
    M.pad(tom, B[i].t + d / 4, 'tim');          // sur la double croche : juste
    const o1 = M.st().sc.orn;
    M.pad(tom, B[i + 1].t + d * 0.13, 'tim');   // entre deux doubles croches : en trop
    return { orn: o1 - o0, extra: M.st().sc.extra - e0 };
  });
  expect(r.orn).toBe(1);
  expect(r.extra).toBe(1);
});

test('« s\'effacent peu à peu » : une bonne partie fait passer le chant à l\'étape suivante', async ({ page }) => {
  test.setTimeout(90_000);
  await lancer(page, 'S\'effacent peu à peu');
  const st = await page.evaluate(() => window.__gm.mem.st());
  expect(st.s).toBe(1);
  expect(st.v).toBeCloseTo(0.6);
  await jouer(page, 5, (n, i, L) => ({ lane: n.lane, id: L[n.lane] }));
  await page.evaluate(() => window.__gm.pls.end());
  await expect(page.locator('#mnRes .gm-mem')).toContainText('étape 2 sur 4');
  const m = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.memoire')));
  expect(m['libre-1093728'].s).toBe(2);
});

test('partition visible : rien ne change, et le bilan propose de rejouer en effaçant les notes', async ({ page }) => {
  test.setTimeout(90_000);
  await lancer(page, 'Toutes les notes');
  expect((await page.evaluate(() => window.__gm.mem.st())).on).toBe(false);
  await jouer(page, 4, (n, i, L) => ({ lane: n.lane, id: L[n.lane] }));
  await page.evaluate(() => window.__gm.pls.end());
  await page.locator('#gmResMem').click();
  await expect(page.locator('#gm')).toBeVisible({ timeout: 10_000 });
  expect((await page.evaluate(() => window.__gm.mem.st())).on).toBe(true);
});
