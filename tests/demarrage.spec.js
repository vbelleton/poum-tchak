const { test, expect, rubrique, memoire } = require('./outils/base');

test.describe('Démarrage et rubriques', () => {
  test("la page s'ouvre sur l'accueil : une leçon à reprendre, cinq boutons en bas, les exercices en tuiles", async ({ page }) => {
    await page.goto('index.html');
    await expect(page.locator('#pgT')).toHaveText('Accueil');
    await expect(page.locator('#g-accueil')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.grp')).toHaveText(['Accueil', 'Parcours', 'Jeux', 'Rythme', 'Réglages']);
    await expect(page.locator('#pgBack')).toBeHidden();
    await expect(page.locator('.stage .top')).toBeHidden(); // les pads restent, sans le grand mot;
    await expect(page.locator('.dock')).toBeHidden();
    await expect(page.locator('#acContT')).toHaveText('Main droite seule : 1 coup par temps');
    await expect(page.locator('.ac-tile')).toHaveCount(6);
    await page.locator('.ac-tile', { hasText: 'Mes deux mains' }).click();
    await expect(page.locator('#p-mains')).toBeVisible();
    await expect(page.locator('#pgBack')).toBeVisible();
    await page.locator('#pgBack').click();
    await expect(page.locator('#p-accueil')).toBeVisible();
    // « Continuer » lance directement la leçon du parcours
    await page.locator('#acCont').click();
    await expect(page.locator('#p-mains')).toBeVisible();
  });

  test('un exercice ouvert depuis une page y revient avec Retour, sans page dans la page', async ({ page }) => {
    await rubrique(page, 'Mots');
    await expect(page.locator('#g-accueil')).toHaveAttribute('aria-current', 'page');
    await page.locator('#pgBack').click();
    await expect(page.locator('#p-accueil')).toBeVisible();
    await page.locator('#g-jeux').click();
    await expect(page.locator('#p-jeux')).toBeVisible();
    await expect(page.locator('#pgBack')).toBeHidden();
  });

  test('Réglages : le son de la batterie suit celui de la grille', async ({ page }) => {
    await rubrique(page, 'Réglages');
    await expect(page.locator('.foot')).toBeVisible();
    await page.locator('#rgSound [data-v="synth"]').click();
    await rubrique(page, 'Rythme');
    await expect(page.locator('#soundSeg [data-v="synth"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.foot')).toBeHidden();
  });

  test("la grille garde le rythme rock par défaut, sans erreur", async ({ page }) => {
    await expect(page).toHaveTitle(/Poum Tchak/);
    await expect(page.locator('#kit .ic')).toHaveCount(10);
    await expect(page.locator('#pgT')).toHaveText('Rythme');
    await expect(page.locator('#patterns [data-v="rock"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#grid .cell')).toHaveCount(10 * 16);
    await expect(page.locator('#txtPhrase')).toHaveValue(/^tsoum \. tss \. tsah/);
    await expect(page.locator('#bpmIn')).toHaveValue('100');
    await expect(page.locator('#tempoRead')).toHaveText('100 BPM · 4/4');
  });

  test('une seule rubrique est visible à la fois', async ({ page }) => {
    for (const [onglet, panneau] of [['Pratique', '#p-pratique'], ['Écoute', '#p-ecoute'], ['Mots', '#p-mots'], ['Parcours', '#p-parcours'], ['Mains', '#p-mains'], ['Accueil', '#p-accueil'], ['Réglages', '#p-reglages'], ['Rythme', '#p-rythme']]) {
      await rubrique(page, onglet);
      await expect(page.locator(panneau)).toBeVisible();
      await expect(page.locator('.panel:visible')).toHaveCount(1);
    }
  });

  test('la rubrique ouverte est retrouvée au rechargement', async ({ page }) => {
    await rubrique(page, 'Écoute');
    await expect.poll(async () => (await memoire(page)).tab).toBe('ecoute');
    await page.reload();
    await expect(page.locator('#p-ecoute')).toBeVisible();
  });

  test('les fûts sont nommés, sans notes de musique', async ({ page }) => {
    await expect(page.locator('#kit .ic').first()).toContainText('Grosse caisse');
    await expect(page.locator('#kit .ic').nth(5)).toContainText('Charley');
    await expect(page.locator('#grid .rl').first()).toContainText('Crash');
    await expect(page.locator('#kit')).not.toContainText(/\b(do|ré|mi|fa|sol|la|si)\b/);
  });

  test('toucher un fût en haut le joue et affiche son mot', async ({ page }) => {
    await page.getByRole('button', { name: 'tchak Caisse claire' }).first().click();
    await expect(page.locator('#word')).toHaveText('tchak');
  });

  test('deux fûts touchés ensemble donnent le mot fondu', async ({ page }) => {
    await page.evaluate(() => {
      const [a, b] = ['#kit .ic:nth-child(1)', '#kit .ic:nth-child(2)'].map((s) => document.querySelector(s));
      for (const el of [a, b]) el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    });
    await expect(page.locator('#word')).toHaveText('pak');
    await expect(page.locator('#wsub')).toHaveText('poum + tchak');
  });

  test('la barre du tempo dit son unité, et se cache là où elle ne sert pas', async ({ page }) => {
    await expect(page.locator('.bpm-u')).toHaveText('BPM');
    await expect(page.locator('#bpmIn')).toHaveAttribute('aria-label', /battements par minute/);
    for (const [t, vu] of [['Parcours', false], ['Mots', false], ['Accueil', false], ['Réglages', false], ['Rythme', true], ['Pratique', true], ['Mains', true], ['Écoute', true]]) {
      await rubrique(page, t);
      if (vu) await expect(page.locator('.dock'), t).toBeVisible();
      else await expect(page.locator('.dock'), t).toBeHidden();
    }
  });
});

test.describe('Menu et batterie du haut', () => {
  const places = (page) => page.evaluate(() => {
    const r = (q) => document.querySelector(q).getBoundingClientRect();
    return { menu: r('.navbar').top, batterie: r('.stage').top, hauteur: r('.stage').height, contenu: r('.stage').bottom };
  });

  test('rien ne bouge d\'une rubrique à l\'autre, et chacune s\'ouvre par son début', async ({ page }) => {
    const depart = await places(page);
    // Jeux, Accueil, Réglages, Parcours et Mains n'ont pas la batterie du haut : place aux choix, et au chemin.
    for (const nom of ['Pratique', 'Écoute', 'Mots', 'Rythme']) {
      await rubrique(page, nom);
      expect(await places(page)).toEqual(depart);
    }
    await rubrique(page, 'Mots');
    await page.evaluate(() => window.scrollTo(0, 800));
    await rubrique(page, 'Pratique');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('le menu reste visible en descendant, et sa hauteur ne dépend pas du mot affiché', async ({ page }) => {
    const depart = await places(page);
    await page.locator('#word').evaluate((e) => { e.textContent = 'un mot vraiment beaucoup trop long pour tenir sur une seule ligne du téléphone'; });
    await page.locator('#wsub').evaluate((e) => { e.textContent = 'poum + tchak + tss + doum + toum + tchaa + psch'; });
    expect(await places(page)).toEqual(depart);
    await rubrique(page, 'Mots');
    await page.evaluate(() => window.scrollTo(0, 800));
    expect((await places(page)).menu).toBe(0);
    await expect(page.locator('.phead')).toBeInViewport();
  });
});

test.describe('Accueil, référencement et liens', () => {
  test('le tempo du haut ne s\'affiche que sur Rythme et Pratique', async ({ page }) => {
    for (const [nom, vu] of [['Rythme', true], ['Pratique', true], ['Parcours', false], ['Jeux', false], ['Mains', false], ['Écoute', false], ['Mots', false]]) {
      await rubrique(page, nom);
      if (vu) await expect(page.locator('#tempoRead')).toBeVisible();
      else await expect(page.locator('#tempoRead')).toBeHidden();
    }
  });

  test('la page dit ce qu\'elle est, aux moteurs comme aux partages', async ({ page }) => {
    await expect(page).toHaveTitle(/apprendre la batterie/);
    expect(await page.locator('meta[name="description"]').getAttribute('content')).toContain('batterie');
    expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe('https://vbelleton.github.io/poum-tchak/');
    expect(await page.locator('meta[property="og:image"]').getAttribute('content')).toContain('icon-512.png');
    const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
    expect(ld.name).toBe('Poum Tchak');
    await expect(page.locator('#word')).toHaveText('Poum Tchak');
  });

  test('première visite : l\'accueil lance la séance du jour et ne revient pas', async ({ page }) => {
    await rubrique(page, 'Accueil');
    await expect(page.locator('#welcome')).toBeVisible();
    await page.locator('#welcomeGo').click();
    await expect(page.locator('#mnRes')).toContainText('Étape 1 sur');
    await expect(page.locator('body')).toHaveAttribute('data-tab', 'reglages');
    await page.goto('index.html');
    await expect(page.locator('#p-accueil')).toBeVisible();
    await expect(page.locator('#welcome')).toBeHidden();
  });

  test('chaque rubrique a son titre et son adresse, et une adresse ouvre sa rubrique', async ({ page }) => {
    await rubrique(page, 'Jeux');
    await expect(page).toHaveTitle(/^Jeux · Poum Tchak/);
    expect(new URL(page.url()).hash).toBe('#jeux');
    await page.goto('index.html#mains');
    await page.reload();
    await expect(page.locator('#pgT')).toHaveText('Mes deux mains');
  });

  test('le solfège renvoie vers ses références, avec des liens externes annoncés', async ({ page }) => {
    await page.locator('#solfWhat').click();
    await expect(page.locator('#h-solf')).toBeInViewport();
    const liens = page.locator('.ref-l a');
    await expect(liens).toHaveCount(4);
    for (const l of await liens.all()) {
      await expect(l).toHaveAttribute('target', '_blank');
      await expect(l).toHaveAttribute('rel', 'noopener');
      await expect(l).toContainText('(nouvel onglet)');
    }
  });

  test('Jeux : le bouton Jouer et le résumé du choix restent visibles', async ({ page }, info) => {
    // Sur ordinateur, « Ta partie » dépliée : la barre Jouer suit le choix au lieu de le recouvrir ; elle reste visible une fois repliée.
    const plier = info.project.name === 'ordinateur' ? (o) => page.locator('#gmPick').evaluate((d, v) => { d.open = v; }, o) : async () => {};
    await rubrique(page, 'Jeux');
    await plier(false);
    await expect(page.locator('#gmGo')).toBeInViewport();
    await expect(page.locator('#gmSum')).toContainText('Couloirs');
    await plier(true);
    await page.locator('#gmGames [data-v="orbite"]').click();
    await expect(page.locator('#gmSum')).toContainText('Orbite');
    await plier(false);
    await expect(page.locator('#gmGo')).toBeInViewport();
  });
});
