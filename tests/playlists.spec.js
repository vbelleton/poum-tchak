// Playlists : une liste de chants, jouée l'un après l'autre (page et casque).
const { test, expect, rubrique } = require('./outils/base');

async function creer(page) {
  await rubrique(page, 'Jeux');
  await page.locator('#gmPlNew').click();
  await expect(page.locator('#plName')).toBeVisible();
  await page.locator('#plName').fill('Dimanche');
  const ids = await page.locator('#plAdd option').evaluateAll((l) => l.map((o) => o.value).filter(Boolean));
  await page.locator('#plAdd').selectOption(ids[0]);
  await page.locator('#plAdd').selectOption(ids[1]);
  await page.locator('#plAdd').selectOption(ids[2]);
  await expect(page.locator('#plList li')).toHaveCount(3);
  // le troisième remonte en deuxième, puis on retire le dernier
  await page.locator('#plList [data-a="up"][data-i="2"]').click();
  await page.locator('#plList [data-a="del"][data-i="2"]').click();
  await expect(page.locator('#plList li')).toHaveCount(2);
  await page.locator('#plOk').click();
  await expect(page.locator('#gmPl .chip')).toHaveText(['Dimanche · 2 chants']);
  return [ids[0], ids[2]];
}

test.describe('Playlists', () => {
  test('précédent et suivant sans limite : on tourne dans la playlist', async ({ page }) => {
    const ordre = await creer(page);
    await page.evaluate(() => { window.__gm.pls.start(window.__gm.pls.sel()); window.__gm.pls.render(); });
    await expect(page.locator('#gmPlNav')).toBeVisible();
    const pos = () => page.locator('#gmPlPos').textContent();
    expect(await pos()).toContain('Chant 1 sur 2');
    await expect(page.locator('#gmPlPrev')).toBeEnabled();
    for (let i = 0; i < 5; i++) {
      await page.locator('#gmPlNext').click();
      expect(await pos()).toContain(i % 2 === 0 ? 'Chant 2 sur 2' : 'Chant 1 sur 2');
    }
    await page.locator('#gmPlPrev').click();
    expect(await pos()).toContain('Chant 1 sur 2');
    await page.locator('#gmPlPrev').click();
    expect(await pos()).toContain('Chant 2 sur 2');
    expect(await page.evaluate(() => window.__gm.pls.rh())).toBe(ordre[1]);
    const r = await page.evaluate(() => { const a = window.__gm.vrApi; return [a.plGo(), a.plNow().i, a.plBack(), a.plNow().i, a.plBack(), a.plNow().i]; });
    expect(r).toEqual([true, 0, true, 1, true, 0]);
  });

  test('créer, renommer, réordonner, puis enchaîner les chants au bilan', async ({ page }) => {
    test.setTimeout(90_000);
    const ordre = await creer(page);
    const garde = await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.playlists')));
    expect(garde[0].name).toBe('Dimanche');
    expect(garde[0].items).toEqual(ordre);
    await page.locator('#gmPlGo').click();
    await expect(page.locator('#gm')).toBeVisible({ timeout: 10_000 });
    expect(await page.evaluate(() => window.__gm.pls.rh())).toBe(ordre[0]);
    await page.evaluate(() => window.__gm.pls.fin());
    await expect(page.locator('#mnRes')).toContainText('chant 1 sur 2');
    await page.locator('#gmResNext').click();
    await expect(page.locator('#gm')).toBeVisible({ timeout: 10_000 });
    await page.waitForFunction(() => window.__gm.on());
    expect(await page.evaluate(() => window.__gm.pls.rh())).toBe(ordre[1]);
    await page.evaluate(() => window.__gm.pls.fin());
    await expect(page.locator('#mnRes')).toContainText('c\'était le dernier');
    // sans limite : après le dernier chant, on peut repartir au premier ou revenir au précédent
    await expect(page.locator('#gmResNext')).toHaveCount(1);
    await expect(page.locator('#gmResPrev')).toHaveCount(1);
  });

  test('choisir un autre chant quitte la playlist ; on peut la supprimer', async ({ page }) => {
    await creer(page);
    await page.evaluate(() => window.__gm.pls.start(window.__gm.pls.sel()));
    await page.evaluate(() => window.__gm.pls.render());
    await expect(page.locator('#gmPlHint')).toContainText('En cours : Dimanche, chant 1 sur 2');
    await page.locator('#gmRh .chip').first().click();
    await expect(page.locator('#gmPlHint')).not.toContainText('En cours');
    await page.locator('#gmPlEdit').click();
    await page.locator('#plDel').click();
    await page.locator('#plDel').click();
    await expect(page.locator('#gmPl .chip')).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.playlists')))).toEqual([]);
  });

  test('dans le casque : la playlist se choisit comme un chant, et « Suivant » passe au prochain', async ({ page }) => {
    const ordre = await creer(page);
    const r = await page.evaluate(() => {
      const api = window.__gm.vrApi, src = api.sources();
      api.set('rh', src[0].id);
      const avant = { src0: src[0].label, rh: api.opts().rh, now: api.plNow() };
      const go = api.plGo();
      return { avant, go, apres: api.plNow(), rh: window.__gm.pls.rh() };
    });
    expect(r.avant.src0).toContain('Playlist : Dimanche');
    expect(r.avant.rh).toMatch(/^pl:/);
    expect(r.avant.now.i).toBe(0);
    expect(r.avant.now.next).not.toBe('');
    expect(r.go).toBe(true);
    expect(r.apres.i).toBe(1);
    expect(r.apres.next).not.toBe('');
    expect(r.apres.last).toBe(true);
    expect(r.rh).toBe(ordre[1]);
  });
});

