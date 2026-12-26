// Pont avec Poum (assistante personnelle) : journal local -> texte exact envoyé, séance du jour reçue par lien #poum= ou collée, prête en un bouton.
const { test, expect, rubrique } = require('./outils/base');
const { fichierChant } = require('./outils/chant');
const CAPT = process.env.CAPT;
const snap = async (page, nom) => { if (CAPT) await page.screenshot({ path: `${CAPT}/${nom}.png` }); };
const lien = (o) => 'index.html#poum=' + Buffer.from(JSON.stringify(o)).toString('base64url');

const SEANCE = {
  type: 'poumtchak.seance', v: 1, id: 'p-test', pour: '2099-01-01', expire: '2099-12-31',
  message: 'Hier, ton chant tenait bien. On le reprend un peu plus lent, puis un petit défi.',
  duree_min: 5, mode: 'vr',
  etapes: [
    { type: 'chant', titre: 'mon chant', tempo: { depart: 80, cible: 100, pas: 10 }, min: 3 },
    { type: 'exercice', source: 'alexis', titre: 'Exercice absent', tempo: 70, min: 1 },
    { type: 'defi', titre: 'Le chant 2 fois à 80 %', critere: { precision_pct: 80, fois: 2 }, min: 1 },
  ],
  exercice_semaine: { titre: 'Mesures muettes', source: 'culte du 21/12' },
  prochain_pas: 'Demain : le même chant à 90.',
};

test('aller-retour : séance jouée, texte exact pour Poum, séance du jour reçue et lancée', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('poumtchak.bienvenue', '1'));
  await page.reload();
  await rubrique(page, 'Pratique');
  await page.locator('#gmFile').setInputFiles(fichierChant('Mon chant', false, { tags: ['culte-1'] }));
  await expect(page.locator('#lpMsg')).toContainText('1 chant importé');
  await rubrique(page, 'Accueil');
  await page.locator('#dmCard .dm-row').first().click();
  await expect(page.locator('#gm')).toBeVisible({ timeout: 15_000 });
  await page.evaluate(() => window.__defi.fin({ perfect: 15, good: 2, approx: 0, miss: 3, extra: 0, offs: [5, -10, 20, 0, 12, -30, 60, 8, -4, 15] }, 100));
  await expect(page.locator('#mnRes')).toBeVisible();
  await snap(page, '1-bilan-partie');
  await page.keyboard.press('Escape');
  await rubrique(page, 'Accueil');
  await expect(page.locator('#pmQ')).toHaveText('1 séance à envoyer à Poum');
  await page.locator('#pmSendA').click();
  const pre = page.locator('#pmPre');
  await expect(pre).toContainText('"type": "poumtchak.journal"');
  await expect(pre).toContainText('"titre": "Mon chant"');
  await expect(pre).toContainText('"regularite_pct": 90');
  const txt = await pre.textContent();
  // rien de personnel ni d'inutile
  expect(txt).not.toMatch(/bienvenue|localStorage|notes|audio|Victor|@/);
  await snap(page, '2-envoyer-a-poum');
  if (CAPT) require('fs').writeFileSync(`${CAPT}/texte-envoye-a-poum.txt`, txt);
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.resolve(); });
  await page.locator('#pmCopy').click();
  await expect(page.locator('#pmSent')).toContainText('Copié');
  await page.keyboard.press('Escape');
  await expect(page.locator('#pmQ')).toHaveText('Tout est envoyé à Poum.');

  // réponse de Poum par lien
  if (CAPT) require('fs').writeFileSync(`${CAPT}/seance-recue-de-poum.txt`, 'https://vbelleton.github.io/poum-tchak/' + lien(SEANCE).replace('index.html', '') + '\n\n' + JSON.stringify(SEANCE, null, 1));
  await page.goto(lien(SEANCE));
  await expect(page.locator('#pmCard')).toBeVisible();
  await expect(page.locator('#pmSay')).toHaveText(SEANCE.message);
  await expect(page.locator('#pmSteps li')).toHaveCount(3);
  await expect(page.locator('#pmSteps li').nth(0)).toContainText('Mon chant');
  await expect(page.locator('#pmSteps li').nth(0)).toContainText('80 BPM');
  await expect(page.locator('#pmSteps li').nth(1)).toContainText('n\'est pas sur cet appareil');
  await expect(page.locator('#pmWeek')).toContainText('Mesures muettes');
  await expect(page.locator('#pmGo')).toContainText('Jouer 5 min');
  await snap(page, '3-seance-recue');
  await page.locator('#pmGo').click();
  await expect(page.locator('#gm')).toBeVisible({ timeout: 15_000 });
  await page.evaluate(() => window.__defi.fin({ perfect: 18, good: 0, approx: 0, miss: 2, extra: 0 }, 80));
  await expect(page.locator('#pmNext')).toHaveText('Remonter à 90 BPM');
  await snap(page, '4-bilan-etape');
  const s = await page.evaluate(() => window.__pm.s);
  expect(s.j[s.j.length - 1].activites.pop().seance_poum).toBe('p-test');
});

test('séance collée dans Réglages, texte illisible refusé', async ({ page }) => {
  await rubrique(page, 'Réglages');
  await page.locator('#rgPmIn').fill('pas une séance');
  await page.locator('#rgPmOpen').click();
  await expect(page.locator('#rgPmMsg')).toContainText('Je ne trouve pas');
  await rubrique(page, 'Réglages');
  await page.locator('#rgPmIn').fill('Voici ta séance :\n' + JSON.stringify(SEANCE) + '\nBonne pratique !');
  await page.locator('#rgPmOpen').click();
  await expect(page.locator('#pmCard')).toBeVisible();
  await expect(page.locator('#pmSteps li').nth(0)).toContainText('n\'est pas sur cet appareil');
});
