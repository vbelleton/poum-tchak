// Accueil : le gros bouton lance tout de suite un chant (le passage le plus utile d'un chant du culte, sinon un chant libre).
const { test, expect, rubrique } = require('./outils/base');
const { fichierChant } = require('./outils/chant');

test('rien d\'importé : un chant libre en un appui, lien pour importer, pas de carte vide', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('poumtchak.bienvenue', '1'));
  await page.reload();
  await rubrique(page, 'Accueil');
  // le gros bouton = Jouer 5 minutes ; le chant en un appui est juste dessous
  await expect(page.locator('#acPlayT')).toHaveText('Jouer 5 minutes');
  await expect(page.locator('#acSong')).toContainText('Ou juste jouer');
  await expect(page.locator('#acImport')).toBeVisible();
  await expect(page.locator('#acSeance')).toContainText('séance');
  await expect(page.locator('#dmCard')).toBeHidden();
  await page.locator('#acSong').click();
  await expect(page.locator('#gm')).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('Escape');
});

test('un chant du culte joué : le gros bouton propose son passage faible, en boucle', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('poumtchak.bienvenue', '1'));
  await page.reload();
  await rubrique(page, 'Pratique');
  await page.locator('#gmFile').setInputFiles(fichierChant('Mon chant', false, { tags: ['culte-1'] }));
  await expect(page.locator('#lpMsg')).toContainText('1 chant importé');
  await rubrique(page, 'Accueil');
  await expect(page.locator('#acImport')).toBeHidden();
  await expect(page.locator('#acSong')).toContainText('Mon chant');
  await expect(page.locator('#acPlayS')).toContainText('« Mon chant » en boucle');
  await page.locator('#acSong').click();
  await expect(page.locator('#gm')).toBeVisible({ timeout: 10_000 });
  await page.evaluate(() => window.__dm.jouer(2));
  await page.keyboard.press('Escape');
  await rubrique(page, 'Accueil');
  await page.locator('#acSong').click();
  await expect(page.locator('#gm')).toBeVisible({ timeout: 10_000 });
  expect(await page.evaluate(() => window.__dm.ab())).toEqual([0, 4]);
  await page.keyboard.press('Escape');
});

test('ordinateur : « Ta partie » dépliée, la barre Jouer ne recouvre plus les rythmes', async ({ page }, info) => {
  test.skip(info.project.name !== 'ordinateur', 'souris seulement');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => localStorage.removeItem('poumtchak.plis'));
  await page.reload();
  await rubrique(page, 'Jeux');
  await page.locator('#gmPick').evaluate((d) => { d.open = true; });
  await page.evaluate(() => scrollTo(0, 0));
  // à chaque position de défilement, aucun rythme visible n'est sous la barre « Jouer »
  for (let y = 0; y <= 600; y += 25) {
    await page.evaluate((v) => scrollTo(0, v), y);
    const cache = await page.evaluate(() => [...document.querySelectorAll('#gmPick button')].filter((b) => /^(Rock|Funk|Disco)$/.test(b.textContent.trim())).some((b) => {
      const r = b.getBoundingClientRect(), x = r.left + r.width / 2, yy = r.top + r.height / 2;
      if (yy < 0 || yy > innerHeight) return false;
      const e = document.elementFromPoint(x, yy); return !!(e && e.closest('.gm-cta'));
    }));
    expect(cache, 'défilement ' + y).toBe(false);
  }
});
