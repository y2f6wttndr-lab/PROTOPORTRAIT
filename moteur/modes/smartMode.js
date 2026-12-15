/* TAMBOUR·5 — moteur · MODES DE JEU INTELLIGENTS (SMART)
 * NOTE / ACCORD / AUTO / ÉVOLUTION / TAMBOUR : le clavier et les pistes T1-T8 restent INTACTS.
 * TAMBOUR : sur une piste batterie, chaque appui devient une figure percussive (roulement, flam,
 * ghost, accent) ; ACCORD / AUTO / ÉVOLUTION produisent aussi des figures au lieu de hauteurs.
 * Ce module s'insère entre l'appui d'une touche et TB.noteOn : il transforme la note
 * en accord, en accompagnement ou en couche cumulative selon le mode actif et le
 * comportement intelligent préréglé du son de la piste (presetSmartBehavior).
 * API globale : SMART (instance SmartModeEngine), TB_SMART_BEHAVIOR (mapping preset × mode).
 * Licence : GPL-3.0 (voir CREDITS.md).
 */
'use strict';

// ---------- mapping Préréglage × Mode Intelligent (ne modifie pas T1-T8 : données seules) ----------
const TB_SMART_BEHAVIOR = {
  // Presets Acoustiques
  'PIANO-FELT-01': {
    accord: { voicing: 'bloc', spread: 'large', inversion: 'root' },
    auto: { role: 'harmony', pattern: 'comping' },
    evolution: { addExtensions: true, varyVelocity: true }
  },
  'GUITARE-NYLON-02': {
    accord: { voicing: 'barre', position: 'open' },
    strum: { pattern: 'down-up', speed: '8th' },
    auto: { role: 'rhythm', pattern: 'folkscape' },
    evolution: { muting: true, dynamics: true }
  },
  'CORDES-LEGATO-03': {
    accord: { voicing: 'close', spread: 'tight' },
    swell: { attack: 0.4, release: 0.6 },
    auto: { role: 'pad', pattern: 'swell' },
    evolution: { vibrato: true, bowPressure: true }
  },
  'FUTE-BOIS-04': {
    accord: { voicing: 'melody', range: '1oct' },
    legato: { overlap: 0.1 },
    auto: { role: 'melody', pattern: 'ornamented' },
    evolution: { trill: true, pitchBend: true }
  },
  // Presets T1-T8 (les presets existants : mapping seul, les sélecteurs ne bougent pas)
  'T1-BLN': { auto: { role: 'bass', pattern: 'walking' } },
  'T2-VOIX': { auto: { role: 'melody', pattern: 'vocalise' } },
  'T3-303': { auto: { role: 'bass', pattern: 'acid' } },
  'T4-BLN': { auto: { role: 'bass', pattern: 'simple' } },
  'T5-BLN': { auto: { role: 'bass', pattern: 'sub' } },
  'T6-ANIMAUX': { auto: { role: 'fx', pattern: 'random' } },
  'T7-TTS': { auto: { role: 'voice', pattern: 'speech' } },
  'T8-FM': { auto: { role: 'lead', pattern: 'FM' } }
};

// clés de stockage pour les alias de presets (nom de patch → clé du mapping)
const SMART_ALIAS_KEY = 'tb-smart-alias';
let SMART_ALIASES = null;   // [LATENCE] lu une seule fois : plus de localStorage/JSON.parse à chaque touche
function smartAliases() {
  if (SMART_ALIASES) return SMART_ALIASES;
  try { SMART_ALIASES = JSON.parse(localStorage.getItem(SMART_ALIAS_KEY) || '{}') || {}; } catch (e) { SMART_ALIASES = {}; }
  return SMART_ALIASES;
}
function smartSetAlias(presetName, key) {
  const a = smartAliases(); a[String(presetName)] = String(key);
  try { localStorage.setItem(SMART_ALIAS_KEY, JSON.stringify(a)); } catch (e) { /* stockage plein */ }
}

