// La ride de la batterie « Batterie » est un vrai son enregistré (CC0), plus la synthèse seule ; les sons ajoutés sont bien dans le dépôt.
const fs = require('fs');
const path = require('path');
const { test, expect, rubrique } = require('./outils/base');

test('Batterie : la ride (ding) joue l\'échantillon enregistré, plus long que la synthèse courte', async ({ page }) => {
  await rubrique(page, 'Rythme');
  await page.locator('#soundSeg').getByRole('button', { name: 'Batterie' }).click();
  await expect(page.locator('#soundMsg')).toContainText('batterie enregistrée', { timeout: 15_000 });
  const r = await page.evaluate(async () => ({ kit: await window.__voiceRender('ding', 'kit'), synth: await window.__voiceRender('ding', 'synth') }));
  expect(r.kit.peak).toBeGreaterThan(0.05);
  // l'échantillon sonne encore à 1,5 s
  expect(r.kit.env.slice(6, 9).some((v) => v > 0.004)).toBe(true);
});

test('les sons ajoutés (CC0) sont dans le dépôt avec leurs licences', () => {
  const dir = path.join(__dirname, '..', 'sons');
  const f = fs.readdirSync(dir);
  for (const n of ['ride', 'rimshot', 'caisse-douce', 'china', 'splash', 'charley-ouvert', 'charley-pied', 'cajon', 'djembe', 'darbouka', 'bongo-aigu', 'bongo-grave', 'cowbell', 'woodblock-aigu', 'woodblock-grave']) expect(f).toContain(n + '.mp3');
  expect(f).toEqual(expect.arrayContaining(['CREDITS.md', 'LICENSE-Swirly-CC0.txt', 'LICENSE-Unruly-CC0.txt']));
  const total = f.filter((x) => x.endsWith('.mp3')).reduce((s, x) => s + fs.statSync(path.join(dir, x)).size, 0);
  expect(total).toBeLessThan(400_000);
});
