# TAMBOUR·5 — PROTO-PORTRAIT
## Descriptif technique ASCII : le TAMBOUR, le routage, la carte de navigation

**Date** : 2026-12-11
**Périmètre** : `C:\Users\azerty\Downloads\NEW MOTOR\PROTOPORTRAIT\PROTOPORTRAIT`
**Version** : TAMBOUR·5 (`package.json` → paquet `tambour-batterie` 1.0.0), licence GPL-3.0
**Méthode** : document dérivé du **code** (lecture seule), pas d'un relevé à l'exécution.
Les références `fichier:ligne` renvoient au dépôt tel qu'il est sur ce disque.

**Ce que ce document est** : une carte lisible des trois réseaux de l'application —
le **routage audio** (graphe de signal), le **routage MIDI** (entrées → cibles → moteur),
et la **navigation** (écrans, pages, surcouches, portrait).
**Ce qu'il n'est pas** : un manuel utilisateur (voir `LISEZMOI-IPA.md`), ni une spec
d'exécution : le code fait foi, et `moteur/moteur.js` est un fichier assemblé dont les
numéros de ligne peuvent bouger après `node outils/assembler.js`.

Légende des schémas : `-->` sens du signal, `+` jonction, `[ ]` bloc, `|` liaison,
`( )` précision. Les schémas sont en caractères ASCII, à lire en police monospace.

---

## 1. Vue d'ensemble

```
FIGURE 1 - LES QUATRE COUCHES

  ENTREES : doigts, clavier, SMC-Mixer, MIDI, WebHID, Link, manettes
      |
      v
  INTERFACE  (interface/ui-*.js, une seule boucle UI.frame)
      |   ^
      |   | etat (ST.listeners) et valeurs (CTRL)
      v   |
  CTRL  (interface/controle.js : cibles "lvl:", "slot:", "fx:", actions)
      |
      v
  MOTEUR TB  (moteur/moteur.js : sequenceur, kit, motifs, presets, DJ)
      |
      v
  TB_AUDIO  (moteur/engine/tambour-audio.js : plan, briques, worklets)
      |
      v
  AudioContext.destination  (HP, casque, sortie USB)
```

Trois principes structurants, visibles partout dans le code :

1. **Séparation interface / moteur.** Le moteur ne dessine rien ; l'interface ne calcule
   aucun son. Ils se parlent par `TB.on(cb)` (moteur → interface, événements `pos`, `hit`,
   `beat`, `slot`, `kit`, `pfx`…), par `CTRL` (cible unique pour tous les réglages) et par
   `TB.setParam` / `TB.setFx` / `TB.fire` (interface → moteur).
2. **Une seule boucle d'affichage.** `UI.frame` (`interface/ui-base.js:448`) tourne en
   `requestAnimationFrame`, appelle les `frame()` de la barre et de **l'écran visible
   seulement**, et cale les événements sur l'horloge audio (`TB.ctx.currentTime`) — pas sur
   l'horloge d'affichage.
3. **Une page = une façon de se servir du boîtier.** Les 6 pages du SMC-Mixer
   (`interface/pages.js`) définissent ce que font les 32 boutons, les 8 V-pots, les 8 faders
   et les 8 touches de navigation (MODE, «, », ▲, ▼, ◀, ▶, ⏩) ; l'écran suit la page, la
   page suit l'écran.

---

## 2. Carte du dépôt

```
index.html                 66 scripts charges en cascade (14 moteur, 51 interface,
|                          + midi-ios.js en tete)
|
+-- moteur/                "sans interface" : aucun acces au DOM
|   +-- moteur.js         FICHIER ASSEMBLE : sequenceur, kit, motifs, banque, DJ, export
|   +-- engine/tambour-audio.js   moteur audio isole : briques + plan de routage
|   +-- engine/worklet.js  DSP des processeurs (tb-synth, tb-ins, tb-pfx, tb-mst,
|   |                      tb-dyn, tb-deck)
|   +-- synthe-worklet.js  synthetiseur temps reel (source du worklet en texte)
|   +-- modules.js         registre des modules sonores (TB_MODULE)
|   +-- modules/           303, BASSLINE, TTS, ECHANTILLONS, VOIX
|   +-- batterie.js, aleatoire.js, instruments.js, dj-sync.js, fredonne-midi.js
|
+-- interface/            tout ce qui se voit et se touche
|   +-- ui-base.js         outils (press, drag, pop, toast), barre, boucle, boot
|   +-- pages.js           les 6 PAGES du SMC et de l'ecran
|   +-- controle.js        ST (etat) + CTRL (cibles, valeurs, actions)
|   +-- params.js          description unique des reglages (pages, plages, noms)
|   +-- modes.js           sequence (grille 8x8), sauvegarde, MORPHING, PFXC, MACRO
|   +-- midi.js            Web MIDI, appareils, SMC, LEARN, horloge, LED
|   +-- entrees.js         entrees virtuelles (pave numerique, manettes)
|   +-- modules.js         registre des MODULES / roles / niveaux d'iPad
|   +-- ui-quatre.js       MODE 4 PISTES (portrait 820x1180)
|   +-- ui-rotation.js     portrait / paysage (anti-rafale iOS)
|   +-- ui-pistes.js       ecran TRANCHES (et le portrait .p4e)
|   +-- ui-clavier, ui-effets, ui-reglages, ui-dj, ui-sampler, ui-pads, ui-duo...
|   +-- pad-k16.js         pad USB K16-N3 en WebHID (appareil virtuel + LED)
|   +-- skins/, matieres/  apparence (aucune logique)
|   +-- style.css          mise en page paysage + portrait (html.p4)
|
+-- fonts/, outils/, scripts/, plugins/, LinkKit.xcframework/ ...
+-- tambour-batterie.html  version "un seul fichier" produite par outils/fichier-unique.py
```

---

## 3. Le TAMBOUR en un écran