// ---------- moteur intelligent ----------
class SmartModeEngine {
  constructor() {
    this.actif = false;
    this.mode = 'note'; // note | accord | auto | evolution | tambour
    this.parametres = {
      accordType: 'root',     // root | 1er | 2ème | 7ème | 9ème | arpège
      voicing: 'bloc',        // bloc | ouvert | serré | spread
      style: 'orchestre',     // orchestre | jazz | cinema | world
      role: 'guide',          // guide | accord | melodie | basse
      pistes: '1',            // 1 | 7 | batterie | toutes
      accumulation: 'cumul',  // cumul | remplace | fusion
      complexite: 'modere',   // simple(2) | modere(4) | riche(6) | maxi(8)
      duree: 1,               // 0.25 | 0.5 | 0.75 | 1 (fraction de la durée tenue)
      intensity: 0.4,
      swing: 0.25,
      humanize: 0.6,
      evolutionLayer: 0,
      tambour: {
        roulement: 2,   // 1 | 2 | 4 | 8 : nombre de coups par appui
        flam: 0.4,      // 0..1 : note de grâce avant le coup principal
        ghost: 0,       // 0..1 : coups étouffés entre les coups
        accent: 0.5     // 0..1 : contraste coup principal / coups secondaires
      }
    };
    this.couches = [];        // ÉVOLUTION : notes actives des couches empilées
    this.autoTimer = null;    // AUTO : horloge d'accompagnement (battements)
    this.autoTick = 0;
    this.autoHeld = new Set(); // AUTO : touches actuellement tenues (l'horloge ne tourne que pour elles)
    this.lastNote = 60;       // dernière note guidant l'accompagnement
    this.figure = null;       // dernière figure générée pour la piste choisie (enregistrement SMART)
  }

  toggle() {
    this.actif = !this.actif;
    if (!this.actif) this.setMode('note');
    return this.actif;
  }

  setMode(mode) {
    const avant = this.mode;
    this.mode = mode;
    this.actif = mode !== 'note';
    if (mode === 'evolution') this.evolutionLayerReset();
    if (mode === 'auto') {
      // AUTO ne démarre pas tout seul : l'horloge suit les touches tenues (autoPress / autoRelease).
      if (!this.autoHeld.size) this._autoStop();
    } else {
      this.autoHeld.clear();
      this._autoStop();
      if (avant === 'auto' && typeof this.onAutoStop === 'function') {
        try { this.onAutoStop(); } catch (e) { /* rien */ }
      }
    }
    return mode;
  }

  // Une touche est enfoncée en mode AUTO : l'horloge d'accompagnement démarre (ou continue).
  autoPress(pid) {
    if (this.mode !== 'auto') return;
    this.autoHeld.add(pid == null ? 'main' : String(pid));
    this._autoStart();
  }

  // Une touche est relâchée : si c'était la dernière, l'accompagnement s'arrête immédiatement.
  autoRelease(pid) {
    if (this.mode !== 'auto') return;
    this.autoHeld.delete(pid == null ? 'main' : String(pid));
    if (this.autoHeld.size) return;
    this._autoStop();
    if (typeof this.onAutoStop === 'function') {
      try { this.onAutoStop(); } catch (e) { /* rien */ }
    }
  }

  // ---------- tonalité : gamme actuelle (demi-tons relatifs à la racine) ----------
  _echelle() {
    try {
      const T = TB.tonal.get();
      if (T.on) { const S = TB.tonal.SCALES[T.sc]; if (S && S.i) return { deg: S.i.slice(), root: T.root | 0 }; }
    } catch (e) { /* rien */ }
    return { deg: [0, 2, 4, 5, 7, 9, 11], root: 0 }; // majeure par défaut
  }

  // ramener une note sur la gamme (même règle que TB.tonal.snap : plus proche, à égalité la plus grave)
  quantifier(midiNote) {
    const { deg, root } = this._echelle();
    const rel = midiNote - root, o = Math.floor(rel / 12), pc = rel - o * 12;
    let best = 0, bd = 99;
    for (const d of deg.concat([12])) for (const x of [d, d - 12]) {
      const dd = Math.abs(pc - x);
      if (dd < bd || (dd === bd && x < best)) { bd = dd; best = x; }
    }
    return root + o * 12 + best;
  }

