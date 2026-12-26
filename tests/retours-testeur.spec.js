// Retours d'un testeur sur ordinateur (décembre 2026) : titre du chant en jeu, bilans centrés, retour arrière,
// exercices du prof trouvables, pause, calage, batterie électronique sans appareil, version visible.
const fs = require('fs');
const path = require('path');
const { test, expect, rubrique } = require('./outils/base');

/** Lance Couloirs sur le chant libre « Freeway ». */
async function couloirsFreeway(page) {
  await rubrique(page, 'Jeux');
  await page.locator('#gmPick').evaluate((d) => { d.open = true; });
  await page.locator('#gmFree').selectOption('chant:libre-1125484');
  await page.locator('#gmGo').click();
  await expect(page.locator('#gm')).toBeVisible();
  await page.waitForFunction(() => window.__gm.on() && window.__gm.now() != null, null, { timeout: 15000 });
}

test('le titre du chant reste affiché pendant la partie', async ({ page }) => {
  await couloirsFreeway(page);
  await expect(page.locator('#gmName')).toBeVisible();
  await expect(page.locator('#gmName')).toHaveText('Freeway · Offenbach Project');
});

test('pause : la partie s\'arrête, reprend au même endroit, et « Précédent » met en pause sans quitter', async ({ page }) => {
  await couloirsFreeway(page);
  await page.waitForTimeout(800);
  await page.locator('#gmPauseB').click();
  await expect(page.locator('#gmPauseBox')).toBeVisible();
  const t1 = await page.evaluate(() => window.__gm.now());
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => window.__gm.now())).toBeCloseTo(t1, 1);
  await page.keyboard.press(' ');
  await expect(page.locator('#gmPauseBox')).toBeHidden();
  await page.waitForFunction((t) => window.__gm.now() > t + 0.2, t1);
  // retour arrière du navigateur pendant la partie : pause, on reste sur la partie
  await page.goBack();
  await expect(page.locator('#gmPauseBox')).toBeVisible();
  await expect(page.locator('#gm')).toBeVisible();
  // l'appli passe en arrière-plan : pause aussi, la partie n'est plus arrêtée
  await page.locator('#gmPzGo').click();
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(page.locator('#gmPauseBox')).toBeVisible();
  await expect(page.locator('#gmPauseS')).toContainText('arrière-plan');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); });
  await page.locator('#gmPauseQuit').click();
  await expect(page.locator('#gm')).toBeHidden();
});

test('le bouton Précédent du navigateur revient à la page d\'avant, sans sortir de l\'appli', async ({ page }) => {
  await rubrique(page, 'Parcours');
  await rubrique(page, 'Jeux');
  await rubrique(page, 'Rythme');
  await page.goBack();
  await expect(page.locator('#pgT')).toHaveText('Jeux');
  await page.goBack();
  await expect(page.locator('#pgT')).toHaveText('Parcours');
  await page.goForward();
  await expect(page.locator('#pgT')).toHaveText('Jeux');
});

test('ordinateur : le bilan et l\'aide sont au centre de l\'écran', async ({ page }, info) => {
  test.skip(info.project.name !== 'ordinateur', 'grand écran seulement');
  await rubrique(page, 'Jeux');
  await page.getByRole('button', { name: /Comment jouer à/ }).click();
  const box = await page.locator('#mnRes .pr-in').boundingBox();
  const vw = page.viewportSize().width;
  expect(Math.abs(box.x + box.width / 2 - vw / 2)).toBeLessThan(4);
});

