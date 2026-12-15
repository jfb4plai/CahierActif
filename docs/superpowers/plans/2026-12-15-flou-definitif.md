# Outil Flouter (définitif) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un outil « Flouter » qui pixélise une zone d'une page de PDF ou de photo en détruisant les pixels d'origine, avec confirmation et sans retour possible.

**Architecture:** Le floutage modifie la **source** du document (octets du PDF ou image de la photo), pas une couche d'annotations. Une fonction pure pixélise un tampon RGBA ; une couche navigateur rend la page, pixélise, ré-encode ; l'éditeur applique le résultat en un seul commit et repart d'un historique vide.

**Tech Stack:** React 18, TypeScript, Konva (react-konva), pdf-lib, pdfjs-dist, vitest (environnement node : pas de canvas dans les tests).

**Spec:** `docs/superpowers/specs/2026-12-15-flou-definitif-design.md`

## Global Constraints

- Coordonnées du modèle en **mm de page** ; 200 dpi pour le rendu PDF ; canvas ≤ `PIXELS_CANVAS_MAX` (`src/lib/units.ts`).
- Blocs de pixélisation ≈ 4 mm, jamais sous 8 px ; la zone floutée n'est pas reconstructible.
- Interface en français, texte court, police ≥ 16 px, boutons ≥ 48 px de haut (voir `DialogueCode.tsx`).
- Aucun envoi de données hors de l'appareil. Pas de `console.log` de contenu.
- Branche `main` ; `npm run build` (typecheck + vite) doit passer avant tout push. Ne rien committer ni pousser sans demande de JF ; le dépôt a déjà des fichiers modifiés sans rapport.
- Non vérifié tant que JF n'a pas essayé sur iPad : le dire dans le récapitulatif final.

## Review Focus

- Zone qui dépasse la page ou à l'envers (glisser vers le haut-gauche) : bornée à la page, rectangle normalisé.
- Zone minuscule (< 3 mm de côté) : ignorée, rien n'est flouté, aucune confirmation.
- Document PDF aux pages réordonnées (`origine` ≠ position) : la bonne page de la source est remplacée.
- Photo PNG : reste PNG ; photo JPEG : reste JPEG (qualité `PHOTO_QUALITE_JPEG`).
- Échec en cours de route (mémoire, PDF illisible) : le document reste exactement comme avant, message d'erreur, pas d'historique vidé.
- Deux floutages qui se recouvrent : le second s'applique sur l'image déjà floutée sans erreur.
- Fermeture de l'éditeur pendant le traitement : pas d'écriture d'une ancienne version par-dessus.
- L'ancienne version ne reste pas dans la sauvegarde automatique : enregistrement immédiat après confirmation.

---

### Task 1: Pixélisation pure

**Files:**
- Create: `src/lib/flou.ts`
- Test: `src/lib/flou.test.ts`