  // degré de la note dans la gamme (index)
  _degre(note) {
    const { deg, root } = this._echelle();
    const pc = (((note - root) % 12) + 12) % 12;
    let idx = deg.indexOf(pc); if (idx < 0) idx = 0;
    return { idx, oct: Math.floor((note - root) / 12), deg, root };
  }

  // empiler des tierces diatoniques : triade = degrés +0/+2/+4, 7ème → +6, 9ème → +8…
  _empile(note, nbNotes) {
    const g = this._degre(note);
    const out = [];
    for (let k = 0; k < nbNotes; k++) {
      const d = g.deg[(g.idx + k * 2) % g.deg.length];
      const octaveShift = Math.floor((g.idx + k * 2) / g.deg.length);
      out.push(g.root + 12 * (g.oct + octaveShift) + d);
    }
    return out;
  }

  triade(note) { return this._empile(note, 3); }
  triadeRenversement(note, r) {
    const t = this.triade(note);
    for (let k = 0; k < (r | 0); k++) { t[0] += 12; t.sort((a, b) => a - b); }
    return t;
  }
  accord7(note) { return this._empile(note, 4); }
  accord9(note) { return this._empile(note, 5); }

  // ---------- ACCORD : générer un accord au lieu d'une note ----------
  genererAccord(midiNote, comportementAccord, accordType) {
    const noteQuantifiee = this.quantifier(midiNote);
    let notes;
    switch (accordType) {
      case 'root': notes = [noteQuantifiee]; break;
      case '1er': notes = this.triade(noteQuantifiee); break;
      case '2ème': notes = this.triadeRenversement(noteQuantifiee, 1); break;
      case '7ème': notes = this.accord7(noteQuantifiee); break;
      case '9ème': notes = this.accord9(noteQuantifiee); break;
      case 'arpège': notes = this.triade(noteQuantifiee); break; // égrené grâce aux timings
      default: notes = [noteQuantifiee];
    }
    let evts = this.appliquerVoicing(notes, this.parametres.voicing);
    if (accordType === 'arpège') evts = evts.map((e, i) => ({ ...e, timing: i * 0.07 })); // effet arpège interne
    evts = this.applySwing(evts, this.parametres.swing);
    evts = this.applyHumanize(evts, this.parametres.humanize);
    return { notes: evts, duration: this.parametres.duree };
  }

  // ---------- TAMBOUR : figures percussives (roulement, flam, ghost, accent) ----------
  // Une seule méthode fabrique toutes les figures ; cfg = { roulement, flam, ghost, accent, spanFactor }.
  genererTambour(midiNote, cfg) {
    const p = Object.assign({}, this.parametres.tambour, cfg || {});
    const n = Math.max(1, Math.min(16, Math.round(+p.roulement) || 1));
    const flam = Math.max(0, Math.min(1, +p.flam || 0));
    const ghost = Math.max(0, Math.min(1, +p.ghost || 0));
    const accent = Math.max(0, Math.min(1, +p.accent || 0));
    const spanFactor = Math.max(0.25, Math.min(2.5, +p.spanFactor || 1));
    const span = Math.max(0.12, Math.min(1.4, 0.5 * (+this.parametres.duree || 1) * spanFactor));
    const step = span / n;
    const out = [];
    let t = 0;
    if (flam > 0) {
      out.push({ note: midiNote, timing: 0, velocity: Math.round(40 + 55 * flam) });
      t = 0.018 + 0.018 * flam;
    }
    for (let k = 0; k < n; k++) {
      const v = k === 0 ? 127 : Math.round(118 - 30 * accent);
      out.push({ note: midiNote, timing: t + k * step, velocity: v });
    }
    if (ghost > 0) {
      const nb = ghost > 0.6 ? 2 : 1;
      for (let k = 0; k < n; k++) for (let g = 1; g <= nb; g++) {
        out.push({ note: midiNote, timing: t + k * step + step * g / (nb + 1), velocity: Math.round(28 + 44 * ghost) });
      }
    }
    out.sort((a, b) => a.timing - b.timing);
    const notes = this.applyHumanize(this.applySwing(out, this.parametres.swing), this.parametres.humanize);
    return { notes, duration: 0 };
  }

