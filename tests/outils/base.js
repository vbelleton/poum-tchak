// Point de départ commun : page neuve, mémoire vide, polices externes coupées,
// et toute erreur JavaScript fait échouer le test.
const base = require('@playwright/test');

const test = base.test.extend({
  page: async ({ page }, use) => {
    const erreurs = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    await page.goto('index.html');
    // Mémoire vide (le casque s'ouvre sur son menu, pas sur la séance), sauf « Plus d'options » des Jeux, les plis (data-mem) ouverts et tous les sons de la grille montrés : les tests règlent vitesse, tolérance, MIDI…
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('poumtchak.jeux.plus', '1'); localStorage.setItem('poumtchak.plis', '{"*":1}'); localStorage.setItem('poumtchak.rythme.tous', '1'); localStorage.setItem('poumtchak.vr.accueil', 'menu'); });
    await page.reload();
    await page.locator('#grid .cell').first().waitFor({ state: 'attached' });
    // L'appli s'ouvre sur l'accueil ; la plupart des tests partent de la grille, comme avant.
    await rubrique(page, 'Rythme');
    await use(page);
    base.expect(erreurs, 'erreurs JavaScript dans la page').toEqual([]);
  },
});

const expect = base.expect;

/** Pages de la barre du bas ; les autres s'ouvrent par une tuile de l'Accueil. */
const BAS = { Accueil: 'accueil', Parcours: 'parcours', Jeux: 'jeux', Rythme: 'rythme', 'Réglages': 'reglages' };
const TUILE = { Mains: 'mains', Pratique: 'pratique', Mots: 'mots', 'Écoute': 'ecoute' };
const TITRE = { Mains: 'Mes deux mains', Pratique: "M'entraîner", Mots: 'Les mots du rythme', 'Écoute': 'Écouter' };
const PARTIE = BAS;

/** Ouvre une rubrique : son bouton du bas, ou l'Accueil puis sa tuile. */
async function rubrique(page, nom) {
  if (BAS[nom]) await page.locator('#g-' + BAS[nom]).click();
  else { await page.locator('#g-accueil').click(); await page.locator('#acAll').evaluate((d) => { d.open = true; }); await page.locator(`.ac-tile[data-go="${TUILE[nom]}"]`).click(); }
  await expect(page.locator('#pgT')).toHaveText(TITRE[nom] || nom);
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