test('aperçu VR : le menu passe au-dessus de la grosse caisse, et « Suivant › » enchaîne la playlist', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  const ordre = await creer(page);
  await page.locator('#gmVR').click();
  await expect(page.locator('#vrPreview')).toBeVisible();
  const vr = () => page.evaluate(() => window.__gm.vr().debug());
  await expect.poll(async () => (await vr()).placed).toBe(true);
  expect((await vr()).menuKickGap).toBeGreaterThan(0);
  await page.evaluate(() => { const api = window.__gm.vrApi; api.set('rh', api.sources()[0].id); });
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await page.waitForFunction(() => window.__gm.on());
  await page.evaluate(() => window.__gm.pls.fin());
  await expect.poll(() => page.evaluate(() => window.__gm.vr().menuIds())).toContain('plnext');
  await page.evaluate(() => window.__gm.vr().menuPress('plnext'));
  // « Suivant › » montre le chant d'après sans lancer la partie
  expect(await page.evaluate(() => window.__gm.pls.rh())).toBe(ordre[1]);
  expect(await page.evaluate(() => window.__gm.on())).toBe(false);
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await page.waitForFunction(() => window.__gm.on());
  expect(await page.evaluate(() => window.__gm.pls.rh())).toBe(ordre[1]);
});

test('aperçu VR : à la fin d\'un chant, le suivant de la playlist part tout seul', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  const ordre = await creer(page);
  await page.locator('#gmVR').click();
  await expect(page.locator('#vrPreview')).toBeVisible();
  const vr = () => page.evaluate(() => window.__gm.vr().debug());
  await expect.poll(async () => (await vr()).placed).toBe(true);
  await page.evaluate(() => { const api = window.__gm.vrApi; api.set('rh', api.sources()[0].id); });
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await page.waitForFunction(() => window.__gm.on());
  // le chant va jusqu'au bout (ended), puis le compte à rebours s'affiche
  await page.evaluate(() => { window.__gm.vrApi.gm.ended = true; window.__gm.pls.fin(); });
  await expect.poll(async () => (await vr()).autoNext).toBeGreaterThan(0);
  await page.waitForFunction(() => window.__gm.on(), null, { timeout: 15_000 });
  expect(await page.evaluate(() => window.__gm.pls.rh())).toBe(ordre[1]);
  expect((await vr()).autoNext).toBe(0);
});

test('aperçu VR : un bouton de menu annule l\'enchaînement automatique', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  const ordre = await creer(page);
  await page.locator('#gmVR').click();
  await expect(page.locator('#vrPreview')).toBeVisible();
  const vr = () => page.evaluate(() => window.__gm.vr().debug());
  await expect.poll(async () => (await vr()).placed).toBe(true);
  await page.evaluate(() => { const api = window.__gm.vrApi; api.set('rh', api.sources()[0].id); });
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await page.waitForFunction(() => window.__gm.on());
  await page.evaluate(() => { window.__gm.vrApi.gm.ended = true; window.__gm.pls.fin(); });
  await expect.poll(async () => (await vr()).autoNext).toBeGreaterThan(0);
  await page.evaluate(() => window.__gm.vr().menuPress('lvl:facile'));
  expect((await vr()).autoNext).toBe(0);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__gm.on())).toBe(false);
  expect(await page.evaluate(() => window.__gm.pls.rh())).toBe(ordre[0]);
});

test('aperçu VR : avancer dans le chant quand il n\'y a rien à jouer', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect(page.locator('#vrPreview')).toBeVisible();
  const vr = () => page.evaluate(() => window.__gm.vr().debug());
  await expect.poll(async () => (await vr()).placed).toBe(true);
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await page.waitForFunction(() => window.__gm.on() && window.__gm.now() > 0.2);
  // on rend le début du chant « vide » : toutes les notes proches sont déjà passées
  const r = await page.evaluate(() => {
    const g = window.__gm, api = g.vrApi, ns = g.notes(), cut = ns[ns.length - 1].t - 20;
    api.gm.chart.notes.forEach((n) => { if (n.t < cut) n.done = true; });
    const avant = g.now(), ff = api.ff(), ok = api.skip();
    return { avant, ff, ok, apres: g.now() };
  });
  expect(r.ff).not.toBeNull();
  expect(r.ok).toBe(true);
  expect(r.apres).toBeGreaterThan(r.avant + 5);
  // et quand il y a des notes tout de suite, rien ne saute
  expect(await page.evaluate(() => { const api = window.__gm.vrApi; return api.ff(); })).toBeNull();
});