```
+-------------------+--------------------------------------------------------------------+
| FAMILLE           | CONTENU                                                            |
+-------------------+--------------------------------------------------------------------+
| 8 PISTES          | batterie (algo) ou module sonore, au choix par piste               |
| SEQUENCEUR        | 64 pas par piste, 7 resolutions, 4 sens, shuffle, groove           |
| PAR PAS           | on/off, accent, ratchet x1-4, probabilite, odds, lock, duree, note |
| 16 SEQUENCES      | S.bank[0..15] : motif ET kit, lancement quantise                   |
| 64 MOTIFS / PISTE | plus une chaine de 16 cases, par piste                             |
| TONALITE          | note racine + gamme, transpose -24..+24                            |
| ARPEGE            | par piste ; peut piloter un reglage au lieu des notes              |
| 16 EFFETS DE JEU  | 16 cases assignables (17 effets, ROLL compris), bus dedie          |
| MORPHING          | son A -> son B par piste, au fader                                 |
| MASTERING         | 6 prereglages + 4 macros (EQ, colle, saturation, sonie)            |
| COUCHES           | jusqu'a 8 couches par piste (variantes de motif)                   |
| DJ                | 2 platines (tb-deck), crossfader, pads, timecode                   |
+-------------------+--------------------------------------------------------------------+
```

Kit de démonstration (`moteur/moteur.js:80-92`) : huit **synthés**, pas quatre batteries —
`fm, voix, acid, bassline, nappe, animal, tts, fm`. La batterie reste possible sur T1–T4
(`typesOf`, `moteur.js:326`) et les modules sur n'importe quelle piste.

---

## 4. ROUTAGE AUDIO

### 4.1 Le graphe général

Le graphe n'est pas câblé par l'application : `buildGraph()` monte le **plan** livré par
`TB_AUDIO.plan.standard()` (`moteur/moteur.js:153-157`). Le plan n'est qu'une liste de
nœuds (`id`, `brique`, `params`) et de liens (`port de sortie → entrée`) —
`moteur/engine/tambour-audio.js:2746-2846`.

```
FIGURE 2 - ROUTAGE AUDIO, ETAGE PAR ETAGE

  (1) SOURCES
      batterie (rendue en memoire) ----> t1..t4
      modules (worklets tb-synth) -----> t1..t8

  (2) TRANCHES t1..t8                      (detail : figure 3)
      sorties : out (sec) | fx (mouille) | envoi (post-fader) | vu (analyse)

  (3) VOIE SECHE : ce qui entre dans SOMME
      t1..t4.out --> bus.batterie --> comp.batterie
      t5..t8.out
      retours.out (1 - fx)
      decks DJ (d1, d2)
      --> SOMME --> comp.master

  (4) VOIE DES EFFETS : ce qui entre dans bus.fx
      t1..t4.fx --> bus.batterie.fx --> comp.batterie.fx
      t5..t8.fx
      retours.fx
      --> bus.fx --> fx.jeu (16 effets en serie, tb-pfx) --> MASTER.MK

  (5) ENVOIS (post-fader)
      t1..t8.envoi --> bus.envoi
      bus.envoi --> BBD
      bus.envoi --> REVERB
      BBD et REVERB --> retours --> out (vers SOMME) / fx (vers bus.fx)

  (6) MASTER
      comp.master (depuis SOMME) --> MASTER.MK
      fx.jeu                     --> MASTER.MK
      MASTER.MK --> master.drive --> master.mst --> master.vol
                --> master.lim --> master.vu --> sortie --> HP
```

### 4.2 La tranche (cœur du routage)

Chaque piste est une brique `traitement.tranche` (`tambour-audio.js:1764`) à **quatre
sorties** : `out`, `fx`, `envoi`, `vu` (`:1769`, `:1832`).

```
FIGURE 3 - UNE TRANCHE (t1..t8)

  entree (batterie rendue en memoire, ou worklet de synthese)
     |
     v
  [filtre]   biquad LP/BP/HP : present seulement si la tranche est creee "drum"
     |       (le plan passe "drum" pour t1..t4, "synthe" pour t5..t8)
     v
  [drive]    waveshaper tanh + melange sec/mouille (traitement.drive)
     |
     v
  [tb-ins]   insert de piste : EQ 3 bandes -> filtre + LFO -> grain (bits, sr)
     |       -> drive -> compresseur -> sortie
     |
     +--> lvl (gain = level^2 x 1,2) ──┬──> send (gain = send^2) --> PORT "envoi"
     |                                  |                          (post-fader, pre-pan)
     |                                  └──> pan (StereoPanner)
     |                                          |
     |                                          +--> PORT "out" (1 - pfx) -> bus sec
     |                                          +--> PORT "fx"  (pfx)     -> bus FX
     |                                          +--> PORT "vu"  (analyseur fft 2048)
```

Points importants :

* `out` et `fx` sont **dosés en opposition** : `dry = 1 - pfx`, `wet = pfx`
  (`:1824-1825`). La tranche ignore sa destination ; c'est le plan qui décide.
* L'envoi est **post-fader** (`lvl → send`, `:1816-1818`) : baisser le fader coupe aussi le
  départ vers le BBD et la réverb. Le VU est **post-fader, post-pan** (`pan → vu`, `:1819`).
* Par défaut `S.kit.pfxs = [1,1,1,1,1,1,1,1,1]` (`moteur.js:92`) et `pfx` est posé sur
  chaque tranche (`moteur.js:181`) : **dry = 0**, tout le mix passe par le bus des effets.
  C'est le comportement voulu, noté dans le plan (« comme le kit : tout passe par le bus
  des effets de jeu », `tambour-audio.js:2766`).
* `cutoff` de tranche est forcé à 20 000 Hz par `applyParams` (`moteur.js:181`) : seul le
  **type** de filtre (`kv.filt`, 3 positions) agit sur le biquad des pistes batterie.
* **Démasquage** (option `S.kit.dmq.on`, éteint par défaut) : 6 cloches d'EQ par piste,
  insérées **entre le pan et les deux sorties** out/fx. La tranche expose son panoramique
  (`pan`, `tambour-audio.js:1832`) ; `buildGraph` le range dans `V[i].pan`, avec
  `V[i].dry = sorties.out` et `V[i].wet = sorties.fx` (`moteur.js:162`). `dmqPose`
  (`moteur.js:1399`) débranche `pan → dry/wet` et fait passer le signal par les cloches ;
  `dmqRetire` (`moteur.js:1409`) remet le chemin direct. Une piste dont le panoramique
  n'est pas exposé est laissée telle quelle, et `dmqDemarre` (`moteur.js:1444`) avale une
  erreur éventuelle : **le démarrage du moteur ne dépend jamais du démasquage**. À l'export,
  les corrections du moment sont figées dans le rendu (`dmqRendu`, `moteur.js:1415`).

### 4.3 Les briques et leur rôle

