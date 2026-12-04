// Jouer ce qui est écrit : la suite de mots en haut de la batterie, le mot à jouer entre crochets.
const { test, expect, rubrique, frapperPad } = require('./outils/base');

async function ouvrir(page) {
  await rubrique(page, 'Pratique');
  await page.locator('#ecBtn').click();
  await expect(page.locator('#kitView')).toBeVisible();
  await expect(page.locator('#kvMode [data-v="ecrit"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#kvEc')).toBeVisible();
}

async function ecrire(page, texte) {
  if (await page.locator('#ecEdit').isHidden()) await page.locator('#ecWrite').click();
  await page.locator('#ecText').fill(texte);
  await page.locator('#ecText').dispatchEvent('input');
  await page.waitForTimeout(400);
}

test.describe('Jouer ce qui est écrit', () => {
  test('les mots du mode : tsoum, ts, tsah, pschoum et le silence', async ({ page }) => {
    await ouvrir(page);
    const r = await page.evaluate(() => window.__ec.parse('tsoum ts tsah . pschoum poum'));
    expect(r).toEqual(['tsoum:poum+tss', 'ts:tss', 'tsah:tchak+tss', '.:', 'pschoum:poum+psch', 'poum:poum']);
    expect(await page.evaluate(() => window.__ec.word(['poum', 'tss']))).toBe('tsoum');
    // un mot = une croche : des mots tous les 0,3 s font 100 BPM
    expect(await page.evaluate(() => window.__ec.tempo([0, 0.3, 0.6, null, 1.2, 1.5]))).toEqual({ bpm: 100, reg: 0 });
  });

  test('le panneau montre la suite et le mot à jouer entre crochets', async ({ page }) => {
    await ouvrir(page);
    await ecrire(page, 'tsoum ts tsah ts');
    await expect(page.locator('#ecLine .ec-w')).toHaveCount(4);
    await expect(page.locator('#ecLine .cur')).toHaveText('[tsoum]');
    await ecrire(page, 'tsoum blip');
    await expect(page.locator('#ecProp')).toContainText('« blip »');
    await expect(page.locator('#ecLine .ec-w')).toHaveCount(1);
  });

  test('mot inconnu : une proposition, gardée seulement si je la valide', async ({ page }) => {
    await ouvrir(page);
    expect(await page.evaluate(() => window.__ec.guess('tsoumtsah'))).toEqual(['poum', 'tchak', 'tss']);
    expect(await page.evaluate(() => window.__ec.guess('pschak'))).toEqual(['tchak', 'psch']);
    await ecrire(page, 'tsoum boum tsoumtsah');
    // « boum » est déjà dans le dictionnaire ; « tsoumtsah » ne l'est pas
    await expect(page.locator('#ecLine .ec-w')).toHaveCount(2);
    const ligne = page.locator('#ecProp .ec-p');
    await expect(ligne).toHaveCount(1);
    await expect(ligne.locator('.chip[aria-pressed="true"]')).toHaveCount(3);
    // rien n'est gardé sans validation
    let mem = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.v2') || '{}'));
    expect((mem.entries || []).some((e) => e.w === 'tsoumtsah')).toBe(false);
    // j'enlève la caisse claire, puis je valide
    await ligne.locator('.chip[data-id="tchak"]').click();
    await ligne.locator('.ec-keep').click();
    await expect(page.locator('#ecMsg')).toContainText('« tsoumtsah » gardé');
    await expect(page.locator('#ecLine .ec-w')).toHaveCount(3);
    mem = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.v2') || '{}'));
    expect(mem.entries.find((e) => e.w === 'tsoumtsah').ids).toEqual(['poum', 'tss']);
  });

  test('sans tempo : seul l\'ordre compte, et le tempo est mesuré', async ({ page }) => {
    await ouvrir(page);
    await ecrire(page, 'tsoum ts tsah ts');
    for (const ids of [['poum', 'tss'], ['tss'], ['tchak', 'tss'], ['tss']]) {
      for (const [k, id] of ids.entries()) await frapperPad(page, id, k + 1);
      await page.waitForTimeout(300);
    }
    await expect(page.locator('#ecLine .ec-w.ok')).toHaveCount(4);
    await expect(page.locator('#ecRes')).toContainText('4 mots justes sur 4');
    await expect(page.locator('#ecRes')).toContainText('BPM');
    await expect(page.locator('#ecKeep')).toBeVisible();
  });

  test('sans tempo : un mauvais coup est marqué et expliqué', async ({ page }) => {
    await ouvrir(page);
    await ecrire(page, 'tsah ts');
    await frapperPad(page, 'poum');
    await expect(page.locator('#ecLine .ec-w.bad')).toHaveCount(1);
    await expect(page.locator('#ecRes')).toContainText('il fallait « tsah »');
    await expect(page.locator('#ecLine .cur')).toHaveText('[ts]');
  });

  test('composer avec les pads : touchés ensemble, ils font un seul mot', async ({ page }) => {
    await ouvrir(page);
    await ecrire(page, '');
    await page.locator('#ecCompose').click();
    await frapperPad(page, 'poum', 1);
    await frapperPad(page, 'tss', 2);
    await page.waitForTimeout(450);
    await frapperPad(page, 'tss', 1);
    await page.waitForTimeout(450);
    await page.locator('#ecRest').click();
    await expect(page.locator('#ecText')).toHaveValue('tsoum ts .');
    await page.locator('#ecBack').click();
    await expect(page.locator('#ecText')).toHaveValue('tsoum ts');
  });

  test('au tempo : décompte, puis chaque mot attendu sur sa croche', async ({ page }) => {
    await ouvrir(page);
    await ecrire(page, 'ts ts ts ts');
    await page.locator('#ecRhythm [data-v="tempo"]').click();
    await expect(page.locator('#ecBpmBox')).toBeVisible();
    await page.locator('#ecGo').click();
    await expect(page.locator('#ecGo')).toHaveText('Arrêter');
    // rien joué : à la fin, aucun mot juste
    await expect(page.locator('#ecRes')).toContainText('0 mot juste sur 4', { timeout: 12000 });
    await expect(page.locator('#ecLine .ec-w.bad')).toHaveCount(4);
  });

  test('la suite écrite est gardée, et « Jouer sur l\'écran » revient au mode libre', async ({ page }) => {
    await ouvrir(page);
    await ecrire(page, 'tsah tsah');
    await page.locator('#kvClose').click();
    await page.locator('#kitBtn').click();
    await expect(page.locator('#kvEc')).toBeHidden();
    await expect(page.locator('#kitView .kv-card')).toBeVisible();
    await page.locator('#kvClose').click();
    await page.locator('#ecBtn').click();
    await expect(page.locator('#ecLine .ec-w')).toHaveCount(2);
  });

  test('le solfège précise les durées : ta, ti-ri, tri-o-let, soupir', async ({ page }) => {
    await ouvrir(page);
    const d = (t) => page.evaluate((x) => window.__ec.durs(x), t);
    // sans syllabe, un mot dure une croche ; une syllabe par mot qui suit
    expect(await d('tsoum ts')).toEqual([1, 1]);
    expect(await d('ta tsoum ti-ri ts ts tsah')).toEqual([2, 0.5, 0.5, 1]);
    expect(await d('tri-o-let ts ts ts tsah')).toEqual([0.667, 0.667, 0.667, 1]);
    expect(await d('ta-a poum tim-ri tsah ts ti-rim ts ts')).toEqual([4, 1.5, 0.5, 0.5, 1.5]);
    expect(await d('soupir tsoum ta . ts')).toEqual([2, 1, 2, 1]);
    // « ti » seul reste une croche ; une syllabe mal formée est un mot inconnu
    expect(await page.evaluate(() => window.__ec.solf('ri-ti'))).toBe(null);
    expect(await page.evaluate(() => window.__ec.parse('tsoum tiro ts'))).toEqual(['tsoum:poum+tss', 'ts:tss']);
    // le tempo se mesure en croches : une noire puis des croches, tous les 0,3 s par croche = 100 BPM
    expect(await page.evaluate(() => window.__ec.tempo([0, 0.6, 0.9, 1.2, 1.5], [0, 2, 3, 4, 5]))).toEqual({ bpm: 100, reg: 0 });
    // la syllabe s'affiche sous son mot
    await ecrire(page, 'ta tsoum ti-ri ts ts tsah');
    await expect(page.locator('#ecLine .ec-w')).toHaveCount(4);
    await expect(page.locator('#ecLine .ec-w').nth(0)).toHaveAttribute('data-s', 'ta');
    await expect(page.locator('#ecLine .ec-w').nth(1)).toHaveAttribute('data-s', 'ti');
    await expect(page.locator('#ecLine .ec-w').nth(3)).not.toHaveAttribute('data-s', /./);
    await expect(page.locator('#ecLine .cur')).toHaveText('[tsoum]');
    expect((await page.evaluate(() => window.__ec.state())).len).toBe(4);
  });

  test('au tempo, avec les durées : une noire laisse passer deux croches de clic', async ({ page }) => {
    await ouvrir(page);
    await ecrire(page, 'ta ts ts ts');
    await page.locator('#ecRhythm [data-v="tempo"]').click();
    await page.locator('#ecGo').click();
    await expect.poll(() => page.evaluate(() => window.__ec.run())).not.toBe(null);
    // le 2e mot est attendu sur la 3e croche
    const r = await page.evaluate(() => window.__ec.run());
    await page.waitForFunction((x) => { const n = window.__ec.run(); return n && n.now > x.t0 + 2 * x.step - 0.05; }, r);
    await expect(page.locator('#ecLine .cur')).toHaveText('[ts]');
    expect((await page.evaluate(() => window.__ec.state())).res[0]).toBe('bad');
  });

  test('la basse d\'accompagnement : une note sur chaque grosse caisse, au tempo, réglable', async ({ page }) => {
    await ouvrir(page);
    await expect(page.locator('#ecBass')).toBeHidden();
    await ecrire(page, 'tsoum ts tsah ts ta pschoum ts tsah ts ts tsoum');
    await page.locator('#ecRhythm [data-v="tempo"]').click();
    await expect(page.locator('#ecBass')).toBeVisible();
    await expect(page.locator('#ecBass')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#ecGo').click();
    await expect.poll(() => page.evaluate(() => window.__ec.bass())).not.toBe(null);
    const st = (await page.evaluate(() => window.__ec.run())).step;
    const b = await page.evaluate(() => window.__ec.bass());
    // tsoum (croche 0), pschoum (croche 4), tsoum (croche 10, 2e mesure : autre note)
    expect(b.map((x) => Math.round(x.t / st))).toEqual([0, 4, 10]);
    expect(b.map((x) => x.f)).toEqual([98, 98, 73.42]);
    await page.locator('#ecGo').click();
    await expect(page.locator('#ecGo')).toHaveText('Commencer');
    // coupée : plus de basse, et le réglage est gardé
    await page.locator('#ecBass').click();
    await expect(page.locator('#ecBass')).toHaveAttribute('aria-pressed', 'false');
    await page.locator('#ecGo').click();
    await expect.poll(() => page.evaluate(() => window.__ec.bass())).toEqual([]);
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('poumtchak.ecrit'))).bass).toBe(false);
  });

  test('garder des suites, les recharger, les effacer', async ({ page }) => {
    await ouvrir(page);
    await ecrire(page, 'tsoum ts tsah ts');
    await expect(page.locator('#ecSuites')).toContainText('Aucune suite gardée');
    await page.locator('#ecSave').click();
    await expect(page.locator('#ecSuites .ec-suite')).toHaveCount(1);
    await page.locator('#ecSave').click();
    await expect(page.locator('#ecMsg')).toContainText('déjà gardée');
    await ecrire(page, 'tsah tsah ta tsoum');
    await page.locator('#ecSave').click();
    await expect(page.locator('#ecSuites .ec-suite')).toHaveCount(2);
    const L = JSON.parse(await page.evaluate(() => localStorage.getItem('poumtchak.ecrit.suites')));
    expect(L.map((x) => x.text)).toEqual(['tsoum ts tsah ts', 'tsah tsah ta tsoum']);
    // recharger la première
    await page.locator('#ecSuites .ec-suite').nth(0).locator('.chip').first().click();
    await expect(page.locator('#ecText')).toHaveValue('tsoum ts tsah ts');
    await expect(page.locator('#ecLine .ec-w')).toHaveCount(4);
    await expect(page.locator('#ecSuites .ec-suite').nth(0).locator('.chip').first()).toHaveAttribute('aria-pressed', 'true');
    // effacer la seconde
    await page.locator('#ecSuites .ec-suite').nth(1).locator('.ec-del').click();
    await expect(page.locator('#ecSuites .ec-suite')).toHaveCount(1);
  });
});

