// La leçon en plein écran : croix, barre d'avancée, 3 cœurs, bandeau après chaque mesure, écran de fin.
const { test, expect, rubrique } = require('./outils/base');

const jouer = (page, h, decale) => page.evaluate(async ([h, decale]) => {
  const pad = document.querySelector(h === 'l' ? '#mnPadL' : '#mnPadR');
  const fin = performance.now() + 40000;
  while (performance.now() < fin && !document.querySelector('#pcBar.ok')) {
    const x = window.__mnExp(h);
    if (x != null) {
      await new Promise((r) => setTimeout(r, Math.max(0, (x + decale) * 1000)));
      pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 40));
    } else await new Promise((r) => setTimeout(r, 10));
  }
}, [h, decale]);

test('une leçon se joue en plein écran : croix, barre, cœurs, bravo après chaque mesure, puis Continuer', async ({ page }) => {
  test.setTimeout(90_000);
  await rubrique(page, 'Parcours');
  await page.locator('#pcGo').click();
  await expect(page.locator('#pcLes')).toBeVisible();
  await expect(page.locator('.bnav')).toBeHidden();
  await expect(page.locator('#bpmIn')).toBeHidden(); // pas de BPM pendant la leçon
  await expect(page.locator('#pcLesH span:not(.off)')).toHaveCount(3);
  await jouer(page, 'r', 0);
  await expect(page.locator('#mnRes')).toContainText('Leçon réussie');
  await expect(page.locator('#mnRes .pc-end-tiles')).toContainText('+10');
  await expect(page.locator('#mnRes .pc-end-tiles')).toContainText('100 %');
  await expect(page.locator('#pcLes')).toBeHidden();
  await page.locator('#mnRes').getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('#p-parcours')).toBeVisible();
  await expect(page.locator('.bnav')).toBeVisible();
  await expect(page.locator('#pcNext h3')).toHaveText('Main gauche seule : 1 coup par temps');
});

test('une mesure bien jouée affiche un bandeau vert et fait avancer la barre', async ({ page }) => {
  test.setTimeout(60_000);
  await rubrique(page, 'Parcours');
  await page.locator('#pcGo').click();
  const j = jouer(page, 'r', 0);
  await expect(page.locator('#pcFb.ok')).toBeVisible({ timeout: 20000 });
  await expect.poll(() => page.locator('#pcLesBar').getAttribute('aria-valuenow').then(Number)).toBeGreaterThan(0);
  await j;
});

test('sans jouer, on perd les cœurs un à un, puis le tempo baisse et les cœurs reviennent', async ({ page }) => {
  test.setTimeout(60_000);
  await rubrique(page, 'Parcours');
  await page.locator('#pcGo').click();
  await expect(page.locator('#pcFb.ko')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#pcLesH span.off')).toHaveCount(1);
  await expect(page.locator('#pcFb.slow')).toBeVisible({ timeout: 25000 });
  await expect(page.locator('#pcLesH span.off')).toHaveCount(0);
  expect(+(await page.locator('#bpmIn').inputValue())).toBeLessThan(50);
  // la croix ramène au chemin
  await page.locator('#pcLesX').click();
  await expect(page.locator('#p-parcours')).toBeVisible();
  await expect(page.locator('#pcLes')).toBeHidden();
});

test('des mots simples : la vitesse en clair, et « ? » explique la leçon en la mettant en pause', async ({ page }) => {
  await rubrique(page, 'Parcours');
  await expect(page.locator('#pcNext .goal')).toContainText('Réussis 3 mesures de suite');
  await expect(page.locator('#pcNext .goal')).toContainText('Vitesse : 🐢 lente (50)');
  await expect(page.locator('#pcNext .goal')).not.toContainText('BPM');
  await page.locator('#pcGo').click();
  await page.locator('#pcLesHelp').click();
  await expect(page.locator('#mnRes')).toContainText('Comment ça marche');
  await expect(page.locator('#mnRes')).toContainText('un cœur en moins');
  await page.getByRole('button', { name: "J'ai compris" }).click();
  await expect(page.locator('#mnRes')).toBeHidden();
  await expect(page.locator('#pcBarBtns')).toContainText('Reprendre');
});
