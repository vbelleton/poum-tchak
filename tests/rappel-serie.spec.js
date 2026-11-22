const { test, expect, rubrique } = require('./outils/base');

const jour = (d) => { const x = new Date(Date.now() - d * 864e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };

test('série en danger : un rappel sur l\'accueil', async ({ page }) => {
  await page.evaluate((hier) => localStorage.setItem('poumtchak.serie', JSON.stringify({ streak: 3, last: hier, xp: 40, day: hier, n: 2, goal: 2 })), jour(1));
  await page.reload();
  await rubrique(page, 'Accueil');
  await expect(page.locator('#p-accueil .ser-warn')).toContainText('Ta série de 3 jours');
});

test('pas de rappel quand on a déjà joué aujourd\'hui', async ({ page }) => {
  await page.evaluate((auj) => localStorage.setItem('poumtchak.serie', JSON.stringify({ streak: 3, last: auj, xp: 40, day: auj, n: 2, goal: 2 })), jour(0));
  await page.reload();
  await rubrique(page, 'Accueil');
  await expect(page.locator('#p-accueil .ser-warn')).toHaveCount(0);
});

test('pas de rappel sans série', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await expect(page.locator('#p-accueil .ser-warn')).toHaveCount(0);
});
