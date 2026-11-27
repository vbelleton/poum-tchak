// Mots : la dictée (on entend, on écrit) et le mot pour plusieurs fûts joués ensemble.
const { test, expect, rubrique } = require('./outils/base');

test('dictée : la consigne est cachée, on l\'écrit sur la batterie, puis elle apparaît', async ({ page }) => {
  await rubrique(page, 'Mots');
  await page.locator('#trMode button[data-v="dictee"]').click();
  await expect(page.locator('#trHintD')).toBeVisible();
  await expect(page.locator('#trKitWrap')).toBeVisible();
  await expect(page.locator('#trHear')).toHaveText('Réécouter');
  // rien n'est encore écrit : des points, et la bonne réponse n'est pas montrée
  await expect(page.locator('#trSay small')).toHaveCount(0);
  await expect(page.locator('#trSteps .tr-step b').first()).toHaveText('?');
  const ans = await page.evaluate(() => window.__tr.ans());
  for (let i = 0; i < 8; i++) {
    await page.locator('#trSteps .tr-step').nth(i).click();
    for (const id of ans[i]) await page.locator(`#trKit .pad[data-id="${id}"]`).click();
  }
  // deux fûts ensemble s'écrivent avec leur mot fondu
  const k = ans.findIndex((x) => x.length === 2 && x.includes('poum') && x.includes('tchak'));
  if (k >= 0) await expect(page.locator('#trSteps .tr-step b').nth(k)).toHaveText('pak');
  await page.locator('#trCheck').click();
  await expect(page.locator('#trMsg')).toContainText('dictée juste');
  await expect(page.locator('#trSay small')).toHaveCount(4);
  // le choix reste après un rechargement
  await page.reload();
  await rubrique(page, 'Mots');
  await expect(page.locator('#trMode button[data-v="dictee"]')).toHaveAttribute('aria-pressed', 'true');
});

test('dictée : une erreur dit quel coup réécouter, sans donner la réponse', async ({ page }) => {
  await rubrique(page, 'Mots');
  await page.locator('#trMode button[data-v="dictee"]').click();
  await page.locator('#trCheck').click();
  await expect(page.locator('#trMsg')).toContainText('coup 1 : tu as écrit « . »');
  await expect(page.locator('#trMsg')).toContainText('réécoute');
  await expect(page.locator('#trSay small')).toHaveCount(0);
  // lire une consigne revient comme avant
  await page.locator('#trMode button[data-v="lire"]').click();
  await expect(page.locator('#trHint')).toBeVisible();
  await expect(page.locator('#trSay b').first()).not.toHaveText('. .');
});

test('un mot pour plusieurs fûts : mot connu, idées, et le mot gardé s\'affiche partout', async ({ page }) => {
  await rubrique(page, 'Mots');
  const pick = (mot) => page.locator('#fdPick .chip', { hasText: new RegExp('^' + mot + '$') });
  await pick('poum').click();
  await pick('tchak').click();
  await expect(page.locator('#fdRes .fd-w')).toHaveText('pak');
  await pick('poum').click();
  await pick('tchak').click();
  // ride + crash : pas de mot au départ, l'appli en propose
  await pick('ding').click();
  await pick('psch').click();
  await expect(page.locator('#fdRes .fd-w')).toHaveText('psch+ding');
  const idee = page.locator('#fdSug .chip').first();
  await expect(idee).toBeVisible();
  const mot = (await idee.textContent()).trim();
  expect(mot).toMatch(/^[a-z]+$/);
  await idee.click();
  await expect(page.locator('#fdRes .fd-w')).toHaveText(mot);
  const gardé = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.v2')).entries.some((e) => e.ids.length === 2 && e.ids.includes('ding') && e.ids.includes('psch')));
  expect(gardé).toBe(true);
});

test('les idées de mots fondus ressemblent aux mots de départ', async ({ page }) => {
  await rubrique(page, 'Mots');
  const ideas = await page.evaluate(() => {
    const d = window.__tr.base(), f = window.__tr.suggest;
    return {
      pt: f(d, ['poum', 'tchak']),
      ps: f(d, ['poum', 'tss']),
      dt: f(d, ['doum', 'toum']),
      tri: f(d, ['poum', 'tchak', 'tss']),
    };
  });
  expect(ideas.pt).toContain('pak');
  expect(ideas.ps).toContain('pouts');
  expect(ideas.dt).toContain('droum');
  expect(ideas.tri.length).toBeGreaterThan(0);
});