test('exercices du prof : une porte sur l\'accueil, une tuile, et la recherche par « prof », le nom ou le prénom', async ({ page }) => {
  await page.evaluate(() => {
    const g = {}; ['poum', 'tchak', 'tim', 'doum', 'toum', 'tss', 'tchaa', 'psch', 'ding', 'pchi'].forEach((id, k) => { g[id] = Array.from({ length: 16 }, (_, i) => (k < 2 && i % 4 === k * 2 ? 1 : 0)); });
    localStorage.setItem('poumtchak.exos', JSON.stringify([{ name: 'Semaine 3', meter: '44', swing: false, bars: [g] }]));
    localStorage.setItem('poumtchak.defis', JSON.stringify({ 'Semaine 3': { by: 'Alexis', s: 80, b: 90, on: Date.now() } }));
    localStorage.setItem('poumtchak.bienvenue', '1');
  });
  await page.reload();
  await page.locator('#g-accueil').click();
  await expect(page.locator('#acDoorProfS')).toHaveText('1 exercice de Alexis');
  for (const q of ['prof', 'exercices du prof', 'Alexis', 'semaine 3']) {
    await page.locator('#g-cherche').click();
    await page.locator('#fsQ').fill(q);
    await expect(page.locator('#fsRes li').first(), q).toContainText(/Exercice/);
    await page.keyboard.press('Escape');
  }
  await page.locator('#acAll').evaluate((d) => { d.open = true; });
  await page.locator('.ac-tile[data-go="exos"]').click();
  await expect(page.locator('#pgT')).toHaveText('Les mots du rythme');
  await expect(page.locator('#h-exos')).toBeInViewport();
  await expect(page.locator('#exoList li')).toContainText('Semaine 3');
});

test('sans casque, chercher « Jouer en VR » explique où le bouton apparaît', async ({ page }) => {
  await page.locator('#g-cherche').click();
  await page.locator('#fsQ').fill('Jouer en VR');
  await expect(page.locator('#fsRes li').first()).toContainText('Jouer en VR (casque Meta Quest)');
  await page.locator('#fsRes button').first().click();
  await expect(page.locator('#pgT')).toHaveText('Jeux');
  await expect(page.locator('#gmMsg')).toContainText('navigateur de ton casque');
});

test('Mains : un bouton Pause dans la barre du bas fige la séance', async ({ page }) => {
  await rubrique(page, 'Mains');
  await page.locator('#play').click();
  await expect(page.locator('#pzB')).toBeVisible();
  await page.waitForFunction(() => window.__mnExp('r') != null, null, { timeout: 8000 });
  await page.locator('#pzB').click();
  await expect(page.locator('#pzB')).toHaveText('Reprendre');
  // l'horloge du son est figée : la séance ne bouge plus
  await page.waitForTimeout(200);
  const t = await page.evaluate(() => window.__cb().now);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__cb().now)).toBeCloseTo(t, 2);
  await page.locator('#pzB').click();
  await expect(page.locator('#pzB')).toHaveText('Pause');
  await page.locator('#play').click();
  await expect(page.locator('#pzB')).toBeHidden();
});

test('Mains sur ordinateur en largeur : les deux pads restent au-dessus de la barre du bas', async ({ page }, info) => {
  test.skip(info.project.name !== 'ordinateur', 'grand écran seulement');
  await rubrique(page, 'Mains');
  await page.locator('#play').click();
  await page.waitForTimeout(300);
  const pad = await page.locator('#mnPadL').boundingBox();
  const dock = await page.locator('.dock').boundingBox();
  expect(pad.y + pad.height).toBeLessThanOrEqual(dock.y + 1);
});

test('le texte du calage dans Réglages dit ce que fait vraiment la fenêtre (2 clics, 5 frappes)', async ({ page }) => {
  await rubrique(page, 'Réglages');
  await expect(page.locator('#p-reglages')).toContainText('Écoute 2 clics, puis tape 5 fois');
});

