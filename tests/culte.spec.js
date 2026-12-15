// Mon culte : importer les résultats de l'outil d'analyse (poum-tchak.json, rapport.md, historique.csv),
// voir la tendance semaine par semaine et l'exercice de tempo choisi selon le point faible.
const { test, expect, rubrique } = require('./outils/base');

const json = JSON.stringify({
  format: 'analyse-batterie/poum-tchak', version: 2, fichier: 'R_20261129-104522.mp3', date: '2026-11-30',
  resume: { tempo_moyen: 138.0, derive_moyenne: 6.0, relance_moyenne: 1.2, regularite_ms: 25, regularite_doux_ms: 28, sauts_par_10min: 9 },
  exercices: [{ id: 'muettes-derive-1', exercice: 'Mesures muettes', bpm: 130, cible: { mesure: 'derive_moyenne', avant: 6 }, pourquoi: 'La plage 1 accélère de 130 à 144 BPM (+11 %).' }],
});
const rapport = `# Chiffres détaillés : R_20261129-104522.mp3

| # | Horaires | Tempo début → fin | Dérive | Régularité | Verdict |
|---|---|---|---|---|---|
| 1 | 00:00 – 23:29 | 130 → 144 | +11 % | 24 ms | accélère |
| 2 | 24:35 – 29:55 | 135 → 139 | +3 % | 22 ms | solide |

## Passages doux et relances

- Plage 1, 00:55 – 01:41, relance 132 → 134 BPM (+1.4 %), régularité pendant le passage 23 ms
- Plage 2, 28:36 – 28:44, relance 136 → 134 BPM (-1.1 %)
`;
const csv = `date_analyse,fichier,minutes_batterie,nb_plages,tempo_moyen,derive_moyenne,plages_qui_derivent,regularite_ms,sauts_par_10min,nb_relances,relance_moyenne,regularite_doux_ms
2026-11-22,R_20261122-104633.mp3,50.7,7,142.9,2.4,2,24.5,10.7,10,1.7,38.5
2026-11-30,R_20261129-104522.mp3,54.3,7,138.0,6.0,1,25.2,16.6,16,2.0,34.5
`;

test('importer l\'analyse du culte : tendance par semaine et exercice ciblé dans la séance', async ({ page }) => {
  await rubrique(page, 'Réglages');
  await page.locator('#anFile').setInputFiles([
    { name: 'poum-tchak.json', mimeType: 'application/json', buffer: Buffer.from(json) },
    { name: 'rapport.md', mimeType: 'text/markdown', buffer: Buffer.from(rapport) },
    { name: 'historique.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) },
    { name: 'autre.txt', mimeType: 'text/plain', buffer: Buffer.from('bonjour') },
  ]);
  await expect(page.locator('#anFileMsg')).toContainText('2 enregistrements');
  await expect(page.locator('#anFileMsg')).toContainText('1 fichier(s) ignoré(s)');
  await rubrique(page, 'Accueil');
  const card = page.locator('#anCard');
  await expect(card).toBeVisible();
  await expect(card).toContainText('29 nov.');
  await expect(card).toContainText('Tenir jusqu\'au bout');
  await expect(card.locator('.an-weeks tr')).toHaveCount(3);
  await expect(card.locator('#anPlages')).toContainText('130 → 144 BPM (+11 %, accélère) · relances : 132 → 134');
  const tempo = await page.evaluate(() => window.__gm.vrApi.ssVr().plans && (window.__gm.vrApi.ssStart(5), window.__gm.vrApi.ssVr().keys.find((k) => k.k === 'tempo').d));
  expect(tempo).toMatch(/Choisi d'après ton culte : La plage 1 accélère/);
  expect(tempo).toMatch(/objectif 140/);
  // gardé dans la mémoire (donc dans la sauvegarde), et retiré sur demande
  await page.reload();
  await rubrique(page, 'Accueil');
  await expect(page.locator('#anCard')).toBeVisible();
  await rubrique(page, 'Réglages');
  await page.locator('#anDel').click();
  await rubrique(page, 'Accueil');
  await expect(page.locator('#anCard')).toBeHidden();
});
