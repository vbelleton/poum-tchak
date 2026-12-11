const { test, expect, rubrique } = require('./outils/base');
// Relais de la batterie : la batterie est branchée sur l'ordinateur (Chrome), le casque reçoit ses coups par le réseau.
// Ici, deux onglets du même navigateur ; PeerJS est remplacé par un faux qui passe par un BroadcastChannel.

const fauxPeer = () => {
  class Bus { constructor() { this.h = {}; } on(e, f) { (this.h[e] = this.h[e] || []).push(f); } emit(e, ...a) { (this.h[e] || []).forEach((f) => f(...a)); } }
  class Conn extends Bus {
    constructor(peer, remote) { super(); this.peer = peer; this.remote = remote; peer.conns.push(this); }
    send(d) { this.peer.bc.postMessage({ t: 'data', to: this.remote, from: this.peer.id, d }); }
    close() {}
  }
  class Peer extends Bus {
    constructor(id) {
      super(); this.id = id || 'anon-' + Math.random(); this.conns = []; this.bc = new BroadcastChannel('faux-peer');
      setTimeout(() => this.emit('open', this.id), 10);
      this.bc.onmessage = ({ data: m }) => {
        if (m.to !== this.id) return;
        if (m.t === 'connect') { const c = new Conn(this, m.from); this.emit('connection', c); setTimeout(() => { c.emit('open'); this.bc.postMessage({ t: 'ok', to: m.from, from: this.id }); }, 10); }
        else if (m.t === 'ok') { const c = this.conns.find((x) => x.remote === m.from); if (c) c.emit('open'); }
        else if (m.t === 'data') { const c = this.conns.find((x) => x.remote === m.from); if (c) c.emit('data', m.d); }
      };
    }
    connect(id) { const c = new Conn(this, id); setTimeout(() => this.bc.postMessage({ t: 'connect', to: id, from: this.id }), 20); return c; }
    destroy() { this.bc.close(); }
  }
  window.peerjs = { Peer };
};

test('le casque reçoit la batterie branchée sur l\'ordinateur', async ({ page, context }) => {
  // l'ordinateur : une batterie Alesis branchée en USB
  await page.addInitScript(fauxPeer);
  await page.addInitScript(() => {
    const entree = { name: 'Alesis Nitro Max', onmidimessage: null };
    window.__frappe = (note, vel = 100) => entree.onmidimessage && entree.onmidimessage({ data: new Uint8Array([0x99, note, vel]), timeStamp: performance.now() });
    navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', entree]]), onstatechange: null });
  });
  await page.reload();
  await rubrique(page, 'Réglages');
  await page.locator('#rlShare').click();
  await expect(page.locator('#rlMsg')).toContainText('Code : ');
  await expect(page.locator('#rgMidi')).toHaveAttribute('aria-pressed', 'true');
  const code = (await page.locator('#rlMsg').textContent()).match(/\d{6}/)[0];

  // le casque : du MIDI, mais rien de branché
  const q = await context.newPage();
  await q.addInitScript(fauxPeer);
  await q.addInitScript(() => { navigator.requestMIDIAccess = async () => ({ inputs: new Map(), onstatechange: null }); });
  await q.goto('index.html');
  await rubrique(q, 'Réglages');
  await q.locator('#rlCode').fill(code);
  await q.locator('#rlJoin').click();
  await expect(q.locator('#rlMsg')).toContainText('Relié');
  await expect(q.locator('#rgMidi')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#rlMsg')).toContainText('casque relié');

  // une frappe sur la caisse claire de l'ordinateur arrive dans le casque, comme par câble
  await rubrique(q, 'Accueil');
  await expect(q.locator('#acMidiHit')).toContainText('relais');
  await page.evaluate(() => window.__frappe(38, 90));
  await expect(q.locator('#acMidiHit')).toContainText('Caisse claire');
  await page.evaluate(() => window.__frappe(43, 60));
  await expect(q.locator('#acMidiHit')).toContainText('Tom basse');
  expect((await q.evaluate(() => window.__gm.relais())).n).toBe(2);

  // le code est gardé : au lancement suivant, le casque se relie tout seul
  await q.reload();
  await expect.poll(() => q.evaluate(() => window.__gm.relais().linked)).toBe(true);
  // délier
  await rubrique(q, 'Réglages');
  await q.locator('#rlJoin').click();
  await expect(q.locator('#rlMsg')).toContainText('Délié');
  expect(await q.evaluate(() => localStorage.getItem('poumtchak.relais.code'))).toBeNull();
});
