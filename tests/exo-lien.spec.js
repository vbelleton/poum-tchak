// Le prof envoie un exercice par un lien ; l'élève l'ouvre et l'exercice est gardé chez lui.
const { test, expect, rubrique } = require('./outils/base');

const z = () => new Array(16).fill(0);
const g = { poum: z(), tchak: z(), tim: z(), doum: z(), toum: z(), tss: z(), tchaa: z(), psch: z() };
g.poum[0] = 2; g.poum[8] = 2; g.tchak[4] = 3; g.tchak[12] = 2;
const EXO = { name: 'Alexis semaine 3', meter: '44', swing: false, bars: [g] };

test("Envoyer fait un lien, et l'ouvrir garde l'exercice (sans doublon)", async ({ page }) => {
  await page.evaluate((e) => {
    localStorage.setItem('poumtchak.exos', JSON.stringify([e]));
  }, EXO);
  await page.reload();
  await page.evaluate(() => { navigator.share = (d) => { window.__partage = d; return Promise.resolve(); }; });
  await rubrique(page, 'Mots');
  await page.getByRole('button', { name: "Envoyer l'exercice Alexis semaine 3 par un lien" }).click();
  const partage = await page.evaluate(() => window.__partage);
  expect(partage.url).toContain('#x=');
  expect(partage.text).toContain('Alexis semaine 3');

  // chez l'élève : mémoire vide, il ouvre le lien
  await page.evaluate(() => localStorage.removeItem('poumtchak.exos'));
  await page.goto('index.html' + partage.url.slice(partage.url.indexOf('#')));
  await expect(page.locator('#pgT')).toHaveText('Les mots du rythme');
  await expect(page.locator('#msg')).toContainText('Exercice reçu : « Alexis semaine 3 »');
  await expect(page.locator('#exoList li')).toHaveCount(1);
  expect(await page.evaluate(() => location.hash)).not.toContain('#x=');
  const garde = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.exos')));
  expect(garde[0].bars[0].tchak[4]).toBe(3);
  expect(garde[0].bars[0].poum[8]).toBe(2);

  // le même lien rouvert : pas de doublon
  await page.goto('index.html' + partage.url.slice(partage.url.indexOf('#')));
  await expect(page.locator('#msg')).toContainText('déjà dans tes exercices');
  await expect(page.locator('#exoList li')).toHaveCount(1);
});

test('un lien abîmé ne casse rien', async ({ page }) => {
  await page.goto('index.html#x=pas-un-exercice');
  await expect(page.locator('#msg')).toContainText('ne contient pas d\'exercice lisible');
});