```
+------------------+-------------------------------------------------------------------+
| NOEUD            | ROLE                                                              |
+------------------+-------------------------------------------------------------------+
| s1..s8           | sources du plan (batterie / synthe) : non utilisees comme sources |
| t1..t8           | traitement.tranche (figure 3)                                     |
| bus.batterie     | somme des out des T1-T4                                           |
| comp.batterie    | compresseur tb-dyn : -9 dB / 3,1:1 / 6 ms / 120 ms                |
| bus.batterie.fx  | somme des fx des T1-T4                                            |
| comp.batterie.fx | meme compresseur sur le bus d'effets batterie                     |
| bus.fx           | somme des fx T5-T8 + comp.batterie.fx + retours.fx                |
| fx.jeu           | traitement.effets-jeu (tb-pfx) : 16 effets EN SERIE               |
| bus.envoi        | somme des 8 envois                                                |
| bbd              | delay 2 lignes, PH 90 Hz, saturation, reinjection, LFO            |
| reverb           | pre-retard + ConvolverNode (IR fabriquee en JS)                   |
| retours          | bus.retours : out = 1-fx, fx = fx (opposition)                    |
| somme            | point de sommation du mix sec                                     |
| comp.master      | compresseur tb-dyn : -12 dB / 4,85:1 / 15 ms / 350 ms             |
| master.mk        | bus.gain : somme FINALE (comp.master ET fx.jeu)                   |
| master.drive     | drive master (waveshaper)                                         |
| master.mst       | traitement.mastering (tb-mst) : EQ, colle, saturation, sonie      |
| master.vol       | gain de sortie = (mst.vol)^2 x 1,1                                |
| master.lim       | limiteur (tb-dyn avec clip)                                       |
| master.vu        | analyseur passe-plat (G.an)                                       |
| sortie           | bus.sortie : se branche lui-meme a ctx.destination                |
+------------------+-------------------------------------------------------------------+
```

### 4.4 Le module DJ (greffe réelle)

Le plan `plan/dj.js` (`tambour-audio.js:2855-2908`) décrit un autre aiguillage — il n'est
**jamais monté** par l'application. Le DJ réel est greffé dans `buildGraph` :

```
FIGURE 4 - INSERTION DU MODULE DJ

  tb-deck (platine 1) --> vg --> xg --+--> dry --> SOMME
  tb-deck (platine 2) --> vg --> xg --+--> fxs --> fx.jeu
                                     (fxs.gain = 0, croise par le crossfader)
```

* `DJ_ON` = `localStorage['tambour5.dj'] !== 'non'` : **allumé par défaut**, lu au
  chargement (`moteur.js:151`).
* Les platines entrent donc **dans `somme`**, donc avant `comp.master`, le drive et le
  mastering — et non après le `mk` comme le décrirait `plan/dj.js`.
* Les effets DJ (`DJFX`, 8 actifs au plus) passent par le **même `tb-pfx`** que les effets
  de jeu : `G.pfx` et `G.djfx` sont deux ports du même nœud (`moteur.js:163`).
* Réglage : RÉGLAGES › AUDIO › MODULE DJ (`interface/ui-reglages.js:236-239`).

#### 4.4.1 Maître / esclave et source TAMBOUR

```
FIGURE 4b - MAITRE, ESCLAVES, ET LE LIVE SUR UNE PLATINE

  MAITRE (un seul)                 ESCLAVES (SYNC)
  TAMBOUR = transport + S.bpm      tempo  : djMatch(djMasterTempo())
  platine A = sa grille            phase  : PLL du fil audio (tb-deck)
  platine B = sa grille            depart : djAlign (pose en phase)
                                   arret  : suit le maitre

  horloge envoyee aux platines : postClkDj()
     maitre TAMBOUR  -> t0 du transport (master.next - master.tick*base16())
     maitre platine  -> t0 deduit de SA position de grille et de son tempo reel

  source TAMBOUR sur une platine :
     G.an (master.vu, analyseur de la sortie) --lecture seule--> djLive (anneau 32 s)
     vg = volume, xg = crossfader : FERMES pour cette source (aucun son, aucun routage)
```

* Le maître se choisit a la touche `SYNC` du crossfader (ou long = menu) et vaut
  `DJ.follow` : `-1` TAMBOUR, `0` A, `1` B. Le `SYNC` d'une platine la rend **esclave** ;
  sur la platine maitre, il la degrade et le maitre repasse a TAMBOUR.
* Une platine en source TAMBOUR n'est **jamais** maitre de platine (elle ne porte pas de
  son) : le maitre reste le transport TAMBOUR. C'est le seul aiguillage touche.
* `djLiveTick()` lit `G.an` — l'analyseur est deja traverse par le signal, on n'ajoute
  aucun noeud au chemin du son. `djLive()` pousse la capture (25 ms au plus) pour que
  le graphe vive meme sans noeud de platine cree.

### 4.5 Ce qui contourne le graphe

* **Métronome** : deux buffers (1 200 Hz et 2 100 Hz) joués directement vers
  `ctx.destination` (`moteur.js:729-730`) — pas de tranche, pas de bus, pas de mastering,
  pas de VU. Il est exclu de l'export par le garde `!O` (`moteur.js:411`).
* **Aperçu d'un son** (écran d'édition) : rendu séparé — `DSP.render()` pour la batterie,
  `OfflineAudioContext` mono 22 050 Hz pour les synthés (`moteur.js:748-764`).
* **Export WAV / rendu hors ligne** : `OfflineAudioContext` stéréo neuf, **même plan**,
  instances neuves (`moteur.js:776-778`), WAV PCM 16 bits écrit à la main
  (`moteur.js:785-789`).

### 4.6 Kit → nœuds (table de correspondance)

