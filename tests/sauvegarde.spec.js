const fs = require('fs');
const { test, expect, rubrique } = require('./outils/base');

test('sauvegarder puis restaurer la progression', async ({ page }, info) => {
  await page.evaluate(() => { localStorage.setItem('poumtchak.serie', JSON.stringify({ xp: 123, streak: 4 })); });
  await rubrique(page, 'Réglages');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#bkSave').click()]);
  expect(dl.suggestedFilename()).toMatch(/^poumtchak-sauvegarde-\d{4}-\d\d-\d\d\.json$/);
  const fichier = info.outputPath('sauvegarde.json');
  await dl.saveAs(fichier);
  const o = JSON.parse(fs.readFileSync(fichier, 'utf8'));
  expect(o.app).toBe('poum-tchak');
  expect(JSON.parse(o.data['poumtchak.serie']).xp).toBe(123);

  // On perd tout, puis on restaure.
  await page.evaluate(() => { localStorage.setItem('poumtchak.serie', JSON.stringify({ xp: 0 })); localStorage.setItem('poumtchak.autre', 'x'); });
  await page.locator('#bkFile').setInputFiles(fichier);
  await expect(page.locator('#bkAsk')).toBeVisible();
  await Promise.all([page.waitForEvent('load'), page.locator('#bkYes').click()]);
  const apres = await page.evaluate(() => [localStorage.getItem('poumtchak.serie'), localStorage.getItem('poumtchak.autre')]);
  expect(JSON.parse(apres[0]).xp).toBe(123);
  expect(apres[1]).toBeNull();
});

test('un fichier étranger est refusé', async ({ page }) => {
  await rubrique(page, 'Réglages');
  await page.locator('#bkFile').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expect(page.locator('#bkMsg')).toContainText("n'est pas une sauvegarde");
  await expect(page.locator('#bkAsk')).toBeHidden();
});