test('« Jouer sans caler » est retenu : la fenêtre ne revient pas au jeu suivant', async ({ page }) => {
  await page.evaluate(() => { window.__calibForce = true; });
  await rubrique(page, 'Mains');
  await page.locator('#play').click();
  await expect(page.locator('#calib')).toBeVisible();
  // personne ne tape : calage raté, puis « Jouer sans caler »
  await expect(page.locator('#cbGo')).toHaveText('Jouer sans caler', { timeout: 10000 });
  await page.locator('#cbGo').click();
  await expect(page.locator('#calib')).toBeHidden();
  await page.locator('#play').click();
  await page.keyboard.press('Escape');
  await rubrique(page, 'Jeux');
  await page.locator('#gmGo').click();
  await expect(page.locator('#gm')).toBeVisible();
  await expect(page.locator('#calib')).toBeHidden();
});

test('la version est affichée sur l\'accueil et dans Réglages, la même que le cache hors ligne', async ({ page }) => {
  const sw = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  const v = /poum-tchak-v(\d+)/.exec(sw)[1];
  await rubrique(page, 'Accueil');
  await expect(page.locator('#p-accueil [data-ver]')).toContainText('Version ' + v);
  await rubrique(page, 'Réglages');
  await expect(page.locator('.foot [data-ver]')).toContainText('Version ' + v);
});

// ---------- Deuxième série de retours ----------

for (const jeu of ['rebonds', 'orbite', 'ecoute']) {
  test(`titre du chant aussi dans ${jeu}`, async ({ page }) => {
    await rubrique(page, 'Jeux');
    await page.locator('#gmPick').evaluate((d) => { d.open = true; });
    await page.locator('#gmFree').selectOption('chant:libre-1125484');
    await page.locator(`#gmGames [data-v="${jeu}"]`).click();
    await page.locator('#gmGo').click();
    await expect(page.locator('#gmName')).toHaveText('Freeway · Offenbach Project');
    await expect(page.locator('#gmName')).toBeVisible();
  });
}

test('Échap pendant une partie laisse une trace (temps, points), pas un abandon silencieux', async ({ page }) => {
  await couloirsFreeway(page);
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await expect(page.locator('#gm')).toBeHidden();
  await expect(page.locator('#gmMsg')).toContainText('arrêtée au bout de');
  await expect(page.locator('#prToast')).toContainText('Couloirs');
});

test('Rythme : Espace lance, met en pause et reprend, même avec un bouton qui a le focus', async ({ page }) => {
  await page.locator('#clic').focus();
  const clic = await page.locator('#clic').getAttribute('aria-pressed');
  await page.keyboard.press(' ');
  await expect(page.locator('#pzB')).toBeVisible();
  expect(await page.locator('#clic').getAttribute('aria-pressed')).toBe(clic);
  await page.keyboard.press(' ');
  await expect(page.locator('#pzB')).toHaveText('Reprendre');
  await page.keyboard.press(' ');
  await expect(page.locator('#pzB')).toHaveText('Pause');
  await page.locator('#play').click();
});

test('volume général : Réglages, menu Son et pendant la partie, gardé', async ({ page }) => {
  await rubrique(page, 'Réglages');
  await page.locator('#rgVol').fill('40');
  expect(await page.evaluate(() => localStorage.getItem('poumtchak.volume'))).toBe('40');
  await expect(page.locator('#volPop')).toHaveValue('40');
  await couloirsFreeway(page);
  await page.locator('#gmVolB').click();
  await expect(page.locator('#volGame')).toBeVisible();
  await expect(page.locator('#volGame')).toHaveValue('40');
});

test('leçon du Parcours : un rechargement propose de reprendre la leçon, et quitter revient au Parcours', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await page.locator('#acAll').evaluate((d) => { d.open = true; });
  await page.locator('#acCont').click();
  await expect(page.locator('#pgT')).toHaveText('Mes deux mains');
  await page.reload();
  await expect(page.locator('#pcLiveGo')).toBeVisible();
  await page.locator('#pcLiveGo').click();
  await expect(page.locator('#pgT')).toHaveText('Mes deux mains');
  await expect(page.locator('#pcLes')).toBeVisible();
  await page.locator('#pcLesX').click();
  await expect(page.locator('#pgT')).toHaveText('Parcours');
});

