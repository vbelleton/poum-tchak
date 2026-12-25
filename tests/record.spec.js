// Contre mon record : la meilleure partie d'un rythme est gardée, et la suivante voit en direct
// si elle est devant ou derrière, puis le bilan dit si le record est battu.
const { test, expect, rubrique } = require('./outils/base');

/** Tape les notes à leur instant ; `garder(i)` choisit lesquelles (les autres sont ratées exprès). */
async function jouer(page, garder) {
  return page.evaluate(async (src) => {
    const keep = new Function('i', 'return ' + src);
    const cv = document.querySelector('#gmCv'), r = cv.getBoundingClientRect();
    const notes = window.__gm.notes(), larg = r.width / window.__gm.voies(), vus = new Set();
    let i = 0;
    for (const note of notes) {
      const k = i++;
      if (note.t < window.__gm.debut() || !keep(k)) continue;
      while (window.__gm.on() && window.__gm.now() < note.t) {
        const t = document.querySelector('#gmRace');
        if (t && !t.hidden) vus.add(t.textContent.replace(/\d+/g, 'N'));
        await new Promise((f) => setTimeout(f, 2));
      }
      if (!window.__gm.on()) break;
      cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + larg * (note.lane + 0.5), clientY: r.top + 300 }));
    }
    while (window.__gm.on()) await new Promise((f) => setTimeout(f, 20));
    return [...vus];
  }, garder);
}

test('rejouer contre sa meilleure partie : devant, puis record battu', async ({ page }) => {
  test.setTimeout(90_000);
  await rubrique(page, 'Jeux');
  await page.locator('#gmGames [data-v="couloirs"]').click();
  await page.locator('#gmLv').getByRole('button', { name: 'Peu' }).click();
  await page.locator('#gmTol').getByRole('button', { name: 'Sans échec' }).click();
  for (let i = 0; i < 25; i++) await page.locator('#gmUp').click();
  await expect(page.locator('#gmBpm')).toHaveText('215 BPM');

  // 1re partie : trois notes sur quatre, pas encore de record à battre
  await page.locator('#gmGo').click();
  await expect(page.locator('#gm')).toBeVisible();
  expect(await jouer(page, 'i % 4 !== 3')).toEqual([]);
  await expect(page.locator('#mnRes')).toContainText('Partie gardée');
  const rec = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.record')));
  const k = Object.keys(rec);
  expect(k).toHaveLength(1);
  expect(k[0]).toMatch(/^couloirs\|rock\|facile\|sansechec\|215/);

  // 2e partie, mêmes réglages, toutes les notes : on passe devant, et le bilan le dit
  await page.locator('#gmResX').click();
  await page.locator('#gmLv').getByRole('button', { name: 'Peu' }).click();
  await page.locator('#gmGo').click();
  await expect(page.locator('#gm')).toBeVisible();
  const vus = await jouer(page, 'true');
  expect(vus).toContain('Record à battre : N');
  expect(vus).toContain('▲ N devant ton record');
  await expect(page.locator('#mnRes')).toContainText('Record battu de');
  const rec2 = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.record')));
  expect(Object.values(rec2)[0].pts).toBeGreaterThan(Object.values(rec)[0].pts);
});
