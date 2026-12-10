# PROTOPORTRAIT — TAMBOUR BATTERIE (portrait)

Copie de travail « portrait » de TAMBOUR BATTERIE, prête pour fabriquer une **IPA non signée**.

## Contenu

- l'application modulaire : `index.html`, `interface/`, `moteur/`, `fonts/`, `midi-ios.js`, `audiotester.html` ;
- Capacitor : `package.json`, `capacitor.config.json`, `plugins/audio-ios` (micro pour FREDONNE et la parole) ;
- la fabrication de l'IPA : `scripts/build-ipa.sh`, `outils/verifier.js`, `.github/workflows/ipa.yml` ;
- les réglages « portrait » :
  - le mode **4 PISTES** est le mode par défaut (`interface/controle.js`, `p4mode: 'oui'`) ;
  - la migration qui repassait en paysage est neutralisée (`interface/ui-skins.js`) ;
  - `scripts/build-ipa.sh` verrouille l'orientation **portrait** dans `Info.plist` (iPad compris) et le plein écran.

## Compiler l'IPA

### Par GitHub Actions (recommandé, sans Mac)

1. pousser ce dossier dans un dépôt GitHub (branche `main`) ;
2. onglet **Actions** → **IPA — TAMBOUR BATTERIE** → **Run workflow** ;
3. télécharger l'artefact `TAMBOUR-BATTERIE-<version>-<build>` (IPA non signée, conservée 30 jours).

### Sur un Mac

```bash
npm install
bash scripts/build-ipa.sh
# sortie : out/TAMBOUR-BATTERIE.ipa, out/SHA256SUMS, out/version.txt
```

Prérequis : macOS, Xcode 26+, Node 22+.

L'IPA n'est pas signée : la resigner avec **Sideloadly**, **AltStore** ou **TrollStore** avant installation.

## Vérifier avant de compiler

```bash
node outils/verifier.js
```

Attendu : `✓ app complète — 85 références HTML, 64 assets CSS, 66 scripts JS valides, 25 images utilisées.`

## Version HTML unique

`tambour-batterie.html` (6,5 Mo) est la meme application en **un seul fichier** (CSS, scripts et images inclus), reglee d'usine en portrait. Elle s'ouvre directement dans Safari ou dans l'app Fichiers, sans serveur ; elle sert aussi de secours si l'IPA n'est pas prete. L'IPA compile `index.html` (version modulaire).