```
+----------------------------+-----------------------------------------------------------------------+
| REGLAGE (S.kit / kv)       | EFFET SUR LE GRAPHE                                                   |
+----------------------------+-----------------------------------------------------------------------+
| kv.mix.drive, kv.p.drive   | drive de la tranche                                                   |
| kv.mix.send, kv.p.send     | send de la tranche (envoi BBD + reverb)                               |
| kv.mix.level, kv.p.level   | lvl de la tranche                                                     |
| kv.p.pan                   | pan de la tranche                                                     |
| kv.filt                    | type de filtre (LP / BP / HP) du biquad des T1-T4                     |
| kv.fx (FXDEF)              | insert tb-ins : lo mid mf hi flt res lfr lfd bits sr drv cmp crel out |
| S.kit.pfxs[0..7]           | pfx de la tranche (dry <-> wet)                                       |
| S.kit.pfxs[8]              | pfx des retours (retours.fx)                                          |
| S.kit.bbd (+ bpm)          | noeud bbd                                                             |
| S.kit.rev                  | noeud reverb                                                          |
| S.kit.pfxp                 | fx.jeu : mix, att, hum, sw                                            |
| S.kit.mst.thr / amt        | comp.master : seuil = -thr*40, ratio = 1+amt*11                       |
| S.kit.mst.drive            | master.drive                                                          |
| S.kit.mst.vol              | master.vol                                                            |
| S.kit.bus.thr / amt        | LES DEUX compresseurs batterie                                        |
| S.kit.mstr (on,pre,m0..m3) | master.mst (+ message P vers le DSP)                                  |
+----------------------------+-----------------------------------------------------------------------+
```

Diffusion des réglages : `applyParams` (`moteur.js:178-195`), regroupée à 16 ms pendant un
geste (`applyParamsSoon`, `:177`).

### 4.7 Voix, qualité, veille des pistes

* 8 pistes fixes (`NV = 8`, `moteur.js:26`), toutes stéréo.
* Polyphonie des synthés : `p.poly` (défaut 8), plafonnée à 4 en qualité BASSE, 8 en
  MOYENNE (`worklet.js:611`). La batterie a sa propre polyphonie et ses groupes
  d'étouffement par piste (`moteur.js:278-280`).
* Qualité : `tambour5.qualite` = `basse | moyenne | haute`, relue à **chaque** `TB.init()`
  (`moteur.js:206-221`). BASSE = contexte à 24 kHz + `latencyHint:'playback'`. La topologie
  du graphe ne change pas ; seuls le taux d'échantillonnage et les drapeaux des processeurs
  changent.
* Pistes retirées (4 PISTES, ou RÉGLAGES › AUDIO) : `actApply()` envoie `sleep` au synthé
  **et** à l'insert (`moteur.js:1466`) ; le motif continue d'avancer, le son est muet
  (`moteur.js:358`).

---

## 5. ROUTAGE MIDI

### 5.1 Les sources

```
FIGURE 5 - ENTREES MIDI ET VIRTUELLES

  ENTREES REELLES
    SMC-Mixer, clavier maitre, expandeur, MIDI reseau
      --> Web MIDI (navigator.requestMIDIAccess) --> onMsg()

  ENTREES NATIVES (iPad)
    CoreMIDI --> pont midi-ios.js (reinstalle requestMIDIAccess)

  ENTREES VIRTUELLES
    pad K16-N3 (WebHID) ---------> MIDI.inject() --> onMsg()
    pave numerique (clavier) ----> MIDI.inject() --> onMsg()
    manettes (Gamepad API) ------> MIDI.inject() --> onMsg()

  HORS MIDI
    Mixfader (BLE, SDK natif) --> CTRL.set01('dj:xf')
    Ableton Link (LinkKit) ----> tempo / phase
```

Un **appareil** = un ou plusieurs ports de même nom normalisé, réunis
(`interface/midi.js:51-77`). Deux ports qui envoient le même geste : seul le premier est
écouté (`:122-124`).

### 5.2 Le chemin d'un message

```
FIGURE 6 - ORDRE DE TRAITEMENT (interface/midi.js:8-13, 100-150)

  message MIDI
      |
      +-- 1. SYSTEME (0xF8..) : F8 horloge, FA start, FB continue, FC stop,
      |        F2 position (double-croix), F3 choix de sequence 1-16
      |
      +-- 2. TELECOMMANDE : NET.recv() (canal 16 / canal 15), si reconnu : fin
      |
      +-- 3. APPRENTISSAGE : capture du geste, il n'est PAS joue
      |
      +-- 4. AFFECTATIONS APPRISES : findMap() -> CTRL.set01 / CTRL.fire
      |
      +-- 5. SMC-MIXER : la page en cours decide (PAGES.button/vpot/nav)
      |
      +-- 6. JEU : route() -> TB.hit / TB.noteOn / TB.noteOff / TB.ctl
```

`route()` (`interface/midi.js:90-96`) : canal batterie + `NOTEMAP` → piste GM ; cible fixée
pour l'appareil (`0-7`) ; mode 1 et canal 1–8 → piste ; sinon `S.midi.target` (piste choisie).

Notes tenues : la note-off revient **toujours** à la piste du note-on, même si la piste
choisie a changé (`owner`, `:183-192`). Sustain, pitch bend et molette sont suivis **par
source** (appareil + canal).

### 5.3 SMC-Mixer (Mackie Control)

```
+----------------+-------------------------------------------------------+--------------------------------------------------------------+
| CONTROLE       | MESSAGE                                               | EFFET                                                        |
+----------------+-------------------------------------------------------+--------------------------------------------------------------+
| faders 1-8     | Pitch Bend canaux 1-8 (0..16256)                      | lvl:n, ou send:n si SMC + swap                               |
| V-pots 1-8     | CC 16-23 RELATIFS (1 = droite, 65 = gauche)           | cible de la molette de la page                               |
| boutons R      | notes 0-7                                             | rangee R de la page                                          |
| boutons S      | notes 8-15                                            | rangee S                                                     |
| boutons M      | notes 16-23                                           | rangee M                                                     |
| boutons carres | notes 24-31                                           | rangee SEL : choisir la piste                                |
| V-pot pousse   | notes 32-39                                           | valeur par defaut                                            |
| transport      | 91 MODE, 92 FF, 93 RECV, 94 PLAY, 95 REC              | page, tout couper, enregistrement a la volee, play-stop, REC |
| navigation     | 46 page-, 47 page+, 96 UP, 97 DOWN, 98 LEFT, 99 RIGHT | pages, piste precedente/suivante, boutons de page            |
| molette        | CC 60                                                 | tempo (bpm)                                                  |
+----------------+-------------------------------------------------------+--------------------------------------------------------------+
```

* **SHIFT n'envoie rien** en MIDI sur ce boîtier : la touche SHIFT de l'écran le remplace
  (`interface/pages.js:13-14`, `ui-base.js:277-283`).