**Interfaces:**
- Produces: `export type ZonePx = { x: number; y: number; l: number; h: number }`, `export function pixeliser(rgba: Uint8ClampedArray, largeur: number, hauteur: number, zone: ZonePx, bloc: number): void` (modifie `rgba` sur place, zone bornée à l'image), `export function blocPx(pxParMm: number): number` (4 mm en pixels, minimum 8).

- [ ] **Step 1: Tests (`flou.test.ts`)** : (a) image 8×8 dégradé, zone entière, bloc 4 → chaque bloc 4×4 est uniforme et égal à la moyenne d'origine ; (b) pixels hors zone inchangés (comparaison octet par octet) ; (c) zone dépassant l'image (x = −5, l = 100) : pas d'exception, zone bornée ; (d) zone de largeur 0 : image inchangée ; (e) bloc plus grand que la zone : toute la zone prend la moyenne ; (f) `blocPx(1)` vaut 8 et `blocPx(10)` vaut 40.
- [ ] **Step 2:** `npx vitest run src/lib/flou.test.ts` — attendu : échec (module absent).
- [ ] **Step 3:** Implémenter `pixeliser` (moyenne RGBA par bloc, blocs alignés sur le coin de la zone, derniers blocs plus petits) et `blocPx`.
- [ ] **Step 4:** Relancer — attendu : tous verts.

### Task 2: Géométrie de zone et annotations touchées

**Files:**
- Create: `src/model/flou.ts`
- Test: `src/model/flou.test.ts`

**Interfaces:**
- Consumes: `boiteDe(o: Objet): Boite` (`src/model/selection.ts`), `supprimerObjets` (`src/model/ops.ts`, voir son appel dans `Editeur.tsx`), type `Boite` (`src/model/boites.ts`).
- Produces: `export const ZONE_MIN_MM = 3`, `export function zoneDepuisPoints(a: Point, b: Point, page: TaillePage): Boite | null` (normalisée, bornée à la page, `null` si un côté < `ZONE_MIN_MM`), `export function objetsTouchesParZone(objets: Objet[], zone: Boite): Objet[]` (boîte qui chevauche la zone, bord compris).

- [ ] **Step 1: Tests** : glissé de (50,50) vers (10,20) → rectangle x 10, y 20, 40×30 ; point à (−5,−5) → borné à 0 ; glissé de 2 mm → `null` ; page 210×297 et zone hors page entièrement → `null` ; `objetsTouchesParZone` retrouve un trait qui traverse la zone, un texte entièrement dedans, et écarte un objet voisin sans contact.
- [ ] **Step 2:** `npx vitest run src/model/flou.test.ts` — échec attendu.
- [ ] **Step 3:** Implémenter les deux fonctions.
- [ ] **Step 4:** Relancer — verts.

### Task 3: Remplacement dans la source (PDF et photo)

**Files:**
- Create: `src/lib/flouSource.ts`
- Test: `src/lib/flouSource.test.ts`

**Interfaces:**
- Consumes: `pixeliser`, `blocPx` (Task 1) ; `ouvrirPdf` (`src/pdf/pdfjs.ts`) ; `PHOTO_QUALITE_JPEG` (`src/lib/photo.ts`) ; `origineDe(doc, i)` (`src/model/ops.ts`).
- Produces:
  - `export async function remplacerPageParImage(data: ArrayBuffer, indexSource: number, image: ImageSource, largeurMm: number, hauteurMm: number): Promise<ArrayBuffer>` — pur pdf-lib (testable en node) : retire la page `indexSource` de la source et insère à la même position une page de même taille (mm → pt via `K`) portant l'image en plein cadre.
  - `export async function flouterImage(image: ImageSource, zone: Boite, page: TaillePage): Promise<ImageSource>` — navigateur : décode (`createImageBitmap`), canvas, `pixeliser`, ré-encode au même `mime`.
  - `export async function flouterPagePdf(data: ArrayBuffer, indexSource: number, zone: Boite, page: TaillePage): Promise<ArrayBuffer>` — navigateur : rend la page à 200 dpi avec pdf.js (rapport réduit par `ratioPixelsMax`), `pixeliser`, JPEG, puis `remplacerPageParImage`.
  - `export async function flouterDoc(doc: CahierDoc, pageIndex: number, zone: Boite): Promise<CahierDoc>` — choisit photo/PDF, remplace la source, supprime les annotations touchées (`objetsTouchesParZone`) de cette page, met `modifie` à jour ; lève `Error` sur source `vierge`. Renvoie un nouveau document, n'altère pas l'ancien.

- [ ] **Step 1: Tests de `remplacerPageParImage`** : construire un PDF de 3 pages avec pdf-lib, la page 2 portant le texte « SECRET » (police Helvetica) ; après remplacement, 3 pages, taille de la page 2 = mm demandés (à 0,5 pt près), pages 1 et 3 inchangées ; le texte extrait de la page 2 (via pdfjs `getTextContent`, ou recherche de la chaîne dans les octets décompressés) ne contient plus « SECRET ». Test de `flouterDoc` sur source `vierge` → lève une erreur.
- [ ] **Step 2:** `npx vitest run src/lib/flouSource.test.ts` — échec attendu.
- [ ] **Step 3:** Implémenter `remplacerPageParImage` (embedJpg/embedPng selon `mime`, `removePage` puis `insertPage`) ; `flouterImage`, `flouterPagePdf` et `flouterDoc` en suivant les signatures. Un seul calcul, aucune modification du document tant que tout n'a pas réussi.
- [ ] **Step 4:** Relancer — verts. Les fonctions qui utilisent le canvas ne sont pas testées en node : elles sont contrôlées à l'étape de vérification manuelle (Task 6).

### Task 4: Outil et tracé du rectangle

**Files:**
- Modify: `src/model/outils.ts` (nouvel `OutilId` `'flouter'`, groupe `'corriger'`, `niveaux: TOUS`, libellé « Flouter », aide « Glisser un rectangle sur ce qu’il faut cacher, puis confirmer. Définitif. »)
- Modify: `src/ui/iconesOutils.tsx` (icône : carré à damier, même style de traits que les autres)
- Modify: `src/ui/ColonneOutils.tsx` et `src/ui/BarreOutils.tsx` (rien à ajouter si la liste vient de `OUTILS` ; sinon y brancher l'outil) ; masquer l'outil si `doc.source.type === 'vierge'` (filtre dans `outilsActifs`, `src/model/reglageOutils.ts`, ou dans `Editeur.tsx` là où `outilsActifs` est appelé)
- Modify: `src/ui/PageVue.tsx` (nouveau cas `p.outil === 'flouter'` sur le modèle de `formes`, l. ≈ 521 : glissé → `zoneDepuisPoints` → rectangle d'aperçu hachuré + `p.onFlou(zone)` au relâchement)
- Test: `src/model/outils.test.ts` (existant)

**Interfaces:**
- Consumes: `zoneDepuisPoints` (Task 2).
- Produces: prop `onFlou: (pageIndex: number, zone: Boite) => void` dans les props de `PageVue`.

- [ ] **Step 1: Test** dans `outils.test.ts` : `outilsPour('p1p2')`, `('p3p6')` et `('secondaire')` contiennent `'flouter'` ; `groupesPour` le place dans `'corriger'`. Test dans `reglageOutils.test.ts` : l'outil est retiré pour un document `vierge`.
- [ ] **Step 2:** `npx vitest run src/model/outils.test.ts src/model/reglageOutils.test.ts` — échec attendu.
- [ ] **Step 3:** Ajouter l'outil, l'icône, le filtrage `vierge`, le tracé dans `PageVue` (le glissé se fait doigt ou stylet ; ne rien poser si `zoneDepuisPoints` renvoie `null`). Étendre `Record<OutilId, …>` partout où le typecheck l'exige.
- [ ] **Step 4:** `npx tsc --noEmit` puis les deux fichiers de test — verts.

### Task 5: Confirmation et application définitive

**Files:**
- Create: `src/ui/DialogueFlou.tsx`
- Modify: `src/ui/Editeur.tsx` (action `'definitif'`, état de la zone en attente, branchement `onFlou`, rechargement du PDF affiché)
- Test: `src/ui/historiqueDefinitif.test.ts`

**Interfaces:**
- Consumes: `flouterDoc` (Task 3), `objetsTouchesParZone` (Task 2), `creer` (`src/model/history.ts`), `ouvrirPdf`.
- Produces: `DialogueFlou` avec props `{ nbAnnotations: number; enCours: boolean; erreur: string | null; onConfirmer: () => void; onAnnuler: () => void }`. Texte : titre « Flouter définitivement ? », « Ce floutage ne pourra pas être annulé. » ; si `nbAnnotations > 0` : « N annotation(s) dans cette zone seront supprimées. » ; boutons « Flouter » (primaire) et « Annuler » ; pendant `enCours` : boutons désactivés, « Floutage en cours… » (`aria-live="polite"`). Échap = Annuler sauf pendant `enCours`.
- Extension de `Action` dans `Editeur.tsx` : `{ type: 'definitif'; doc: CahierDoc }` → `reducteur` renvoie `creer(a.doc)`.

- [ ] **Step 1: Test** (`historiqueDefinitif.test.ts`) : exporter `reducteur` (ou une petite fonction `appliquerDefinitif(h, doc)` dans `src/model/history.ts`) ; vérifier que après `definitif` : `peutAnnuler` faux, `peutRetablir` faux, `present` = nouveau document, et qu'un `annuler` ne ramène pas l'ancien document.
- [ ] **Step 2:** Lancer ce test — échec attendu.
- [ ] **Step 3:** Implémenter l'action, puis dans `Editeur.tsx` : `onFlou` ouvre `DialogueFlou` ; `onConfirmer` appelle `flouterDoc(dernier.current, i, zone)` ; en cas de succès : dispatch `definitif`, `setPdf(await ouvrirPdf(nouvelleSource))` si source PDF, enregistrement immédiat (même fonction que le délai de sauvegarde à l.≈ 232, sans attendre 800 ms), message « Zone floutée. Annuler ne revient plus avant ce moment. » ; en cas d'échec : `erreur` affichée, aucun dispatch. Garder une référence « éditeur monté » pour ne rien écrire après fermeture.
- [ ] **Step 4:** `npx vitest run src/ui/historiqueDefinitif.test.ts` et `npx tsc --noEmit` — verts.

### Task 6: Vérification, mode d'emploi, build

**Files:**
- Modify: `public/mode-emploi.html` (section courte « Flouter une partie » : à quoi ça sert, geste, ce qui est supprimé, **non réversible**, page PDF devenue image et fichier plus lourd, indisponible sur page blanche ; mettre à jour la table des matières et « Ce que l'outil ne fait pas »)
- Modify: `docs/superpowers/specs/2026-12-15-flou-definitif-design.md` seulement si une décision change en cours de route

- [ ] **Step 1:** `npm test` — tout vert (aucun test existant cassé).
- [ ] **Step 2:** `npm run build` — sans erreur.
- [ ] **Step 3: Essai réel** (`vercel dev` ou `npm run dev` suffit : aucune route `/api`) avec `preview_start` : (a) PDF avec texte — flouter le titre, exporter le PDF, vérifier que le texte du titre n'est plus extractible (`extraire`/pdf.js `getTextContent`) ; (b) photo : flouter, exporter un `.cahier`, rouvrir, la zone reste floutée ; (c) Annuler après confirmation ne ramène pas le flou ; (d) glissé vers le haut-gauche et zone débordant la page ; (e) outil absent sur une page blanche. Captures d'écran jointes au récapitulatif.
- [ ] **Step 4:** Rédiger le récapitulatif pour JF en indiquant ce qui n'est **pas** vérifié (essai sur iPad, très gros PDF).
