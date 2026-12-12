/* TAMBOUR·5 — interface : ABLETON LINK (v3, étape 2). Dans l'app iPad seulement (module natif TambourNatif, LinkKit).
 * Une trentaine de fois par seconde : le tempo suit la session Link (et un changement de tempo ici part vers les autres),
 * le séquenceur se cale sur les temps et la mesure (quantum 4, 8 ou 16 temps), et, si la synchro lecture / arrêt est
 * activée dans les réglages Link, ▶ et ■ sont partagés. Un décalage (ms) compense la latence de chaque iPad.
 * Sur PC (Chrome), le module natif n'existe pas : LINK reste « indisponible ici », tout le reste marche.
 * Réglages : RÉGLAGES › SYNCHRO. Le voyant de l'afficheur BPM montre LINK et le nombre d'appareils.
 * Licence : GPL-3.0 (voir CREDITS.md).
 */
const LINK = (() => {
  'use strict';
  const P = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TambourNatif) || window.TAMBOUR_LINK_ESSAI || null;
  const L = { on: false, st: null, sent: 0, wasPlaying: false, linkPlaying: false, timer: 0, quantum: 4, offset: 0, err: '', busy: false, averti: 0 };
  try { const o = JSON.parse(localStorage.getItem('tambour5.link') || '{}'); L.quantum = o.quantum || 4; L.offset = o.offset || 0; L.on = !!o.on; } catch (e) { /* rien */ }
  const keep = () => { try { localStorage.setItem('tambour5.link', JSON.stringify({ quantum: L.quantum, offset: L.offset, on: L.on })); } catch (e) { /* rien */ } };
  const wrap = (x, q) => { x = ((x % q) + q) % q; return x > q / 2 ? x - q : x; };

  async function enable(on) {
    const p = P(); if (!p) { L.err = 'Link n’existe que dans l’app iPad'; return false; }
    let r = null;
    try { r = await p.linkEnable({ on: !!on, quantum: L.quantum }); } catch (e) { L.err = String(e.message || e); return false; }
    L.on = !!on; L.sent = TB.S.bpm; keep(); clearInterval(L.timer); if (L.on) L.timer = setInterval(tick, 33); else L.st = null;
    // [SYNCHRO] désactivé : plus d'autorité de tempo ; activé : l'état natif est confirmé au prochain tick
    if (!L.on) TB.sync.set('link', false); else tick();
    // [LINK] LinkKit n'est activable que par l'interrupteur « Link » de ses réglages : si le module répond
    // encore « pas activé », le dire clairement (sur le second iPad, c'est ce qui empêche de voir l'autre TAMBOUR)
    if (L.on && r && r.enabled === false) {
      L.err = 'À activer dans les réglages Link';
      if (!L.averti) {
        L.averti = 1;
        setTimeout(() => { try { UI.toast('LINK : ACTIVER « LINK » DANS LES RÉGLAGES'); } catch (e) { /* rien */ } }, 700);
      }
    } else L.averti = 0;
    CTRL.emit('state', 'link'); return true;
  }
  async function tick() {
    if (L.busy) return;   // une seule lecture de l'état natif à la fois (pas d'appels en rafale)
    const p = P(); if (!p || !L.on) { TB.sync.set('link', false); return; }
    L.busy = true;
    try {
      let s; try { s = await p.linkState(); } catch (e) { return; } L.st = s;
      const peers = s ? (s.peers | 0) : 0;
      // [SYNCHRO] priorité déterministe : Link prend la main dès qu'un appareil rejoint la session (et que Link est activé
      // côté système). En solo, TAMBOUR reste maître. Aucun réglage à choisir, donc aucune contradiction possible.
      TB.sync.set('link', L.on && !!(s && s.enabled) && peers > 0);
      if (!s || !s.active || !s.enabled) return;
      // ---- tempo, selon le RÔLE LINK (BIDIRECTIONNEL par défaut, ou MAÎTRE / ESCLAVE imposé) ----
      //   BIDIRECTIONNEL : on envoie un changement local, et on suit celui des autres ;
      //   MAÎTRE : on envoie, on ne suit jamais (cet iPad décide) ;
      //   ESCLAVE : on suit, on n'envoie jamais (cet iPad obéit).
      const bpm = TB.S.bpm, role = ST.linkRole || 'bi';
      if (role !== 'esclave' && Math.abs(bpm - L.sent) > 0.004) { L.sent = bpm; p.linkSetTempo({ bpm }); }
      else if (role !== 'maitre' && peers > 0 && s.tempo && Math.abs(s.tempo - bpm) > 0.004) { TB.setBpm(s.tempo); L.sent = s.tempo; }
      // ---- lecture / arrêt partagés (option des réglages Link) : même règle de rôle ----
      if (s.startStop) {
        if (role !== 'maitre' && s.playing !== L.linkPlaying) { L.linkPlaying = s.playing; if (s.playing && !TB.playing) CTRL.fire('play'); else if (!s.playing && TB.playing) CTRL.fire('stop'); }
        else if (role !== 'esclave' && TB.playing !== L.wasPlaying) p.linkSetPlaying({ playing: TB.playing });
      }
      L.wasPlaying = TB.playing; if (!s.startStop) L.linkPlaying = s.playing;
      // un MAÎTRE ne se recale pas sur les autres : il donne le temps, il ne le prend pas
      if (role === 'maitre') return;
      // ---- temps et mesure : correction de phase BORNÉE (zone morte 0,012 temps, gain 0,5, ±2,5 ms par tick de 33 ms) ----
      // au-delà d'un quart de temps on ne saute pas : la rampe part à la borne et converge ; rien si TAMBOUR ne joue pas.
      const b = TB.transport.beat();
      if (b == null || !TB.playing || !peers) return;
      const q = L.quantum, beatSec = 60 / TB.S.bpm, lp = s.phase + L.offset / 1000 / beatSec, diff = wrap(lp - (b % q), q);
      if (Math.abs(diff) < 0.012) return;
      TB.transport.shift(Math.max(-0.0025, Math.min(0.0025, -diff * beatSec * 0.5)));
    } finally { L.busy = false; }
  }
  async function settings() { const p = P(); if (!p) return false; try { await p.linkSettings(); return true; } catch (e) { return false; } }
  function setQuantum(q) { L.quantum = q; keep(); if (L.on) enable(true); }
  function setOffset(ms) { L.offset = Math.max(-200, Math.min(200, ms | 0)); keep(); }
  async function midiNet(on) { const p = P(); if (!p) return null; try { return await p.midiNetwork(on == null ? {} : { on }); } catch (e) { return null; } }
  // reprise au démarrage si Link était allumé
  setTimeout(() => { if (L.on && P()) enable(true); }, 1500);
  return {
    enable, settings, setQuantum, setOffset, midiNet, tick,
    get available() { return !!P(); }, get on() { return L.on; }, get state() { return L.st; }, get quantum() { return L.quantum; }, get offset() { return L.offset; }, get err() { return L.err; },
    // texte court pour le voyant de l'afficheur BPM
    get badge() { const s = L.st; if (!L.on || !s || !s.enabled) return ''; return 'LINK ' + (s.peers | 0); }
  };
})();