* **LED** : notes 0–31 en note-on 127 / 0, envoyées sur toutes les sorties de l'appareil
  (`midi.js:454-456`), recalculées par page (`PAGES.leds`), renvoyées toutes les 3 s et
  réimposées 25 ms après un appui. **Aucun bargraph**, aucune couronne : le boîtier n'en
  reçoit pas.
* Voyant de tranche : renvoi de la position du fader (pitch bend), clignotement selon
  `ST.ledMode` (`notes`, `carre`, `reprise`, `eteint`).
* Sans SMC, tout reste jouable : `ST.smc = 'ecran'` fait de l'écran le boîtier
  (`ui-pistes.js:1113-1117`).

### 5.4 MIDI learn

* Armement : `MIDI.learnStart(cible)` (`midi.js:309`) ; cible = n'importe quel identifiant
  `CTRL` (`lvl:`, `cut:`, `slot:`, `fx:`, `mac:`, `pfxx:`) ou action (`play`, `mute:3`,
  `sel:-1`, `pg:edit`, `seqslot:4`…).
* Capture : ignore les note-off, les CC ≥ 120 et le pitch bend au repos (`:316-325`).
* Format d'une affectation : `{port, type:'note'|'cc'|'pb', ch (0 = tous), num, target,
  min, max, mode, pickup, page?}`. Modes : note `toggle|momentary`, CC `abs|rel1|rel2`,
  PB `abs`.
* Une affectation apprise sur un SMC ne vaut que pour **la page où on l'a apprise**
  (`m.page`, `:135`).
* Stockage : `localStorage['tambour5.interface.v1']`, champ `maps`
  (`interface/controle.js:393-423`), export/import JSON par appareil
  (`ui-reglages.js:26-52`).
* Affectations par défaut : CC7 → `lvl:ch`, CC74 → `cut:ch`, CC71 → `res:ch`.
* Le mode LEARN global (`ST.learnMode`) inverse les gestes : toucher un réglage l'arme au
  lieu d'agir (`ui-base.js:85`, `:121`).

### 5.5 Horloge et synchronisation

```
  MIDI IN    ST.clockIn 0 = ignorer | 1 = start/stop | 2 = tempo + position
             F8 -> TB.ext.pulse(ts) | FA/FB/FC -> start/cont/stop | F2 -> spp
             (le suivi n'est arme qu'en mode 2, puis TB.sync.set('midi', true))

  MIDI OUT   ST.clockOut : FA au depart, F8 a 24 impulsions/noire, FC a l'arret
             (pas de FB) ; sorties SMC exclues ; envoi horodate, periode 8 ms

  ABLETON    LINK (LinkKit) : tempo, phase, quantum 4/8/16, decalage ms
  LINK       -> proprietaire du tempo seulement s'il y a au moins un pair

  ARBITRAGE  TB.sync.owner = 'link' | 'midi' | ''   (calcule, pas un reglage)
```

Il n'existe **pas** de sélecteur TAMBOUR / LINK / MIDI : l'autorité du tempo est arbitrée
automatiquement ; l'écran DJ affiche le propriétaire courant (`ui-dj.js:438`).

Le module DJ a son propre arbitrage, indépendant de LINK / MIDI : le **maître**
(`DJ.follow` = TAMBOUR, A ou B, choisi par la touche SYNC du crossfader) donne le tempo
des platines en SYNC et commande leur **départ** et leur **arrêt**. `TB.sync.owner` reste
prioritaire sur le tempo quand LINK ou l'horloge MIDI commande : dans ce cas, `TAMBOUR SUIT`
(et donc le suivi d'une platine maître) est ignoré, comme avant.

### 5.6 Sorties MIDI, télécommande, pad K16-N3

* **Sorties** : seuls les pads du sampler en « SORTIE MIDI » envoient des notes
  (`ui-sampler.js:52-61`, `midi.js:495-499`). **Pas de MIDI THRU** : aucun recopiage
  entrée → sortie.
* **Télécommande** (`interface/ui-reseau.js`) : table fixe sur le canal **16** (gestes),
  table étendue et **retour d'état sur le canal 15** (lecture, tempo, séquence, NRPN `bpm`),
  au changement et toutes les 2 s. Le rôle TÉLÉCOMMANDE n'ouvre aucun son ici : `NET.remote`
  court-circuite `UI.start()` (`ui-base.js:483-487`).
* **Pad K16-N3** (`interface/pad-k16.js`) : WebHID `36AE:2475`, interface touches
  `0x000C/0x0001`, interface LED `0xFF00/0x0002`. 16 touches → **notes 60–75 canal 1** ;
  encodeurs → **CC 33/34/35 relatifs** ; appuis → **notes 76–78**. Le pad est un appareil
  virtuel « KEYPAD K16-N3 » : il apparaît dans RÉGLAGES › MIDI et s'apprend comme un
  boîtier. LED : 4 pages de 16 pas (jusqu'à 64), rafraîchies à 45 ms, couleur de la piste,
  tête de lecture blanche. `ST.padMirror = false` par défaut : le pad est un **contrôleur**,
  pas un miroir.
* **Entrées virtuelles** (`interface/entrees.js`) : pavé numérique → notes 36+, manettes →
  notes 60+ / CC 20–31. Un appareil virtuel non affecté ne joue que si « JOUER » est coché.

---

## 6. CARTE DE NAVIGATION

### 6.1 Le registre des écrans

Neuf écrans, construits une fois au boot (`ui-base.js:653-656`), tous présents dans le DOM et
masqués sauf un :

```
+----------+-------------------------+---------------------------------------------------------------------+
| CLE      | CONDITION               | CE QU'IL MONTRE                                                     |
+----------+-------------------------+---------------------------------------------------------------------+
| pistes   | toujours                | ecran EDIT (CRT, onde, env, matrice 8x8, molettes, XY) + 8 tranches |
| clavier  | toujours                | clavier 2 octaves, tonalite, accords, arpege, REC, MEMOIRE          |
| effets   | toujours                | 8 barres (effet choisi par appui long sur le nom), envois, page MOTEUR |
| reglages | toujours                | 11 sections (ROLE .. AIDE)                                          |
| dj       | si TB.dj.on             | 2 platines, pads, crossfader                                        |
| duo      | si DUO existe           | platine A + matrice 8x8                                             |
| pads     | toujours (ancien ecran) | 4 banques de 16 pads                                                |
| perso    | toujours                | interface a briques                                                 |
| sampler  | toujours                | 7 vues (BANQUE .. PAROLE)                                           |
+----------+-------------------------+---------------------------------------------------------------------+
```

`UI.show(tab)` (`ui-base.js:421-428`) : `exit()` de l'ancien écran, bascule des classes
`hidden`, `enter()` du nouveau, fermeture des bulles, puis `PAGES.fromScreen(tab)`.

### 6.2 Les 6 pages et leur écran

Une page ne s'affiche pas : elle **décide de l'écran et des gestes du boîtier**.

```
+------+-------+----------+--------------------------------------------+
| PAGE | ID    | ECRAN    | RANGEES M / S / R / CARRE                  |
+------+-------+----------+--------------------------------------------+
| 1    | mix   | pistes   | SOURDINE / SOLO / ARMER / CHOISIR LA PISTE |
| 2    | edit  | pistes   | PAGE D'EDITION / SON-FX / JOUER / PISTE    |
| 3    | clav  | clavier  | OCTAVE 4 / 3 / 2 / 1 (notes)               |
| 4    | fx    | effets   | ENVOI FX / SOURDINE / HOLD / JOUER L'EFFET |
| 5    | morph | pistes   | ECHANGER A-B / B AU HASARD / PRENDRE B / A |
| 6    | reg   | reglages | SAUV 1-8 / SAUV 9-16 / SON / METRO..MIDI   |
+------+-------+----------+--------------------------------------------+

  Molettes : FILTRE-PANO-ENVOI-MACRO (mix) | slot:0..7 (edit, clav) |
             pfxx (fx) | NIVEAU (morph) | TEMPO..TRANSPOSER (reg)
  Faders   : NIVEAU (sauf morph : A -> B)
  PREV/NEXT: molettes | page | octave | STRAWBERRY/VANILLA | tout A/B | section
  FF       : tout retablir | son<->FX piste | armer | tout couper | garder | metro
