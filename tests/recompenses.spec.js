// Récompenses : les points déjà gagnés et ce qui compte (vraie batterie, chants du culte) ouvrent des nouveautés
// en plus (sons, couleurs, fêtes, batteries du casque). Rien de ce qui existait n'est fermé.
const { test, expect, rubrique } = require('./outils/base');

test('nouveau venu : rien de gagné, rien de fermé, les 5 sons de base sont là', async ({ page }) => {
  const st = await page.evaluate(() => window.__rw.state());
  expect(Object.keys(st.got)).toEqual([]);
  expect(await page.evaluate(() => window.__rw.sounds())).toEqual(['synth', 'kit', 'rock', 'jazz', 'electro']);
  await expect(page.locator('#rwToast')).toBeHidden();
  const n = await page.evaluate(() => window.__rw.next());
  expect(n).toMatchObject({ lv: 0, left: 50, item: 'son-percus' });
});

test('la progression déjà acquise compte, puis un niveau gagné en jouant est annoncé', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('poumtchak.serie', JSON.stringify({ streak: 2, last: '2026-01-01', xp: 320, day: '', n: 0, goal: 2 })));
  await page.reload();
  await page.locator('#grid .cell').first().waitFor({ state: 'attached' });
  const st = await page.evaluate(() => window.__rw.state());
  expect(Object.keys(st.got).sort()).toEqual(['fete-notes', 'son-percus', 'theme-aube']);
  await expect(page.locator('#rwToast')).toBeVisible();
  await expect(page.locator('#rwToast')).toContainText('Sons Percus');
  // les sons gagnés s'ajoutent aux autres
  await expect(page.locator('#rgSound [data-v="percus"]')).toHaveCount(1);
  await expect(page.locator('#rgSound [data-v="gospel"]')).toHaveCount(0);
  await expect(page.locator('#rgSound button')).toHaveCount(6);

  // la fenêtre : niveau, prochaine récompense, et on utilise ce qu'on a gagné
  await rubrique(page, 'Réglages');
  await page.locator('#p-reglages [data-rw-open]').click();
  await expect(page.locator('.rw-list')).toBeVisible();
  await expect(page.locator('.pr-txt').filter({ hasText: 'Niveau 3' })).toBeVisible();
  await page.locator('[data-rw-use="theme-aube"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-acc', 'aube');
  await page.locator('[data-rw-use="son-percus"]').click();
  await expect(page.locator('#rgSound [data-v="percus"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#rwX').click();

  // jouer : +200 points passe le niveau 4 (500 points) et ouvre la batterie violette du casque
  await page.evaluate(() => window.__rw.add(200));
  await expect(page.locator('#rwToast')).toContainText('Niveau 4');
  await expect(page.locator('#rwToast')).toContainText('Batterie violette');

  // tout est gardé après un rechargement
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-acc', 'aube');
  await expect(page.locator('#rwToast')).toBeHidden();
});

test('vraie batterie et record : des points en plus, et le trophée de la batterie dorée', async ({ page }) => {
  await page.evaluate(() => window.__rw.midi(30));
  const b = await page.evaluate(() => window.__rw.bonus(false, true));
  expect(b.pts).toBe(15);
  expect(b.txt).toContain('vraie batterie');
  expect(await page.evaluate(() => window.__rw.bonus(true, true))).toMatchObject({ pts: 0 });
  await page.evaluate(() => window.__rw.add(5));
  const st = await page.evaluate(() => window.__rw.state());
  expect(st.got['vr-or']).toBeTruthy();
  expect(st.days).toBe(1);
  await expect(page.locator('#rwToast')).toContainText('Batterie dorée');
  // la barre de l'accueil montre la prochaine récompense
  await rubrique(page, 'Accueil');
  await expect(page.locator('#p-accueil .rw-bar').first()).toContainText('Sons Percus');
});

test('casque : les sons et batteries gagnés s\'ajoutent dans Ma batterie (‹ choix ›)', async ({ page }) => {
  test.setTimeout(60_000);
  await page.evaluate(() => localStorage.setItem('poumtchak.serie', JSON.stringify({ streak: 1, last: '2026-01-01', xp: 3000, day: '', n: 0, goal: 2 })));
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  const etat = () => page.evaluate(() => window.__gm.vr()?.state());
  await expect.poll(async () => (await etat())?.mode).toBe('main');
  await page.evaluate(() => window.__gm.vr().menuPress('kitmenu'));
  // 5 sons de base + Percus, Gospel, 8-bit : trop pour une ligne, on fait défiler
  const ids = await page.evaluate(() => window.__gm.vr().menuIds());
  expect(ids).toEqual(expect.arrayContaining(['sound:synth', 'style:pads']));
  expect(ids.filter((i) => i.startsWith('style:'))).toHaveLength(3);
  await page.evaluate(() => window.__gm.vr().menuPress('style:arcenciel'));
  expect(await page.evaluate(() => localStorage.getItem('poumtchak.vr.style'))).toBe('arcenciel');
  expect((await page.evaluate(() => window.__gm.vr().debug())).shells).toBe(4);
  await page.evaluate(() => window.__gm.vr().menuPress('sound:gospel'));
  expect((await page.evaluate(() => window.__gm.vrApi.opts())).sound).toBe('gospel');
});
