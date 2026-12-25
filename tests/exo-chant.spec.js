// Un exercice du prof relié au passage d'un chant qui lui ressemble, puis l'exercice et le passage à la suite.
const { test, expect, rubrique } = require('./outils/base');

const G = (spec) => { const g = {}; ['poum', 'tchak', 'tim', 'doum', 'toum', 'tss', 'tchaa', 'psch'].forEach((id) => { g[id] = new Array(16).fill(0); (spec[id] || []).forEach((i) => { g[id][i] = 1; }); }); return g; };
const E16 = [0, 2, 4, 6, 8, 10, 12, 14];
const BASE = { name: 'Alexis rythme de base', meter: '44', swing: false, bars: [G({ poum: [0, 8], tchak: [4, 12], tss: E16 })] };
const BIZARRE = { name: 'Alexis bizarre', meter: '44', swing: false, bars: [G({ poum: [1, 7, 11], tchak: [3, 9, 14], tss: [5, 13] })] };

test('un vrai rythme trouve son passage, un rythme sans ressemblance ne dit rien, et on enchaîne', async ({ page }) => {
  await page.evaluate((L) => localStorage.setItem('poumtchak.exos', JSON.stringify(L)), [BASE, BIZARRE]);
  await page.reload();
  await rubrique(page, 'Mots');
  const li = page.locator('#exoList li');
  await expect(li.nth(0).locator('.exm')).toContainText('Te sert pour', { timeout: 20000 });
  await expect(li.nth(0).locator('.exm')).toContainText('revient');
  await expect(li.nth(1).locator('.exm')).toHaveCount(0);
  const m = await page.evaluate((e) => window.__exm.find(e), BIZARRE);
  expect(m).toBeNull();

  await li.nth(0).getByRole('button', { name: /puis le passage/ }).click();
  await expect(page.locator('#gm')).toBeVisible();
  const nx = await page.evaluate(() => window.__exm.next());
  expect(nx.exo).toBe('Alexis rythme de base');
  // fin de l'exercice : le bouton du passage apparaît dans le bilan et lance la boucle de Pratique
  await page.evaluate(() => { window.__exm.halt(); window.__exm.sheet('<div class="row pr-btns"></div>'); window.__exm.after(); });
  await page.locator('#exmGo').click();
  await expect(page.locator('#pgT')).toHaveText("M'entraîner");
  await expect.poll(() => page.evaluate(() => !!(window.__gm && window.__gm.loop())), { timeout: 15000 }).toBe(true);
  const lp = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.boucle')));
  expect(lp.id).toBe(nx.id);
  expect(lp.bar).toBe(nx.bar);
});

test('le chant du prochain culte passe avant un chant libre aussi ressemblant', async ({ page }) => {
  const r = await page.evaluate(async (e) => {
    const X = window.__exm, free = X.songs().find((s) => s.free && s.id === 'libre-1192252') || X.songs().find((s) => s.free);
    await X.notes(free);
    // un chant importé fabriqué : la même batterie qu'un chant libre, mais au prochain culte
    const fake = { ...free, id: 'culte-fabrique', title: 'Chant du culte', free: undefined, notes: free.notes.slice() };
    X.addSong(fake);
    window.dmNext = () => ['culte-fabrique'];
    return { id: await X.findSong(e), base: free.id };
  }, BASE);
  expect(r.id).toBe('culte-fabrique');
});
