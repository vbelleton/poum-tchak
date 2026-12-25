// Mon coach : après une partie, ce qui était bien, UN point à travailler, les progrès, la suite.
// Les phrases viennent des coups mesurés : on vérifie qu'elles disent ce que les données montrent.
const { test, expect, rubrique } = require('./outils/base');

/** 8 mesures de 2 s, une note toutes les 0,5 s (grosse caisse sur les temps 1 et 3, caisse claire sur 2 et 4). */
const partie = (rate) => {
  const bars = Array.from({ length: 9 }, (_, i) => i * 2);
  const notes = [];
  for (let b = 0; b < 8; b++) for (let k = 0; k < 4; k++) {
    const t = b * 2 + k * 0.5, id = k % 2 ? 'tchak' : 'poum';
    const r = rate(b, k, id);
    notes.push(r === null ? { t, id, res: 'miss' } : { t, id, res: 'perfect', at: t + r / 1000 });
  }
  return { bars, notes };
};

test('un passage raté est nommé, avec le fût en cause, et se travaille en boucle', async ({ page }) => {
  const co = await page.evaluate((o) => window.__gm.coach(o), {
    ...partie((b, k, id) => (b >= 4 && b <= 5 && id === 'poum' ? null : 3)), pct: 80, bpm: 100, extra: 0, prev: [], loopable: true,
  });
  const txt = (k) => co.lines.find((l) => l.k === k).t;
  expect(txt('bien')).toContain('Les mesures 1 à 4');
  expect(txt('travail')).toContain('Les mesures 5 à 6');
  expect(txt('travail')).toContain('grosse caisse');
  expect(txt('progres')).toContain('Première partie');
  expect(co.loop).toEqual({ bar: 4, len: 2 });
  expect(txt('ensuite')).toContain('en boucle');
});

test('tout juste mais de plus en plus tôt : le coach dit que tu accélères', async ({ page }) => {
  const co = await page.evaluate((o) => window.__gm.coach(o), {
    ...partie((b) => -b * 8), pct: 95, bpm: 100, extra: 0, prev: [{ pct: 80, bpm: 90 }], loopable: false,
  });
  const txt = (k) => co.lines.find((l) => l.k === k).t;
  expect(txt('travail')).toContain('Tu accélères');
  expect(txt('progres')).toContain('+15 %');
  expect(co.loop).toBeNull();
});

test('le passage qui coinçait la dernière fois : on voit s\'il va mieux', async ({ page }) => {
  const co = await page.evaluate((o) => window.__gm.coach(o), {
    ...partie(() => 2), pct: 98, bpm: 100, extra: 0, prev: [{ pct: 50, bpm: 100 }, { pct: 70, bpm: 100, wk: [4, 2, 40] }], loopable: true,
  });
  const p = co.lines.find((l) => l.k === 'progres').t;
  expect(p).toContain('Depuis ta première partie : 50 % → 98 %');
  expect(p).toContain('les mesures 5 à 6) : 40 % → 100 %');
  expect(co.lines.find((l) => l.k === 'travail').t).toContain('Rien de net');
});

test('trop peu de notes : pas de faux bilan', async ({ page }) => {
  const co = await page.evaluate(() => window.__gm.coach({ notes: [{ t: 0, id: 'poum', res: 'perfect', at: 0 }], bars: [0, 2], pct: 100, prev: [] }));
  expect(co.lines).toHaveLength(1);
  expect(co.lines[0].t).toContain('Trop peu de notes');
});

test('Couloirs : le bilan montre Mon coach, visible sans déplier le détail', async ({ page }) => {
  test.setTimeout(60_000);
  await rubrique(page, 'Jeux');
  await page.locator('#gmGames [data-v="couloirs"]').click();
  await page.locator('#gmLv').getByRole('button', { name: 'Peu' }).click();
  for (let i = 0; i < 25; i++) await page.locator('#gmUp').click();
  await page.locator('#gmGo').click();
  await expect(page.locator('#gm')).toBeVisible();
  await page.evaluate(async () => {
    const cv = document.querySelector('#gmCv'), r = cv.getBoundingClientRect(), g = window.__gm, larg = r.width / g.voies();
    for (const note of g.notes()) {
      if (note.t < g.debut()) continue;
      while (g.on() && g.now() < note.t) await new Promise((f) => setTimeout(f, 2));
      if (!g.on()) break;
      cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + larg * (note.lane + 0.5), clientY: r.top + 300 }));
    }
  });
  const coach = page.locator('#mnRes #gmCoach');
  await expect(coach).toBeVisible({ timeout: 8000 });
  await expect(coach).toContainText('Réussi');
  await expect(coach).toContainText('À travailler');
  await expect(coach).toContainText('première partie notée');
});

test('aperçu VR : le panneau Mon coach s\'affiche après une partie', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => { const v = window.__gm.vr(); return v && v.debug(); });
  await expect.poll(async () => (await vr())?.placed).toBe(true);
  await page.evaluate(() => { const v = window.__gm.vr(); v.menuPress('lvl:facile'); v.menuPress('tol:sansechec'); v.menuPress('play'); });
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  await page.evaluate(async () => {
    const g = window.__gm, v = g.vr();
    for (const note of g.notes().slice(0, 30)) {
      while (g.on() && g.now() < note.t - 0.008) await new Promise((f) => setTimeout(f, 2));
      v.simStrike(note.lane);
    }
    await new Promise((f) => setTimeout(f, 300));
    g.vrApi.gm.ended = true; g.pls.fin();
  });
  await expect.poll(async () => (await vr()).coShown).toBe(true);
  expect((await vr()).coText).toContain('Mon coach');
  expect((await vr()).coText).toContain('Réussi');
});
