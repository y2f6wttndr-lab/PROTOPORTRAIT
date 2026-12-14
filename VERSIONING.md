# TAMBOUR BATTERIE — Versioning et journal de correction

Dernière mise à jour : **2026-12-13 16:45** (Indian/Mauritius)

- Dépôt : <https://github.com/y2f6wttndr-lab/PROTOPORTRAIT>
- CI GitHub Actions : <https://github.com/y2f6wttndr-lab/PROTOPORTRAIT/actions>
- Workflow : **IPA — TAMBOUR BATTERIE** (`.github/workflows/ipa.yml`)
- Artefact : `TAMBOUR-BATTERIE-<version>-<run_number>` (conservé 30 jours)
- L’IPA n’est **pas signée** : la resigner avec Sideloadly, AltStore ou TrollStore avant installation.

Ce fichier sert de **référence de régression** : il décrit l’état d’avant le build 32,
les correctifs 33 (keypad), 34 (DJ) et micro (§12), comment les tester et comment
revenir en arrière sans chercher dans l’historique.

---

## 1. Repères de version

| Build | Date locale | Source | État | Micro lavalier |
|---|---|---|---|---|
| **31** | 2026-12-11 20:20 (run) / 20:42 (artefact) | run [31](https://github.com/y2f6wttndr-lab/PROTOPORTRAIT/actions/runs/48823858960), commit `471de970fb8216cf4639d8b61e8a84a696bbcc94` | **référence avant build 32** · succès | la sélection s’affiche, puis l’audio/route revient au micro de l’iPad |
| **32** | 2026-12-11 21:20 | run [33](https://github.com/y2f6wttndr-lab/PROTOPORTRAIT/actions/runs/48835089048), commit `5e2ca61a9b49305a17bb11f1dee42479545b9f9c` (« 16TH ») | **build 32 = run 33**, succès · artefact `TAMBOUR-BATTERIE-1.0-33` | **OK** (test utilisateur) ; entrée un peu forte → atténuation ajoutée depuis |
| **33** (pad) | 2026-12-11 21:45 (code) | arbre de travail, non poussé | keypad natif `GCKeyboard` + profil clavier F13–F24 | à pousser / compiler (run 34) |
| **34** (DJ + micro) | 2026-12-13 16:45 (code) | arbre de travail, non poussé | module DJ (§11) + **repli sur le micro de l’iPad quand le lavalier est débranché** (§12) | vérifié ici ; **à pousser / compiler** |

### Numérotation à ne pas confondre

- Le **build 32** du projet correspond au **run GitHub Actions 33** : le run 32
  (push « 16TH ») a été annulé par le run 33 (déclenchement manuel du même
  commit, politique `cancel-in-progress`).
- L’artefact téléchargeable s’appelle donc **`TAMBOUR-BATTERIE-1.0-33`**, pas
  `…-32`.
- Le **build 31** est le run 31, artefact **`TAMBOUR-BATTERIE-1.0-31`**.

### État CI au moment de la rédaction

| Run | Date UTC | Commit | Statut | Artefact |
|---|---|---|---|---|
| 31 | 2026-12-11 16:20 | `471de970` | **succès** | `TAMBOUR-BATTERIE-1.0-31` |
| 32 | 2026-12-11 17:20 | `5e2ca61a` | annulé (remplacé par le 33) | — |
| 33 | 2026-12-11 17:20 | `5e2ca61a` | **succès** (21:22 locale) | `TAMBOUR-BATTERIE-1.0-33` |

> Le run 33 est le build 32 : il contient `micStart` / `micStop` natifs.
> Si le comportement du micro n’est pas encore bon, utiliser le §5 avant de
> pousser un nouveau build.

---

## 2. Situation avant le build 32 (état de référence)

### 2.1 Symptôme observé

- Le dongle **« Microphone Lavalier Sans Fil »** est reconnu par iPadOS et utilisé
  **par défaut dans Dictaphone / Voice Memos**.
- Dans TAMBOUR, on peut le choisir dans **SAMPLER → FREDONNE → MICRO**.
- La sélection semble marcher, puis l’entrée revient systématiquement sur
  **« micro de l’iPad »**.
- Le build 31 contenait déjà le verrou natif (`entreeChoisie` / `entreeEtat`) et la
  persistance du choix (`ST.fre`), mais **la capture restait faite par WebKit**
  (`getUserMedia`) : le verrou changeait la route, pas le flux réellement capturé.

### 2.2 Ce que faisait le build 31

| Élément | État dans le build 31 |
|---|---|
| Choix de l’entrée dans l’UI | oui, avec `entreeSuivante`, liste rafraîchie, `ST.fre` sauvegardé |
| Verrou natif de route | oui : `entreeChoisie`, `entreeEtat`, réaffirmation sur route/catégorie |
| Capture audio FREDONNE | **WebKit `getUserMedia` + worklet `tb-rec`** |
| Pourquoi ça revient au micro iPad | bug WebKit **211192** : WebKit énumère/labellise le bon micro mais capture souvent le micro interne |
| Filet DJ | `sessFix` / `djSess` neutralisés pendant une prise FREDONNE |
| Keypad K16-N3 | erreur **« HID indisponible »** attendue sur iPad (WebHID absent) — sujet séparé |

### 2.3 Fichiers de référence du build 31

- `interface/ui-fredonne.js` — choix de l’entrée, verrou natif, `sessFix`, etc.
- `plugins/tambour-natif/ios/Sources/TambourNatifPlugin/TambourNatifPlugin.swift`
  — `entreeChoisie`, `entreeEtat`, `applyRoute`, mais **pas** `micStart` / `micStop`.
- `interface/controle.js` — `ST.fre` dans `saveUI` / `loadUI`.
- `interface/ui-base.js` — `sessFix` ignore la prise FREDONNE.
- `moteur/moteur.js` — `djSess` ignore la prise FREDONNE.
- `tambour-batterie.html` — version mono-fichier régénérée (non utilisée par l’IPA).

### 2.4 Ce qui n’est pas un bug du build 31

- **HID indisponible / keypad** : `navigator.hid` n’existe pas dans Safari/WKWebView.
  Le K16-N3 envoie des usages HID bruts, pas du MIDI. Le miroir est prévu pour
  Chrome / Edge / Brave sur PC (`interface/pad-k16.js`). Sur iPad, il faudrait un
  pont natif ou un remappage MIDI : ce n’est **pas** le micro lavalier.
- Le dongle est bien vu par iOS (Voice Memos le prouve) ; le problème est dans la
  capture WebKit de TAMBOUR, pas dans le pilote du dongle.

### 2.5 Keypad K16-N3 sur iPad — trois voies possibles

L’erreur **HID indisponible** est normale sur iPad : `navigator.hid` n’existe pas
dans Safari/WKWebView. Le K16-N3 envoie des usages HID bruts (vendor `0x36AE`,
product `0x2475`), pas du MIDI. Trois solutions, de la plus simple à la plus
lourde :

1. **Remapper le K16-N3 en MIDI** (si le firmware / l’outil SDTech le permet) :
   il devient un contrôleur MIDI class-compliant, lisible par CoreMIDI et Web
   MIDI sur iPad. C’est la voie la plus propre et la plus utile pour TAMBOUR.
2. **Passer par un PC/Mac** : le keypad reste branché au PC (Chrome/Edge/Brave,
   `pad-k16.js`), et le PC envoie les gestes en **MIDI réseau** vers l’iPad.
   L’app a déjà le MIDI réseau et Ableton Link ; c’est la solution immédiate
   sans modifier l’iPad.
3. **Pont HID natif iOS** : écrire un plugin Capacitor qui lit le HID et le
   traduit en MIDI/notes. C’est faisable mais lourd (API HID iOS restrictive,
   entitlement/entretien), à réserver si les voies 1 et 2 sont impossibles.

**Voie retenue pour le build 33** : le profil clavier (option 1), lu par
`GCKeyboard` dans le module natif — voir §3.6. Ce n’est pas du MIDI : le pad
devient un clavier HID standard, et TAMBOUR fabrique les notes.

Cette erreur **n’est pas** une régression du build 32 et **ne concerne pas** le
micro lavalier.

---

## 3. Build 32 — ce qui change

### 3.1 Objectif

Ne plus dépendre de `getUserMedia` pour la **prise FREDONNE** : enregistrer la
prise **en natif** sur le port verrouillé, puis la renvoyer à la page pour
l’analyse habituelle (notes, batterie, calibrage, export).

### 3.2 Flux de la prise native

1. La page choisit l’entrée (AUTO ou dongle) et appelle `entreeChoisie`
   **avant** le décompte pour verrouiller `AVAudioSession.preferredInput`.
2. Le décompte (4 temps) est joué par Web Audio ; **aucune capture WebKit** n’est
   ouverte pour la prise.
3. À `t0`, `micStart` démarre un `AVAudioRecorder` **24 kHz mono 16 bits** sur le
   port verrouillé.
4. `micNiveau` alimente le vumètre (niveau + crête) pendant la prise.
5. À la fin (ou sur ARRÊTER), `micStop` renvoie le WAV en **base64** ; la page le
   décode avec `AudioContext.decodeAudioData`, puis appelle `fin(L, sr)` :
   normalisation, analyse, calibrage, `memo()` / undo, etc.
6. `entreeChoisie({ on:false })` et `session(false)` rendent la session en lecture.

### 3.3 Fichiers modifiés pour le build 32

| Fichier | Modification | Risque |
|---|---|---|
| `plugins/tambour-natif/ios/Sources/TambourNatifPlugin/TambourNatifPlugin.swift` | `micStart`, `micStop`, `micNiveau`, `nouvelEnregistreur`, `estExterne`, garde `micStart`, `import AudioToolbox` | compilation Swift, réglages `AVAudioRecorder`, permission micro |
| `interface/ui-fredonne.js` | `natifRec`, `enregistrerNatif`, `finaliserNatif`, `arreterTestNatif`, `tester` natif, branche `enregistrer`, `arreter`, `enDirect`, `vuActif`, `M.preparation`, `FREDONNE.actif` | timing du décompte, base64, fallback WebKit |
| `tambour-batterie.html` | régénéré (mono-fichier) | ignoré par l’IPA ; **sans module natif** |
| `VERSIONING.md` | ce document | aucun |

**Non modifiés par le build 32** : `capacitor.config.json`, `Info.plist` généré par
`scripts/build-ipa.sh`, `controle.js` (déjà dans le build 31), `ui-base.js`,
`moteur.js`, MIDI, DJ, keypad.

### 3.4 API native ajoutée

| Méthode / événement | Rôle |
|---|---|
| `micStart({ nom, auto, sec, sr })` | verrouille la route, vérifie `micRouteOk`, démarre `AVAudioRecorder`, renvoie `{ ok, sr, sec }` |
| `micStop({ garder })` | arrête, lit le WAV en base64 (ou supprime si `garder:false`), renvoie `{ ok, data }` |
| `micNiveau` (événement) | `{ niveau, crete }` toutes les 100 ms pendant la prise/test |
| `entreeChoisie` / `entreeEtat` | **déjà dans le build 31** : choix et lecture de la route réelle |

### 3.5 Repli automatique

- Si `Capacitor.Plugins.TambourNatif.micStart` est absent (ancienne IPA ou HTML
  dans Safari), `natifRec()` est faux : la page reprend le chemin WebKit existant.
- `TESTER` utilise le natif si disponible ; sinon `ouvrirMicro` WebKit.
- Le code WebKit reste donc intact pour PC et pour les anciennes IPA.

### 3.6 Build 33 (projet) — keypad natif et niveau micro

Le keypad K16-N3 ne peut pas être lu par WebHID sur iPad. La solution retenue est
de le faire passer en **clavier HID standard** et de le lire avec `GCKeyboard` :

1. **Profil clavier dans le pad** : les 16 touches sont remappées en
   `F13–F24` + `PrintScreen / ScrollLock / Pause / Insert` (page HID 0x07) par
   [`outils/k16n3/remap_f13.ps1`](outils/k16n3/remap_f13.ps1). Le profil est
   persistant dans le pad. `-Restore` remet le profil consumer `0x0C10–0x0C1F`
   utilisé par WebHID sur PC.
2. **Lecture native** : `TambourNatifPlugin` observe `GCKeyboard.coalesced` et
   envoie l’événement `clavierNatif` (`{ code, pressed }`) à la page. Cela évite
   le bug WebKit 149054 (les `keydown` d’un clavier externe ne sont pas toujours
   transmis à WKWebView).
3. **Page** : `interface/entrees.js` déclare l’appareil `KEYPAD K16-N3 (NATIF)` et
   mappe les codes HID sur les notes **52–67** (F13–F24 puis les 4 touches).
   Sur PC, le même profil est lu en `keydown` (`CLAVIER USB`), donc le pad reste
   utilisable dans Chrome/Edge/Brave.
4. **Niveau micro** : `finaliserNatif` atténue automatiquement les prises dont la
   crête dépasse 0,9 (gain ramené à 0,8) — le dongle lavalier entrait un peu fort.

> Le build 33 n’est pas encore compilé. Il faut d’abord exécuter le remap sur le
> PC, puis pousser les sources et laisser Actions faire le run 34.

---

## 4. Validation

### 4.1 Automatique (faite ici, Windows)

```bash
node --check interface/ui-fredonne.js
node outils/verifier.js
python outils/fichier-unique.py
```

Attendu :

- `node --check` : aucune erreur ;
- vérificateur : `✓ app complète — 87 références HTML, 65 assets CSS, 68 scripts JS valides, 25 images utilisées.` ;
- `tambour-batterie.html` régénéré (~6,9 Mo).

**Non fait ici** : compilation Swift (Windows, pas de Xcode). Le build Actions doit
être vert avant de conclure.

### 4.2 Sur iPad — checklist d’acceptation

| # | Test | Attendu |
|---|---|---|
| 1 | Installer l’IPA du run **33** (build 32, artefact `TAMBOUR-BATTERIE-1.0-33`) | version/build visibles dans l’IPA |
| 2 | FREDONNE → MICRO → choisir « Microphone Lavalier Sans Fil » | l’entrée affichée reste le dongle |
| 3 | **TESTER** : parler dans le lavalier, puis dans l’iPad | le vumètre réagit au lavalier, pas (ou très peu) à l’iPad |
| 4 | **ENREGISTRER** 2 mesures en parlant dans le lavalier, iPad couvert | la prise contient la voix du lavalier |
| 5 | Rejouer la prise (ÉCOUTER) | on entend le lavalier |
| 6 | Refaire 3 prises, changer d’écran, revenir | l’entrée ne revient pas au micro iPad |
| 7 | Passer en arrière-plan puis revenir pendant une prise | la prise va au bout / se termine proprement |
| 8 | DJ / vinyle, lecture TAMBOUR normale | pas de régression de session |
| 9 | Keypad K16-N3 | build 32 : erreur HID attendue ; build 33 : voir §4.3 |

### 4.3 Keypad K16-N3 — checklist build 33

1. Sur le PC, pad branché et SDTech Options fermé :
   `powershell -File .\outils\k16n3\remap_f13.ps1` (sauvegarder avant avec
   `k16n3_lab\make_backup.ps1`).
2. Dans Chrome/Edge/Brave, ouvrir TAMBOUR : les 16 touches doivent produire les
   notes **52–67** sur l’appareil `CLAVIER USB` (vérifier dans RÉGLAGES › MIDI).
3. Installer l’IPA du run **34** (build 33) puis brancher le pad sur l’iPad
   (adaptateur Lightning/USB-C selon le modèle).
4. Dans TAMBOUR, les 16 touches doivent produire les mêmes notes sur l’appareil
   **`KEYPAD K16-N3 (NATIF)`** (événement `clavierNatif`).
5. Si seules 12 touches répondent : les 4 dernières (PrintScreen/ScrollLock/
   Pause/Insert) ne sont pas remontées par `GCKeyboard` ; le signaler pour
   choisir un autre jeu de 4 usages.
6. `-Restore` remet le profil consumer WebHID pour le PC :
   `powershell -File .\outils\k16n3\remap_f13.ps1 -Restore`.

### 4.4 Critère d’acceptation principal

> avec le dongle choisi, **le signal enregistré et le vumètre** viennent du dongle,
> même si Voice Memos est fermé et même après un aller-retour dans l’app.

---

## 5. En cas de bug — arbre de décision

### 5.1 Le build Actions échoue

1. Lire l’erreur `xcodebuild` (onglet **Compiler l’IPA**).
2. Les points sensibles du build 32 sont dans
   `TambourNatifPlugin.swift` : `AVAudioRecorder`, `kAudioFormatLinearPCM`,
   `AVAudioSession.Port.bluetoothLE`, `estExterne`, `micStart`/`micStop`.
3. **Rollback minimal** : remettre le fichier Swift du build 31 (voir §5.5).
   La page détecte `micStart` absent (`natifRec()` faux) et repasse en WebKit :
   l’IPA compile à nouveau, mais le bug du micro lavalier revient.
4. Si l’erreur est côté JS (`verifier` ou `node --check`), corriger
   `interface/ui-fredonne.js` ; le reste de l’app n’est pas touché.

### 5.2 `micStart` renvoie « MICRO EXTERNE NON TROUVÉ PAR iOS · DISPO : … »

Le message liste les entrées vues par `AVAudioSession.availableInputs`.

> Depuis le correctif §12, ce message ne doit plus apparaître quand le lavalier est
> simplement débranché : la prise bascule sur le micro de l’iPad. S’il apparaît
> encore, l’IPA installée n’a pas le correctif (§12.6) ou aucun micro n’est
> disponible.

- Si le dongle **n’est pas** dans la liste : iOS ne le présente pas comme entrée
  dans cette catégorie/mode. Vérifier `category` / `.allowBluetooth` /
  `availableInputs` ; essayer un mode `.voiceChat` ou `.videoChat` (à faire dans
  une itération dédiée, pas en aveugle).
- Si le dongle **est** dans la liste sous un autre nom/type : ajouter le nom ou le
  type dans `portMicro` / `estExterne` (USB, HFP, headset, lineIn, LE).
- Si la liste est vide : problème de permission micro ou de session ; vérifier
  que l’app a bien la permission (Réglages iPad → TAMBOUR) et relancer.

### 5.3 La prise se fait mais l’audio est encore celui de l’iPad

Le build 32 ne passe plus par WebKit pour la prise : si ce symptôme persiste,
c’est `AVAudioRecorder` qui n’a pas pris la bonne route.

1. Vérifier que `micStart` a été appelé (message d’erreur ou non).
2. Ajouter temporairement dans `micStart` un log de
   `currentRoute.inputs` **après** `record()` ; si l’entrée est `BuiltInMic` alors
   que le lavalier est branché, la route n’a pas suivi : re-tenter
   `setPreferredInput` ou vérifier la catégorie. Depuis §12, `BuiltInMic` est normal
   si le lavalier a été débranché (repli `micRepli`).
3. Vérifier que le dongle n’est pas un périphérique **A2DP seul** (pas de micro) :
   il doit apparaître en HFP/headset/USB.
4. En dernier recours : build 31 + dictaphone pour confirmer que le dongle est
   toujours fonctionnel.

### 5.4 Le vumètre TESTER ne bouge pas

- Le test natif passe par `micStart` + `micNiveau` ; `lierNiveau()` est appelé au
  premier test/prise.
- Vérifier que `M.testNatif` est vrai et que `vuActif` l’inclut.
- Si `micStart` a été refusé, le message du §5.2 s’affiche.

### 5.5 Rollback

#### A. Réinstaller le build 31 (le plus simple)

- Actions → [run 31](https://github.com/y2f6wttndr-lab/PROTOPORTRAIT/actions/runs/48823858960) → télécharger `TAMBOUR-BATTERIE-1.0-31` ;
- ou utiliser `C:\Users\azerty\Downloads\TAMBOUR-BATTERIE-1.0-31.zip` ;
- resigner et installer.

#### B. Revenir aux sources du build 31

```bash
git fetch origin
git checkout 471de970fb8216cf4639d8b61e8a84a696bbcc94 -- \
  interface/ui-fredonne.js \
  plugins/tambour-natif/ios/Sources/TambourNatifPlugin/TambourNatifPlugin.swift
# puis reconstruire
bash scripts/build-ipa.sh
```

#### C. Revert du commit build 32

Le build 32 est le commit `5e2ca61a9b49305a17bb11f1dee42479545b9f9c`.

```bash
git revert 5e2ca61a9b49305a17bb11f1dee42479545b9f9c
git push origin main          # relance Actions (run suivant)
```

#### D. Revenir uniquement au chemin WebKit (sans toucher au natif)

Si seul l’enregistrement natif est en cause, remettre **uniquement**
`interface/ui-fredonne.js` du build 31 : `natifRec()` devient faux, la prise
repasse par WebKit. Le verrou natif du build 31 reste en place.

> **Ne pas tester le correctif natif dans `tambour-batterie.html` ouvert dans
> Safari** : ce fichier n’a pas Capacitor, donc pas de `micStart`/`micStop`.
> Le comportement observé y sera toujours celui de WebKit.

### 5.6 Session bloquée en « enregistrement » après une prise

- `finaliserNatif` appelle `entreeChoisie({ on:false })` puis `session(false)`.
- Si une exception saute avant ces appels, relancer l’app ou utiliser
  RÉGLAGES → SESSION / le filet `sessFix` (il repasse en lecture si aucune entrée
  ne sert).
- Vérifier que `micActif` est bien remis à `false` côté Swift.

### 5.7 Le keypad ne répond toujours pas (build 33)

1. **Vérifier le profil du pad** : sur PC, les touches doivent produire F13–F24
   (et les 4 autres). Si ce n’est pas le cas, le remap n’a pas été appliqué :
   relancer `outils/k16n3/remap_f13.ps1`, vérifier que SDTech Options est fermé
   et que le pad est bien le `36AE:2475`.
2. **PC** : ouvrir TAMBOUR dans Chrome/Edge/Brave, `RÉGLAGES › MIDI` doit voir
   `CLAVIER USB` ; les touches doivent allumer les notes 52–67. Si le PC ne les
   voit pas, le problème est le profil du pad, pas l’iPad.
3. **iPad** : l’appareil `KEYPAD K16-N3 (NATIF)` doit apparaître ; les événements
   `clavierNatif` sont envoyés par `GCKeyboard`. Si l’appareil n’apparaît pas,
   vérifier que le pad est bien un clavier HID (F13) et rebrancher.
4. **12 touches sur 16** : PrintScreen/ScrollLock/Pause/Insert ne sont pas
   toujours remontés par iPadOS. Choisir un autre jeu de 4 usages (numpad,
   F1–F4, etc.) et mettre à jour `CODES_NATIFS` + `TOUCHES` + le script.
5. **Retour au profil PC** : `remap_f13.ps1 -Restore` (consumer 0x0C10–0x0C1F).

---

## 6. Journal des versions

| Build | Date | Auteur | Contenu | Résultat |
|---|---|---|---|---|
| 31 | 2026-12-11 20:20 | — | verrou natif de route + persistance `ST.fre` | run 31 **succès** ; micro lavalier revient à l’iPad ; HID keypad attendu |
| 32 | 2026-12-11 21:20 | — | **enregistrement natif** `AVAudioRecorder` + test natif | run 33 **succès** (artefact `…-33`) ; **micro OK** (un peu fort), keypad toujours absent |
| 33 (pad) | 2026-12-11 21:45 | — | keypad `GCKeyboard` + remap F13–F24, atténuation micro | **à pousser / compiler** (run 34) |
| 34 (DJ) | 2026-12-12 00:00 | — | **module DJ** : maître/esclave (SYNC du cross = choix du maître), départ/arrêt commandés, lecture calée, CUE = retour au point (appui long = poser), `⟲` retour au début, hot cue qui joue, forme d'onde du live TAMBOUR sans routage (§11) | vérifié ici (`verifier.js`, `fichier-unique.py`, rendu Edge) ; **à compiler** |
| 34 · micro | 2026-12-13 16:45 | — | **repli micro** : lavalier débranché → micro de l’iPad, choix remis à AUTO, route réelle annoncée à la page, prise/test relancés (§12) | vérifié ici (`node --check`, `verifier.js`, `fichier-unique.py`) ; **à compiler** |

À chaque nouveau build, ajouter une ligne et mettre à jour le tableau du §1.

---

## 7. Modèle de rapport de bug

Copier-coller dans une issue ou un message :

```text
Build TAMBOUR : 32 (run Actions n° …)
iPad : modèle / iPadOS …
Dongle : Microphone Lavalier Sans Fil (ou autre)
Écran : SAMPLER → FREDONNE → MICRO
Action : TESTER / ENREGISTRER / ÉCOUTER
Message exact :
  ex. « MICRO EXTERNE NON TROUVÉ PAR iOS · DISPO : … »
  ex. « LECTURE DE LA PRISE IMPOSSIBLE »
Symptôme : le vumètre / la prise vient de l’iPad, silence, coupure, crash…
Reproductible : oui/non, à chaque prise ?
Fichier joint : capture d’écran ou courte vidéo
Log Xcode / Actions : copier la ligne d’erreur
```

---

## 8. Limites connues

- **WebKit 211192** : `getUserMedia` peut annoncer le bon micro et capturer le
  micro interne. C’est pour cela que la prise FREDONNE est désormais native.
- **Base64** : une prise de 30 s à 24 kHz mono 16 bits pèse ~1,44 Mo, soit ~1,9 Mo
  en base64. Si la mémoire pose problème, réduire `sec` ou le taux dans
  `micStart` / `enregistrerNatif`.
- **Permission micro** : au premier lancement, iOS demande l’autorisation ;
  accepter, puis relancer le test si `micStart` a été refusé avant l’accord.
- **Bluetooth HFP** : quand l’entrée HFP est choisie, iOS bascule aussi la sortie
  sur l’accessoire. C’est normal (même comportement que Voice Memos).
- **Keypad K16-N3** : WebHID est absent sur iPad ; le keypad reste PC
  (Chrome/Edge/Brave) ou nécessite un pont MIDI/natif. Ce n’est pas une
  régression du build 32.
- **Calibrage batterie** : le test de 2 s de `calibrer()` passe encore par
  `ouvrirMicro` (WebKit) ; les prises d’apprentissage, elles, passent par le natif.
  À uniformiser dans un prochain build si le test au lavalier est nécessaire.

---

## 9. Déclencher le prochain build

Le build 32 est **poussé** (commit `5e2ca61a…`) et le run 33 a réussi.
Le **build 33 (keypad)** est en préparation dans l’arbre de travail :

- `interface/entrees.js` — 4 touches de plus et écoute `clavierNatif` ;
- `plugins/tambour-natif/.../TambourNatifPlugin.swift` — pont `GCKeyboard` ;
- `interface/ui-fredonne.js` — atténuation des prises trop fortes ;
- `outils/k16n3/remap_f13.ps1` + `k16_hid.ps1` — profil clavier du pad ;
- `VERSIONING.md` — ce document.

Avant de pousser :

```bash
git status
```

Puis :

```bash
git add VERSIONING.md interface/entrees.js interface/ui-fredonne.js \
  plugins/tambour-natif/ios/Sources/TambourNatifPlugin/TambourNatifPlugin.swift \
  outils/k16n3/remap_f13.ps1 outils/k16n3/k16_hid.ps1
git commit -m "build 33 — keypad natif GCKeyboard + atténuation micro FREDONNE"
git push origin main
```

- Le workflow **IPA — TAMBOUR BATTERIE** se relance sur `main` ; le numéro de run
  suivant sera **34** (le 33 est déjà consommé) et produira
  `TAMBOUR-BATTERIE-1.0-34`.
- Avant de tester sur iPad, exécuter le remap sur le PC :
  `powershell -File .\outils\k16n3\remap_f13.ps1` (pad branché, SDTech Options
  fermé). `-Restore` remet le profil WebHID PC.
- Si le keypad ne répond toujours pas sur iPad, vérifier que `GCKeyboard` voit le
  pad (le profil F13 doit être actif) avant de modifier le code.

### 9.1 Hygiène du dépôt

Le commit `5e2ca61a` a ajouté par erreur `.tmp/ipa31/` (extraction de l’IPA 31 :
`App.bin`, `controle.js`, etc.). Ces fichiers ne doivent pas être versionnés :

```bash
git rm -r --cached .tmp/ipa31
printf '\n# extractions et essais locaux\n.tmp/\n' >> .gitignore
git add .gitignore
git commit -m "chore: ignorer .tmp (extractions d’IPA et essais)"
```

Le dossier local peut rester sur le disque ; il ne sera plus poussé.

---

## 10. Références

- Dépôt : <https://github.com/y2f6wttndr-lab/PROTOPORTRAIT>
- Actions : <https://github.com/y2f6wttndr-lab/PROTOPORTRAIT/actions>
- Bug WebKit 211192 : <https://bugs.webkit.org/show_bug.cgi?id=211192>
- Bug WebKit 284617 (micro préféré) : <https://bugs.webkit.org/show_bug.cgi?id=284617>

---

## 11. Build 34 — module DJ : maître/esclave, CUE, forme d'onde TAMBOUR

### 11.1 Ce qui n'était pas clair (état du build 33)

| Élément | Comportement d'avant | Pourquoi c'était ambigu |
|---|---|---|
| `▶` | bascule lecture/pause | rien n'indiquait **quand** le morceau allait partir ni s'il était calé |
| `CUE` | posait le point **ou** y revenait selon l'état | le point n'était **dessiné nulle part** sur les formes d'onde |
| `SYNC` (platine) | suivait TAMBOUR, et **annulait** `TAMBOUR SUIT` au passage | la relation maître/esclave changeait toute seule, sans le dire |
| `TAMBOUR SUIT` (centre) | NON / A / B | l'intitulé décrit l'inverse de la relation réelle (qui commande qui) |
| pas de bouton `SYNC` au centre | — | on ne pouvait pas choisir le maître depuis le crossfader |
| source `TAMBOUR` | annonçait « le crossfader règle son niveau » | faux depuis le nouveau moteur : le plan `dj.tam/tdry/tfx` n'est **pas monté** |

### 11.2 Modèle retenu : un maître, des esclaves

```
        MAÎTRE (un seul)                     ESCLAVES
  ┌───────────────────────────┐      ┌──────────────────────────────┐
  │ TAMBOUR (défaut)          │      │ platine A et/ou B en SYNC    │
  │ platine A                 │ ───► │ tempo   : ratio du maître    │
  │ platine B                 │      │ phase   : PLL (fil audio)    │
  └───────────────────────────┘      │ départ  : calé, jamais libre │
                                     │ arrêt   : suit le maître     │
                                     └──────────────────────────────┘
```

- **Le choix du maître** est la touche `SYNC` du crossfader : appui = maître suivant
  (TAMBOUR → A → B), appui long = menu clair. Sous la touche : `T`, `A` ou `B`.
- **Le `SYNC` d'une platine** ne fait plus qu'une chose : la rendre **esclave** du
  maître. Mettre `SYNC` sur la platine maître la dégrade en esclave : le maître
  repasse à TAMBOUR (une seule autorité, jamais de platine qui se suit elle-même).
- Une platine en source **TAMBOUR** n'est jamais un maître de platine : elle ne
  peut pas être esclave, et c'est le transport de TAMBOUR qui commande.
- Le tempo des esclaves vient de `djMasterTempo()` (et non plus de `S.bpm`) : quand
  le maître est une platine, l'esclave prend **son** tempo réellement entendu.
- Quand le maître est une platine, l'**horloge de phase** envoyée au fil audio
  (`tb-deck`) est celle de SA grille (`postClkDj`), plus celle du séquenceur : un
  esclave de A reste calé même quand TAMBOUR est à l'arrêt.

### 11.3 Lecture automatique en SYNC

```
  ▶ sur un esclave, maître ARRÊTÉ   → ARMÉ (aucun son) ; rien ne part
  ★ le maître lance (▶ TAMBOUR / ▶ A)
  → l'esclave armé part à son tour, POSÉ EN PHASE (djAlign) : rien à rattraper
  ▶ (ou ⏸) ensuite sur l'esclave    → libre, mais chaque départ reste CALÉ
  ★ le maître s'arrête              → les esclaves s'arrêtent, position gardée
```

- `djAlign(k, vers)` choisit la position du morceau dont le **temps tombe en phase**
  avec le maître, au plus près de la position voulue (au pire ½ temps d'écart).
- Le même calage sert au **départ**, aux **hot cues**, au **CUE** et au **retour au
  début** : plus de « je lance puis je pousse le disque pour recaler ».
- `▶` sur une platine **armée** annule l'attente.

### 11.4 CUE, HOT CUE, RETOUR AU DÉBUT

| Touche | Geste | Effet |
|---|---|---|
| `CUE` | appui | **ramène** au point sélectionné et met en pause (au vinyle : pose le point à l'aiguille) |
| `CUE` | appui long | **pose** le point ici (aimanté sur la grille) — la touche s'allume |
| `HOT CUE` 1–8 | appui | saute au point et **démarre le son** (pad vide : pose le point puis joue) |
| `⟲` | appui | **retour au début** du morceau ; la lecture continue si elle tournait (posé sur le premier temps **en phase** quand la platine est en SYNC) |
| `GRILLE ›` | — | inchangé : début de mesure, temps fort, quantification, ½ / ×2 |

Le point de cue est enfin **visible** : fanion vert `C` sur la forme d'onde
défilante et trait vert vertical sur la vue d'ensemble. Actions MIDI/SMC
correspondantes : `djsetpoint:k` (poser), `djhome:k` (début), `djmaster:-1|0|1`,
`djsync:k`, `djcue:k`, `djplay:k` (toutes apprenables, règle 8).

### 11.5 Platine TAMBOUR : le graphe, et rien d'autre

Le son de TAMBOUR ne passe **pas** par les platines : il sort par son propre
chemin (mixage master). La platine en source `TAMBOUR` :

- affiche la **forme d'onde du live** (graves rouges / médiums verts / aigus bleus)
  défilée sous la tête de lecture, avec la **grille du séquenceur** (temps, mesures) ;
- lit cette forme d'onde sur `G.an` (**master.vu**, l'analyseur déjà posé sur la
  sortie master) : on ne fait que **regarder** le signal, aucun nœud n'est ajouté
  au chemin du son, aucun gain n'est touché ;
- n'ajoute **aucun** son : ses deux gains (`vg`, `xg`) sont fermés pour cette source,
  son volume et le crossfader ne peuvent donc pas l'atténuer ;
- garde ses pads sur les 16 `PATTERNS`.

Le code mort de l'ancien aiguillage (`LIVE.tam`, `LIVE.tdry`, `LIVE.tfx`, jamais
présents dans `buildGraph`) a été retiré de `djXf` : il laissait croire que le
crossfader réglait le niveau du live.

### 11.6 Fichiers modifiés (build 34)

| Fichier | Changement |
|---|---|
| `moteur/moteur.js` | `[MAÎTRE / ESCLAVE]` : `djIsMaster`, `djSlave`, `djMasterRun`, `djMasterTempo`, `djMasterPhase`, `djAlign` ; `djStartSync`, `djPlay` (armement + départ calé), `djCue`/`djCueSet`/`djHome`, `djFollow`, `djSync`, `djSrc`, `djPad` (hot cue qui joue), `djBend` (recale sur la phase du maître), `postClkDj` (horloge du maître-platine), `djTick` (transitions départ/arrêt + horloge + `djLiveTick`), `djXf` (nettoyage), `djLive`/`djLiveTick` (anneau 32 s du live), API `master`/`masterAt`/`masterRun`/`masterTempo`/`armed`/`align`/`home`/`cueSet`/`live` |
| `moteur/engine/worklet.js` **et** `moteur/synthe-worklet.js` | `tb-deck` : `o.jump` = départ à pleine vitesse (le départ calé ne subit plus la montée en régime de 120 ms) |
| `interface/ui-dj.js` | touche `⟲`, `CUE` (appui long = poser), `SYNC` du crossfader = **choix du maître** (+ menu), bandeau `MAÎTRE : … · EN LECTURE / À L'ARRÊT`, états `MAÎTRE / SUIT / ARMÉ`, forme d'onde du live + sa grille, marqueur `C`, BPM du live |
| `interface/controle.js` | actions `djmaster`, `djhome`, `djsetpoint` + libellés MIDI |
| `interface/ui-duo.js` | infobulle du `SYNC` (suit le maître) |

### 11.7 Vérification faite ici (Windows)

```bash
node outils/verifier.js          # ✓ app complète — 68 scripts JS valides
python3 outils/fichier-unique.py # tambour-batterie.html 6,91 Mo
```

Rendu contrôlé dans Edge (`--headless`, captures `1180 × 820`) sur un harnais qui
charge un WAV de test sur la platine B, met A en `TAMBOUR` et active `SYNC`, puis joue
**17 assertions** sur l'état du moteur — **17 / 17 OK** :

```
OK  maître = TAMBOUR après source TAMBOUR [-1]
OK  SYNC refusé sur la platine TAMBOUR [0]
OK  maître = platine refusé sur une platine TAMBOUR [-1]
OK  B est esclave
OK  B ARMÉ (maître arrêté) [arm=1 play=0]
OK  ▶ sur une platine armée annule l'attente [arm=0]
OK  B parti tout seul au départ du maître [play=1 arm=0]
OK  djAlign pose la phase du maître [écart=0,0000 t]
OK  B arrêté avec le maître [play=0]
OK  B ne repart PAS tout seul [play=0]
OK  ▶ B le relance, calé [écart=0,000 t]
OK  point posé près de la lecture [cue=0.50 pos=0.42]
OK  CUE ramène au point [pos=0.42 cue=0.50]   (0,42 = premier temps en phase)
OK  CUE met en pause [play=0]
OK  touche CUE allumée (point posé)
OK  RETOUR AU DÉBUT : tête au début [pos=0.43]
OK  RETOUR AU DÉBUT : la lecture continue [play=1]
```

> Deux défauts trouvés par ces essais et corrigés : `djAlign` perdait la phase au bord
> du morceau (temps recalé hors de [0, durée] → ramené au début, donc **faux** de 0,3
> temps) ; et le démarrage doux de 120 ms de la platine faisait arriver le premier temps
> en retard — le départ calé passe maintenant par `jump` (pleine vitesse dès le premier
> échantillon).

### 11.8 À valider sur iPad

1. Platine A = `TAMBOUR`, platine B = un FLAC/MP3, `SYNC` sur B.
2. `▶` TAMBOUR : B part **seule** au bon endroit, sans pousser le disque.
3. `⏸` TAMBOUR : B s'arrête. `▶` TAMBOUR : B **ne repart pas** (voulu) — `▶` B la
   relance calée.
4. `▶` B alors que TAMBOUR est à l'arrêt : B affiche `ARMÉ`, aucune sortie.
5. `CUE` en lecture : retour au point vert + pause. Appui long : point posé ici.
6. `HOT CUE` 1 : saute et **joue**.
7. `⟲` en lecture : le morceau repart du début, toujours calé.
8. Le niveau du live TAMBOUR ne bouge **pas** quand on bouge le crossfader ou le
   volume de la platine A (le graphe seul change).

### 11.9 Retour en arrière

Le build 34 ne touche ni le graphe audio, ni le moteur de rendu, ni le module
natif : un retour au build 33 se fait en reprenant les trois fichiers
(`moteur/moteur.js`, `interface/ui-dj.js`, `interface/controle.js`) puis
`python3 outils/fichier-unique.py`. Le comportement du build 33 reste décrit au §2.

---

## 12. Correctif micro — le lavalier débranché rend la main au micro de l’iPad

### 12.1 Symptôme (builds 32 à 34)

- Lavalier choisi dans **SAMPLER → FREDONNE → MICRO**, puis débranché : `TESTER` et
  `ENREGISTRER` échouent ou restent muets, avec un message du type
  « MICRO EXTERNE NON TROUVÉ PAR iOS · DISPO : … » ; le vumètre reste à zéro.
- Le micro de l’iPad **ne revient pas** tout seul : l’écran continue d’afficher le
  dongle choisi, et la prise suivante retente le port disparu.

### 12.2 Cause

1. `micStart` (Swift) n’acceptait que deux cas : `micRouteOk()` vrai, ou une entrée
   externe déjà active. Avec **seulement le micro interne**, `micRouteOk()` était
   faux (la branche AUTO exigeait un port externe) : la prise était refusée.
2. Le verrou natif (`micNom` / `micType`) n’était jamais lâché quand l’appareil
   disparaissait ; la page gardait un `deviceId` mort et l’affichait.
3. Aucun événement ne prévenait la page du changement de route : l’étiquette de
   l’onglet MICRO n’était relue que lorsqu’un flux WebKit était ouvert (`M.st`),
   ce qui n’est pas le cas de la prise native.

### 12.3 Ce que fait le correctif

#### Côté natif — `TambourNatifPlugin.swift`

| Ajout | Rôle |
|---|---|
| `micRouteOk` / `appliquerMicro` | AUTO **sans appareil externe** = micro de l’iPad valable ; `setPreferredInput(nil)` relâche une préférence morte |
| `verifierEntree` | l’entrée choisie n’est plus présentée par iOS → verrou lâché, `micRepli = true` |
| `micStart` | n’exige plus un micro externe : enregistre sur l’entrée courante (iPad compris) et renvoie `entree`, `externe`, `repli`, `voulu` |
| `audioRouteChanged` | sur `.oldDeviceUnavailable`, lâche le verrou et pousse l’événement `micRoute` à la page |
| `micFige` | pendant une prise, l’entrée ne change plus toute seule (un dongle rebranché attend la prise suivante) |
| `micStop` | renvoie aussi la route réelle (`entree`, `externe`, `repli`) |
| minuterie de niveau | si `AVAudioRecorder` s’arrête tout seul (micro retiré), émet `micFini { perdu: true }` |

#### Côté page — `interface/ui-fredonne.js`

| Ajout | Rôle |
|---|---|
| `ST.fre.entreeNom` | mémorise le **libellé** avec le `deviceId` ; le choix est retrouvé après un rebranchement |
| `choixNatif` / `choix` | choix mémorisé absent → retour à **AUTO** (le micro de l’iPad), avec un message |
| `basculerAuto` | remet le choix sur AUTO et le sauvegarde ; évite les messages en double |
| `etatMicroNatif` | affiche l’entrée **réelle** (externe ou iPad) et le repli ; reçoit `micRoute` et interroge `entreeEtat` |
| `micFini { perdu }` | finalise la prise en cours, ou relance le test sur le micro de l’iPad |
| flux WebKit `ended` | rouvre le micro de l’iPad sans attendre |
| aide de l’onglet MICRO | explique le repli et le retour du lavalier à la prise suivante |

### 12.4 Comportement attendu

| Situation | Attendu |
|---|---|
| Lavalier branché, TESTER | vumètre du lavalier, étiquette `… · EXTERNE` |
| Lavalier débranché pendant TESTER | le vumètre continue sur le micro de l’iPad, étiquette `… · IPAD · LAVALIER DÉBRANCHÉ`, choix remis à AUTO |
| Lavalier débranché avant TESTER / ENREGISTRER | la prise démarre sur le micro de l’iPad (plus de refus) |
| Lavalier rebranché | il reprend à la prise suivante (AUTO le choisit de nouveau) |
| Débranché pendant une prise | la prise est finalisée avec ce qui a été capté, ou se poursuit sur l’iPad si iOS bascule l’enregistreur |
| App sans module natif (Safari, fichier unique) | même repli, par le flux WebKit (`ended`) et AUTO |

### 12.5 Fichiers modifiés

- `plugins/tambour-natif/ios/Sources/TambourNatifPlugin/TambourNatifPlugin.swift`
- `interface/ui-fredonne.js`
- `VERSIONING.md` (ce document)
- `MODE-EMPLOI-DEV.md` / `.html` (§12.3.5, §25.2.8)
- `tambour-batterie.html` — régénéré

### 12.6 Vérification faite ici (Windows)

```bash
node --check interface/ui-fredonne.js
node outils/verifier.js
python3 outils/fichier-unique.py
```

Résultats : syntaxe JS OK, vérificateur **✓ app complète**, fichier unique régénéré.
La compilation Swift n’est pas possible sous Windows : le prochain run Actions doit
être vert avant de conclure.

### 12.7 À valider sur iPad

1. Lavalier choisi, `TESTER` : le vumètre suit le lavalier.
2. Débrancher le lavalier **pendant** le test : l’étiquette passe au micro de l’iPad
   et le vumètre doit continuer à réagir (parler vers l’iPad).
3. Débrancher puis `ENREGISTRER` : la prise se fait (voix de l’iPad), plus de message
   « MICRO EXTERNE NON TROUVÉ ».
4. Rebrancher : `TESTER` reprend le lavalier ; l’étiquette affiche `… · EXTERNE`.
5. Débrancher pendant une prise : la prise se termine proprement (message éventuel
   « MICRO DÉBRANCHÉ · PRISE ARRÊTÉE »), rien ne reste bloqué.
6. Quitter FREDONNE et revenir : l’entrée affichée est celle qui sert réellement.

### 12.8 Limites

- Un débranchement **en cours de prise** peut couper la fin de la prise : iOS arrête
  parfois lui-même l’`AVAudioRecorder`. Le correctif finalise sans bloquer ; il ne
  peut pas récupérer l’audio non enregistré.
- Le choix AUTO privilégie toujours un micro externe présent : pour enregistrer
  volontairement au micro de l’iPad avec le lavalier branché, choisir l’entrée iPad
  dans ENTRÉE.
- Le test de calibrage batterie passe encore par WebKit (§25.2.6) ; le repli y est
  assuré par le flux `ended`, pas par le natif.

### 12.9 Rollback

Le correctif ne touche que deux fichiers de code :

```bash
git checkout <commit-du-build-34> -- \
  interface/ui-fredonne.js \
  plugins/tambour-natif/ios/Sources/TambourNatifPlugin/TambourNatifPlugin.swift
python3 outils/fichier-unique.py
```

Sans le correctif, le comportement redevient celui des builds 32–34 : le micro de
l’iPad n’est plus accepté par `micStart` et le message « MICRO EXTERNE NON TROUVÉ
PAR iOS » revient après le débranchement du lavalier.

---

## 13. Demande du 14/12/2026 — neuf points (code de l’arbre de travail)

Cette passe répond à la liste envoyée par l’utilisateur. Elle a été **vérifiée en
navigateur** (Brave sans fenêtre, CDP) sur l’app réelle et le fichier unique
reconstruit, pas seulement relue.

| Point | Demande | Ce qui a changé |
|---|---|---|
| 1 | FREDONNE : mode LEGATO et mode STACCATO | `interface/ui-fredonne.js` : nouveau réglage **JEU** (NORMAL / LEGATO / STACCATO) dans l’onglet NOTES. Il ne modifie pas la prise : il change la durée **relue** de chaque note (`dureeDe`). LEGATO = la note tient jusqu’au début de la suivante (4 s au plus), STACCATO = un tiers de la durée mesurée (45 ms mini). Appliqué à la pré-écoute, au dessin du piano-roll, à **→ MOTIF** (`gt`) et au `.mid`. Action MIDI `fre:jeu:<mode>` |
| 2 | Les bulles d’info au clic | `interface/ui-base.js` : tout le code d’affichage des bulles est **supprimé** (plus de `.tipb`, plus de minuterie, plus de position) ; `hideTip()` reste en appel inerte. `interface/ui-reglages.js` : le réglage « BULLES D’AIDE » disparaît de RÉGLAGES › AIDE. Vérifié : 0 élément `.tipb` après 30 touchers de boutons |
| 3 | Le menu du clavier doit défiler | `interface/style.css` : le panneau TONALITÉ de l’écran CLAVIER défile (`.kb-mid .tn-scr .tonal`, `overflow-y:auto`, `touch-action:pan-y`) au lieu de couper les dernières rangées (TRANSPOSER et l’aide) par l’`overflow:hidden` du cadre |
| 4 | EFFETS : DELAY BBD, RÉVERB MASTER, BUS RETOUR remplacés par GROOVE/SWING, SON SIGNATURE, DÉMASQUAGE | `interface/params.js` : `PARAMS.FXPAGES` remis dans l’ordre **MASTERING · DELAY BBD · RÉVERB · MASTER · BUS BATTERIE · RETOURS**, puis les trois réglages généraux (GROOVE · SWING, SON SIGNATURE, DÉMASQUAGE), puis les deux pages d’envois. `interface/ui-effets.js` : les onglets de la page MOTEUR sont construits **depuis `PARAMS.FXPAGES`** (9 onglets, plus aucun codé en dur). `interface/controle.js` : `fx:#shuf` / `#grv` / `#galgo` / `#bpm` renvoient au réglage global — les potards de GROOVE · SWING étaient vides. `interface/style.css` : la colonne d’onglets partage sa hauteur (elle débordait à 9) |
| 5 | Le GATE n’est pas efficace, il doit couper la longueur des notes | `moteur/moteur.js` : nouveau `gateMul()` — le GATE (VANILLA, 16e barre) raccourcit **chaque note de chaque piste** (barre en bas = longueur écrite, en haut = 8 %). Appliqué au séquenceur (`gd`), aux couches (`layHits`), à l’arpège et **aux coups de batterie** (le coup est fondu et arrêté à la source : `drumHit` n’avait aucun note-off, d’où l’inefficacité). Le seuil du même geste, dans les trois worklets (`moteur/engine/worklet.js`, `moteur/synthe-worklet.js`, `moteur/tb-synth-module.js`), passe de −60…−6 dB à **−54…−6 dB** avec maintien 12 ms et relâche 18 ms (au lieu de 25/60 ms). Mesuré hors ligne : note tenue après relâche **−22 dB → −49 dB**, coup de batterie 150–300 ms **−20 → −40 dB** à fond |
| 6 | DJ : appui long sur la tranche d’effet → menu de choix | `interface/ui-dj.js` : le menu est extrait dans `menuEffet()`. Appui long sur le **nom** (comme avant) et, pour une **case vide**, sur la **barre** (une case vide n’a pas d’effet à tenir). La barre d’une case remplie garde son geste (intensité au doigt, HOLD). Vérifié : menu « CASE 1 · STRAWBERRY » avec les 17 effets + VIDE |
| 7 | Ajouter ROLL aux effets DJ | Déjà dans le moteur (`PFXN`, case 16 du worklet, `PARAMS.PFX`). Vérifié : ROLL est dans le menu de choix des 16 cases et se place (case 1 → ROLL, allumage OK) |
| 8 | Au démarrage, effets globaux à zéro sur les huit pistes | `moteur/moteur.js` : `defKit().pfxs` = `[0,0,0,0,0,0,0,0,1]` et `fixKit` met 0 pour une piste sans valeur ; `interface/ui-base.js` : au démarrage, les envois des 8 pistes sont remis en **DIRECT** (la ligne RETOURS reste aux effets). Vérifié : `TB.pfx.sends` = `[0,0,0,0,0,0,0,0,1]` après démarrage. Conséquence directe du point 5 : les effets de jeu ne colorent plus le mix au lancement, et le GATE agit quand même (il coupe à la source) |
| 9 | COUCHES : appui long pour enregistrer une automation | Le mécanisme existait (`ST.auLay`, `AUTO.holder`, `gridLong`/`gridTap`) ; il a été **vérifié de bout en bout** en navigateur : appui long = armement (case clignotante), un réglage bougé pendant la lecture écrit **18 valeurs dans la couche** (la base reste vide), appui court sur la case armée = « AUTOMATION ENREGISTRÉE · T1 · COUCHE 2 », appui court ensuite = « AUTOMATION COUCHE 2 COUPÉE » (bascule `want`), les courbes de la couche sont bien lues à la lecture (`AUTO.lanes`). Rien à corriger : la version testée par l’utilisateur est antérieure à ce mécanisme |

### 13.1 Fichiers touchés

```text
interface/params.js        ordre des pages globales + libellé du GATE
interface/ui-effets.js     onglets MOTEUR construits depuis PARAMS.FXPAGES
interface/controle.js      fx:#… → réglage global ; purge des bulles
interface/ui-base.js       démarrage : envois à zéro ; plus aucun code de bulle
interface/ui-reglages.js   plus de réglage « BULLES D’AIDE »
interface/ui-clavier.js    (rien : le défilement est en CSS)
interface/ui-fredonne.js   JEU NORMAL / LEGATO / STACCATO + durée effective
interface/ui-dj.js         menu d’effet par appui long, cases vides comprises
interface/style.css        défilement du panneau TONALITÉ, colonne d’onglets EFFETS
moteur/moteur.js           gateMul(), coups de batterie coupés, envois à zéro
moteur/engine/worklet.js   GATE : seuil et fermeture
moteur/synthe-worklet.js   idem
moteur/tb-synth-module.js  idem
VERSIONING.md              ce paragraphe
```

Les trois copies du worklet doivent rester identiques : `moteur/engine/worklet.js`
est le fichier fabriqué chargé en premier, les deux autres sont les replis
(`TB_WORKLET_TEXT` du fichier unique et `tb-synth-module.js`). L’assembleur
(`moteur-audio/outils/assembler.js`) n’est pas dans cette copie du dépôt : la
retouche a été faite à la main, à l’identique, dans les trois.

### 13.2 Vérifications faites ici (Windows, 14/12/2026)

```bash
node outils/verifier.js            # ✓ app complète — 90 références HTML, 70 scripts JS valides
python3 outils/fichier-unique.py   # tambour-batterie.html 7,27 Mo
```

Navigateur sans fenêtre (Brave, CDP) sur `index.html` **et** sur
`tambour-batterie.html` :

| Contrôle | Résultat |
|---|---|
| envois au démarrage | `[0,0,0,0,0,0,0,0,1]` |
| onglets de la page MOTEUR | MASTERING · DELAY BBD · RÉVERB · MASTER · BUS BATTERIE · RETOURS · GROOVE · SWING · SON SIGNATURE · DÉMASQUAGE · ENVOIS AUX EFFETS DE JEU · ENVOIS · JEU DES EFFETS (9/9 visibles, colonne non débordante) |
| potards GROOVE · SWING | SWING 12 % · GROOVE 35 % · GROOVE ALGO GROOVE 1 · TEMPO 120 BPM (avant : vides) |
| FREDONNE JEU | `gt` du motif : NORMAL `2,5 · 0,75 · 2` ; STACCATO `0,75 · 0,25 · 0,75` ; LEGATO `4 · 4 · 3` |
| GATE hors ligne | note tenue relâchée : −22 dB sans GATE, −49 dB GATE à fond ; coup de batterie 150–300 ms : −20 → −40 dB |
| panneau TONALITÉ | contenu 234 px pour 214 px visibles : il défile (TRANSPOSER atteignable) |
| bulles | 0 élément `.tipb` après 30 boutons touchés |
| DJ | menu de choix sur appui long (nom et case vide), 17 effets dont ROLL, ROLL plaçable et allumable |
| COUCHES | armement, écriture dans la couche (18 valeurs), arrêt + garde, bascule coupe/remet |

### 13.3 À valider sur le matériel

1. **SMC-Mixer** : les LED au-dessus des faders ne clignotent que si la position du
   fader est connue — bouger **une fois chaque fader** après le branchement
   (RÉGLAGES › MIDI › VOYANT DE PISTE = À CHAQUE NOTE, réglage avancé). Le boîtier
   ne sait faire clignoter ces voyants, pas les allumer fixes (§18.4.4).
2. **GATE tenu** : sur un motif de batterie, la barre haute doit hacher les coups ;
   sur une nappe, la note doit s’arrêter net à la fin de la longueur demandée.
3. **LEGATO** sur une prise FREDONNE réelle : les notes doivent s’enchaîner sans
   silence entre elles, et le motif écrit doit sonner lié au séquenceur.
4. **Envois** : au lancement, la ligne ENVOI AUX EFFETS est vide (DIRECT) ; monter
   T1 doit faire entrer la piste dans les effets de jeu.

---

## 14. Demande du 14/12/2026 — points 10 et 11

### 14.1 Point 10 — les LED du SMC au-dessus des faders clignotent à la note

Le mécanisme était **déjà en place** : `interface/midi.js` (`faderWant` /
`faderSync`, mode `notes`) renvoie à chaque note de la piste une valeur opposée au
fader puis sa position exacte, ce qui fait clignoter le voyant de la tranche ;
`ST.flash[i]` est posé sur chaque `on` / `hit` du moteur (`interface/ui-base.js`),
donc aussi bien pour le séquenceur que pour le doigt ou les couches.
Réglage : RÉGLAGES › MIDI (avancé) › **VOYANT DE PISTE** = À CHAQUE NOTE (défaut),
+ **DURÉE DE L’ÉCLAT** (150 ms par défaut).

Limite du boîtier, pas du logiciel : le SMC ne sait **que faire clignoter** ce
voyant, en comparant la valeur reçue à la position réelle du fader. Sans position
connue (fader jamais bougé depuis le branchement), il n’y a rien à comparer : le
voyant ne peut pas clignoter. Le clignotement de la touche **R** de la page
ÉDITION, lui, reste un repère d’écran (§16.3), il ne remplace pas les LED.

Ajout de cette passe : `midi.js` affiche **une fois** le message
« SMC · BOUGEZ CHAQUE FADER UNE FOIS : SON VOYANT POURRA ALORS CLIGNOTER À CHAQUE
NOTE » au moment où une note aurait dû faire clignoter un voyant dont la position
n’est pas connue. Aucun autre changement : le reste fonctionnait.

### 14.2 Point 11 — page CLAVIER : séquenceur 32 pas

Nouveau mode de la page ■3 CLAVIER (`interface/pages.js`, `D.clav`) :

| Geste | Effet |
|---|---|
| `SHIFT` + `S` (depuis le clavier) | Les 32 boutons deviennent les **pas 1–32** de la piste choisie : ■ = 1–8, R = 9–16, S = 17–24, M = 25–32 |
| appui sur un pas | Allume / éteint le pas ; au-delà de la longueur de la piste, la piste s’allonge (par 8 pas, comme la matrice de l’écran) |
| `SHIFT` + `S` (dans le séquenceur) | **Pas 33–64** (page 2) ; encore : retour aux pas 1–32 |
| `SHIFT` + `M` | Rend le **clavier 32 notes** (mode par défaut de la page) |

Voyants : pas allumé = voyant allumé, **pas en cours de lecture = clignotement**.
Le titre des rangées et la ligne d’aide suivent le mode (`PAS 1–8`, `PAS 9–16`…),
et la molette d’écran affiche `SÉQ. 32 PAS · T6 · 1–32 / 16 · SHIFT+S PAS 33–64 ·
SHIFT+M CLAVIER`. Le mode est gardé d’un lancement à l’autre (`ST.clavSeq`,
`ST.clavSeqPage`, enregistrés avec l’interface). `⏩` garde son rôle (armer la piste).

Vérifié en navigateur, sur `index.html` **et** sur le fichier unique : entrée par
`SHIFT+S`, quatre pas allumés (1, 9, 17, 25) → 4 voyants, pas 9 éteint → 3 voyants,
`SHIFT+S` → page 33–64 et pas 33 allumé (longueur 32 → 40), `SHIFT+M` → clavier
(`M: OCTAVE 4 (AIGU)`, `■: OCTAVE 1 (GRAVE)`).

### 14.3 Fichiers touchés par les points 10 et 11

```text
interface/midi.js     une fois : message « bougez chaque fader » (point 10)
interface/pages.js    D.clav : mode séquenceur 32 pas, SHIFT+S / SHIFT+M, voyants
interface/controle.js ST.clavSeq / ST.clavSeqPage (défauts + sauvegarde)
MODE-EMPLOI-DEV.md    §16.4 (page 3 CLAVIER) · rappel des voyants de fader
```

---

## 15. Demande du 14/12/2026 — l’envoi BBD/réverb doit suivre le fader

Constat sur la page MIXEUR : **T5 à 0 %** (fader en bas, touche MUTE éteinte) et le
delay BBD restait audible. La tranche prenait son envoi **avant** le fader
(`ins → send`), donc une piste à 0 % continuait d’alimenter le BBD et la réverb.
Les pastilles **ENVOI AUX EFFETS** n’ont rien à voir : elles aiguillent le bus des
effets de jeu, pas l’ENVOI FX vers le delay/réverb.

| Fichier | Changement |
|---|---|
| `moteur/engine/tambour-audio.js` | le départ `send` est pris après `lvl` (`lvl → send`) : **post-fader**, toujours pré-pan. Le VU reste post-pan. |
| `interface/ui-base.js` | commentaire de démarrage corrigé : les pastilles à zéro coupent le bus des effets de jeu, pas l’ENVOI FX vers le BBD/réverb. |
| `DESCRIPTIF-TECHNIQUE-ASCII.md` | schéma de la tranche et notes « pré-fader » mis à jour. |
| `tambour-batterie.html` | reconstruit (`outils/fichier-unique.py`) ; `outils/verifier.js` ✓. |

Mesure hors ligne (`TB.render`, T5 seul, envoi 0,6, BBD ret 1, réverb ret 0,9) :

| Version | Fader 0 % | Fader 70 % |
|---|---|---|
| avant (pré-fader) | RMS 0,0511 · crête 0,347 | RMS 0,0754 · crête 0,423 |
| après (post-fader) | RMS 0,00008 · crête 0,0017 | RMS 0,0678 · crête 0,429 |

Le fader à 0 % coupe désormais l’envoi. À fader égal, l’envoi est un peu plus
faible qu’avant (il suit la loi du fader) : remonter l’ENVOI FX ou le retour du
delay/réverb compense.

Limite : la touche **M** (sourdie) reste un mute de séquenceur ; elle n’empêche pas
une note tenue ou jouée en direct d’alimenter l’envoi. Une vraie sourdine de voie
(gain de mute avant l’envoi + notes tenues/directes) reste à faire si demandé.

---

## 16. Demande du 14/12/2026 — appui long sur le nom d'une barre d'effets ; ROLL dans la liste

Dans l'écran **EFFETS** de TAMBOUR, les 16 barres STRAWBERRY / VANILLA sont
désormais **16 cases d'effet**. Un **appui long sur le nom de l'effet, en bas de la
barre**, ouvre la liste des **17 effets du moteur**, **ROLL compris**. ROLL n'est plus
réservé aux listes FX DJ du mode DÉVELOPPEUR : il s'installe dans n'importe quelle barre.

| Fichier | Changement |
|---|---|
| `moteur/moteur.js` | `PFX.slot` (case → effet, 16 entrées), `pfxSlotFix()` (table valable : 0–16, sans doublon, toutes les cases remplies), `pfxEffect()`, `pfxName()`, `pfxPlace()` ; `pfxSet()` envoie l'**indice de l'effet choisi** au processeur (et non plus l'indice de la case) ; `gateMul()` retrouve la case qui porte GATE (effet 15) ; `toJSON()` sauvegarde `pfxl`, `load()` le relit (un ancien projet sans `pfxl` repart sur l'ordre par défaut 0–15) ; API `TB.pfx.place/effect/name/slot` |
| `interface/ui-effets.js` | appui long sur `.fxb-name` → menu de 17 effets (titre `BARRE n · STRAWBERRY/VANILLA`) ; la barre affiche le nom, le type et les graduations de l'effet choisi ; échange si l'effet est déjà ailleurs, sinon remplacement ; les barres concernées s'arrêtent ; info « effets en cours » et infobulles suivent l'affectation |
| `interface/modes.js` | `PFXC.forget(k)` : oublie le doigt / le maintien d'une case dont l'effet vient de changer |
| `interface/controle.js`, `automation.js`, `pages.js`, `ui-dj.js`, `ui-reglages.js`, `ui-learnlock.js`, `ui-perso.js` | libellés des commandes, du SMC, des actions MIDI et de l'automation : ils montrent le nom de l'effet **actuellement dans la case** ; les étiquettes FX et les listes de choix DJ / développeur gardent bien les 17 effets |
| `interface/style.css` | `.fxb-name` : curseur, `touch-action` et `user-select` ; retour visuel pendant l'appui long |
| `MODE-EMPLOI-DEV.md`, `MODE-EMPLOI-DEV.html` (§8), `DESCRIPTIF-TECHNIQUE-ASCII.md` | l'écran EFFETS, l'appui long, ROLL et GATE mobile |
| `tambour-batterie.html` | reconstruit (`outils/fichier-unique.py`) ; `outils/verifier.js` ✓ |

### 16.1 Comportement retenu

- Si l'effet choisi est **déjà sur une autre barre**, les deux barres **s'échangent**
  (comme les cases FX DJ).
- S'il n'est sur aucune barre (ROLL au départ), il **remplace** celui de la barre ; le
  remplacé redevient libre. 16 barres pour 17 effets : un effet reste donc toujours hors
  des barres (par défaut, ROLL).
- Les deux barres concernées **s'arrêtent** (`on = 0`) ; la position de hauteur de
  chaque barre est gardée. On ne change pas d'effet en laissant un son tourner par
  surprise.
- La table **n'entre pas dans l'historique annuler / rétablir** (elle est gardée avec
  le projet comme la table DJ) ; l'ordre par défaut est `[0,1,…,15]`.
- Le processeur audio (`tb-pfx`) connaissait déjà les 17 effets (case 16 = ROLL) : les
  trois copies du worklet ne changent pas.

### 16.2 Vérifications faites ici (Windows, 14/12/2026, Edge headless + CDP)

Sur `index.html` **et** sur `tambour-batterie.html` reconstruit :

| Contrôle | Résultat |
|---|---|
| appui long (520 ms) sur le nom de la 1re barre (CRUSH) | menu `BARRE 1 · STRAWBERRY`, **17 entrées**, ROLL présent |
| choix ROLL | case 0 = effet 16, barre renommée ROLL, menu fermé |
| FILTER sur la 2e barre (FILTER était en case 4) | cases 1 et 4 échangées : `[16,4,2,3,1,…]`, barres FILTER et PITCH mises à jour, 16 effets distincts |
| sauvegarde | `localStorage["tambour5.v1"].pfxl = [16,4,2,3,1,5,…]` ; `TB.load(TB.toJSON())` relit la table |
| projet sans `pfxl` | retour à `[0,1,…,15]` |
| moteur audio (48 kHz) | barre 0 = ROLL tenue → message processeur `{k:16, on:1, x:0.42}` ; relâchée → `{k:16, on:0}` ; cases 1 et 4 → `k:4` et `k:1` ; GATE en case 2 → `k:15` |
| erreurs JS | aucune |

Hors navigateur : `node outils/verifier.js` ✓ (70 scripts JS valides) ; le test DSP
`tb-pfx` existant confirme que ROLL (case 16) sort un signal fini. À valider à l'oreille
sur l'iPad : ROLL dans une barre du bus de jeu, puis échange de deux barres.

### 16.3 Limites

- Le bus des effets de jeu et les cases FX DJ **partagent le même processeur** (même
  nœud `fx.jeu`) : un effet à la fois porte un seul état marche/arrêt. Changer un effet
  de barre coupe les états de jeu des deux cases concernées ; l'état d'un effet DJ
  n'est pas inventé ici (limite déjà présente avant ce changement).
- L'appui long n'est pas exposé au MIDI : les cibles MIDI restent les **cases**
  (`pfx:k`, `pfxx:k`), dont le libellé suit maintenant l'effet de la case.
- La table n'est pas annulable par « ANNULER » (elle n'est pas dans l'instantané
  historique) ; elle est relue avec le projet et les 16 séquences ne la modifient pas.

