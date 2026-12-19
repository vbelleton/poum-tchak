// Couloirs « Un par fût » : rangés comme la batterie vue de derrière, et des notes dans chaque couloir à tous les niveaux.
const { test, expect, rubrique } = require('./outils/base');
const { fichierChant } = require('./outils/chant');

// Un chant de test qui passe par tous les fûts, un par temps.
const KIT = ['psch', 'tss', 'tchak', 'poum', 'tim', 'doum', 'toum', 'ding'];
const MIDI = { psch: 49, tss: 42, tchak: 38, poum: 36, tim: 48, doum: 45, toum: 43, ding: 51 };
function chantKit() {
  const notes = [];
  for (let i = 0; i < 16; i++) notes.push([2 + i * 0.5, 2 + i * 0.5, i % 8]);
  return fichierChant('Tout le kit', false, { id: 'kit', drums: KIT, notes });
}

async function preparer(page, niveau) {
  await rubrique(page, 'Jeux');
  await page.locator('#gmGames [data-v="couloirs"]').click();
  await page.locator('#gmLanes').getByRole('button', { name: 'Un par fût' }).click();
  await page.locator('#gmFile').setInputFiles(chantKit());
  await expect(page.locator('#gmMsg')).toContainText('1 chant importé');
  await page.locator('#gmLv').getByRole('button', { name: niveau }).click();
}

test.describe('Couloirs : un par fût, dans l\'ordre de la batterie', () => {
  test('« Peu » garde des notes dans les 8 couloirs, rangés crash, charley, caisse claire, grosse caisse, toms, ride', async ({ page }) => {
    await preparer(page, 'Peu');
    await page.locator('#gmGo').click();
    await expect(page.locator('#gm')).toBeVisible();
    const c = await page.evaluate(() => ({ voies: window.__gm.voies(), notes: window.__gm.chart().notes.map((n) => [n.lane, n.id]) }));
    expect(c.voies).toBe(8);
    expect(c.notes.length).toBe(16);
    c.notes.forEach(([lane, id]) => expect(lane).toBe(KIT.indexOf(id)));
    expect(new Set(c.notes.map((n) => n[0])).size).toBe(8);
    await page.keyboard.press('Escape');
  });

  test('« Moyen » aussi : chaque couloir garde ses notes', async ({ page }) => {
    await preparer(page, 'Moyen');
    await page.locator('#gmGo').click();
    await expect(page.locator('#gm')).toBeVisible();
    const lanes = await page.evaluate(() => [...new Set(window.__gm.chart().notes.map((n) => n.lane))].sort());
    expect(lanes).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    await page.keyboard.press('Escape');
  });

  test('avec une batterie électronique, chaque fût compte dans son couloir', async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => {
      const entree = { name: 'Alesis Nitro Max', onmidimessage: null };
      window.__frappe = (note, vel = 100) => entree.onmidimessage
        && entree.onmidimessage({ data: new Uint8Array([0x99, note, vel]), timeStamp: performance.now() });
      navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', entree]]), onstatechange: null });
    });
    await page.reload();
    await preparer(page, 'Beaucoup');
    await page.locator('#gmMidi').click();
    await expect(page.locator('#gmMidi')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#gmGo').click();
    await expect(page.locator('#gm')).toBeVisible();
    await page.evaluate(async (midi) => {
      for (const note of window.__gm.chart().notes.slice()) {
        while (window.__gm.on() && window.__gm.now() < note.t) await new Promise((f) => setTimeout(f, 2));
        if (!window.__gm.on()) break;
        window.__frappe(midi[note.id]);
      }
    }, MIDI);
    await expect(page.locator('#mnRes')).toBeVisible({ timeout: 8000 });
    expect(parseInt((await page.locator('#mnRes').textContent()).match(/(\d+) %/)[1], 10)).toBeGreaterThanOrEqual(80);
  });
});