  // ACCORD sur piste batterie : les six types deviennent six figures (voir l'info du panneau MODES DE JEU).
  genererAccordTambour(midiNote, accordType) {
    const spanFactor = { serré: 0.55, bloc: 1, ouvert: 1.45, spread: 1.9 }[this.parametres.voicing] || 1;
    const figures = {
      root: { roulement: 1, flam: 0, ghost: 0, accent: 0 },
      '1er': { roulement: 1, flam: 0.7, ghost: 0, accent: 0.6 },
      '2ème': { roulement: 2, flam: 0, ghost: 0, accent: 0.5 },
      '7ème': { roulement: 4, flam: 0, ghost: 0, accent: 0.6 },
      '9ème': { roulement: 8, flam: 0, ghost: 0, accent: 0.6 },
      'arpège': { roulement: 4, flam: 0.5, ghost: 0.6, accent: 0.6 }
    };
    return this.genererTambour(midiNote, Object.assign({ spanFactor }, figures[accordType] || figures.root));
  }

  // ÉVOLUTION sur piste batterie : la figure s'épaissit couche après couche (même logique d'accumulation).
  genererCoucheTambour(midiNote, layer) {
    const max = this.complexiteMax;
    let L = Math.max(1, Math.min(max, layer | 0));
    if (this.parametres.accumulation === 'remplace') { this.couches = []; L = 1; }
    else if (this.parametres.accumulation === 'fusion') L = Math.max(1, Math.ceil(L / 2));
    const figures = [
      { roulement: 1, flam: 0, ghost: 0, accent: 0.3 },
      { roulement: 1, flam: 0.7, ghost: 0, accent: 0.5 },
      { roulement: 2, flam: 0, ghost: 0.3, accent: 0.4 },
      { roulement: 4, flam: 0, ghost: 0, accent: 0.5 },
      { roulement: 4, flam: 0, ghost: 0.6, accent: 0.5 },
      { roulement: 8, flam: 0, ghost: 0.3, accent: 0.6 },
      { roulement: 8, flam: 0.7, ghost: 0, accent: 0.6 },
      { roulement: 8, flam: 0.7, ghost: 0.7, accent: 0.8 }
    ];
    const fig = this.genererTambour(midiNote, figures[Math.min(7, L - 1)]);
    this.couches.push([]);
    while (this.couches.length > max) this.couches.shift();
    this.parametres.evolutionLayer = this.couches.length;
    return fig;
  }

  // REMPLISSAGE : un roulement de 8 coups qui monte en intensité (bouton FILL du panneau TAMBOUR).
  genererFill(midiNote) {
    const fig = this.genererTambour(midiNote, { roulement: 8, flam: 0.5, ghost: 0.15, accent: 0.9, spanFactor: 1.7 });
    const n = fig.notes.length;
    fig.notes.forEach((e, k) => { e.velocity = Math.min(127, Math.round(e.velocity * (0.74 + 0.26 * k / Math.max(1, n - 1)))); });
    return fig;
  }

  // AUTO sur piste batterie : un motif d'accompagnement répété par l'horloge, propre au style.
  genererMotifTambour(midiNote, style) {
    const motifs = {
      orchestre: [[0, 0.86], [0.5, 0.78], [0.75, 0.84], [0.875, 0.92]],
      jazz: [[0, 0.9], [0.25, 0.62], [0.5, 0.86], [0.75, 0.7]],
      cinema: [[0, 1], [0.5, 0.92], [0.75, 0.82]],
      world: [[0, 0.9], [0.33, 0.74], [0.5, 0.86], [0.66, 0.78], [0.83, 0.7]]
    };
    const tab = motifs[style] || motifs.orchestre;
    let evts = tab.map(([timing, v]) => ({ note: midiNote, timing, velocity: Math.round(v * 127) }));
    evts = this.applySwing(evts, this.parametres.swing);
    evts = this.applyHumanize(evts, this.parametres.humanize);
    return { notes: evts, duration: 0 };
  }