test.describe('Le dictionnaire dans un fichier', () => {
  test('enregistrer mes mots, puis les ajouter depuis un fichier', async ({ page }) => {
    await rubrique(page, 'Mots');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#dictFileSave').click()]);
    expect(dl.suggestedFilename()).toMatch(/^poumtchak-mots-\d{4}-\d\d-\d\d\.json$/);
    const o = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    expect(o.app).toBe('poum-tchak');
    expect(o.entries.some((e) => e.w === 'poum')).toBe(true);
    // un fichier reçu : un mot nouveau, un mot déjà pris pour d'autres fûts, un mot déjà là
    const fichier = { app: 'poum-tchak', entries: [{ w: 'blim', ids: ['tim', 'ding'], src: 'Mon prof' }, { w: 'poum', ids: ['tchak'] }, { w: 'tak', ids: ['tchak'] }] };
    await page.locator('#dictFile').setInputFiles({ name: 'mots.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(fichier)) });
    await expect(page.locator('.dm[data-k="tools"]')).toContainText('1 mot ajouté');
    await expect(page.locator('.dm[data-k="tools"]')).toContainText('poum');
    const mem = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.v2') || '{}'));
    expect(mem.entries.find((e) => e.w === 'blim').ids).toEqual(['tim', 'ding']);
    expect(mem.entries.find((e) => e.w === 'poum').ids).toEqual(['poum']);
    // une sauvegarde complète de l'appli marche aussi ; un autre fichier est refusé
    await page.locator('#dictFile').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
    await expect(page.locator('.dm[data-k="tools"]')).toContainText('pas un dictionnaire');
    const sauvegarde = { app: 'poum-tchak', v: 1, data: { 'poumtchak.v2': JSON.stringify({ entries: [{ w: 'zim', ids: ['pchi'] }] }) } };
    await page.locator('#dictFile').setInputFiles({ name: 's.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sauvegarde)) });
    await expect(page.locator('.dm[data-k="tools"]')).toContainText('1 mot ajouté');
  });
});
