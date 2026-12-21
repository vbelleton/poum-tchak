// Premier écran d'un nouveau visiteur : les noms des pads du haut tiennent sur une ligne,
// et le gras des étapes de bienvenue reste dans la phrase.
const { test, expect } = require('./outils/base');

for (const largeur of [320, 360, 390, 412, 768, 1280]) {
  test(`pads du haut : aucun nom coupé à ${largeur} px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 });
    await page.goto('/index.html');
    const coupes = await page.evaluate(() => [...document.querySelectorAll('#kit .ic .w')]
      .filter(w => w.offsetParent)
      .map(w => {
        const r = w.getBoundingClientRect(), b = w.closest('.ic').getBoundingClientRect();
        const lignes = Math.round(r.height / parseFloat(getComputedStyle(w).lineHeight));
        return { mot: w.textContent, lignes, deborde: r.left < b.left - 0.5 || r.right > b.right + 0.5 };
      })
      .filter(x => x.lignes > 1 || x.deborde));
    expect(coupes).toEqual([]);
  });
}

test('bienvenue : « C\'est parti » et « tape quand le point touche la ligne » restent dans leur phrase', async ({ page }) => {
  await page.goto('/index.html');
  const etapes = page.locator('.wl-steps li');
  await expect(etapes.first()).toBeVisible();
  const enLigne = await page.locator('.wl-steps b').evaluateAll(bs => bs.map(b => getComputedStyle(b).display));
  expect(enLigne.length).toBeGreaterThan(0);
  expect(enLigne.every(d => d === 'inline')).toBe(true);
  // La 2e étape tient sur peu de lignes : le point final n'est plus seul sur la sienne.
  const h = await etapes.nth(1).evaluate(li => li.getBoundingClientRect().height / parseFloat(getComputedStyle(li).lineHeight));
  expect(h).toBeLessThan(3.5);
});