  // ---------- AUTO : accompagnement basé sur le style ----------
  genererAccompagnement(midiNote, comportementAuto, style) {
    const g = this._degre(this.quantifier(midiNote));
    const res = { principale: [], cordes: [], vents: [], harpe: [], basse: [], drum: [], pad: [], percussion: [], rhythm: [], melody: [] };

    // rôle du clavier : la note choisie devient la racine de l'accord d'accompagnement
    const base = g.root + 12 * g.oct + g.deg[g.idx];
    const tri = this.triade(base);
    res.principale = this.appliquerVoicing(tri, this.parametres.voicing);

    if (style === 'orchestre') {
      res.cordes = this.appliquerVoicing(this.accord7(tri[0]), 'serré');                    // nappe de cordes
      res.vents = this.appliquerVoicing([tri[0] + 12, tri[2] + 12], 'bloc');                // vents en tierce haute
      res.harpe = this.arpegier(tri, 'montee').map((e, k) => ({ ...e, timing: e.timing + k * 0.06 }));
    } else if (style === 'jazz') {
      res.basse = this.genererWalkingBass(tri[0]);                                          // marche sur les degrés
      res.drum = [{ note: 42, timing: 0.0 }, { note: 46, timing: 0.25 }, { note: 42, timing: 0.5 }, { note: 46, timing: 0.75 }];
      res.principale = this.appliquerVoicing(this.accord7(tri[0]), 'ouvert');               // comping 7ème
    } else if (style === 'cinema') {
      res.pad = this.appliquerVoicing([tri[0] - 12, tri[0]], 'bloc');                        // nappe grave
      res.percussion = [{ note: 36, timing: 0 }, { note: 36, timing: 0.5 }, { note: 38, timing: 0.75 }];
    } else if (style === 'world') {
      res.rhythm = [{ note: 45, timing: 0 }, { note: 48, timing: 0.33 }, { note: 45, timing: 0.5 }, { note: 48, timing: 0.66 }, { note: 45, timing: 0.83 }];
      res.melody = this.arpegier(this.accord7(tri[0]), 'hasard');
    }
    return res;
  }

  genererWalkingBass(fondamentale) {
    const { deg, root } = this._echelle();
    const g = this._degre(fondamentale);
    const pas = [0, 2, 4, 5].map((k) => {
      const d = deg[(g.idx + k) % deg.length];
      return root + 12 * (g.oct - 2) + d;
    });
    return this.appliquerVoicing(pas, 'bloc').map((e, i) => ({ ...e, timing: i * 0.25 }));
  }

  arpegier(notes, forme) {
    let seq = notes.slice();
    if (forme === 'descente') seq.reverse();
    if (forme === 'hasard') seq.sort(() => Math.random() - 0.5);
    return seq.map((n, i) => ({ note: n, timing: i * 0.08, velocity: 110 }));
  }

  // ---------- ÉVOLUTION : chaque appui ajoute une couche ----------
  get complexiteMax() {
    return { simple: 2, modere: 4, riche: 6, maxi: 8 }[this.parametres.complexite] || 4;
  }

