# EMP-16 MIDI PAD → TAMBOUR BATTERIE

> Cette fiche existe aussi **dans l'app** : RÉGLAGES (■8) › **EMP-16** — façade du boîtier en ASCII,
> messages compris par TAMBOUR, table des 16 pads et raccourcis vers MIDI / AFFECTATIONS.

Fiche de configuration du contrôleur **Avatar / HXW EMP-16** (16 pads RGB, 4 banques A/B/C/D,
4 potards + 1 gros potard, 4 faders, boutons, OLED) pour l'application TAMBOUR.
Source : manuel officiel `EMP-16 MIDI PAD — USER MANUAL V1.01` (12 pages, dépôt FCC 2BCMZ-EMP-16)
+ code `interface/midi.js` et `interface/ui-reglages.js` de TAMBOUR.

---

## 1. Ce que TAMBOUR attend (à savoir avant de toucher au boîtier)

TAMBOUR route les notes en trois temps (`route()` dans `interface/midi.js`) :

| Ce qui arrive | Où ça va |
|---|---|
| **Canal = CANAL BATTERIE (GM)**, note 35–55 | piste fixée par la table GM (voir §2), jouée à sa note de base |
| N'importe quel canal, note quelconque | **piste choisie** à l'écran (mode `OMNI → PISTE CHOISIE`) |
| **Canal 1–8** (mode `CANAL 1–8 → PISTE 1–8`) | canal N = piste N, quelle que soit la note |

Et pour les contrôles continus :

