
/* interface/ui-base.js */
/* TAMBOURÂ·5 â€” interface : outils communs (Ã©lÃ©ments, gestes tactiles, menus, MIDI learn, boucle d'affichage, barre du haut)
 * Licence : GPL-3.0 (voir CREDITS.md).
 */
// [iPad] app native : écran sans mélange de calques (mix-blend-mode) ni scintillement permanent ; chaque toucher redessinait
// ces calques et privait le son de processeur (craquements au toucher alors que la charge de l'interface restait basse)
try { const C = window.Capacitor; if (C && C.isNativePlatform && C.isNativePlatform() && C.getPlatform() === 'ios') document.documentElement.classList.add('ios'); } catch (e) {}
// [Ã‰CO] interface allÃ©gÃ©e : plus d'ombres ni d'animations CSS, affichage Ã  30 images / s (moins de travail pour le fil principal)
try { if (TB.eco.on) { document.documentElement.classList.add('eco'); const raf = window.requestAnimationFrame.bind(window); let ft = -1, ok = true; const B = (t) => Math.floor(t / 33.3); window.requestAnimationFrame = (f) => raf(function g(t) { if (t !== ft) { ok = B(t) !== B(ft); ft = t; } if (ok) f(t); else raf(g); }); } } catch (e) { /* moteur absent */ }
const UI = (() => {
  'use strict';
  const IMG = 'interface/img/';
  const COL = ['#C9614F', '#D98A3A', '#D2AE45', '#7FA86A', '#9A82BE', '#5F95BF', '#5FA899', '#C47A9E'];
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  // version en un seul fichier : les images sont dans window.TB_IMAGES (nom â†’ data:)
  // skin généré (outils/skin.py) : ses images remplacent celles du dossier img/ (window.TB_PACK, posé par SKIN)
  const src = (name) => (window.TB_IMAGES && window.TB_IMAGES[name]) || (window.TB_PACK && window.TB_PACK.has(name) ? window.TB_PACK.base + name : IMG + name);
  const U = { scale: 1, W: 1180, H: 820, app: null, screens: {}, q: [], dirty: true, kitRev: 0, beat: 0, IMG, COL, clamp, src };

  // ---------- fabrication d'éléments ----------
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k]; if (v == null || v === false) continue;
      if (k === 'style') e.style.cssText = v; else if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : String(c));
    return e;
  }
  const img = (name, style, cls) => h('img', { src: src(name), alt: '', draggable: 'false', 'aria-hidden': 'true', class: cls, style });
  // touche dessinée : image rendue 10 px plus grande de chaque côté (ombre et rebord), étiquette par-dessus
  function key(w, hh, off, on, label, opt = {}) {
    const b = h('button', { class: 'key m-' + off + ' ' + (opt.cls || ''), style: `width:${w}px;height:${hh}px;${opt.style || ''}`, 'aria-label': opt.aria || (typeof label === 'string' ? label : '') });
    const im = img(off + '.png', `left:-10px;top:-10px;width:${w + 20}px;height:${hh + 20}px`);
    const sp = h('span', { class: opt.icon ? 'ico' : '' }, label);
    b.append(im, sp);
    b._on = false;
    b.setOn = (v) => { v = !!v; if (b._on === v) return; b._on = v; if (on) im.src = src((v ? on : off) + '.png'); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); };
    b.setLabel = (t) => { if (sp.textContent !== t) sp.textContent = t; };
    return b;
  }
  function preload(names) { for (const n of names) { const i = new Image(); i.src = src(n); } }

  // ---------- coordonnÃ©es dans l'appareil (1180 Ã— 820) ----------
  function local(el) {
    const r = el.getBoundingClientRect(), a = U.app.getBoundingClientRect(), s = U.scale;
    return { x: (r.left - a.left) / s, y: (r.top - a.top) / s, w: r.width / s, h: r.height / s };
  }
  // l'appareil fait 1180 Ã— 820 (paysage) ; en MODE 4 PISTES (ui-quatre.js) il passe en 820 Ã— 1180 (portrait) : U.W Ã— U.H
  // zone utile : on retire les encoches (env(safe-area-inset-*)), nulles sur iPad et dans un onglet.
  // #app est en position:absolute dans la fenêtre (body n'est pas positionné) : c'est fit() qui la pose dans la zone utile.
  let sonde = null;
  function encoche() {
    if (!sonde) {
      sonde = document.createElement('div'); sonde.setAttribute('aria-hidden', 'true');
      sonde.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);visibility:hidden;pointer-events:none;';
      document.body.append(sonde);
    }
    const cs = getComputedStyle(sonde);
    return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
  }
  let fitKey = '';
  function fit() {
    if (!U.app) return;   // [DÃ‰MARRAGE] le skin peut demander un fit avant UI.boot : l'appareil n'existe pas encore
    const z = encoche();
    const W = Math.max(1, window.innerWidth - z.l - z.r), H = Math.max(1, window.innerHeight - z.t - z.b), s = Math.min(W / U.W, H / U.H);
    // [STABILITÃ‰] n'Ã©crire la transformation que si elle change : chaque Ã©criture refait rastÃ©riser toute la surface
    // (les rendus 3D se décalent alors d'un pixel). iOS envoie parfois plusieurs « resize » avec les mêmes dimensions.
    const key = W + 'Ã—' + H + 'Ã—' + U.W + 'Ã—' + U.H + 'Ã—' + z.l + 'Ã—' + z.t + 'Ã—' + s.toFixed(4);
    if (key === fitKey) return;
    fitKey = key;
    U.scale = s;
    U.app.style.transform = `translate(${Math.round(z.l + (W - U.W * s) / 2)}px, ${Math.round(z.t + (H - U.H * s) / 2)}px) scale(${s})`;
  }

  // ---------- gestes ----------
  // appui simple : tap (relÃ¢chÃ© sans bouger), down/up immÃ©diats, appui long â†’ menu (MIDI learnâ€¦)
  function press(el, o) {
    let st = null, lt = 0;
    if (o.tip) el._tip = o.tip; else if (o.id && !el._tip) el._tip = () => idTip(typeof o.id === 'function' ? o.id() : o.id);
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      e.preventDefault(); e.stopPropagation();
      // MODE APPRENTISSAGE : toucher un bouton qui a une cible MIDI la propose à l'apprentissage au lieu d'agir
      if (ST.learnMode && o.id) { const id = typeof o.id === 'function' ? o.id() : o.id; if (id) { MIDI.learnStart(id); return; } }
      // appui précédent jamais relâché (doigt perdu) : on le relâche d'abord (sinon un bouton « tenir » resterait enfoncé)
      if (st && st.id !== e.pointerId) { clearTimeout(lt); el.classList.remove('down'); st = null; if (o.up) o.up(e); }
      try { el.setPointerCapture(e.pointerId); } catch (x) { /* rien */ }
      st = { id: e.pointerId, x: e.clientX, y: e.clientY, long: false, moved: false };
      el.classList.add('down');
      if (o.down) o.down(e);
      if (o.long) { clearTimeout(lt); lt = setTimeout(() => { if (st && !st.moved) { st.long = true; el.classList.remove('down'); o.long(e); } }, 520); }
    });
    el.addEventListener('pointermove', (e) => { if (st && e.pointerId === st.id && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 10 * U.scale) { st.moved = true; clearTimeout(lt); } });
    const end = (e, cancel) => {
      if (!st || e.pointerId !== st.id) return;
      clearTimeout(lt); el.classList.remove('down');
      const s = st; st = null;
      if (o.up) o.up(e);
      if (!cancel && !s.long && !s.moved && o.tap) o.tap(e);
    };
    el.addEventListener('pointerup', (e) => end(e, false));
    el.addEventListener('pointercancel', (e) => end(e, true));
    el.addEventListener('lostpointercapture', (e) => end(e, true));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  // réglage continu : glisser (vertical par défaut), 2e doigt ou Maj = réglage fin, double tap = valeur par défaut, appui long = menu
  function drag(el, getId, o = {}) {
    const range = o.range || 160;
    if (!el._tip) el._tip = () => { const id = getId(); return id ? knobTip(id) : null; };
    let st = null, lt = 0, lastTap = 0, fingers = 0;
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      e.preventDefault(); e.stopPropagation();
      try { el.setPointerCapture(e.pointerId); } catch (x) { /* rien */ }
      // geste précédent jamais terminé (doigt perdu par le système) : on le termine au lieu de bloquer le potard
      if (st && st.pid !== e.pointerId && !(el.hasPointerCapture && el.hasPointerCapture(st.pid))) { clearTimeout(lt); el.classList.remove('touch'); const s0 = st; st = null; fingers = 0; if (s0.moved) CTRL.gestureEnd(); }
      fingers++;
      if (st) { st.fine = true; return; }
      const id = getId(); if (!id) return;
      if (ST.learnMode) { fingers = Math.max(0, fingers - 1); MIDI.learnStart(id); return; }
      st = { pid: e.pointerId, id, x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, v0: CTRL.get01(id), acc: 0, moved: false, fine: e.shiftKey };
      el.classList.add('touch');
      clearTimeout(lt);
      lt = setTimeout(() => { if (st && !st.moved) { const s = st; st = null; el.classList.remove('touch'); menu(el, s.id, o.menu); } }, 520);
    });
    el.addEventListener('pointermove', (e) => {
      if (!st || e.pointerId !== st.pid) return;
      const s = U.scale, dy = (st.ly - e.clientY) / s, dx = (e.clientX - st.lx) / s;
      st.lx = e.clientX; st.ly = e.clientY;
      if (!st.moved && Math.hypot(e.clientX - st.x0, e.clientY - st.y0) / s > 5) { st.moved = true; clearTimeout(lt); }
      if (!st.moved) return;
      const fine = st.fine || e.shiftKey;
      const d = (o.axis === 'x' ? dx : o.axis === 'y' ? dy : dy + dx * 0.6) / range * (fine ? 0.12 : 1);
      st.acc += d;
      CTRL.set01(st.id, clamp(st.v0 + st.acc), 'ui');
      if (o.onMove) o.onMove();
    });
    const end = (e) => {
      fingers = Math.max(0, fingers - 1);
      if (!st || e.pointerId !== st.pid) return;
      clearTimeout(lt); el.classList.remove('touch');
      const s = st; st = null;
      if (s.moved) { CTRL.gestureEnd(); return; }
      const now = performance.now();
      if (now - lastTap < 330) { lastTap = 0; CTRL.reset(s.id); toast(CTRL.label(s.id) + ' Â· VALEUR PAR DÃ‰FAUT'); }
      else { lastTap = now; if (o.tap) o.tap(); }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', (e) => { if (st && e.pointerId === st.pid) end(e); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { const id = getId(); if (!id) return; e.preventDefault(); CTRL.set01(id, clamp(CTRL.get01(id) - Math.sign(e.deltaY) * (e.shiftKey ? 0.005 : 0.02)), 'ui'); CTRL.gestureEnd(); }, { passive: false });
  }

  // ---------- bulles d'aide (RÃ‰GLAGES â†’ AIDE, ou Â« ? Â» sous les onglets) ----------
  // souris : la bulle vient au survol ; doigt : elle s'affiche 2,5 s à chaque toucher, sans empêcher le geste
  function idTip(id) {
    if (!id) return null; const maps = typeof MIDI !== 'undefined' ? MIDI.mapsFor(id) : [];
    return CTRL.label(id) + (maps.length ? '\nMIDI : ' + maps.map((m) => MIDI.sigText(m)).join(' · ') : '') + '\nAppui long : menu (oublier, valeur par défaut)';
  }
  function knobTip(id) {
    const m = CTRL.meta(id); if (!m) return null; const maps = typeof MIDI !== 'undefined' ? MIDI.mapsFor(id) : [];
    return CTRL.label(id) + ' · ' + CTRL.text(id) + '\nGlisser vers le haut ou le bas · deux doigts (ou Maj) : réglage fin · double tap : valeur par défaut · appui long : menu' + (maps.length ? '\nMIDI : ' + maps.map((x) => MIDI.sigText(x)).join(' · ') : '');
  }
  function tipText(el) {
    for (let e = el; e && e !== U.app && e.nodeType === 1; e = e.parentElement) {
      if (e._tip) { const t = typeof e._tip === 'function' ? e._tip() : e._tip; if (t) return t; }
      if (e.dataset && e.dataset.tip) return e.dataset.tip;
      const a = e.getAttribute('aria-label'); if (a && !e.classList.contains('scr')) return a;
      if (e.classList.contains('scr')) return null;
    }
    return null;
  }
  let tipEl = null, tipHide = 0, hovT = 0, tipOn = null;
  function showTip(el, ms) {
    const t = tipText(el); if (!t) { hideTip(); return; }
    if (!tipEl) { tipEl = h('div', { class: 'tipb lcd', role: 'tooltip' }); U.app.append(tipEl); }
    tipEl.textContent = ''; t.split('\n').forEach((line, k) => tipEl.append(h(k ? 'span' : 'b', {}, line)));
    tipEl.classList.add('vis'); tipOn = el;
    const a = local(el), w = tipEl.offsetWidth, hh = tipEl.offsetHeight;
    let y = a.y + a.h + 8; if (y + hh > U.H - 8) y = a.y - hh - 8; if (y < 6) y = 6;
    tipEl.style.left = Math.round(clamp(a.x + a.w / 2 - w / 2, 8, U.W - 8 - w)) + 'px'; tipEl.style.top = Math.round(y) + 'px';
    clearTimeout(tipHide); if (ms) tipHide = setTimeout(hideTip, ms);
  }
  function hideTip() { clearTimeout(tipHide); clearTimeout(hovT); tipOn = null; if (tipEl) tipEl.classList.remove('vis'); }
  function tipsInit() {
    U.app.addEventListener('pointerover', (e) => { if (!ST.tips || e.pointerType !== 'mouse') return; clearTimeout(hovT); const el = e.target; hovT = setTimeout(() => showTip(el, 0), 450); });
    U.app.addEventListener('pointerout', (e) => { if (!ST.tips || e.pointerType !== 'mouse') return; clearTimeout(hovT); if (tipOn && !(e.relatedTarget && tipOn.contains(e.relatedTarget))) hideTip(); });
    U.app.addEventListener('pointerdown', (e) => { if (!ST.tips) return; if (e.pointerType === 'mouse') { hideTip(); return; } setTimeout(() => showTip(e.target, 2600), 0); }, true);
  }

  // ---------- menus (plein écran) ----------
  let popEl = null;
  function closePop() { if (popEl) { popEl.remove(); popEl = null; } }
  // plus de fenêtre flottante : la bulle occupe tout l'écran, son contenu défile, une croix ferme.
  function pop(anchor, build, o = {}) {
    closePop();
    // [SÃ‰CURITÃ‰] ouvrir une bulle coupe les notes en cours (plus de son qui reste)
    try { if (typeof TB !== 'undefined' && TB.allOff) TB.allOff(); } catch (e) { /* rien */ }
    const p = h('div', { class: 'pop ' + (o.cls || ''), role: 'dialog' });
    const body = h('div', { class: 'pop-body' });
    build(body);
    const x = h('button', { class: 'pop-x', 'aria-label': 'Fermer', title: 'Fermer' }, 'âœ•');
    press(x, { tap: closePop });
    p.append(x, body);
    // [PORTRAIT] en mode 4 PISTES, la bulle s'ouvre DANS l'écran (pas par-dessus l'app)
    const p4host = document.documentElement.classList.contains('p4') ? document.querySelector('.p4e') : null;
    if (p4host) { const wrap = h('div', { class: 'p4-pop' }); wrap.append(p); p4host.append(wrap); popEl = wrap; }
    else { U.app.append(p); popEl = p; }
    return p;
  }
  // menu d'un réglage : MIDI learn, oubli, valeur par défaut
  function menu(anchor, id, extra) {
    pop(anchor, (p) => {
      const act = CTRL.isAction(id);
      p.append(h('div', { class: 'pop-t' }, CTRL.label(id)));
      if (!act) p.append(h('div', { class: 'pop-v' }, CTRL.text(id)));
      const maps = MIDI.mapsFor(id);
      for (const m of maps) p.append(h('div', { class: 'pop-m' }, 'â—‚ ' + MIDI.sigText(m)));
      const row = h('div', { class: 'pop-row' });
      // [LEARN] l'apprentissage ne part QUE du bouton LEARN (ou de la ligne MODE APPRENTISSAGE) : le menu d'appui long
      // ne l'arme plus, pour qu'un appui long ne mette jamais un réglage en attente de MIDI par surprise.
      if (maps.length) row.append(pbtn('OUBLIER MIDI', () => { closePop(); MIDI.forget(id); toast('AFFECTATION MIDI SUPPRIMÃ‰E'); }));
      if (!act) row.append(pbtn('PAR DÃ‰FAUT', () => { CTRL.reset(id); closePop(); }));
      p.append(row);
      if (extra && extra.more) extra.more(p);
    });
  }
  const pbtn = (label, fn, cls) => { const b = h('button', { class: 'pbtn ' + (cls || '') }, label); press(b, { tap: fn }); return b; };
  // rangée de choix (segment) dans une bulle
  function seg(opts, cur, fn) {
    const r = h('div', { class: 'seg' });
    opts.forEach((o, k) => { const v = o.v != null ? o.v : k; const b = h('button', { class: 'sbtn' + (v === cur ? ' on' : '') }, o.n != null ? o.n : o); press(b, { tap: () => { fn(v); [...r.children].forEach((c) => c.classList.remove('on')); b.classList.add('on'); } }); r.append(b); });
    return r;
  }
  let toastT = 0;
  function toast(t) {
    const el = document.getElementById('toast'); if (!el) return;
    el.textContent = t; el.classList.add('vis'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('vis'), 1600);
  }

  // ---------- bandeau MIDI learn ----------
  let lbSig = '';
  function learnBanner() {
    const b = document.getElementById('learn'); const L = MIDI.learning;
    if (!L && !ST.learnMode) { if (lbSig) { b.classList.remove('vis'); lbSig = ''; } return; }
    const no = !navigator.requestMIDIAccess;
    const t = no ? 'MIDI LEARN IMPOSSIBLE ICI : CE NAVIGATEUR Nâ€™A PAS LE MIDI (UTILISEZ CHROME SUR ORDINATEUR)'
      : L ? 'MIDI LEARN · ' + CTRL.label(L.target) + ' · BOUGEZ UN BOUTON, UN FADER OU JOUEZ UNE NOTE'
        : 'MODE APPRENTISSAGE Â· PAGE ' + PAGES.name(PAGES.cur()) + ' Â· TOUCHEZ UN RÃ‰GLAGE OU UN BOUTON, PUIS BOUGEZ LE CONTRÃ”LE MIDI';
    const sm = L ? 'TOUCHER ICI POUR ANNULER' : 'TOUCHER ICI POUR SORTIR';
    if (t + sm === lbSig) return; lbSig = t + sm;
    b.classList.add('vis'); b.classList.toggle('mode', !L); b.firstChild.textContent = t; b.lastChild.textContent = sm;
  }

  // ---------- barre du haut ----------
  // ligne 1 : les 6 PAGES (les mÃªmes que sur le SMC : âª puis â– 1â€“â– 6) Â· mÃ©tronome Â· mÃ©moire Â· âµ Â· âˆ¿â— (Ã  la volÃ©e, tenir) Â· â— Â· â†¶ Â· tempo
  // ligne 2 : ce que font les boutons du SMC dans la page, et â–² â–¼ â—€ â–¶ â© Ã  toucher (pour jouer sans SMC)
  function topbar() {
    const top = h('header', { class: 'top' });
    const tabs = PAGES.LIST.map((id, k) => {
      const b = key(74, 40, 'tab_8p_off', 'tab_8p_on', PAGES.name(id), { cls: 'pgk', aria: 'Page ' + PAGES.name(id) + ' (â– ' + (k + 1) + ' sur le SMC)' });
      b.append(h('i', { class: 'navg' }, 'â– ' + (k + 1))); b.dataset.pg = id;
      press(b, { tap: () => PAGES.go(id), tip: () => { const I = PAGES.info(id); return 'â– ' + I.k + ' ' + I.n + ' â€” sur le SMC : âª puis le carrÃ© â– ' + I.k + '\n' + I.rows.map((r) => r[0] + ' ' + r[1]).join(' Â· ') + '\nMOLETTES ' + I.v + ' Â· FADERS ' + I.f + '\nâ—€ â–¶ ' + I.le + ' / ' + I.ri + ' Â· â© ' + I.ff; } });
      return b;
    });
    // MIDI LEARN : en portrait, prend la place de l'onglet MORPHING pour apprendre les affectations MIDI
    const learnK = key(74, 40, 'k_small', 'k_small_on', 'LEARN', { cls: 'pgk p4only midi-learn', aria: 'MIDI LEARN : toucher un réglage puis bouger un contrôle MIDI' });
    press(learnK, {
      tap: () => { ST.learnMode = !ST.learnMode; if (!ST.learnMode && MIDI.learning) MIDI.learnCancel(); },
      tip: 'MIDI LEARN : toucher un réglage (bouton, fader, potard) puis bouger le contrôle MIDI à lui affecter. Rappuyer pour quitter.'
    });
    // SHIFT : le modificateur de la rangée du bas du SMC-Mixer. Sur le boîtier, ce bouton n'envoie AUCUN message
    // MIDI (voir midi.js) : cette touche le remplace à l'écran. Maintenue, elle allume son voyant, affiche ses
    // combinaisons et change deux touches : â–¶ devient MÃ‰TRONOME, â†¶ devient RÃ‰TABLIR.
    const shk = key(52, 40, 'k_small', 'k_small_on', 'SHIFT', { cls: 'shiftk', aria: 'SHIFT : maintenir â€” â–¶ mÃ©tronome, â†¶ rÃ©tablir' });
    press(shk, {
      down: () => CTRL.fire('shift', true),
      up: () => CTRL.fire('shift', false),
      id: 'shift',
      tip: 'SHIFT Â· MAINTENIR : â–¶ = mÃ©tronome, â†¶ = rÃ©tablir.\nLe SHIFT du SMC-Mixer nâ€™envoie rien en MIDI : câ€™est cette touche qui le remplace Ã  lâ€™Ã©cran.'
    });
    // la liste des combinaisons, affichée tant que SHIFT est tenu (même panneau que l'ancien menu SHIFT)
    const shHint = h('div', { class: 'shift-pop lcd', role: 'status', 'aria-hidden': 'true' },
      h('div', { class: 'sh-t' }, 'SHIFT · MAINTENIR'),
      h('div', { class: 'sh-g' },
        h('b', {}, 'â–¶'), h('span', {}, 'MÃ‰TRONOME : ALLUMER OU Ã‰TEINDRE'),
        h('b', {}, 'â†¶'), h('span', {}, 'RÃ‰TABLIR CE QUI VIENT Dâ€™ÃŠTRE ANNULÃ‰')),
      h('div', { class: 'sh-n' }, h('span', {}, 'LE SHIFT DU SMC-MIXER Nâ€™ENVOIE RIEN EN MIDI : CETTE TOUCHE LE REMPLACE Ã€ Lâ€™Ã‰CRAN')));
    U.app.append(shHint);
    // le panneau se pose juste au-dessus (barre en bas) ou au-dessous (barre en haut) de la touche SHIFT
    let shVis = false;
    const placeShift = () => {
      const r = local(shk), rt = local(top), w = Math.min(560, U.W - 24);
      // largeur et hauteur d'abord (une règle « petit écran » force 100 %), puis on mesure, puis on pose
      shHint.style.cssText = `left:0;top:0;width:${w}px;height:auto;right:auto;bottom:auto;transform:none;`;
      const h = shHint.offsetHeight || 120;
      // en portrait la touche SHIFT de la barre est cachée : on centre le panneau sous la barre
      const cache = !(r.w > 1);
      const x = cache ? Math.round((U.W - w) / 2) : Math.round(Math.max(8, Math.min(U.W - w - 8, r.x - 4)));
      // barre en bas : le panneau se pose juste au-dessus d'elle ; barre en haut : juste au-dessous
      const y = cache ? Math.round(Math.max(8, rt.y + rt.h + 8)) : Math.round(Math.max(8, Math.min(U.H - h - 8, rt.y < U.H / 2 ? rt.y + rt.h + 8 : rt.y - h - 8)));
      shHint.style.left = x + 'px'; shHint.style.top = y + 'px';
    };
    const tr = (n, icon, aria, cls) => key(40, 40, n, null, icon, { cls: 'tr ' + (cls || ''), icon: true, aria });
    const play = tr('tr_play', 'â–¶', 'Lecture / arrÃªt'), vol = tr('tr_loop', 'âˆ¿â—', 'Enregistrement Ã  la volÃ©e : tenir pour enregistrer les gestes, relÃ¢cher pour les rÃ©entendre', 'rec vol'),
      rec = tr('tr_rec', 'â—', 'Enregistrement (armÃ© : â–¶ ou une note le lance)', 'rec'), und = tr('tr_stop', 'â†¶', 'Annuler');
    press(play, { tap: () => CTRL.fire(ST.shift ? 'metro' : 'playstop'), long: () => menu(play, 'playstop'), id: 'playstop' });
    // métronome : toucher = allumer / éteindre ; appui long = mode et volume
    const met = key(44, 40, 'k_small', 'k_small_on', 'MÃ‰TRO', { cls: 'metk', aria: 'MÃ©tronome' });
    press(met, { tap: () => CTRL.fire('metro'), long: () => metroPop(met), id: 'metro' });
    press(vol, { down: () => CTRL.fire('recv', true), up: () => CTRL.fire('recv', false), id: 'recv' });
    press(rec, { tap: () => CTRL.fire('rec'), long: () => menu(rec, 'rec'), id: 'rec' });
    press(und, { tap: () => CTRL.fire(ST.shift ? 'redo' : 'undo'), long: () => menu(und, 'undo'), id: 'undo' });
    // F1 = PAGE A / PAGE B Â· F2 = SHIFT : change ce que montrent les 8 boutons RGB (T1â€“T8)
    const fn1 = key(40, 40, 'k_small', 'k_small_on', 'A/B', { cls: 'tr p4only', aria: 'PAGE A / PAGE B (pistes 1â€“4 / 5â€“8)' });
    const fn2 = key(40, 40, 'k_small', 'k_small_on', 'SHIFT', { cls: 'tr p4only', aria: 'SHIFT : change lâ€™affichage des 8 boutons RGB' });
    press(fn1, { tap: () => { if (typeof QUATRE !== 'undefined') QUATRE.banque((ST.p4b | 0) ? 0 : 1); }, id: 'fn1' });
    press(fn2, { tap: () => { ST.p4shift = ST.p4shift ? 0 : 1; CTRL.saveSoon(); }, id: 'fn2' });
    // cibles MIDI des deux touches (mappables avec LEARN, comme tous les réglages)
    CTRL.ext('fn1', { fire: (r, on) => { if (on === false) return; if (typeof QUATRE !== 'undefined') QUATRE.banque((ST.p4b | 0) ? 0 : 1); }, label: () => 'PAGE A / PAGE B' });
    CTRL.ext('fn2', { fire: (r, on) => { if (on === false) return; ST.p4selAlt = ST.p4selAlt ? 0 : 1; CTRL.saveSoon(); }, label: () => 'SHIFT · AFFICHAGE DES 8 BOUTONS' });
    const mem = key(54, 40, 'k_small', 'k_small_on', 'MÃ‰MOIRE', { cls: 'memk', aria: 'MÃ©moire : sons et sÃ©quences' });
    mem.style.display = 'none';   // [CLAVIER] la mémoire est maintenant dans l'écran CLAVIER
    press(mem, { tap: () => MEM.open(mem), tip: 'MÃ‰MOIRE : SONS, KITS, PATTERNS (16 du song), SONGS, BOUCLES, AMBIANCES (aussi page RÃ‰GLAGES â– 8 du SMC)' });
    // [DJ] écran DJ (platines, pads, crossfader) : toucher = y aller ou revenir à la page en cours
    const djk = key(40, 40, 'k_small', 'k_small_on', 'DJ', { cls: 'djk', aria: 'Ã‰cran DJ : platines, pads, crossfader' });
    if (!TB.dj.on) djk.style.display = 'none';   // [MODULE DJ] coupé : pas de touche DJ
    press(djk, { tap: () => { if (ST.tab === 'dj') { const D = PAGES.D[PAGES.cur()]; show(D ? D.sc : 'pistes'); } else show('dj'); }, tip: 'DJ : deux platines (morceaux, vinyle timecode), pads HOT CUE / BOUCLE / ROLL, crossfader, SYNC avec TAMBOUR' });
    // [DUO] module Ã  deux moitiÃ©s : platine A + matrice 8Ã—8 (activÃ©s dans RÃ‰GLAGES â€º DÃ‰VELOPPEUR)
    const duk = key(44, 40, 'k_small', 'k_small_on', 'DUO', { cls: 'djk duok', aria: 'Ã‰cran DUO : platine A et matrice 8Ã—8' });
    press(duk, { tap: () => { if (ST.tab === 'duo') { const D = PAGES.D[PAGES.cur()]; show(D ? D.sc : 'pistes'); } else show('duo'); }, tip: 'DUO : PLATINE A Ã€ GAUCHE Â· MATRICE 8Ã—8 Ã€ DROITE Â· DEUX MODULES SEULEMENT' });
    // [PADS] écran PADS façon Koala (4 banques de 16 pads)
    const pdk = key(46, 40, 'k_small', 'k_small_on', 'PADS', { cls: 'djk padk', aria: 'Ã‰cran SAMPLER : 4 banques de 16 pads (Ã©chantillonneur)' });
    press(pdk, { tap: () => { if (ST.tab === 'sampler' || ST.tab === 'pads') { const D = PAGES.D[PAGES.cur()]; show(D ? D.sc : 'pistes'); } else show('sampler'); }, tip: 'SAMPLER : 4 banques de 16 pads, forme dâ€™onde, accordage, matrice 2 Ã— 2 Ã  8 Ã— 8, clavier (ancien Ã©cran PADS : vue PAD â€º ANCIEN Ã‰CRAN)' });
    // [PERSO] écran d'interface perso (montré si le rôle le demande)
    const psk = key(50, 40, 'k_small', 'k_small_on', 'PERSO', { cls: 'djk persok', aria: 'Ã‰cran PERSO : votre interface' }); psk.style.display = 'none';
    press(psk, { tap: () => { if (ST.tab === 'perso') { const D = PAGES.D[PAGES.cur()]; show(D ? D.sc : 'pistes'); } else show('perso'); } });
    const bpmV = h('span', { class: 'v' }, '120'), bpmK = h('span', { class: 'k' }, 'BPM'), beat = h('i', { class: 'beat' });
    const bpm = h('div', { class: 'bpm lcd', role: 'slider', 'aria-label': 'Tempo' }, bpmK, bpmV, beat, h('div', { class: 'glare' }));
    drag(bpm, () => 'bpm', { range: 400, axis: 'y' });
    // [RÃ”LES] appui long sur le BPM : choisir le rÃ´le de cet iPad
    { let lt = null; bpm.addEventListener('pointerdown', () => { clearTimeout(lt); lt = setTimeout(() => { if (typeof ROLE === 'undefined') return; pop(bpm, (p) => { p.classList.add('wide'); p.append(h('div', { class: 'pop-t' }, 'RÃ”LE DE CET iPAD')); const r = h('div', { class: 'pop-row' }); ROLE.list().forEach((R) => r.append(pbtn(R.n, () => { closePop(); ROLE.apply(R.id); }, ROLE.cur() === R.id ? 'on' : ''))); p.append(r, h('div', { class: 'pop-v' }, 'Copier et modifier un rÃ´le : RÃ‰GLAGES â€º RÃ”LE.')); }); }, 900); });
      for (const ev of ['pointerup', 'pointercancel', 'pointermove']) bpm.addEventListener(ev, (e) => { if (ev !== 'pointermove' || Math.abs(e.movementY) > 2) clearTimeout(lt); }); }
    const smcLed = h('i', { class: 'smc-led', title: 'SMC-Mixer détecté' });
    // ligne d'aide : page, rôle des rangées, puis les boutons de navigation (touchables)
    const chip = (txt, fn, aria, id) => { const c = h('button', { class: 'lgc', 'aria-label': aria || txt }, txt); press(c, { tap: fn, id, tip: aria || null }); return c; };
    const pgTag = h('span', { class: 'lg-pg' }), rowsT = h('span', { class: 'lg-rows' });
    const cUp = chip('â–²', () => PAGES.navFire('up'), 'Piste prÃ©cÃ©dente', 'sel:-1'), cDn = chip('â–¼', () => PAGES.navFire('dn'), 'Piste suivante', 'sel:+1');
    const trk = h('span', { class: 'lg-trk' });
    const cLe = chip('', () => PAGES.navFire('le'), 'Bouton â—€ du SMC'), cRi = chip('', () => PAGES.navFire('ri'), 'Bouton â–¶ du SMC'), lrT = h('span', { class: 'lg-lr' });
    const cFf = chip('', () => PAGES.navFire('ff'), 'Bouton â© du SMC');
    const cLearn = chip('LEARN', () => { ST.learnMode = !ST.learnMode; if (!ST.learnMode && MIDI.learning) MIDI.learnCancel(); }, 'Mode apprentissage MIDI : touchez un réglage ou un bouton, puis bougez le contrôle MIDI ; vos affectations faites sur le SMC ne valent que pour la page');
    const cTip = chip('?', () => { ST.tips = !ST.tips; CTRL.saveSoon(); hideTip(); toast(ST.tips ? 'BULLES Dâ€™AIDE : SURVOLEZ OU TOUCHEZ UN BOUTON' : 'BULLES Dâ€™AIDE Ã‰TEINTES'); }, 'Bulles dâ€™aide : allumer ou Ã©teindre');
    const legend = h('div', { class: 'legend lcd' }, pgTag, rowsT, h('div', { class: 'lg-nav' }, cUp, trk, cDn, cLe, lrT, cRi, cFf, cLearn, cTip), h('div', { class: 'glare' }));
    top.append(h('div', { class: 'r1' }, h('div', { class: 'pgtabs', role: 'tablist', 'aria-label': 'Pages (les mêmes sur le SMC : ⏪ puis un carré)' }, shk, ...tabs, learnK),
      h('div', { class: 'transport' }, smcLed, met, mem, djk, duk, pdk, psk, play, vol, rec, und, fn1, fn2, bpm)), legend);
    let lastB = '', lastK = '', lgSig = '';
    const strip = (t) => t.replace(/ ?[â—€â–¶]$/, '');
    U.top = {
      el: top,
      frame(now) {
        const cur = PAGES.cur(), pick = PAGES.anyMode();
        tabs.forEach((b, k) => { b.setOn(PAGES.LIST[k] === cur); b.classList.toggle('pick', pick); });
        smcLed.classList.toggle('on', MIDI.smcSeen);
        djk.setOn(ST.tab === 'dj'); duk.setOn(ST.tab === 'duo'); pdk.setOn(ST.tab === 'pads' || ST.tab === 'sampler'); psk.setOn(ST.tab === 'perso'); play.classList.toggle('lit', typeof NET !== 'undefined' && NET.remote ? !!NET.distant.lecture : !!TB.playing);
        const shOn = !!ST.shift; shk.setOn(shOn); fn1.setOn(!!(ST.p4b | 0)); fn2.setOn(!!ST.p4shift); learnK.setOn(!!ST.learnMode);
        if (shOn !== shVis) { shVis = shOn; if (shOn) { shHint.classList.add('vis'); placeShift(); } else shHint.classList.remove('vis'); }
        // télécommande : la lecture de l'autre iPad
        vol.classList.toggle('lit', !!ST.recHold); met.setOn(!!ST.metro.mode);
        met.classList.toggle('tick', !!ST.metro.mode && TB.playing && now - U.beat < 90); TB.metro.rec(ST.rec || ST.recHold);
        rec.classList.toggle('lit', !!ST.rec); rec.classList.toggle('blink', !!ST.rec && !TB.playing);
        const b = String(Math.round(TB.S.bpm)); if (b !== lastB) { bpmV.textContent = b; lastB = b; }
        { const lk = typeof LINK !== 'undefined' ? LINK.badge : ''; const t = lk || 'BPM'; if (bpmK.textContent !== t) { bpmK.textContent = t; bpm.classList.toggle('link', !!lk); } }
        { const sl = TB.bank.slot, pd = TB.bank.pending, t = pd >= 0 ? 'S' + (sl >= 0 ? sl + 1 : 'â€“') + 'â†’' + (pd + 1) : sl >= 0 ? 'BPMÂ·S' + (sl + 1) : 'BPM'; if (t !== lastK) { bpmK.textContent = t; lastK = t; } bpmK.classList.toggle('pend', pd >= 0); }
        beat.classList.toggle('on', TB.playing && now - U.beat < 90);
        // ligne d'aide
        const I = PAGES.info(), same = strip(I.le) === strip(I.ri);
        const sig = [cur, I.rows.join(), I.v, I.f, I.le, I.ri, I.ff, ST.sel, TB.NAMES[ST.sel]].join('|');
        if (sig !== lgSig) {
          lgSig = sig; pgTag.textContent = 'â– ' + I.k + ' ' + I.n;
          rowsT.textContent = I.rows.filter((r) => r[1]).map((r) => r[0] + ' ' + r[1]).join(' · ') + ' · MOLETTES ' + I.v + ' · FADERS ' + I.f;
          trk.textContent = 'T' + (ST.sel + 1) + ' ' + TB.NAMES[ST.sel];
          if (same) { cLe.textContent = 'â—€'; cRi.textContent = 'â–¶'; lrT.textContent = strip(I.le); lrT.hidden = false; }
          else { cLe.textContent = 'â—€ ' + strip(I.le); cRi.textContent = 'â–¶ ' + strip(I.ri); lrT.hidden = true; }
          cFf.textContent = 'â© ' + I.ff; cFf.hidden = !I.ff;
        }
        cLe.classList.toggle('on', I.leOn); cRi.classList.toggle('on', I.riOn); cFf.classList.toggle('on', I.ffOn); cLearn.classList.toggle('on', !!ST.learnMode); cTip.classList.toggle('on', !!ST.tips);
        banner(now); modePop();
      }
    };
    return top;
  }
  function metroPop(anchor) {
    pop(anchor, (p) => {
      const M = ST.metro, set = () => { TB.metro.set(M); CTRL.saveSoon(); };
      p.append(h('div', { class: 'pop-t' }, 'MÃ‰TRONOME'),
        h('div', { class: 'pop-k' }, 'QUAND'), seg([{ n: 'ARRÃŠT', v: 0 }, { n: 'TOUJOURS', v: 1 }, { n: 'EN ENREGISTREMENT', v: 2 }], M.mode, (v) => { M.mode = v; if (v) M.pref = v; set(); }),
        h('div', { class: 'pop-k' }, 'VOLUME'), seg([{ n: 'BAS', v: 0.25 }, { n: 'MOYEN', v: 0.5 }, { n: 'FORT', v: 0.8 }, { n: 'MAX', v: 1 }], M.vol, (v) => { M.vol = v; set(); TB.metro.test(); }),
        h('div', { class: 'pop-v' }, 'Clic sur chaque temps, plus aigu sur le premier temps de la mesure. Il ne passe ni dans les effets ni dans lâ€™export WAV. La touche SHIFT maintenue + â–¶ lâ€™allume ou lâ€™Ã©teint aussi.'));
    });
  }
  // choix de la page sur le SMC (⏪ puis un carré) : l'écran montre les 8 carrés et leurs pages
  let mpEl = null, mpSig = '';
  function modePop() {
    if (!mpEl) { mpEl = h('div', { class: 'mode-pop lcd', role: 'status', 'aria-live': 'polite' }); U.app.append(mpEl); }
    const on = PAGES.anyMode(); mpEl.classList.toggle('vis', on); if (!on) { mpSig = ''; return; }
    const cur = PAGES.cur(); if (cur === mpSig) return; mpSig = cur; mpEl.textContent = '';
    mpEl.append(h('div', { class: 'mp-t' }, 'SMC Â· CHOISISSEZ LA PAGE : APPUYEZ SUR UN CARRÃ‰ â–  (âª ANNULE)'),
      h('div', { class: 'mp-g' }, ...PAGES.LIST.map((id, k) => h('div', { class: 'mp-c' + (id === cur ? ' cur' : '') }, h('b', {}, 'â– ' + (k + 1)), h('span', {}, PAGES.name(id))))));
  }
  // bandeau de l'enregistrement à la volée
  let banEl = null, banSig = '';
  function banner() {
    if (!banEl) { banEl = h('div', { class: 'layer-ban lcd', role: 'status' }); U.app.append(banEl); }
    const t = ST.recHold ? 'â— ENREGISTREMENT Ã€ LA VOLÃ‰E Â· RELÃ‚CHEZ POUR RÃ‰ENTENDRE' : '';
    if (t !== banSig) { banSig = t; banEl.textContent = ''; banEl.append(h('b', {}, t)); }
    banEl.classList.toggle('vis', !!t); banEl.classList.toggle('rec', !!t);
  }
  function show(tab, opt) {
    if (!U.screens[tab]) return;
    const prev = ST.tab; if (prev !== tab && U.screens[prev] && U.screens[prev].exit) U.screens[prev].exit();
    ST.tab = tab; for (const k in U.screens) U.screens[k].el.classList.toggle('hidden', k !== tab);
    closePop(); if (U.screens[tab] && U.screens[tab].enter) U.screens[tab].enter();
    // [ROTATION] garderPage : la page en cours est montrée par l'écran 4 PISTES, on ne la remplace pas par la première
    if (typeof PAGES !== 'undefined' && !(opt && opt.garderPage)) PAGES.fromScreen(tab);   // la page (et le SMC) suit l'écran
  }

  // ---------- boucle ----------
  // [ARPÃˆGE â†’ RÃ‰GLAGE] l'arpÃ¨ge programme Ã  l'avance : la valeur d'un pas est appliquÃ©e au temps du pas, pas
  // au moment où l'évènement arrive (sinon le filtre bougerait jusqu'à 150 ms trop tôt).
  function arpMod(e) {
    if (!e.id) return;
    const c = TB.ctx; if (!c) return;
    const d = (e.t - c.currentTime) * 1000 - 6;
    if (d < 10) CTRL.mod(e.id, e.x); else setTimeout(() => CTRL.mod(e.id, e.x), d);
  }
  function onEngine(e) {
    if (e.type === 'pos') { CTRL.onPos(e); U.q.push(e); }
    else if (e.type === 'slot') { if (e.swap) { CTRL.applyMutes(); U.kitRev++; } U.dirty = true; }
    else if (e.type === 'hit' || e.type === 'on' || e.type === 'beat') { U.q.push(e); if (e.arp) CTRL.recordArp(e); }
    else if (e.type === 'arpv') arpMod(e);
    else if (e.type === 'kit') U.kitRev++;
    else if (e.type === 'pfx') U.dirty = true;
    if (U.q.length > 4000) U.q.splice(0, U.q.length - 2000);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (U.drawPause) return;   // [TEST] affichage coupÃ© par lâ€™essai Â« Ã©cran par accoups Â» (RÃ‰GLAGES â€º DÃ‰VELOPPEUR)
    if (TB.ctx) {
      const ct = TB.ctx.currentTime - (TB.ctx.outputLatency || 0);
      if (U.q.length) {
        const keep = [];
        for (const e of U.q) {
          if (e.t > ct) { keep.push(e); continue; }
          if (e.type === 'pos') ST.pos[e.v] = e.pos;
          else if (e.type === 'beat') U.beat = now;
          else ST.flash[e.v] = now;
        }
        U.q = keep;
      }
    }
    if (!TB.playing && ST.pos[0] !== -1) ST.pos.fill(-1);
    if (typeof QUATRE !== 'undefined') QUATRE.check();   // [MODE 4 PISTES] portrait ou paysage
    U.top.frame(now);
    const s = U.screens[ST.tab]; if (s) s.frame(now);
    // CLAVIER Ã‰PINGLÃ‰ : bandeau du kit sous l'Ã©cran en cours (pas sur l'Ã©cran CLAVIER, ni sur une vue du sampler qui a dÃ©jÃ  son clavier)
    // [PORTRAIT] le bandeau clavier épinglé est une bande du paysage : en mode 4 PISTES il passait par-dessus les tranches
    const pin = !!ST.kbPin && !document.documentElement.classList.contains('p4') && ST.tab !== 'clavier' && !(ST.tab === 'sampler' && U.screens.sampler && U.screens.sampler.aClavier());
    if (pin !== U.pinOn) { U.pinOn = pin; U.main.classList.toggle('avec-bande', pin); if (!pin) U.bande.stopAll(); }
    if (pin) U.bande.sync();
    learnBanner();
    U.dirty = false; MIDI.syncLeds();
  }

  // ---------- démarrage ----------
  async function start() {
    const ov = document.getElementById('start');
    const crt = document.getElementById('crt-boot');
    if (crt) { crt.classList.remove('gone'); void crt.offsetWidth; crt.classList.add('on'); setTimeout(() => { crt.classList.remove('on'); setTimeout(() => crt.classList.add('gone'), 450); }, 1800); }
    // [TÃ‰LÃ‰COMMANDE] aucun son ici : le moteur audio ne dÃ©marre pas ; seul le MIDI s'ouvre (les gestes partent vers l'autre iPad)
    if (typeof NET !== 'undefined' && NET.remote) {
      ov.classList.add('gone'); setTimeout(() => ov.remove(), 600);
      if (navigator.requestMIDIAccess && localStorage.getItem('tambour5.midi') !== 'non') await MIDI.enable();
      toast(NET.pret() ? 'TÃ‰LÃ‰COMMANDE Â· AUCUN SON ICI Â· VOS GESTES PARTENT PAR MIDI' : 'TÃ‰LÃ‰COMMANDE Â· AUCUNE SORTIE MIDI Â· RÃ‰GLAGES â€º MIDI â€º PILOTER PAR'); return;
    }
    ov.querySelector('.st2').textContent = 'DÃ‰MARRAGE DU MOTEURâ€¦';
    try {
      // [NIVEAU] la mesure de l'iPad se fait hors ligne, sans son, avant le moteur : on ne la coupe pas au milieu
      if (typeof MODULES !== 'undefined' && MODULES.attendre) { ov.querySelector('.st2').textContent = 'MESURE DE Lâ€™iPADâ€¦'; await MODULES.attendre(); ov.querySelector('.st2').textContent = 'DÃ‰MARRAGE DU MOTEURâ€¦'; }
      // [CACHE] tampon réellement accordé la fois précédente : s'il était trop court, on démarre directement allégé.
      // La qualité est relue par le moteur au moment de TB.init() (04-audio.js) : aucun rechargement n'est nécessaire.
      try {
        const vu = parseFloat(localStorage.getItem('tambour5.tampon.vu'));
        const ms0 = TAMPON_MS[TB.latency.get()] || 0;
        if (ms0 >= TAMPON_MIN_MS && vu >= 0 && vu < TAMPON_MIN_MS && TB.qualite.idx() !== 0) {
          TB.qualite.set(0);
          if (typeof DEV !== 'undefined') DEV.note('son', 'tampon vu ' + vu.toFixed(1) + ' ms : démarrage en qualité BASSE (24 kHz)');
        }
      } catch (e) { /* rien */ }
      // [TAMPON] la préférence se pose SESSION INACTIVE, avant toute activation (QA1631). WebKit l'écrase de toute façon
      // Ã  l'ouverture du contexte (128 Ã©chantillons) : c'est la demande FORCÃ‰E d'aprÃ¨s qui emporte la dÃ©cision.
      ov.querySelector('.st2').textContent = 'RÃ‰GLAGE DU TAMPONâ€¦';
      await tampon();
      // [MODULE DJ] la session iOS démarre TOUJOURS en lecture seule : au repos en « enregistrement + lecture », iOS
      // peut router vers le récepteur (absent sur iPad : plus de son) et le mode silencieux coupe le haut-parleur ;
      // au casque, le son reste audible, et débrancher interrompt la lecture.
      // L'entrée ne s'ouvre qu'au moment où une platine en a besoin (djSess(1) avant l'ouverture, tcOpen côté natif).
      if (TB.dj.on) { const NP = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TambourNatif; if (NP && NP.djSession) await NP.djSession({ rec: false }).catch(() => {}); }
      if (navigator.audioSession) try { navigator.audioSession.type = TB.dj && TB.dj.sessionType ? TB.dj.sessionType() : 'playback'; } catch (e) { /* rien */ }
      ov.querySelector('.st2').textContent = 'DÃ‰MARRAGE DU MOTEURâ€¦';
      await TB.init();
      if (TB.ctx.state !== 'running') await TB.ctx.resume().catch(() => {});
    } catch (e) {
      console.error('démarrage audio', e);
      ov.querySelector('.st2').textContent = 'ERREUR AUDIO : ' + e.message;
      // [AIDE] les navigateurs refusent souvent les modules audio (AudioWorklet) sur file:// :
      // on dit quoi faire au lieu de laisser l'utilisateur devant un message technique.
      const aide = location.protocol === 'file:'
        ? 'FICHIER OUVERT PAR DOUBLE-CLIC (file://) : LE NAVIGATEUR BLOQUE SOUVENT LES MODULES AUDIO. FERMEZ CET ONGLET, LANCEZ DEMARRER-WINDOWS.BAT (OU « npm run servir »), PUIS OUVREZ http://127.0.0.1:8080/'
        : (!window.isSecureContext
          ? 'ADRESSE NON SÃ‰CURISÃ‰E : Lâ€™AUDIO EXIGE https:// OU localhost. SERVEZ LE DOSSIER EN HTTPS (GITHUB PAGES, NETLIFYâ€¦), OU OUVREZ http://127.0.0.1:8080/ SUR Lâ€™ORDINATEUR.'
          : '');
      const note = ov.querySelector('.st3');
      if (aide && note) note.textContent = aide;
      return;
    }
    // [TAMPON] WebKit pose SA prÃ©fÃ©rence (128 Ã©chantillons) Ã  l'ouverture du contexte : on relit le tampon RÃ‰EL et,
    // s'il n'a pas suivi, on FORCE une reconfiguration de l'E/S (désactivation + réactivation de la session).
    // Si même forcé il reste sous TAMPON_MIN_MS, le moteur repart en 24 kHz (qualité BASSE) au prochain lancement.
    tampon().then((r) => {
      let ms = 0; try { ms = TAMPON_MS[TB.latency.get()] || 0; } catch (e) { /* rien */ }
      if (ms && r && r.tamponMs != null && r.tamponMs < ms * 0.95) setTimeout(() => tampon(true, true), 1500);
    });
    setTimeout(() => tampon(), 1500);
    TB.ctx.addEventListener('statechange', () => { if (TB.ctx.state === 'running') setTimeout(tampon, 400); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => { tampon(); sessFix(); }, 600); });
    // [MODULE DJ] filet : iOS peut rester en « enregistrement » alors qu'aucune entrée ne sert (haut-parleur muet,
    // son seulement au casque). On vérifie une fois le moteur lancé, puis à chaque retour dans l'app.
    setTimeout(sessFix, 1200);
    economie();
    ov.classList.add('gone'); setTimeout(() => ov.remove(), 600);
    if (navigator.requestMIDIAccess && localStorage.getItem('tambour5.midi') !== 'non') MIDI.enable();
    if (typeof ROLE !== 'undefined' && ROLE.proposer) setTimeout(() => ROLE.proposer(), 700);
    setTimeout(signature, 450);   // [NIVEAUX] iPad de niveau B : proposer 4 PISTES
  }
  // [SIGNATURE] aucun transport au démarrage : un accord bref + une voix disent TAMBOUR.
  function signature() {
    try { if (localStorage.getItem('tambour5.signature') === 'non') return; } catch (e) { /* rien */ }
    try {
      const ctx = TB.ctx; if (ctx) {
        const t = ctx.currentTime, g = ctx.createGain(), o = ctx.createOscillator();
        o.type = 'triangle'; o.frequency.setValueAtTime(196, t); o.frequency.exponentialRampToValueAtTime(294, t + .35);
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + .8);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + .85);
      }
    } catch (e) { /* audio indisponible */ }
    try {
      const S = window.speechSynthesis; if (!S) return;
      S.cancel();
      const u = new SpeechSynthesisUtterance('TAMBOUR');
      u.lang = 'fr-FR'; u.rate = .82; u.pitch = .78; u.volume = .8;
      const v = (S.getVoices() || []).find((x) => /fr/i.test(x.lang));
      if (v) u.voice = v;
      S.speak(u);
    } catch (e) { /* voix indisponible */ }
  }

  // [MODULE DJ] filet de sécurité : une session restée en « enregistrement + lecture » sans entrée ouverte n'a pas de
  // sortie utile sur iPad (le récepteur n'existe pas) : le son ne sort qu'au casque et le mode silencieux le coupe.
  // On ne touche à rien si une entrée sert, ni si la sortie est déjà un appareil externe (platine, casque, ligne).
  function sessFix() {
    // [FREDONNE] une prise au micro externe ne doit jamais être interrompue par le filet DJ : son entrée est verrouillée.
    let micActif = false;
    try { micActif = typeof FREDONNE !== 'undefined' && !!FREDONNE.actif; } catch (e) { micActif = false; }
    if (micActif) return Promise.resolve(null);
    const NP = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TambourNatif;
    if (!NP || !NP.audioRoute || !NP.djSession || !TB.dj.on || TB.dj.inputOn) return Promise.resolve(null);
    return NP.audioRoute().then((r) => {
      if (!r || !/PlayAndRecord/.test(String(r.category))) return null;
      const outs = (r.outputs || []).map((o) => String((o && o.type) || ''));
      const usb = (r.available || []).some((i) => /USB/i.test(String((i && i.type) || '')));
      const recv = !outs.length || outs.includes('Receiver') || (outs.includes('Speaker') && !usb);
      if (!recv) return null;
      if (typeof DEV !== 'undefined') DEV.note('son', 'session « ' + r.category + ' » sans entrée ni sortie : retour en lecture');
      return NP.djSession({ rec: false }).then(() => {
        if (navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch (e) { /* rien */ }
        tampon();
      });
    }).catch(() => null);
  }
  // [TAMPON] le tampon de sortie d'iOS suit RÃ‰GLAGES â€º AUDIO â€º LATENCE. Le moteur web d'iOS 15 impose sinon 128 Ã©chantillons
  // (2,9 ms) : trop court pour un vieil iPad, le son décroche en rafale et sonne saturé. Le module natif fait la demande à iOS.
  // « force » : iOS n'applique la préférence qu'à une reconfiguration de l'E/S : le natif désactive puis réactive la session.
  // « repli » : si même forcé le tampon reste sous TAMPON_MIN_MS, qualité BASSE (24 kHz) au prochain lancement, une seule fois.
  const TAMPON_MS = { min: 0, normale: 6, stable: 12, large: 23 }, TAMPON_MIN_MS = 8;
  U.tamponInfo = null;
  function tampon(force, repli) {
    const NP = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TambourNatif;
    if (!NP || !NP.audioBuffer) return Promise.resolve(null);
    let ms = 0, frames = 0, sr = 0;
    try { const t = JSON.parse(localStorage.getItem('tambour5.audio.test') || '{}'); frames = t.frames | 0; sr = t.sr | 0; } catch (e) { /* rien */ }
    try { ms = TAMPON_MS[TB.latency.get()] || 0; } catch (e) { /* rien */ }
    if (frames && sr) ms = frames / sr * 1000;   // banc d'essai : taille en échantillons
    return NP.audioBuffer({ ms, frames, sampleRate: sr, force: !!force }).then((r) => {
      U.tamponInfo = { demande: ms, frames: frames || null, obtenu: r && r.tamponMs, obtenuFrames: r && r.frames, frequence: r && r.frequence, frequenceDemandee: sr || null };
      if (typeof DEV !== 'undefined') DEV.note('son', 'tampon demandÃ© ' + (frames && sr ? frames + ' Ã©ch. @ ' + sr + ' Hz' : (ms || 'par iOS') + (ms ? ' ms' : '')) + (force ? ' Â· FORCÃ‰' : '') + ' Â· obtenu ' + (r && r.tamponMs != null ? r.tamponMs.toFixed(1) + ' ms' : '?') + (r && r.frequence != null ? ' @ ' + Math.round(r.frequence) + ' Hz' : ''));
      // [CACHE] le tampon réellement accordé est gardé pour le prochain démarrage : le décider avant TB.init()
      // évite tout rechargement (voir la lecture du cache dans start()).
      if (TB.ctx && TB.ctx.state === 'running' && r && r.tamponMs != null) {
        try { localStorage.setItem('tambour5.tampon.vu', String(r.tamponMs)); } catch (e) { /* rien */ }
      }
      // [REPLI] iOS n'a pas accordé un tampon tenable même forcé : qualité BASSE (24 kHz) pour le PROCHAIN démarrage.
      // Pas de rechargement : la session en cours reste telle quelle, le moteur relira la qualité au prochain TB.init().
      if (repli && force && ms >= TAMPON_MIN_MS && r && r.tamponMs != null && r.tamponMs < TAMPON_MIN_MS) {
        try {
          TB.qualite.set(0);
          if (typeof DEV !== 'undefined') DEV.note('son', 'tampon refusé par iOS : prochain démarrage en qualité BASSE (24 kHz)');
          if (!U.tamponAverti) { U.tamponAverti = 1; toast('TAMPON REFUSÃ‰ PAR iOS : RELANCEZ Lâ€™APP, ELLE DÃ‰MARRERA ALLÃ‰GÃ‰E (24 KHZ)'); }
        } catch (e) { /* rien */ }
      }
      return r;
    }).catch(() => null);
  }
  // mode économie d'énergie : la puce ralentit, le son peut craquer sur les iPad anciens
  function economie() {
    const NP = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TambourNatif;
    if (!NP || !NP.devInfo) return;
    NP.devInfo().then((d) => { if (d && d.economieEnergie) setTimeout(() => toast('MODE Ã‰CONOMIE Dâ€™Ã‰NERGIE ALLUMÃ‰ : LE SON PEUT CRAQUER'), 1500); }).catch(() => {});
  }
  function boot() {
    U.app = document.getElementById('app');
    CTRL.loadUI(); CTRL.applyEcran();
    // [PORTRAIT] ancien marqueur du skin FACEPLATE PORTRAIT (sans effet aujourd'hui : la migration du réglage
    // MODE 4 PISTES est faite une fois par controle.js, et la façade garde sa propre classe sk-faceplate)
    if (typeof SKIN !== 'undefined' && SKIN.reparerPortrait) SKIN.reparerPortrait();
    // [LIEN] ouvrir l'app avec #portrait (ou ?p4=oui) verrouille le mode 4 PISTES portrait (TOUJOURS) : un lien suffit
    try {
      if (/(^|[#&])portrait\b/i.test(location.hash) || /[?&]p4=oui\b/i.test(location.search)) { ST.p4mode = 'oui'; CTRL.saveSoon(); }
    } catch (e) { /* rien */ }
    try { TB.restoreLocal(); } catch (e) { console.warn(e); }
    if (TB.S.midi.mode === 0) TB.S.midi.target = ST.sel;
    CTRL.applyMutes();
    if (ST.light) document.body.classList.add('leger');
    // [TEST] sans surcouches 3D (RÃ‰GLAGES â€º DÃ‰VELOPPEUR) : le rÃ©glage est gardÃ© d'un lancement Ã  l'autre
    try { document.documentElement.classList.toggle('sans-deco', localStorage.getItem('tambour5.sansdeco') === 'oui'); } catch (e) { /* rien */ }
    document.body.classList.toggle('barre-bas', ST.barBas !== false);   // pages et transport en bas, comme sur le SMC-Mixer
    preload(['tab_8p_off.png', 'k_edit_on.png', 'k_mute_on.png', 'k_solo_on.png', 'k_rec_on.png', 'k_sel_on.png',
      'k_small_on.png', 'key_wide_on.png', 'pad_warm.png', 'pad_red.png', 'sq_on.png', 'sq_acc.png', 'sq_dim.png', 'sq_off.png', 'bulb_on.png', 'fader_sel.png']);
    const main = h('main', { class: 'screen' });
    U.app.prepend(topbar(), main);
    U.screens.pistes = PISTES.build(); U.screens.clavier = KEYS.build(); U.screens.effets = EFFETS.build(); U.screens.reglages = REG.build(); if (TB.dj.on) U.screens.dj = DJUI.build();   // [MODULE DJ] coupé : pas d'écran DJ
    if (typeof DUO !== 'undefined') U.screens.duo = DUO.build();   // [DUO] platine + matrice
    U.screens.pads = PADS.build(); U.screens.perso = PERSO.build();
    U.screens.sampler = SAMPLER.build();   // [NOUVELLE INTERFACE] sampler bâti avec les composants du kit
    for (const k in U.screens) main.append(U.screens[k].el);
    // [NOUVELLE INTERFACE] bandeau CLAVIER Ã‰PINGLÃ‰ (composant clavier du kit) : joue la piste choisie, sous tous les Ã©crans
    U.main = main; U.bande = KIT.clavier({ piste: () => (ST.tab === 'sampler' ? SAMPLER.piste() : ST.sel) }); U.pinOn = false; main.append(KIT.dalle('kit-bande', U.bande.el));
    if (typeof CRT !== 'undefined') CRT.apply();   // style d'écran CRT 80 (calques posés sur l'écran d'édition)
    ST.layer = 'mix'; ST.shift = 0; ST.recHold = 0; ST.learnMode = false;
    if (ST.metro) TB.metro.set(ST.metro);
    PAGES.init();   // la page d'avant, son écran et ce que font les boutons du SMC
    if (typeof ROLE !== 'undefined') ROLE.boot();   // [RÃ”LES] pages, boutons et Ã©cran de dÃ©part de cet iPad
    if (typeof MODULES !== 'undefined' && MODULES.mesureAuto) MODULES.mesureAuto();   // [NIVEAU] mesure de l'iPad, une fois, sans son
    fit();
    // [ROTATION] ui-rotation.js regroupe la rafale de « resize » d'iOS et applique portrait / paysage (UI.fit reste le filet)
    if (typeof ROTATION !== 'undefined' && ROTATION.demarrer) ROTATION.demarrer();
    else { let fitT = 0; window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fit, 90); }); }
    TB.on(onEngine);
    // [SÃ‰CURITÃ‰] plus de note qui reste : coupure si l'app perd le focus ou passe en arriÃ¨re-plan
    try {
      window.addEventListener('blur', () => { try { if (typeof TB !== 'undefined' && TB.allOff) TB.allOff(); } catch (e) { /* rien */ } });
      document.addEventListener('visibilitychange', () => { if (document.hidden) { try { if (typeof TB !== 'undefined' && TB.allOff) TB.allOff(); } catch (e) { /* rien */ } } });
    } catch (e) { /* rien */ }
    ST.listeners.push((what) => { U.dirty = true; if (what === 'all') U.kitRev++; });
    // tout geste relance l'audio si le navigateur l'a mis en pause ; un tap hors d'une bulle la ferme
    U.app.addEventListener('pointerdown', (e) => {
      if (TB.ctx && TB.ctx.state !== 'running' && !(typeof NET !== 'undefined' && NET.remote)) TB.ctx.resume().catch(() => {});
      if (popEl && !popEl.contains(e.target)) closePop();
    }, true);
    SONS.dropZone(U.app); tipsInit();   // fichiers ou dossier glissÃ©s sur l'Ã©cran â†’ banque d'Ã©chantillons sur la piste choisie
    document.getElementById('learn').addEventListener('pointerdown', (e) => { e.stopPropagation(); if (MIDI.learning) MIDI.learnCancel(); else ST.learnMode = false; });
    document.addEventListener('keydown', (e) => {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'Escape') { closePop(); if (MIDI.learning) MIDI.learnCancel(); else ST.learnMode = false; }
      else if (e.code === 'Space') { e.preventDefault(); CTRL.fire('playstop'); }
      else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); CTRL.fire(e.shiftKey ? 'redo' : 'undo'); }
      else if (!e.metaKey && !e.ctrlKey && !e.altKey && /^Digit[1-6]$/.test(e.code)) PAGES.go(PAGES.LIST[+e.code.slice(5) - 1]);   // touches 1â€“6 = pages
    });
    window.addEventListener('blur', () => { if (ST.recHold) CTRL.fire('recv', false); if (ST.shift) CTRL.fire('shift', false); });
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    window.addEventListener('pagehide', () => { TB.save(); CTRL.saveUI(); try { MIDI.ledsOff(); } catch (e) { /* rien */ } });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { TB.save(); CTRL.saveUI(); } });
    const ov = document.getElementById('start');
    // [RÃ”LE] choix AVANT le dÃ©marrage du moteur : Ã©vite de charger un rÃ´le lourd par accident.
    if (typeof ROLE !== 'undefined' && ROLE.list) {
      const roles = ROLE.list();
      if (roles.length) {
        const box = h('div', { class: 'st-roles' });
        box.append(h('div', { class: 'st-roles-t' }, 'RÃ”LE DE DÃ‰MARRAGE'));
        const row = h('div', { class: 'st-roles-r' });
        roles.forEach((R) => {
          const b = h('button', { class: 'st-role', type: 'button' }, R.n);
          const pick = (e) => {
            e.preventDefault(); e.stopPropagation();
            try { localStorage.setItem('tambour5.role', R.id); } catch (x) { /* rien */ }
            b.disabled = true;
            start();
          };
          b.addEventListener('pointerup', pick);
          b.addEventListener('click', (e) => e.preventDefault());
          row.append(b);
        });
        box.append(row, h('div', { class: 'st-roles-n' }, 'Choisissez avant le moteur. Vous pourrez changer dans RÃ‰GLAGES â€º DÃ‰VELOPPEUR.'));
        ov.querySelector('.card').append(box);
      }
    }
    ov.addEventListener('pointerup', start, { once: true });
    requestAnimationFrame(frame);
  }
  return Object.assign(U, { h, img, key, press, drag, pop, closePop, menu, pbtn, seg, toast, local, show, boot, hideTip, fit, tampon });
})();