  genererCouche(midiNote, comportementEvolution, layer) {
    const noteQuantifiee = this.quantifier(midiNote);
    let notes;
    switch (layer) {
      case 1: notes = [noteQuantifiee]; break;
      case 2: notes = [noteQuantifiee, this._empile(noteQuantifiee, 2)[1]]; break;
      case 3: notes = this.triade(noteQuantifiee); break;
      case 4: notes = this.accord7(noteQuantifiee); break;
      case 5: notes = this.arpegier(this.triade(noteQuantifiee), 'hasard').map((e) => e.note); break;
      case 6: notes = this.arpegier(this.accord7(noteQuantifiee), 'hasard').map((e) => e.note); break;
      case 7: notes = this.accord9(noteQuantifiee); break;
      case 8: notes = this._empile(noteQuantifiee, 7); break; // ≈ 13ème
      default: notes = [noteQuantifiee];
    }
    // accumulation : cumul = on garde tout ; remplace = une seule couche ; fusion = couches mélangées allégées
    const uniq = [...new Set(notes)];
    if (this.parametres.accumulation === 'remplace') this.couches = [uniq];
    else if (this.parametres.accumulation === 'fusion' && this.couches.length) {
      const last = this.couches[this.couches.length - 1];
      this.couches.push([...new Set(last.concat(uniq))].filter((_, k) => k % 2 === 0 || uniq.includes(_)));
    } else this.couches.push(uniq);
    while (this.couches.length > this.complexiteMax) this.couches.shift();
    this.parametres.evolutionLayer = this.couches.length;
    return { notes: uniq, velocity: Math.round(100 + Math.random() * 55) };
  }

  evolutionLayerReset() {
    this.couches = [];
    this.parametres.evolutionLayer = 0;
  }

  // ---------- transformations rythmiques / dynamiques ----------
  appliquerVoicing(notes, voicing) {
    switch (voicing) {
      case 'ouvert': return notes.map((n, i) => ({ note: n + (i * 12), timing: i * 0.05, velocity: 127 }));
      case 'serré': return notes.map((n, i) => ({ note: n + i, timing: i * 0.02, velocity: 127 }));
      case 'spread': return notes.map((n, i) => ({ note: n + (i * 7), timing: i * 0.03, velocity: 127 }));
      case 'bloc':
      default: return notes.map((n) => ({ note: n, timing: 0, velocity: 127 }));
    }
  }

  applySwing(evs, swingAmount) {
    return evs.map((e, i) => ({ ...e, timing: (e.timing || 0) + (i % 2 === 1 ? swingAmount * 0.05 : 0) }));
  }

  applyHumanize(evs, amount) {
    return evs.map((e) => ({ ...e, velocity: Math.round(Math.min(127, (e.velocity || 127) * (0.85 + Math.random() * 0.3 * amount))) }));
  }

  // ---------- comportement du preset actif (sans toucher aux sélecteurs T1-T8) ----------
  comportementPreset(i) {
    const cles = [];
    try {
      const nom = (typeof TB !== 'undefined' && TB.NAMES && TB.NAMES[i]) || '';
      const kv = TB.S.kit.v[i], patch = kv && (kv.patch || kv.preset || kv.nom);
      cles.push(patch, 'T' + (i + 1) + '-' + String(nom).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6));
      const al = smartAliases(); if (patch && al[patch]) cles.push(al[patch]);
    } catch (e) { /* rien */ }
    for (const c of cles) if (c && TB_SMART_BEHAVIOR[c]) return TB_SMART_BEHAVIOR[c];
    return {};
  }

  // ---------- horloge AUTO : rejoue l'accompagnement tant qu'AUTO est actif ----------
  _autoStart() {
    // ne démarre que si le mode AUTO est actif ET qu'au moins une touche est tenue.
    if (this.mode !== 'auto' || !this.autoHeld.size || this.autoTimer) return;
    const self = this;
    const bpmNow = () => (typeof TB !== 'undefined' && TB.S && TB.S.bpm) ? (+TB.S.bpm || 120) : 120;
    const period = () => Math.max(60, (60000 / bpmNow()) * 2); // deux temps, relu à chaque battement
    const tick = () => {
      self.autoTimer = null;
      if (self.mode !== 'auto' || !self.autoHeld.size) return;
      if (typeof self.onAutoTick === 'function') self.onAutoTick(self.autoTick++);
      if (self.mode !== 'auto' || !self.autoHeld.size || self.autoTimer) return;
      self.autoTimer = setTimeout(tick, period());
    };
    this.autoTimer = setTimeout(tick, period());
  }
  _autoStop() { if (this.autoTimer) { clearTimeout(this.autoTimer); this.autoTimer = null; } this.autoTick = 0; }
}

const SMART = new SmartModeEngine();
