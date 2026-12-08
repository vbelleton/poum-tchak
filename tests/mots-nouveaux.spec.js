// Les mots des fûts : toum = grosse caisse, doum = tom basse, dam = tom médium, dim = tom aigu, tsoum / tsah / pschoum.
const { test, expect, rubrique } = require('./outils/base');

test('les nouveaux mots se lisent dans le mode Écrit', async ({ page }) => {
  const r = await page.evaluate(() => window.__ec.parse('toum tah dim dam doum tsoum tsah pschoum'));
  expect(r).toEqual(['toum:poum', 'tah:tchak', 'dim:tim', 'dam:doum', 'doum:toum', 'tsoum:poum+tss', 'tsah:tchak+tss', 'pschoum:poum+psch']);
  expect(await page.evaluate(() => window.__ec.word(['toum']))).toBe('doum');
  expect(await page.evaluate(() => window.__ec.word(['doum']))).toBe('dam');
});

test('un dictionnaire et un texte écrits avant sont convertis : doum devient dam, toum devient doum', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('graine')) return;
    sessionStorage.setItem('graine', '1');
    localStorage.setItem('poumtchak.v2', JSON.stringify({ v: 3, meter: '44', bpm: 90,
      entries: [{ w: 'poum', ids: ['poum'] }, { w: 'tchak', ids: ['tchak'] }, { w: 'tim', ids: ['tim'] }, { w: 'doum', ids: ['doum'] }, { w: 'toum', ids: ['toum'] },
        { w: 'pouts', ids: ['poum', 'tss'] }, { w: 'tss', ids: ['tss'] }] }));
    localStorage.setItem('poumtchak.ecrit', JSON.stringify({ text: 'poum doum TOUM doum+toum', rh: 'libre' }));
  });
  await page.reload();
  await page.locator('#grid .cell').first().waitFor();
  const e = await page.evaluate(() => window.__ec.parse('doum toum dam dim tsoum'));
  expect(e).toEqual(['doum:toum', 'toum:poum', 'dam:doum', 'dim:tim', 'tsoum:poum+tss']);
  expect(await page.evaluate(() => window.__ec.word(['poum', 'tss']))).toBe('tsoum');
  await rubrique(page, 'Pratique');
  await page.locator('#ecBtn').click();
  await page.locator('#ecWrite').click();
  await expect(page.locator('#ecText')).toHaveValue('poum dam DOUM dam+doum');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.v2')).wv)).toBe(2);
  // « dim » est le nom principal du tom aigu, « tim » reste lisible
  expect(await page.evaluate(() => window.__ec.word(['tim']))).toBe('dim');
  expect(await page.evaluate(() => window.__ec.parse('tim dim'))).toEqual(['tim:tim', 'dim:tim']);
});
