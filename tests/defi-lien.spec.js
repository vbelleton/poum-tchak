// Le défi du prof : l'exercice part avec un score à battre, l'élève renvoie le sien par un lien.
const { test, expect, rubrique } = require('./outils/base');

const z = () => new Array(16).fill(0);
const g = { poum: z(), tchak: z(), tim: z(), doum: z(), toum: z(), tss: z(), tchaa: z(), psch: z() };
g.poum[0] = 2; g.poum[8] = 2; g.tchak[4] = 3; g.tchak[12] = 2;
const EXO = { name: 'Alexis semaine 4', meter: '44', swing: false, bars: [g] };
const hash = (u) => u.slice(u.indexOf('#'));

test("défi : le prof envoie son score, l'élève le relève et renvoie le sien", async ({ page }) => {
  // chez le prof : l'exercice et son meilleur score
  await page.evaluate((e) => {
    localStorage.setItem('poumtchak.exos', JSON.stringify([e]));
    localStorage.setItem('poumtchak.defis', JSON.stringify({ [e.name]: { me: { s: 80, b: 90 } } }));
  }, EXO);
  await page.reload();
  await page.evaluate(() => { navigator.share = (d) => { window.__partage = d; return Promise.resolve(); }; });
  await rubrique(page, 'Mots');
  await expect(page.locator('#exoList .defi-l')).toContainText('Ton score à battre : 80 %');
  await page.getByRole('button', { name: "Envoyer l'exercice Alexis semaine 4 par un lien" }).click();
  await expect(page.locator('#mnRes h3')).toHaveText('Lancer un défi');
  await page.getByRole('button', { name: 'Envoyer le défi' }).click();
  await expect(page.locator('#mnRes .msg')).toContainText('prénom');
  await page.locator('#defiNom').fill('Alexis');
  await page.getByRole('button', { name: 'Envoyer le défi' }).click();
  const defi = await page.evaluate(() => window.__partage);
  expect(defi.url).toContain('#x=');
  expect(defi.text).toContain('Alexis te lance un défi');
  expect(defi.text).toContain('80 % à 90 BPM');

  // chez l'élève : mémoire vide
  await page.evaluate(() => localStorage.clear());
  await page.goto('index.html' + hash(defi.url));
  await expect(page.locator('#mnRes h3')).toHaveText('Défi de Alexis');
  await expect(page.locator('#mnRes')).toContainText('80 % à 90 BPM');
  await page.evaluate(() => { navigator.share = (d) => { window.__partage = d; return Promise.resolve(); }; });
  await page.locator('#mnRes').getByRole('button', { name: 'Relever le défi' }).click();
  await expect.poll(() => page.evaluate(() => window.__gm.on())).toBe(true);
  expect(await page.evaluate(() => window.__defi.bpm())).toBe(90);
  // fin de partie simulée : 85 %
  await page.evaluate(() => window.__defi.fin({ perfect: 17, good: 0, approx: 0, miss: 3, extra: 0 }, 90));
  await expect(page.locator('#mnRes .defi')).toContainText('Défi relevé ! 85 % contre 80 %.');
  await page.locator('#defiNomR').fill('Victor');
  await page.getByRole('button', { name: 'Envoyer mon score à Alexis' }).click();
  const rep = await page.evaluate(() => window.__partage);
  expect(rep.url).toContain('#r=');
  expect(rep.text).toContain('85 % à 90 BPM');
  const gardes = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.defis')));
  expect(gardes['Alexis semaine 4'].me).toEqual({ s: 85, b: 90 });

  // chez le prof : il ouvre le score
  await page.evaluate((e) => {
    localStorage.clear();
    localStorage.setItem('poumtchak.exos', JSON.stringify([e]));
    localStorage.setItem('poumtchak.defis', JSON.stringify({ [e.name]: { me: { s: 80, b: 90 } } }));
  }, EXO);
  await page.goto('index.html' + hash(rep.url));
  await expect(page.locator('#mnRes h3')).toHaveText('Score reçu');
  await expect(page.locator('#mnRes')).toContainText('Victor a fait 85 % à 90 BPM sur « Alexis semaine 4 »');
  await expect(page.locator('#mnRes')).toContainText('Victor a relevé ton défi !');
  await page.getByRole('button', { name: 'Fermer' }).first().click();
  await expect(page.locator('#exoList .defi-l')).toContainText('Score reçu de Victor : 85 %');
});

test('un lien de défi trafiqué reste du texte, et les nombres faux sont ignorés', async ({ page }) => {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  // score impossible : l'exercice est gardé, sans défi
  await page.goto('index.html#x=' + b64({ ...EXO, d: { s: 500, b: 90, by: 'X' } }));
  await expect(page.locator('#msg')).toContainText('Exercice reçu');
  await expect(page.locator('#mnRes')).toBeHidden();
  // nom piégé : affiché comme du texte
  await page.goto('index.html#x=' + b64({ ...EXO, name: 'Autre', d: { s: 70, b: 80, by: 'Bob<img src=x onerror=a()>' } }));
  await expect(page.locator('#mnRes h3')).toContainText('Bob');
  await expect(page.locator('#mnRes img')).toHaveCount(0);
  expect(await page.evaluate(() => window.__pirate)).toBeUndefined();
  // score abîmé
  await page.goto('index.html#r=pas-un-score');
  await expect(page.locator('#msg')).toContainText('pas de score lisible');
});
