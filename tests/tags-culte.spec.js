// Partitions de mes enregistrements de culte : tag « enregistrement-perso » dans l'en-tête du fichier.
const { test, expect, rubrique } = require('./outils/base');
const { fichierChant } = require('./outils/chant');

const culte = () => fichierChant('Hosanna (culte)', false, { id: 'culte_hosanna', tags: ['enregistrement-perso', 'culte-2026-11-29', 'Pas Valide', 42] });

test('mes enregistrements : badge « Mon culte », filtre, et tags gardés après rechargement', async ({ page }) => {
  await rubrique(page, 'Jeux');
  const filtre = page.locator('#gmChPerso');
  await page.locator('#gmFile').setInputFiles(fichierChant());
  await expect(page.locator('#gmMsg')).toContainText('1 chant importé');
  await expect(filtre).toBeHidden();
  await expect(page.locator('#gmCh .gm-badge')).toHaveCount(0);

  await page.locator('#gmFile').setInputFiles(culte());
  await expect(page.locator('#gmMsg')).toContainText('1 chant importé');
  const perso = page.locator('#gmCh [data-v="chant:culte_hosanna"]');
  await expect(perso.locator('.gm-badge')).toHaveText('Mon culte');
  await expect(perso).toHaveAttribute('title', 'Hosanna (culte) · mon culte du 29/11/2026');
  await expect(page.locator('#gmCh [data-v="chant:essai"] .gm-badge')).toHaveCount(0);
  await expect(page.locator('#gmCh [data-v="chant:essai"]')).toHaveText('Mon <b>chant</b>');

  await expect(filtre).toBeVisible();
  await expect(filtre).toHaveText('Mes enregistrements · 1');
  await filtre.click();
  await expect(filtre).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#gmCh [data-v^="chant:"]')).toHaveCount(1);
  await expect(page.locator('#gmChN')).toHaveText('1 enregistrement sur 2 chants');
  await filtre.click();
  await expect(page.locator('#gmCh [data-v^="chant:"]')).toHaveCount(2);

  await page.reload();
  await rubrique(page, 'Jeux');
  await expect(page.locator('#gmCh [data-v="chant:culte_hosanna"] .gm-badge')).toHaveText('Mon culte');
  await expect(page.locator('#gmChPerso')).toHaveText('Mes enregistrements · 1');
});
