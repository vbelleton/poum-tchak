// Batterie électronique branchée : la batterie du haut s'allume et sonne sur toutes les pages, pas seulement l'Accueil.
const { test, expect, rubrique } = require('./outils/base');

test.describe('Batterie électronique : les pads du haut partout', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const entree = { name: 'Alesis Nitro Max', onmidimessage: null };
      window.__frappe = (note, vel = 100) => entree.onmidimessage
        && entree.onmidimessage({ data: new Uint8Array([0x99, note, vel]), timeStamp: performance.now() });
      navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', entree]]), onstatechange: null });
    });
    await page.reload();
    await page.locator('#grid .cell').first().waitFor({ state: 'attached' });
  });

  /** Frappe ces notes et renvoie les fûts du haut qui se sont allumés, et le nombre de sons joués. */
  async function frapper(page, notes) {
    return page.evaluate(async (ns) => {
      const vus = new Set();
      const obs = [...document.querySelectorAll('#kit .ic')].map((b, i) => {
        const o = new MutationObserver(() => { if (b.classList.contains('on')) vus.add(i); });
        o.observe(b, { attributes: true, attributeFilter: ['class'] });
        return o;
      });
      let sons = 0;
      const vieux = AudioBufferSourceNode.prototype.start, vieuxO = OscillatorNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...a) { sons++; return vieux.apply(this, a); };
      OscillatorNode.prototype.start = function (...a) { sons++; return vieuxO.apply(this, a); };
      for (const n of ns) { window.__frappe(n); await new Promise((r) => setTimeout(r, 80)); }
      obs.forEach((o) => o.disconnect());
      AudioBufferSourceNode.prototype.start = vieux; OscillatorNode.prototype.start = vieuxO;
      return { allumes: vus.size, sons };
    }, notes);
  }

  test('dans Réglages : chaque coup allume son fût en haut et sonne', async ({ page }) => {
    await rubrique(page, 'Réglages');
    await page.locator('#rgMidi').click();
    await expect(page.locator('#rgMidiMsg')).toContainText('Alesis Nitro Max');
    const r = await frapper(page, [36, 38, 42, 48, 49, 51]);
    expect(r.allumes).toBe(6);
    expect(r.sons).toBeGreaterThanOrEqual(6);
  });

  test('dans Jeux avant la partie, et sur l\'Accueil, la batterie du haut s\'allume aussi', async ({ page }) => {
    await rubrique(page, 'Jeux');
    await page.locator('#gmMidi').click();
    await expect(page.locator('#gmMidi')).toHaveAttribute('aria-pressed', 'true');
    expect((await frapper(page, [36, 38])).allumes).toBe(2);
    await rubrique(page, 'Accueil');
    expect((await frapper(page, [43])).allumes).toBe(1);
  });
});
