// Point de départ commun : page neuve, mémoire vide, polices externes coupées,
// et toute erreur JavaScript fait échouer le test.
const base = require('@playwright/test');

const test = base.test.extend({
  page: async ({ page }, use) => {
    const erreurs = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    await page.goto('index.html');
    // Mémoire vide, sauf « Plus d'options » des Jeux, les plis (data-mem) ouverts et tous les sons de la grille montrés : les tests règlent vitesse, tolérance, MIDI…
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('poumtchak.jeux.plus', '1'); localStorage.setItem('poumtchak.plis', '{"*":1}'); localStorage.setItem('poumtchak.rythme.tous', '1'); });
    await page.reload();
    await page.locator('#grid .cell').first().waitFor({ state: 'attached' });
    // L'appli s'ouvre sur l'accueil ; la plupart des tests partent de la grille, comme avant.
    await rubrique(page, 'Rythme');
    await use(page);
    base.expect(erreurs, 'erreurs JavaScript dans la page').toEqual([]);
  },
});

const expect = base.expect;

/** Grande partie du menu (Jouer, Apprendre, Créer, Réglages) qui contient chaque page. */
const PARTIE = {
  Accueil: 'Jouer', Jeux: 'Jouer',
  Parcours: 'Apprendre', Mains: 'Apprendre', Pratique: 'Apprendre', Mots: 'Apprendre',
  Rythme: 'Créer', 'Écoute': 'Créer', 'Réglages': 'Réglages',
};

/** Ouvre une rubrique : sa grande partie dans le menu, puis son onglet. */
async function rubrique(page, nom) {
  if (PARTIE[nom]) await page.locator('.grp', { hasText: PARTIE[nom] }).click();
  // Réglages est seul dans sa partie : pas d'onglets en haut, le bouton du bas suffit.
  if (nom === 'Réglages') { await expect(page.locator('#t-reglages')).toHaveAttribute('aria-selected', 'true'); return; }
  await page.getByRole('tab', { name: nom, exact: true }).click();
  await expect(page.getByRole('tab', { name: nom, exact: true })).toHaveAttribute('aria-selected', 'true');
}

/** Cellule de la grille : fût et numéro de pas (0 = premier pas). */
const cellule = (page, id, pas) => page.locator(`#grid .cell[data-id="${id}"][data-s="${pas}"]`);

/** Frappe sur un pad de la vue « Jouer sur l'écran », avec un identifiant de doigt. */
async function frapperPad(page, id, doigt = 1) {
  await page.locator(`.pad[data-id="${id}"]`).dispatchEvent('pointerdown', {
    pointerId: doigt, pointerType: 'touch', isPrimary: doigt === 1, pressure: 1, bubbles: true, cancelable: true,
  });
}

/** Ce que la mémoire locale contient. */
const memoire = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('poumtchak.v2') || '{}'));

module.exports = { test, expect, PARTIE, rubrique, cellule, frapperPad, memoire };