```

Synchronisation dans les deux sens :

```
FIGURE 7 - PAGE <-> ECRAN

  geste : onglet de la barre, SMC (MODE puis carre), touches 1-6 du clavier
      |
      v
  PAGES.go(page)  -->  memorise ST.mpage, enter()/exit(), toast "k NOM"
      |                 puis UI.show(ecran de la page)
      |
      v
  UI.show(tab)  -->  PAGES.fromScreen(tab)  -->  PAGES.go(premiere page de cet
                                                  ecran, noShow, quiet)
```

### 6.3 La barre du haut

```
FIGURE 8 - BARRE (deux lignes en paysage, une seule en portrait)

  LIGNE 1  [SHIFT][P1 MIXEUR][P2 EDITION][P3 CLAVIER][P4 EFFETS]
           [P5 MORPHING][P6 REGLAGES][LEARN]  (temoin SMC)
           [METRO][MEMOIRE][DJ][DUO][PADS][PERSO]
           [>][~o][o][<][A/B][SHIFT][BPM 120]

  LIGNE 2  [P1 MIXEUR]  M SOURDINE | S SOLO | R ARMER | CARRE PISTE |
           MOLETTES FILTRE | FADERS NIVEAU
           [^][T6 NAPPES][v][<][>][>>][LEARN][?]