| Message | Effet |
|---|---|
| **CC 7** / **CC 74** / **CC 71** (n'importe quel canal) | niveau / filtre passe-bas / résonance de la piste visée |
| **CC 1** | molette (modulation) |
| **CC 64** | sustain (≥ 64 = enfoncé) |
| **CC 120 / 123** | panique (coupe toutes les notes) |
| Tout autre CC / note | rien, tant qu'on ne l'a pas **appris** (RÉGLAGES › AFFECTATIONS) |

Réglages d'usine de TAMBOUR : `CANAL BATTERIE = 10`, `ROUTAGE = OMNI → PISTE CHOISIE`,
`VÉLOCITÉ = LINÉAIRE`, `ZONE SÉQUENCES = OUI` (base DO2/36 — sans effet sur le canal 10).

> **Bonne nouvelle** : à la sortie du carton, l'EMP-16 envoie ses pads en **NOTE** sur le
> **canal 10**, exactement ce que TAMBOUR appelle le canal batterie. Rien à reprogrammer pour
> jouer les pistes 1 à 4.

---

## 2. Table des notes GM de TAMBOUR

Extrait de `NOTEMAP` (`interface/midi.js`, ligne 26) :

| Note | Piste | Note | Piste | Note | Piste |
|---|---|---|---|---|---|
| 35, 36 | **T1** | 41, 43, 45, 47, 48, 50 | **T2** | 37, 38, 39, 40 | **T3** |
| 42, 44, 46, 49, 51 | **T4** | **52** | **T5** | **53** | **T6** |
| **54** | **T7** | **55** | **T8** | | |

T1–T4 sont riches (plusieurs notes par piste), T5–T8 n'ont **qu'une seule note chacune** (52 à 55).

---

## 3. Procédure d'édition de l'EMP-16 (la seule à retenir)

1. **MENU** → sélectionner **Trigger** → **OK**.
2. **Taper le pad** (ou tourner le potard / bouger le fader / appuyer sur le bouton) que l'on veut modifier :
   l'écran affiche ses paramètres MIDI (`pad1…`, `knob1…`, `fader1…`, `button1…`).
3. **◀ ▶** = changer de page · **▲ ▼** = changer de ligne · **gros potard (Select)** = changer la valeur.
   (si le gros potard ne change pas la valeur mais fait défiler les lignes, inverser : ▲ ▼ pour la valeur, gros potard pour la ligne — c'est la seule ambiguïté du manuel)
4. **OK** = **sauvegarder** (le manuel : « the confirm button, can save the revised parameters »).
5. Pour sortir : **MENU**.

Rappels utiles :
- **Shift + OK** = menu **SET TO** : applique le réglage en cours à la banque **A / B / C / D / ALL**.
- **A B C D** = 4 banques de 16 pads = 64 pads.
- **KNOD BANK** = 3 banques de potards (LED rouge = A, verte = B, bleue = C) = 12 potards.
- **Shift + FULL LEVEL** = mode HALF LEVEL (vélocité divisée par 2).

---

## 4. Les 4 pages d'un pad

| Page | Contenu | Valeur à mettre |
|---|---|---|
| **Page 1** | `Trig Mode` · `Press` · `Release` | `Momentary` · `Auto` (vélocité réelle) · `0` |
| **Page 2** | `Type` · `Note#` · `Aftertouch` | **`Note`** · la note du §5 · `key` (sans effet sur TAMBOUR) |
| **Page 3** | `Channel` · `Curve` | **`10`** · `Normal` |
| **Page 4** | couleurs LED (allumé / éteint) | libre (1–16, voir manuel p. 6) |

> `Type` accepte **Note / CC / Program** — laisser **Note**. Si un pad a été passé en CC,
> il n'enverra plus de note et TAMBOUR ne le verra pas comme un pad.

---

## 5. Affectation des 16 pads (kit GM complet, 8 pistes)

À saisir pad par pad (page 2 → `Note#`), canal 10 (page 3) :

| Pad | Note | Piste | Rôle GM | | Pad | Note | Piste | Rôle GM |
|---|---|---|---|---|---|---|---|---|
| **1** | 36 | T1 | grosse caisse | | **9** | 37 | T3 | side stick |
| **2** | 38 | T3 | caisse claire | | **10** | 39 | T3 | clap |
| **3** | 42 | T4 | charleston fermé | | **11** | 40 | T3 | caisse électro |
| **4** | 46 | T4 | charleston ouvert | | **12** | 44 | T4 | charleston pédale |
| **5** | 41 | T2 | tom basse | | **13** | 52 | T5 | chinese |
| **6** | 43 | T2 | tom bas médium | | **14** | 53 | T6 | cloche ride |
| **7** | 45 | T2 | tom médium | | **15** | 54 | T7 | tambourin |
| **8** | 47 | T2 | tom médium bas | | **16** | 55 | T8 | splash |

**Version paresseuse (2 minutes)** : les notes d'usine 36→51 couvrent déjà T1–T4.
Il suffit de ne reprogrammer **que les pads 13 à 16** en **52, 53, 54, 55** pour débloquer T5–T8.
(À vérifier au **MONITEUR** de TAMBOUR : RÉGLAGES › MIDI › MONITEUR affiche
`NOTE 36 · CANAL 10` quand on tape le pad 1.)

**Après édition** : `Shift + OK` → `SET TO` → **ALL** pour recopier ces notes sur les banques
B, C et D (sinon seul le pad courant de la banque A est modifié).

---

## 6. Les potards (4 × 3 banques)

Édition : **MENU → Trigger → OK**, puis **tourner** le potard à régler.

| Page | Contenu | Réglage conseillé (zéro apprentissage) |
|---|---|---|
| Page 1 | `Type` · `CC#` · `Channel` | `CC` · **7 / 74 / 71** · `10` |
| Page 2 | `Min` · `Max` | `0` · `127` |

- K1 = **CC 7** → niveau · K2 = **CC 74** → filtre · K3 = **CC 71** → résonance · K4 = libre.
- `Channel 10` = la piste visée par TAMBOUR (celle de `CANAL BATTERIE`). Pour piloter une piste
  précise, mettre plutôt le canal de cette piste (1–8) ou passer par le LEARN.
- Les 12 potards (banques A/B/C) sont indépendants : une banque « mix » (7/74/71) + une banque
  « FX » (CC libres, appris) est un bon découpage.
- **Attention** : `Type = Aftertouch` envoie une pression de canal, que TAMBOUR ignore.

---

## 7. Faders et boutons

**Faders F1–F4** — même structure que les potards (page 1 : `Type CC` · `CC#` · `Channel` ;
page 2 : `Min/Max`). CC d'usine : 12 et suivants. Deux usages :

- mettre **CC 7** sur les faders → niveau de la piste visée ;
- ou garder leurs CC et les **apprendre** sur les 8 tranches de la page MIXEUR
  (RÉGLAGES › AFFECTATIONS › MODE APPRENTISSAGE).

**Boutons** — page 1 : `Trig Mode` (`Momentary` / `Toggle`), `Press`, `Release` ;
page 2 : `Type` = `CC` ou `Note`, `CC#` / `Note#`, `Channel`.

Transport d'usine (canal 1) : **Start 60 · Record 61 · Cycle 62 · Forward 63 · Rewind 64**.
TAMBOUR n'a pas ces CC par défaut : les apprendre sur les actions de l'app
(lecture, stop, enregistrement, changement de page) via RÉGLAGES › AFFECTATIONS.

---

## 8. Côté TAMBOUR : 4 réglages à vérifier

RÉGLAGES (**■8**) › **MIDI** :

1. **CANAL BATTERIE (GM)** = `CANAL 10` (valeur d'usine).
2. **ROUTAGE DES NOTES** = `OMNI → PISTE CHOISIE`.
3. **VÉLOCITÉ** = `LINÉAIRE` (ou `DURE` si les pads sont mous).
4. **MONITEUR** ouvert pendant les tests : on doit lire `CANAL 10` et les bonnes notes.

Puis RÉGLAGES › **AFFECTATIONS** pour apprendre ce qui n'est pas automatique
(potards, faders, boutons de transport) :

- toucher un réglage à l'écran, puis bouger le contrôle ;
- un codeur sans fin est détecté tout seul (mode relatif) ;
- « ENREGISTRER LE PROFIL EMP-16 » fige le tout, et le profil se recharge au rebranchement.

> Le MIDI du navigateur n'existe **que sur ordinateur** (Chrome, Edge, Opera) et **Android**.
> Safari / iPad / iPhone n'ont pas de Web MIDI : sur iPad, l'EMP-16 ne pourra pas piloter
> TAMBOUR directement (le son reste jouable au doigt, ou via la télémande réseau depuis un PC).

---

## 9. Branchement

| Liaison | À savoir |
|---|---|
| **USB-B** (fourni) | alimente et transmet ; apparaît sous le nom du port dans RÉGLAGES › MIDI |
| **Bluetooth** | bouton **WIRELESS** : LED clignotante = prêt à appairer, fixe = connecté ; nom **`MIDI PAD-01`** ; ne pas oublier que TAMBOUR n'a pas de MIDI sur iPad |
| **MIDI DIN 5 broches** | IN et OUT, pour daisy-chain vers un autre expandeur |

---

## 10. Dépannage

| Symptôme | Cause / remède |
|---|---|
| Aucune note dans le moniteur | pad en `Type CC` ou `Program` → remettre `Note` ; canal ≠ 10 ; mauvais port sélectionné |
| Le pad joue mais pas la bonne piste | noter la note affichée dans le moniteur et la comparer au tableau §2 |
| Toutes les notes jouent la même piste | `ROUTAGE` en `CANAL 1–8 → PISTE 1–8` alors que les pads sont sur le canal 10 |
| Un seul son quelle que soit la note | normal hors canal batterie : en OMNI, la note transpose l'instrument de la piste choisie |
| L'appareil s'éteint après 30 min | **veille** automatique — appuyer sur un pad pour réveiller |
| Retour aux réglages d'usine | **tenir OK 5 s** → `Yes` → OK (efface **tous** les paramètres) |
| Version du firmware | appuyer sur **OK 8 fois** de suite depuis le menu principal |
| Pads trop sensibles / pas assez | `Press = Auto` (vélocité) ou `FULL LEVEL` (127 fixe) / `Shift + FULL LEVEL` (63) |