test('aperçu VR : « Précédent » et « Suivant » sont dans le menu, et aussi en pause', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  const ordre = await creer(page);
  await page.locator('#gmVR').click();
  await expect(page.locator('#vrPreview')).toBeVisible();
  const vr = () => page.evaluate(() => window.__gm.vr().debug());
  const ids = () => page.evaluate(() => window.__gm.vr().menuIds());
  await expect.poll(async () => (await vr()).placed).toBe(true);
  await page.evaluate(() => { const api = window.__gm.vrApi; api.set('rh', api.sources()[0].id); });
  // hors partie, au premier chant : les deux boutons sont là, sans limite (« Précédent » fait le tour)
  expect(await ids()).toEqual(expect.arrayContaining(['plprev', 'plnext']));
  await page.evaluate(() => window.__gm.vr().menuPress('plprev'));
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__gm.on())).toBe(false);
  expect(await page.evaluate(() => window.__gm.pls.rh())).toBe(ordre[1]);
  await page.evaluate(() => window.__gm.vr().menuPress('plnext'));
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__gm.pls.rh())).toBe(ordre[0]);
  // en partie, mise en pause : on peut passer au chant suivant
  await page.evaluate(() => window.__gm.vr().menuPress('play'));
  await page.waitForFunction(() => window.__gm.on());
  await page.keyboard.press('p');
  await expect.poll(async () => await ids()).toContain('plnext');
  await page.evaluate(() => window.__gm.vr().menuPress('plnext'));
  // la partie s'arrête, on voit le chant d'après dans le menu, sans le lancer
  await expect.poll(() => page.evaluate(() => window.__gm.pls.rh())).toBe(ordre[1]);
  expect(await page.evaluate(() => window.__gm.on())).toBe(false);
  // au dernier chant, « Suivant » repart au premier, « Précédent » revient
  await page.evaluate(() => window.__gm.vr().menuPress('plnext'));
  expect(await page.evaluate(() => window.__gm.pls.rh())).toBe(ordre[0]);
  await page.evaluate(() => window.__gm.vr().menuPress('plprev'));
  expect(await page.evaluate(() => window.__gm.pls.rh())).toBe(ordre[1]);
  expect(await page.evaluate(() => window.__gm.on())).toBe(false);
});

test('aperçu VR : chercher un chant au clavier, et la liste défile en restant appuyé', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('index.html?vr=apercu');
  await rubrique(page, 'Jeux');
  await page.locator('#gmVR').click();
  await expect(page.locator('#vrPreview')).toBeVisible();
  const vr = () => page.evaluate(() => window.__gm.vr().debug());
  const rh = () => page.evaluate(() => window.__gm.vrApi.opts().rh);
  await expect.poll(async () => (await vr()).placed).toBe(true);
  // rester appuyé sur ▶ : le chant change plusieurs fois tout seul
  const r0 = await rh();
  await page.evaluate(() => window.__gm.vr().menuHold('src+'));
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__gm.vr().menuRelease());
  const r1 = await rh();
  const n = await page.evaluate(() => { const s = window.__gm.vrApi.sources(); return s.findIndex((x) => x.id === window.__gm.vrApi.opts().rh); });
  expect(r1).not.toBe(r0);
  expect(n).toBeGreaterThanOrEqual(3);
  // le clavier : « rock » ne garde que les rythmes qui contiennent ces lettres
  await page.evaluate(() => window.__gm.vr().menuPress('chantsmenu'));
  for (const c of 'ROCK') await page.evaluate((c) => window.__gm.vr().menuPress('k:' + c), c);
  const ids = await page.evaluate(() => window.__gm.vr().menuIds());
  expect(ids).toContain('q:0');
  await page.evaluate(() => window.__gm.vr().menuPress('q:0'));
  expect(await rh()).toMatch(/rock/i);
  expect(await page.evaluate(() => window.__gm.on())).toBe(false);
  expect(await page.evaluate(() => window.__gm.vr().menuIds())).toContain('play');
});

test('téléphone : la playlist se remplit avec une recherche', async ({ page }) => {
  await rubrique(page, 'Jeux');
  await page.locator('#gmPlNew').click();
  await expect(page.locator('#plQ')).toBeVisible();
  const avant = await page.locator('#plAdd option').count();
  await page.locator('#plQ').fill('xyzzy');
  await expect(page.locator('#plAdd option')).toHaveCount(1);
  await page.locator('#plQ').fill('');
  expect(await page.locator('#plAdd option').count()).toBe(avant);
});
