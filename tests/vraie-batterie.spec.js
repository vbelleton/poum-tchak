// Ma vraie batterie : l'appli la reconnaît toute seule, propose un défi court lancé en frappant la caisse claire,
// propose de rejouer sur la batterie ce qu'on a réussi à l'écran, et le coach compare écran / VR / batterie.
// La batterie (Alesis Nitro Max) est simulée : une fausse entrée MIDI qu'on « branche » et qu'on frappe.
const { test, expect, rubrique } = require('./outils/base');

/** Fausse batterie MIDI. `branchee` : déjà là à l'ouverture. `autorisee` : le navigateur a déjà dit oui au MIDI. */
async function batterie(page, { branchee = true, autorisee = true, vue = true } = {}) {
  await page.addInitScript(({ branchee, autorisee, vue }) => {
    const entree = { name: 'Alesis Nitro Max', onmidimessage: null };
    const inputs = new Map(branchee ? [['1', entree]] : []);
    const acces = { inputs, onstatechange: null };
    window.__frappe = (note, vel = 100) => entree.onmidimessage && entree.onmidimessage({ data: new Uint8Array([0x99, note, vel]), timeStamp: performance.now() });
    window.__brancher = () => { inputs.set('1', entree); acces.onstatechange && acces.onstatechange({}); };
    navigator.requestMIDIAccess = async () => acces;
    if (navigator.permissions) {
      const q = navigator.permissions.query.bind(navigator.permissions);
      navigator.permissions.query = (d) => (d && d.name === 'midi' ? Promise.resolve({ state: autorisee ? 'granted' : 'prompt' }) : q(d));
    }
    if (vue) localStorage.setItem('poumtchak.midi.vu', '1');
  }, { branchee, autorisee, vue });
  await page.reload();
}

test('batterie déjà autorisée et branchée : le bandeau propose un défi, la caisse claire le lance', async ({ page }) => {
  await batterie(page);
  const bar = page.locator('#bdBar');
  await expect(bar).toBeVisible({ timeout: 6000 });
  await expect(bar).toContainText('Alesis Nitro Max est branchée');
  await expect(bar).toContainText('Frappe la caisse claire');
  // un tom ne lance pas : il rappelle que c'est la caisse claire
  await page.evaluate(() => window.__frappe(48));
  await expect(page.locator('#bdMsg')).toContainText('caisse claire');
  await page.evaluate(() => window.__frappe(38, 110));
  await expect(bar).toBeHidden();
  await expect(page.locator('#gm')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('#gmMidi')).toHaveAttribute('aria-pressed', 'true');
});

test('la crash ferme le bandeau, et il revient quand on rebranche la batterie', async ({ page }) => {
  await batterie(page, { branchee: false });
  const bar = page.locator('#bdBar');
  await page.waitForTimeout(1800);
  await expect(bar).toHaveCount(0);
  await page.evaluate(() => window.__brancher());
  await expect(bar).toBeVisible();
  await page.evaluate(() => window.__frappe(49));
  await expect(bar).toBeHidden();
});

test('jamais autorisée : rien ne s\'ouvre tout seul (pas de demande d\'autorisation au démarrage)', async ({ page }) => {
  await batterie(page, { autorisee: false });
  await page.waitForTimeout(2000);
  await expect(page.locator('#bdBar')).toHaveCount(0);
});

test('réussi à l\'écran → « Rejouer sur ma vraie batterie », puis le coach compare les deux', async ({ page }) => {
  test.setTimeout(90_000);
  await batterie(page, { branchee: true, autorisee: false, vue: false });
  await rubrique(page, 'Jeux');
  await page.locator('#gmGames [data-v="couloirs"]').click();
  await page.locator('#gmTol').getByRole('button', { name: 'Sans échec' }).click();
  // 1re partie au doigt (aucun coup MIDI) : 90 %
  await page.locator('#gmGo').click();
  await expect(page.locator('#gm')).toBeVisible();
  await page.evaluate(() => window.__defi.fin({ perfect: 18, good: 0, approx: 0, miss: 2, extra: 0 }, 100));
  const btn = page.locator('#gmResBatt');
  await expect(btn).toBeVisible();
  let s = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.progres')).s.filter((x) => x.g === 'jeux'));
  expect(s[s.length - 1].src).toBe('ecran');
  await btn.click();
  const bar = page.locator('#bdBar');
  await expect(bar).toBeVisible();
  await expect(bar).toContainText('Prêt sur ta batterie');
  await page.evaluate(() => window.__frappe(38));
  await expect(page.locator('#gm')).toBeVisible({ timeout: 15000 });
  // on joue sur la batterie : quelques coups MIDI, puis la partie se termine à 70 %
  for (let i = 0; i < 6; i++) { await page.evaluate(() => window.__frappe(38)); await page.waitForTimeout(40); }
  await page.evaluate(() => window.__defi.fin({ perfect: 14, good: 0, approx: 0, miss: 6, extra: 0 }, 100));
  s = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.progres')).s.filter((x) => x.g === 'jeux'));
  expect(s[s.length - 1].src).toBe('batterie');
  const co = page.locator('#gmCoach .co-batt');
  await expect(co).toContainText('Vraie batterie');
  await expect(co).toContainText('au mieux à l\'écran');
  // plus de bouton « rejouer sur la batterie » : on y est déjà
  await expect(page.locator('#gmResBatt')).toHaveCount(0);
});

test('le coach : ce que dit la ligne « Vraie batterie » selon les parties gardées', async ({ page }) => {
  const notes = [], bars = Array.from({ length: 9 }, (_, i) => i * 2);
  for (let b = 0; b < 8; b++) for (let k = 0; k < 4; k++) { const t = b * 2 + k * 0.5; notes.push({ t, id: k % 2 ? 'tchak' : 'poum', res: 'perfect', at: t + 0.003 }); }
  const ligne = (o) => page.evaluate((o) => (window.__gm.coach(o).lines.find((l) => l.k === 'batt') || {}).t || '', { notes, bars, bpm: 100, extra: 0, prev: [], loopable: false, ...o });
  expect(await ligne({ pct: 85, src: 'batterie', cmp: { ecran: { best: 88, n: 3 } } })).toContain('passe sur la vraie batterie');
  expect(await ligne({ pct: 60, src: 'batterie', cmp: { vr: { best: 90, n: 2 } } })).toContain('les bras et les pieds rattrapent');
  expect(await ligne({ pct: 70, src: 'batterie', cmp: {} })).toContain('Première partie');
  expect(await ligne({ pct: 92, src: 'vr', cmp: {} })).toContain('branchée sur le casque');
  expect(await ligne({ pct: 70, src: 'ecran', cmp: {} })).toBe('');
  expect(await ligne({ pct: 95, src: 'ecran', cmp: { batterie: { best: 70, n: 1 } } })).toContain('prêt à passer sur la batterie');
});