```

* `MÉMOIRE` est **masquée** dans la barre (`ui-base.js:325-326`) : elle est passée dans
  l'écran CLAVIER et dans l'en-tête du portrait.
* `DJ` est cachée si le module DJ est coupé ; `PERSO` est révélée par le rôle ;
  `A/B` et le second `SHIFT` sont `p4only` (portrait seulement).
* `BPM` : glisser vertical pour le tempo, appui long 900 ms = choix du RÔLE
  (`ui-base.js:342-345`).
* `LEARN` : bascule le mode apprentissage ; en portrait il prend la place de MORPHING.

### 6.4 Les surcouches

```
+------------+-------------------------------------------+------------------------------------------+
| ELEMENT    | QUAND                                     | COMMENT ELLE SE FERME                    |
+------------+-------------------------------------------+------------------------------------------+
| #start     | au chargement (fond papier)               | un pointerup -> start()                  |
| #crt-boot  | 1,8 s au demarrage                        | automatique                              |
| #learn     | MIDI.learning ou ST.learnMode             | toucher le bandeau / Echap               |
| #toast     | UI.toast (1,6 s)                          | automatique                              |
| .pop       | menu d'un reglage, choix, dialogue        | X, toucher dehors, Echap, tout UI.show() |
| .mode-pop  | SMC en choix de page (MODE arme)          | MODE ou un carre                         |
| .shift-pop | SHIFT tenu                                | relacher SHIFT                           |
| .layer-ban | enregistrement a la volee (ST.recHold)    | relacher la touche                       |
| .tipb      | SUPPRIME : plus aucune bulle d'aide (le code d'affichage n'existe plus ; hideTip() est inerte) | — |
| .p4-pop    | tout menu EN PORTRAIT                    | idem, mais ne dans .p4e                  |
+------------+-------------------------------------------+------------------------------------------+
```

### 6.5 Écrans hors pages et portrait

`DJ`, `DUO`, `PADS` (sampler) et `PERSO` ne sont pas des pages : la touche de la barre fait
**aller-retour** — `show('dj')` puis retour à l'écran de la page courante
(`ui-base.js:330-339`). Aucune page n'est perdue : `ST.mpage` est conservé.

```
FIGURE 9 - QUI MENE OU

  PAGES (6)                    ECRANS (9)
    mix    ------------------>  pistes
    edit   ------------------>  pistes
    morph  ------------------>  pistes
    clav   ------------------>  clavier
    fx     ------------------>  effets
    reg    ------------------>  reglages

  hors pages, par la barre :   dj | duo | sampler | perso | pads (ancien)
                               (aller-retour vers l'ecran de la page courante)

  PORTRAIT : clav, reg et fx n'ont pas d'ecran : ils s'affichent DANS pistes.
```

### 6.6 Raccourcis et gestes globaux

```
  ECHAP            ferme la bulle / annule l'apprentissage / quitte LEARN
  ESPACE           play-stop
  CTRL+Z / +MAJ    annuler / retablir
  1..6             pages 1 a 6 (sans modificateur)
  clavier AZERTY   notes (ecran CLAVIER seulement), Z / X = octave
  appui long 520ms menu du reglage (MIDI learn, oublier, defaut)
  glisser          reglage continu (vertical par defaut) ; 2e doigt ou Maj = fin
  double tap       valeur par defaut
  molette souris   +/- 0,02 (0,005 avec Maj)
  pincement        bloque (gesturestart)
```

---

## 7. LE PROTO-PORTRAIT (MODE 4 PISTES)

### 7.1 Règles

`QUATRE.voulu()` (`interface/ui-quatre.js:24-36`) décide, à chaque image (`QUATRE.check`) :

```
  1. role "ecran seul" (TELECOMMANDE iPAD MINI)  -> portrait SEULEMENT sur "pistes"
  2. ST.p4mode = "non"                           -> JAMAIS
  3. skin FACEPLATE (html.sk-faceplate)          -> TOUJOURS (le skin garde sa facade)
  4. ecran autorise : pistes, sampler, ou une page EMBARQUEE (clavier/reglages/effets)
     -> sinon JAMAIS (DJ, PERSO, PADS restent en paysage)
  5. ST.p4mode = "oui"  ou  ROTATION.portrait()  -> portrait
```

En portrait, `UI.W × UI.H = 820 × 1180` (820 × 1093 pour le rôle écran seul) et
`html.p4` est posée ; `UI.fit()` centre l'appareil logique. Le retour en paysage restitue
1180 × 820 et `PAGES.recadrer()` remet chaque écran embarqué à sa place.

`EMBARQUES = ['clavier', 'reglages', 'effets']` : ces trois pages n'ont pas d'écran
portrait ; `PAGES.go` remplace alors leur `sc` par `'pistes'` (`pages.js:216-220`) et
l'écran est **monté dans** `.p4e` (voir 7.4). Hors portrait, elles retrouvent leur écran
plein.

### 7.2 Anatomie de l'écran

```
FIGURE 10 - .p4e (820 x 1180)

+---------------------------------------------------------------+
| .p4-head : [EDITION] PROJET ... [PAGE A/B] 120 BPM [MEMOIRE]  |
|            [< page] [page>]                                   |
+---------------------------------------------------------------+
| .p4-sel8 : 8 tuiles T1..T8 (28 px), une couche visible        |
|            par page (voir 7.3)                                |
+---------------------------------------------------------------+
| .p4-g > .p4-col   (UN SEUL bloc visible a la fois)            |
|   .p4-kb-box    page CLAVIER : ACCORD/ARPEGES/TTS/FREDONNE    |
|                 + clavier + AZERTY                            |
|   .p4-reg-box   page REGLAGES : ecran REGLAGES embarque       |
|   .p4-edit-box  page EDITION : ecran carre 720x720            |
|                 (CRT sans lunette), onde + env + projet       |
|   .p4-fx-box    page EFFETS : ecran EFFETS reduit             |
|   .p4-pads-box  PADS : ecran SAMPLER reduit                   |
|   .p4-mat       page MIXEUR : matrice 8x8 (defaut)            |
+---------------------------------------------------------------+
| .p4-bot : [BLOC 1  1-4] [BLOC 2  5-8] (8 molettes ambre,      |
|           affichees seulement en page EDITION)                |
+---------------------------------------------------------------+
| 4 TRANCHES : banque A (T1-T4) ou B (T5-T8)                    |
|   [T1 fader + EDIT MUTE SOLO FX] [T2] [T3] [T4]               |
+---------------------------------------------------------------+
```

La barre du haut, en portrait, devient une **grille de 12 colonnes** (`style.css:851-863`) :
`MIX MODE EDIT FX REG CLAV LEARN` + `> ~o o < A/B SHIFT`. La légende est masquée, MORPHING
et la touche SHIFT du boîtier aussi ; la touche SHIFT `p4only` de la barre reste visible et
bascule les 8 tuiles en raccourcis de pages (couche `.pfunc`).

### 7.3 Les 8 tuiles et leurs quatre couches

```
+---------+------------------------+-------------------------------------------------------+
| COUCHE  | CLASSE                 | CONTENU (T1..T8)                                      |
+---------+------------------------+-------------------------------------------------------+
| modes   | .p4m / pg-mix, pg-edit | MOTIF SEQ MEMOIRE CHAINE COUCHES (T1-T5), T6-T8 vides |
| clavier | .cfunc / pg-clav       | ACCORD ARPEGES TTS FREDONNE OCT- OCT+ GAMME REC       |
| regl.   | .rfunc / pg-reg        | SKIN SYNCHRO AUDIO MIDI PAGES MEM. MANETTES DEV.      |
| effets  | .ffunc / pg-fx         | STRAW. VANILLA MOTEUR HOLD COUPER                     |
| pages   | .pfunc / pg-shift      | MIX. EDIT. EFFETS CLAVIER MORPH. DJ REGL. PADS        |
+---------+------------------------+-------------------------------------------------------+
```

### 7.4 Zones par page

```
+------+----------+----------------------------------------------------+
| PAGE | CLASSE   | ZONE MONTEE DANS L'ECRAN                           |
+------+----------+----------------------------------------------------+
| mix  | (defaut) | .p4-mat  (matrice 8x8 de la piste choisie)         |
| edit | .pg-edit | .p4-edit-box (ecran carre) + .p4-bot (BLOC 1/2)    |
| clav | .pg-clav | .p4-kb-box (panneaux + clavier + AZERTY)           |
| reg  | .pg-reg  | .p4-reg-box (ecran REGLAGES, reduit pour tenir)    |
| fx   | .pg-fx   | .p4-fx-box (ecran EFFETS mis a l'echelle 1180x820) |
| pads | .pg-pads | .p4-pads-box (ecran SAMPLER a l'echelle)           |
+------+----------+----------------------------------------------------+
```

### 7.5 Ce qui change quand on tourne l'iPad

* `.p4e` prend la place de l'écran d'édition : les mêmes objets DOM changent de parent
  (`el._p4(on)`, `ui-pistes.js:275-293`) — rien n'est reconstruit.
* Les écrans embarqués (REGLAGES, EFFETS, SAMPLER) **retournent chez eux avant** que
  `.p4e` ne quitte la page, sinon ils resteraient orphelins.
* Le bandeau clavier épinglé est désactivé en portrait (il passait par-dessus les tranches).
* Les bulles naissent dans `.p4e` (`.p4-pop`), pas sur `#app` : elles sont donc plein cadre
  dans l'écran carré.
* Le skin FACEPLATE remplace tout `.p4e` par ses 4 vues à fenêtres déplaçables
  (`ui-faceplate.js:446-471`).

---

## 8. RÔLES ET NIVEAUX D'iPAD

Un **rôle** = ce que montre cet iPad : pages visibles, touches de la barre, écran de départ,
mode ÉCO, skin, interface PERSO. Les rôles fournis viennent du registre des modules
(`interface/modules.js:18-40`).

```
+-------------------+---------+---------------+---------+-----+--------+
| ROLE              | PAGES   | TOUCHES       | DEPART  | ECO | REMOTE |
+-------------------+---------+---------------+---------+-----+--------+
| BOITE A RYTHMES   | 6       | mem, dj, pads | mix     | non | non    |
| 4 PISTES          | 4       | mem, pads     | mix     | oui | non    |
| SAMPLER           | 4       | mem, pads     | sampler | non | non    |
| PADS + XY         | 2       | mem, dj       | dj      | non | non    |
| DJ                | 2       | mem, dj       | dj      | non | non    |
| MON INTERFACE     | 1 (reg) | mem, perso    | perso   | non | non    |
| TELECOMMANDE      | 2       | perso         | perso   | oui | oui    |
| TELECOMMANDE MINI | 4       | -             | mix     | oui | oui    |
| CLAVIER           | 3       | mem           | clav    | non | non    |
+-------------------+---------+---------------+---------+-----+--------+
```

* Rôle `quatre` : force 4 pistes actives (T1, T2, T5, T8), ÉCO, écran portrait.
* Rôle `mini` : `ecranSeul` → portrait **sans les tranches**, format iPad mini (820 × 1093).
* Niveaux **A / B / C** : mesurés au premier lancement par un rendu hors ligne silencieux,
  ou choisis. Le niveau ne bloque rien : il **propose** un rôle (`PROPOSE = {A:'rythme',
  B:'quatre', C:'mini'}`, `modules.js:42`).
* Un rôle se choisit au démarrage, dans RÉGLAGES › RÔLE, ou par appui long sur le BPM.

---

## 9. POINTS OUVERTS ET CODE NON BRANCHÉ

Ces points sont des constats de lecture, pas des bugs signalés :

1. **`plan/dj.js` n'est pas monté.** Le plan DJ décrit un aiguillage `mk → tam/tdry/tfx →
   djb → drive` (`tambour-audio.js:2855-2902`) ; l'application monte `plan.standard()` et
   greffe les platines à la main (`moteur.js:162-163`, `:1026-1036`). Décrire le module DJ
   à partir de `plan/dj.js` serait faux.
2. **Objets du portrait créés mais non montés** : `p4xy` (pad XY), `fxBox` (chips
   GLOBAL/FX), `p4info`, les 16 boutons de séquence (`slots`) sont construits et mis à jour
   dans `ui-pistes.js` mais jamais insérés dans `.p4e` ; le CSS les prévoit pourtant
   (`style.css:894`, `:908-924`). Dans cette variante, le pad XY et le « MON MORCEAU » ne
   s'affichent pas en portrait.
3. **« 10 grosses touches »** est écrit dans deux commentaires (`ui-quatre.js:9`,
   `style.css:840`) ; le code produit **8 tuiles** (`p4-sel8`), chacune portant jusqu'à
   quatre libellés selon la page. Ne pas répéter « 10 » sans le vérifier sur l'appareil.
4. **`cutoff` de tranche forcé à 20 000 Hz** (`moteur.js:181`) : le réglage de coupure
   d'une piste batterie n'agit pas ; seul le type de filtre agit.
5. **Fonctions sans appel trouvé** dans `moteur.js` : `mkDrive`, `mkDyn`, `makeIR`,
   `irSoon`, `revLen`. Le drive et les compresseurs réellement utilisés sont des briques
   `traitement.drive` / `traitement.compresseur` du plan.
6. **En-tête RÉGLAGES** : `ui-reglages.js:1` annonce « page ■8 », alors que le SMC n'a que
   **6 pages** (`PAGES.LIST`).
7. **`ST.p4selAlt`** (cible MIDI `fn2`, `ui-base.js:323`) n'est consommé nulle part dans
   les fichiers lus : l'effet réel sur les 8 boutons RGB n'est pas établi.
8. **Pad K16-N3** : le commentaire `pad-k16.js:424` annonce « appui = choix de piste »,
   alors que `handle()` (`:184`) ne fait que basculer la vue motif/sélection.
9. **Pas de plafond** du nombre d'affectations MIDI : seule la limite `localStorage`
   s'applique, avec échec silencieux (`controle.js:406`).
10. **MIDI THRU inexistant** : `perform()` ne fait que `TB.noteOn/ctl` ; seuls les pads du
    sampler émettent des notes (`midi.js:495-499`).

---

## 10. SOURCES

Chemins relatifs à `PROTOPORTRAIT/`.

```
index.html                     ordre de chargement (moteur, modules, interface)
moteur/moteur.js               buildGraph :153, applyParams :178, sequenceur :341,
                               DJ :1026, export :774, API :1470-1516
moteur/engine/tambour-audio.js plan standard :2746-2846, tranche :1740-1870,
                               retours :2100-2178, sortie :2180-2209, DJ :2855-2908
moteur/engine/worklet.js       tb-synth, tb-ins :680, tb-pfx :718, tb-mst :871, tb-deck
moteur/modules.js              registre TB_MODULE
interface/ui-base.js           topbar :260, show :421, frame :448, boot :632
interface/pages.js             6 pages :48-199, go/fromScreen/recadrer :204-243
interface/controle.js          ST :14, CTRL.resolve :37, cibles :2-12
interface/midi.js              onMsg :100, SMC :405-416, LEARN :309, horloge :461,
                               LED :454-565
interface/ui-quatre.js         voulu/poser :24-59, choix des pistes :61
interface/ui-pistes.js         .p4e :270-293, tuiles :816-877, zones :1126-1200
interface/ui-roles.js          ROLE.apply :27-62
interface/modules.js           9 modules/roles :18-40, niveaux :49-103
interface/params.js            pages :151, FXPAGES :168, inserts :108, PFX :129
interface/style.css            portrait :842-1063, tuiles :932-995, zones :1007-1022
```

**Vérification** : document établi par lecture du code le 2026-12-11 ; aucun test
d'exécution n'a été conduit pour ce document. Les schémas décrivent le câblage tel qu'il
est déclaré et monté, pas un relevé de mesure.
