/* TAMBOUR — MIROIR BIDIRECTIONNEL DU PAD K16-N3 (WebHID). Licence : GPL-3.0.
 *
 * Le pad et le motif de TAMBOUR se suivent dans les deux sens :
 *   - app → pad : les 16 touches affichent les 16 pas de la page courante
 *                 (pas allumé = couleur de la piste, pas éteint = presque noir,
 *                  tête de lecture = blanc)
 *   - pad → app : appuyer sur une touche bascule le pas correspondant dans le motif
 *
 * Le pad a été remappé pour être identifiable :
 *   touches 0x0C10..0x0C1F   encodeur 1 : 0x0C03 / 0x0C04 (piste)
 *   appui   0x0C05 / 0x0C06  encodeur 2 : 0x0C01 / 0x0C02 (page de 16 pas)
 *
 * Contraintes : Chrome/Edge sur PC (navigator.hid), un clic sur PAD, et
 * SDTech Options fermée. Licence : GPL-3.0.
 */
(() => {
  'use strict';
  const HAS_HID = typeof navigator !== 'undefined' && !!navigator.hid;
  const FILTER = { vendorId: 0x36AE, productId: 0x2475, usagePage: 0xFF00, usage: 0x0002 };
  const IDX16 = [0, 1, 2, 3, 7, 8, 9, 10, 14, 15, 16, 17, 21, 22, 23, 24];
  const PAL = ['#FF0000', '#FF7A00', '#FFE000', '#00E03C', '#00D8FF', '#0033FF', '#7B00FF', '#FF0080'];
  const RGB = PAL.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  const PAGES = 4;
  const SEL = 48;          // niveau de la vue "choix de piste"
  const BASE = 2;          // niveau des pas éteints

  let dev = null, timer = null, chain = Promise.resolve(), btn = null;
  let page = 0, track = 0, view = 'pattern';
  let last = new Array(16).fill(-1);

  const buf = () => new Uint8Array(64);
  function send(bytes) {
    if (!dev || !dev.opened) return;
    const b = buf();
    b.set(bytes.slice(0, 64));
    chain = chain.then(() => dev.sendReport(0, b)).catch(() => {});
  }
  function setMode(m) { send([6, 11, 11, 0, 0, 1, 0, m, 4, 0, 1, 0, 0, 0, 0, 0]); }
  function setKey(n, r, g, b) {
    const off = 3 * IDX16[n];
    send([6, 20, 3, off & 255, (off >> 8) & 255, 0, 0, 0, r & 255, g & 255, b & 255]);
  }

  function label() {
    if (!btn) return;
    btn.textContent = (dev ? 'PAD ●' : (HAS_HID ? 'PAD' : 'PAD ✕')) + (dev ? '  P' + (page + 1) + ' T' + (track + 1) : '');
  }

  function pattern() {
    try {
      if (typeof TB === 'undefined' || !TB.S) return null;
      track = ((typeof ST !== 'undefined' ? ST.sel : track) | 0) % 8;
      return TB.S.pat.t[track];
    } catch (e) { return null; }
  }

  function frame() {
    const T = pattern();
    if (!T || !T.s) return;
    const c = RGB[((track % 8) + 8) % 8];
    let pos = -1;
    try { pos = (typeof TB !== 'undefined' && TB.playing) ? (ST.pos[track] | 0) : -1; } catch (e) { pos = -1; }
    const len = Math.max(1, T.len | 0);

    for (let i = 0; i < 16; i++) {
      const step = page * 16 + i;
      let r, g, b;
      if (view === 'select') {
        r = Math.round(c[0] * SEL / 255); g = Math.round(c[1] * SEL / 255); b = Math.round(c[2] * SEL / 255);
      } else if (step === pos) {
        r = g = b = 255;
      } else if (step < len && T.s[step] && T.s[step].on) {
        r = c[0]; g = c[1]; b = c[2];
      } else {
        r = Math.round(c[0] * BASE / 255); g = Math.round(c[1] * BASE / 255); b = Math.round(c[2] * BASE / 255);
      }
      const q = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      if (q === last[i]) continue;
      last[i] = q;
      setKey(i, r, g, b);
    }
    label();
  }

  function toggleStep(step) {
    try {
      const T = pattern();
      if (!T || !T.s || !T.s[step]) return;
      T.s[step].on = T.s[step].on ? 0 : 1;
      if (!T.s[step].on) T.s[step].acc = 0;
      if (typeof TB.commit === 'function') TB.commit();
      if (typeof TB.save === 'function') TB.save();
      if (typeof TB.hit === 'function') TB.hit(track, 0.9);
      last.fill(-1);
      frame();
    } catch (e) { /* moteur pas prêt */ }
  }

  function onReport(e) {
    const d = e.data;
    if (!d || d.byteLength < 2) return;
    const code = (d.getUint8(1) << 8) | d.getUint8(0);
    if (code >= 0x0C10 && code <= 0x0C1F) { toggleStep(page * 16 + (code - 0x0C10)); return; }
    switch (code) {
      case 0x0C01: page = (page + PAGES - 1) % PAGES; view = 'pattern'; last.fill(-1); break;
      case 0x0C02: page = (page + 1) % PAGES; view = 'pattern'; last.fill(-1); break;
      case 0x0C03: track = (track + 7) % 8; last.fill(-1); break;
      case 0x0C04: track = (track + 1) % 8; last.fill(-1); break;
      case 0x0C05: case 0x0C06: view = (view === 'pattern') ? 'select' : 'pattern'; last.fill(-1); break;
      default: return;
    }
    frame();
  }

  async function start() {
    if (!HAS_HID) {
      alert('WebHID indisponible ici.\n\nOuvrez TAMBOUR dans Chrome ou Edge sur le PC (pas sur iPad).');
      return;
    }
    if (dev) return;
    let devices = [];
    try { devices = await navigator.hid.requestDevice({ filters: [FILTER] }); } catch (e) { return; }
    if (!devices || !devices.length) return;
    dev = devices[0];
    dev.addEventListener('disconnect', () => { stop(); });
    dev.addEventListener('inputreport', onReport);
    try { await dev.open(); } catch (e) { dev = null; return; }
    setMode(12);
    page = 0; view = 'pattern'; last.fill(-1);
    timer = setInterval(frame, 40);
    if (btn) btn.style.background = '#1d5c3a';
    frame();
    console.log('[PAD] connecté :', dev.productName, '— miroir bidirectionnel');
  }

  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
    if (dev) { try { dev.removeEventListener('inputreport', onReport); dev.close(); } catch (e) {} dev = null; }
    if (btn) btn.style.background = '#2a1f14';
    label();
  }

  function mount() {
    if (document.getElementById('pad-mirror-btn')) return;
    btn = document.createElement('button');
    btn.id = 'pad-mirror-btn';
    btn.type = 'button';
    btn.title = HAS_HID ? 'Miroir bidirectionnel du pad K16-N3 (Chrome/Edge sur PC)'
      : 'WebHID indisponible : ouvrir la page dans Chrome/Edge sur le PC';
    btn.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:99999;font:700 11px "Share Tech Mono",monospace;' +
      'letter-spacing:.06em;padding:7px 11px;border-radius:4px;border:1px solid #6b4f2d;background:#2a1f14;color:#ffd89b;' +
      'box-shadow:0 2px 6px rgba(0,0,0,.5);cursor:pointer;';
    btn.addEventListener('click', () => { if (dev) stop(); else start(); });
    document.body.append(btn);
    label();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();

  window.PADMIRROR = {
    start, stop,
    get page() { return page; }, get track() { return track; }, get view() { return view; },
    setPage(p) { page = ((p % PAGES) + PAGES) % PAGES; last.fill(-1); },
    palette: PAL,
    _frame: frame,
    _debug: () => ({ page, track, view, last: last.slice() })
  };
})();
