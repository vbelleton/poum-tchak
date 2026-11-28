const { test, expect, rubrique } = require('./outils/base');

test('Aller à… : la barre de côté liste les parties et y descend', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await rubrique(page, 'Réglages');
  await page.locator('#zbBtn').click();
  const box = page.locator('#zbBox');
  await expect(box).toBeVisible();
  await expect(page.locator('#zbBtn')).toHaveAttribute('aria-expanded', 'true');
  const items = page.locator('#zbList button');
  await expect(items.first()).toHaveText('Les pads, tout en haut');
  await expect(items.filter({ hasText: 'Sauvegarder ma progression' })).toHaveCount(1);
  await items.filter({ hasText: 'Message de bienvenue' }).click();
  await expect(box).toBeHidden();
  await expect(page.locator('#rgHello')).toBeInViewport();
  // le titre de la partie n'est pas caché sous le bandeau du haut
  await expect.poll(async () => page.evaluate(() => {
    const h = [...document.querySelectorAll('#p-reglages h3')].find(x => x.textContent.includes('bienvenue'));
    return h.getBoundingClientRect().top >= document.querySelector('.navbar').getBoundingClientRect().bottom;
  })).toBe(true);
  await expect(page.locator('.bnav')).toBeInViewport();
});

test('Aller à… : au clavier, Échap ferme et rend la main au bouton', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await rubrique(page, 'Rythme');
  await page.locator('#zbBtn').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#zbBox')).toBeVisible();
  const focused = () => page.evaluate(() => document.activeElement.textContent);
  expect(await focused()).toBe('Tout en haut');
  await page.keyboard.press('ArrowDown');
  expect(await focused()).toBe('Les modèles de rythme');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  expect(await focused()).toBe('Mes grooves');
  await page.keyboard.press('Escape');
  await expect(page.locator('#zbBox')).toBeHidden();
  await expect(page.locator('#zbBtn')).toBeFocused();
  // la navigation du bas marche toujours
  await page.locator('#g-jeux').click();
  await expect(page.locator('#pgT')).toHaveText('Jeux');
});

test('Aller à… : chaque page a ses parties', async ({ page }) => {
  for (const nom of ['Accueil', 'Parcours', 'Jeux', 'Rythme', 'Réglages', 'Mains', 'Pratique', 'Mots', 'Écoute']) {
    await rubrique(page, nom);
    const z = await page.evaluate(() => window.__zb.zones());
    expect(z.length, nom + ' : ' + z.join(' | ')).toBeGreaterThan(1);
    expect(new Set(z).size, nom).toBe(z.length);
  }
});

test('Plan : sur ordinateur, il reste ouvert à gauche et suit la lecture', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await rubrique(page, 'Réglages');
  const box = page.locator('#zbBox');
  await expect(box).toBeVisible();
  await expect(box).toHaveAttribute('role', 'navigation');
  await expect(page.locator('#zbBtn')).toBeHidden();
  await page.locator('#zbList button', { hasText: 'Message de bienvenue' }).click();
  await expect(box).toBeVisible();
  await expect(page.locator('#rgHello')).toBeInViewport();
  await expect(page.locator('#zbList button[aria-current=true]')).toHaveText('Message de bienvenue');
  // la page change : le plan aussi ; la barre du bas ne passe pas dessous
  await page.locator('#g-rythme').click();
  await expect(page.locator('#zbList button').nth(1)).toHaveText('Les modèles de rythme');
  const r = await page.evaluate(() => [document.querySelector('.zb-in').getBoundingClientRect().right, document.querySelector('.bnav').getBoundingClientRect().left]);
  expect(r[1]).toBeGreaterThanOrEqual(r[0] - 1);
  // retour au téléphone : il redevient une fenêtre fermée
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(box).toBeHidden();
  await expect(page.locator('#zbBtn')).toBeVisible();
});

test('Plan : pas de bouton quand toute la page tient à l\'écran', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 2400 });
  await rubrique(page, 'Écoute');
  await expect(page.locator('#zbBtn')).toBeHidden();
  await page.setViewportSize({ width: 390, height: 500 });
  await expect(page.locator('#zbBtn')).toBeVisible();
});