test('lancée depuis l\'accueil, une leçon rend la main au Parcours (Retour), et son tempo ne reste pas dans Rythme', async ({ page }) => {
  const avant = await page.locator('#bpmIn').inputValue();
  await rubrique(page, 'Accueil');
  await page.locator('#acAll').evaluate((d) => { d.open = true; });
  await page.locator('#acCont').click();
  await expect(page.locator('#pgT')).toHaveText('Mes deux mains');
  // le bouton Retour de l'en-tête mène au Parcours, pas à l'accueil
  await page.locator('#pgBack').evaluate((b) => b.click());
  await expect(page.locator('#pgT')).toHaveText('Parcours');
  await rubrique(page, 'Rythme');
  await expect(page.locator('#bpmIn')).toHaveValue(avant);
});

test('Échap quitte la leçon (fiche d\'étape) et revient au Parcours', async ({ page }) => {
  await rubrique(page, 'Accueil');
  await page.locator('#acAll').evaluate((d) => { d.open = true; });
  await page.locator('#acCont').click();
  await expect(page.locator('#pcLes')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#pgT')).toHaveText('Parcours');
  await expect(page.locator('#pcLes')).toBeHidden();
  await expect(page.locator('#pcBar')).toBeHidden();
});

test('recherche tolérante : fautes, son des mots, « tu voulais dire »', async ({ page }) => {
  await page.locator('#g-cherche').click();
  for (const [q, r] of [['batri electronik', 'Ma batterie électronique'], ['vitese du jeu', 'Vitesse du jeu'], ['sovgarder', 'Sauvegarder'], ['réinitialiser', 'valeurs par défaut']]) {
    await page.locator('#fsQ').fill(q);
    await expect(page.locator('#fsRes'), q).toContainText(r);
  }
  await page.locator('#fsQ').fill('tenpo');
  await expect(page.locator('#fsDym')).toContainText('tempo');
});

test('Réglages : sections techniques repliées, valeurs par défaut sans toucher la progression', async ({ page }) => {
  await page.evaluate(() => { localStorage.removeItem('poumtchak.plis'); sessionStorage.clear(); });
  await page.reload();
  await rubrique(page, 'Réglages');
  await expect(page.locator('#rgAdv')).not.toHaveAttribute('open', '');
  await expect(page.locator('#syShow')).toBeHidden();
  await page.evaluate(() => { localStorage.setItem('poumtchak.volume', '30'); localStorage.setItem('poumtchak.parcours', JSON.stringify({ done: { a: 1 } })); });
  await page.locator('#rgReset').click();
  await page.locator('#rgReset').click();
  await page.waitForEvent('load');
  expect(await page.evaluate(() => localStorage.getItem('poumtchak.volume'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('poumtchak.parcours'))).toContain('"a":1');
});

test('Rebonds en mode Frapper : deux zones de frappe dessinées', async ({ page }) => {
  await rubrique(page, 'Jeux');
  await page.locator('#gmGames [data-v="rebonds"]').click();
  await page.locator('#gmCtl').getByRole('button', { name: 'Frapper' }).click();
  await page.locator('#gmGo').click();
  await page.waitForTimeout(800);
  // le bas de l'écran n'est plus vide : la zone de gauche a la couleur de poum
  const px = await page.evaluate(() => { const c = document.querySelector('#gmCv'), x = c.getContext('2d'); const w = c.width, h = c.height; let m = 0; const d = x.getImageData(0, Math.round(h * 0.55), Math.round(w * 0.08), h - Math.round(h * 0.55)).data; for (let i = 0; i < d.length; i += 4) m = Math.max(m, d[i] + d[i + 1] + d[i + 2]); return m; }); // le bord de la zone de gauche
  expect(px).toBeGreaterThan(120);
});
