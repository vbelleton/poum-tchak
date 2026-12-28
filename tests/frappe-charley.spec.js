// Le son suit la frappe : force (volume et brillance), pédale du charley qui étouffe le charley ouvert,
// pédale 44 qui n'est plus un coup de charley, et zone de la ride passée avec le coup (sans état gardé).
const { test, expect, rubrique } = require('./outils/base');

async function batterie(page) {
  await rubrique(page, 'Rythme');
  await page.locator('#soundSeg').getByRole('button', { name: 'Batterie' }).click();
  await expect.poll(() => page.evaluate(() => window.__zones.state), { timeout: 15_000 }).toBe('ok');
}

test('un coup doux est moins fort et plus sourd qu’un coup fort', async ({ page }) => {
  await batterie(page);
  const r = await page.evaluate(async () => ({
    fort: await window.__voiceRender('tchak', 'kit', null, 1),
    doux: await window.__voiceRender('tchak', 'kit', null, 0.4),
  }));
  expect(r.fort.peak).toBeGreaterThan(0.05);
  expect(r.doux.peak).toBeLessThan(r.fort.peak * 0.6);
  // plus sourd : moins d'aigus, pas seulement moins fort
  expect(r.doux.bright).toBeLessThan(r.fort.bright * 0.8);
});

test('un charley fermé ou la pédale étouffe le charley ouvert', async ({ page }) => {
  await batterie(page);
  const r = await page.evaluate(async () => {
    const seul = await window.__hitsRender([{ pad: 'tchaa', t: 0, vel: 1 }], 'kit');
    const ferme = await window.__hitsRender([{ pad: 'tchaa', t: 0, vel: 1 }, { pad: 'tss', t: 0.3, vel: 0.01 }], 'kit');
    const pied = await window.__hitsRender([{ pad: 'tchaa', t: 0, vel: 1 }, { pad: 'chick', t: 0.3, vel: 0.01 }], 'kit');
    // un deuxième charley ouvert ne coupe pas le premier
    const deux = await window.__hitsRender([{ pad: 'tchaa', t: 0, vel: 1 }, { pad: 'tchaa', t: 0.3, vel: 0.01 }], 'kit');
    return { seul, ferme, pied, deux };
  });
  // tranche 0,5-0,75 s : le charley ouvert sonne encore seul, presque plus une fois étouffé
  const q = (x) => x.env[2];
  expect(q(r.seul)).toBeGreaterThan(0.002);
  expect(q(r.ferme)).toBeLessThan(q(r.seul) * 0.2);
  expect(q(r.pied)).toBeLessThan(q(r.seul) * 0.2);
  expect(q(r.deux)).toBeGreaterThan(q(r.seul) * 0.8);
});

test.describe('Pédale du charley (MIDI)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const entree = { name: 'Alesis Nitro Max', onmidimessage: null };
      window.__midiMsg = (bytes) => entree.onmidimessage
        && entree.onmidimessage({ data: new Uint8Array(bytes), timeStamp: performance.now() });
      navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', entree]]), onstatechange: null });
    });
    await page.reload();
    await page.locator('#grid .cell').first().waitFor();
  });

  test('la note 44 ferme le charley sans allumer le pad, le contrôleur 4 est lu', async ({ page }) => {
    await rubrique(page, 'Pratique');
    await page.getByRole('button', { name: "Jouer sur l'écran" }).first().click();
    await page.locator('#kvMidi').click();
    await expect(page.locator('#kvMidi')).toHaveAttribute('aria-pressed', 'true');
    const r = await page.evaluate(async () => {
      const vus = new Set();
      document.querySelectorAll('.pad').forEach((p) => new MutationObserver(() => {
        if (p.classList.contains('on')) vus.add(p.dataset.id);
      }).observe(p, { attributes: true, attributeFilter: ['class'] }));
      window.__midiMsg([0xb9, 4, 90]);
      window.__midiMsg([0x99, 44, 80]);
      await new Promise((ok) => setTimeout(ok, 150));
      return { vus: [...vus], hh: { close: window.__hh.close, cc4: window.__hh.cc4 } };
    });
    expect(r.vus).toEqual([]);
    expect(r.hh).toEqual({ close: 1, cc4: 90 });
  });
});
