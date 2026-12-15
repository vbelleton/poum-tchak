// Tempo stable (louange) : clic qui se tait, dérive mesurée, progression (3 réussites à 85 % = +5 BPM), historique dans Mes progrès.
const { test, expect, rubrique } = require('./outils/base');

test('aperçu VR : « Clic 1 mesure sur 2 », la dérive est mesurée et la progression avance', async ({ page }) => {
  test.setTimeout(90_000);
  await page.evaluate(() => localStorage.setItem('poumtchak.vr.exo', JSON.stringify({ id: 't4', rep: 4 })));
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  const vr = () => page.evaluate(() => (window.__gm.vr() ? window.__gm.vr().debug() : {}));
  await expect.poll(async () => (await vr()).placed).toBe(true);
  const o = await page.evaluate(() => window.__gm.vrApi.exoOpts());
  expect(o.id).toBe('t4');
  expect(o.prog).toMatch(/75 BPM · objectif 120 · 0\/3/);
  const joue = async (pente) => {
    await page.evaluate(() => window.__gm.vr().menuPress('explay'));
    await expect.poll(() => page.evaluate(() => window.__gm.on()), { timeout: 15_000 }).toBe(true);
    const clics = await page.evaluate(() => window.__gm.clics());
    expect(clics.filter((c) => c.mute).length).toBeGreaterThan(10);
    await page.evaluate((k) => {
      const c = window.__gm.chart();
      c.notes.forEach((n) => { let b = 0; while (b + 1 < c.bars.length && c.bars[b + 1] <= n.t + 1e-6) b++; n.done = true; n.res = 'perfect'; n.at = n.t - k * b; });
      Object.assign(window.__gm.sc(), { perfect: 30, good: 0, approx: 0, miss: 0, extra: 0 });
      window.__gm.pls.end();
    }, pente);
    await expect.poll(async () => (await vr()).result && (await vr()).result.prog).toBeTruthy();
    return (await vr()).result.prog;
  };
  // chaque mesure 8 ms plus tôt : on accélère
  expect(await joue(0.008)).toMatch(/poussé.*1\/3/);
  expect(await joue(0)).toMatch(/Tempo tenu.*2\/3/);
  expect(await joue(0)).toMatch(/niveau suivant, 80 BPM/);
  expect((await page.evaluate(() => window.__gm.vrApi.exoOpts())).prog).toMatch(/80 BPM/);
  await page.evaluate(() => window.__gm.vr().exit());
  await expect(page.locator('#prTempo')).toContainText('Départ 75 BPM → maintenant 80 BPM');
  const h = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.prog')).t4.hist);
  expect(h).toHaveLength(3);
  expect(h[0].ms).toBeLessThan(-30);
});
