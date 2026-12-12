# Vocabulaire du chapitre : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** un profil porte une liste de mots du chapitre, proposés en priorité, et bloqués quand leur orthographe est évaluée.

**Architecture:** la liste vit dans `ReglagePrediction`, donc elle suit les profils, leurs fichiers et la copie liée au document. Le moteur reçoit la liste **à chaque appel** (options `motsEnseignant` / `motsBloques`) : aucun état à nettoyer quand on change de document.

**Tech Stack:** TypeScript, React 18, Vite 5, `node --test` (moteur), Vitest (application).

**Spec:** `cahieractif/docs/superpowers/specs/2026-12-12-vocabulaire-chapitre-design.md`

## Global Constraints

- Chemins relatifs au workspace. `predicteur-mots/predicteur-core` n'est pas un dépôt Git : c'est la source, `cahieractif/src/predicteur/moteur/` en est la copie (`node scripts/synchroniser-cahieractif.mjs`). Ne jamais modifier la copie à la main.
- Aucune IA, aucun envoi : tout se fait sur l'appareil. Aucune dépendance nouvelle.
- Aucune expiration de la liste. Case « L'orthographe de ces mots est évaluée » décochée par défaut.
- Chaque champ : label, exemple, texte d'aide. Texte 16 px minimum, boutons 44 px minimum. Pas d'emojis.
- `git status` de `cahieractif` montre 91 fichiers modifiés par les seules fins de ligne (CRLF). Ne jamais faire `git add -A` ni `git add .` : ajouter les fichiers un par un, et vérifier `git diff --cached --stat` avant chaque commit.
- `npx vite build` doit passer avant tout `git push`. Pas de push sans accord de Jean-François (le push déploie).

## Review Focus

1. Texte collé depuis un PDF : ligatures (« ﬁ »), césure en fin de ligne (« choles-⏎térol »), apostrophes (« l'artère ») : les mots doivent sortir entiers et propres (tâche 2).
2. « Enregistrer comme profil » avec un nom existant et une liste vide : ne pas effacer la liste sans confirmation (tâche 4).
3. Document ou fichier de profil abîmé (`mots` qui n'est pas une liste) : la saisie continue, sans liste (tâches 2 et 3).
4. Mot bloqué tapé avec une majuscule ou sans accent : toujours bloqué (tâche 1).
5. Deux documents ouverts l'un après l'autre : les mots du premier n'apparaissent pas dans le second (tâche 1).

---

### Tâche 1 : moteur, liste par appel et mots bloqués

**Files:**
- Modify: `predicteur-mots/predicteur-core/src/predire.ts`, `src/relire.ts`
- Create: `predicteur-mots/predicteur-core/src/blocage.ts`
- Test: `predicteur-mots/predicteur-core/test/predire.test.ts`, `test/relire.test.ts`
- Copie générée : `cahieractif/src/predicteur/moteur/`

**Interfaces (Produces):**
- `estBloque(liste: readonly string[] | undefined): (mot: string) => boolean` dans `blocage.ts`. Compare en minuscules et avec accents ; bloque le mot, mot+`s`, mot+`x`.
- `OptionsPrediction.motsEnseignant?: readonly string[]` : bonus `BONUS_ENSEIGNANT`, `origine: 'enseignant'`, mot créé s'il est inconnu, **sans** l'ajouter aux entrées du prédicteur (cache `Map<string, Entree>` à part).
- `OptionsPrediction.motsBloques?: readonly string[]` : filtre appliqué avant `slice(0, max)` et avant la reprise du mot exact.
- `OptionsRelecture.motsBloques?: readonly string[]` : retire ces alternatives ; un mot sans alternative restante n'est plus signalé.

- [ ] **Step 1 : tests qui échouent.** Lexique de test local (`construireLexique`) avec `colère`, `côte`, `cote`, `artère`, `artères` ; `p = creerPredicteur({ lexique })`, `mots = (s, o) => p.predire({ motEnCours: s }, o).map(x => x.mot)`.
  - `motsEnseignant: ['cholestérol']` : `mots('cholest', o)` contient `cholestérol` (origine `enseignant`) ; `mots('colestér', o)` aussi.
  - Appel suivant sans option : `mots('cholest')` ne contient plus `cholestérol`.
  - `motsBloques: ['artère']` : `mots('arte', o)` ne contient ni `artère` ni `artères` ; `mots('Arte', o)` et `mots('artere', o)` non plus.
  - `motsBloques: ['côte']` : `mots('cot', o)` contient encore `cote`.
  - `motsEnseignant` et `motsBloques` avec le même mot : bloqué.
  - `relire` avec `motsBloques` : l'alternative bloquée disparaît ; si c'était la seule, le mot n'est plus listé.
- [ ] **Step 2 :** `cd predicteur-mots/predicteur-core && npm test`. Attendu : les nouveaux tests échouent.
- [ ] **Step 3 :** implémenter les quatre interfaces. La complétion par préfixe parcourt `triees` puis, à part, les mots ajoutés absents du lexique.
- [ ] **Step 4 :** `npm test` (36 tests existants et les nouveaux passent).
- [ ] **Step 5 :** `node scripts/synchroniser-cahieractif.mjs`. Vérifier que `git -C ../../cahieractif diff --stat --ignore-space-at-eol -- public/predicteur` ne montre aucun changement de données. S'il y en a, les rétablir (`git -C ../../cahieractif checkout -- public/predicteur`) et le signaler.
- [ ] **Step 6 :** `cd ../../cahieractif && npx vitest run`, puis commit de `src/predicteur/moteur/{blocage,predire,relire}.ts` et de leurs tests : `feat(prediction): vocabulaire par appel et mots bloqués`.

### Tâche 2 : préparer la liste

**Files:**
- Create: `cahieractif/src/predicteur/vocabulaire.ts`, `vocabulaire.test.ts`
- Modify: `cahieractif/src/predicteur/chargement.ts`

**Interfaces (Produces):**
- `MAX_MOTS = 200`
- `decouperMots(texte: string): string[]` : normalise (NFKC), retire les traits d'union conditionnels, recolle les césures de fin de ligne, découpe sur tout ce qui n'est pas une lettre, minuscules, au moins 3 lettres, sans doublons, ordre d'apparition.
- `nettoyerMots(brut: unknown): string[]` : `[]` si ce n'est pas une liste ; garde les chaînes, les passe par `decouperMots`, sans doublons, `MAX_MOTS` au plus.
- `motsInconnus(texte: string, connait: (mot: string) => boolean): string[]`
- `Moteur.connait(mot: string): boolean` (mots du lexique chargé, comparaison exacte en minuscules).

Les mots composés sont découpés exprès : la prédiction s'arrête au trait d'union (`insertion.ts`), proposer « beau-père » après « beau- » doublerait le début.

- [ ] **Step 1 : tests qui échouent.**
  - `decouperMots("L'artère et la veine.")` égale `['artère', 'veine']`.
  - `decouperMots('choles-\ntérol')` égale `['cholestérol']`.
  - `decouperMots('proﬁl')` égale `['profil']` (ligature U+FB01).
  - `decouperMots('Glucide, glucide ; GLUCIDE')` égale `['glucide']`.
  - `nettoyerMots('abc')` égale `[]` ; `nettoyerMots([1, ' Lipide ', null])` égale `['lipide']` ; 250 mots distincts donnent 200.
  - `motsInconnus('le sang et le glucide', m => m === 'sang')` égale `['glucide']`.
- [ ] **Step 2 :** `npx vitest run src/predicteur/vocabulaire.test.ts` : échec.
- [ ] **Step 3 :** implémenter.
- [ ] **Step 4 :** même commande : succès.
- [ ] **Step 5 :** commit `feat(prediction): extraction du vocabulaire d'un texte`.

### Tâche 3 : enregistrer, transmettre, bloquer à l'écriture

**Files:**
- Modify: `cahieractif/src/lib/reglages.ts`, `src/predicteur/options.ts`, `src/ui/EditeurTexte.tsx`
- Test: `src/lib/reglages.test.ts`, `src/lib/profils.test.ts`, `src/predicteur/options.test.ts` (créer)

**Interfaces:**
- Consumes: `nettoyerMots`, options du moteur (tâches 1 et 2).
- Produces: `ReglagePrediction = { examen: boolean; coupePhonetique: boolean; coupeFloue: boolean; mots?: string[]; coupeListe?: boolean }`. `mots` absent si vide, `coupeListe` absent si faux.
- Produces: `listeBloquee(r: ReglagePrediction): string[] | undefined` dans `options.ts` : la liste nettoyée si `examen && coupeListe`, sinon `undefined`.

- [ ] **Step 1 : tests qui échouent.**
  - `lirePrediction` via `ecrireReglages`/`lireReglages` : `{ examen: true, coupePhonetique: true, coupeFloue: false, mots: ['glucide'], coupeListe: true }` revient identique.
  - `mots: 'x'` enregistré : la prédiction lue n'a pas de clé `mots`.
  - Aller-retour `versFichierProfils` puis `depuisFichierProfils` : `mots` et `coupeListe` conservés.
  - `optionsMoteur` : hors examen, `motsEnseignant: ['glucide']` et pas de `motsBloques` (même si `coupeListe`) ; examen et `coupeListe`, `motsBloques: ['glucide']` et pas de `motsEnseignant` ; examen sans `coupeListe`, `motsEnseignant`.
  - `optionsMoteur` avec `mots` non valide (copie de document abîmée) : ni l'un ni l'autre.
- [ ] **Step 2 :** `npx vitest run src/lib src/predicteur/options.test.ts` : échec.
- [ ] **Step 3 :** implémenter `lirePrediction`, `listeBloquee`, `optionsMoteur`.
- [ ] **Step 4 :** dans `EditeurTexte.tsx` : passer `{ motsBloques: listeBloquee(prediction) }` aux **deux** appels de `relire` (`lancerRelecture` et `remplacerEnRelecture`). Quand `listeBloquee` renvoie une liste, la zone de texte a `spellCheck={false}` et `autoCorrect="off"` : sinon le correcteur du navigateur donne l'orthographe évaluée.
- [ ] **Step 5 :** `npx vitest run && npx tsc --noEmit` : succès.
- [ ] **Step 6 :** commit `feat(prediction): liste du profil et blocage en évaluation`.

### Tâche 4 : écran Réglages et mode d'emploi

**Files:**
- Create: `cahieractif/src/ui/VocabulaireChapitre.tsx`
- Modify: `cahieractif/src/ui/Reglages.tsx`, `public/mode-emploi.html`

**Interfaces:**
- Consumes: `motsInconnus`, `nettoyerMots`, `MAX_MOTS`, `chargerPredicteur`, `Profil`.
- Produces: `VocabulaireChapitre({ mots, onChange, profils }: { mots: string[]; onChange: (m: string[]) => void; profils: Profil[] })`, affiché dans le fieldset « Prédiction de mots » quand la prédiction est cochée.

Contenu, dans l'ordre :
1. Zone « Texte du chapitre » (exemple : « Le cholestérol est un lipide transporté par le sang. ») et bouton « Relever les mots inconnus ». Aide : « Collez le texte du cours. Seuls les mots absents des listes de l'application sont relevés. Rien ne quitte l'appareil. »
2. Les mots relevés, chacun avec une case **décochée**, puis « Ajouter les mots cochés ». Décochée : c'est l'enseignant qui choisit.
3. Champ « Vocabulaire du chapitre » (exemple : « cholestérol, artère, glucide ») et bouton « Ajouter ». Aide : « Ces mots seront proposés en priorité à l'élève. Vérifiez leur orthographe : ils seront proposés tels quels. »
4. La liste, chaque mot avec « Retirer », et le compte « n / 200 ».
5. « Reprendre les mots d'un autre profil » (liste des profils qui ont des mots) : réunit sans doublons.
6. « La liste fait partie d'un profil : elle agit sur les documents liés à ce profil. Le bouton Valider seul ne la garde pas. »

Dans « Mode examen » : case « L'orthographe de ces mots est évaluée », affichée si la liste n'est pas vide. Aide : « Les mots du vocabulaire du chapitre ne seront pas proposés et le correcteur du navigateur est coupé. Les suggestions du clavier de la tablette ne dépendent pas de l'application : les couper dans les réglages de l'appareil. Pour couper toute aide, utilisez un profil sans prédiction. Si la prédiction est un aménagement raisonnable de l'élève, vérifiez que cette coupure respecte ce qui a été convenu. » Cette case compte dans le message « Aucune aide n'est coupée ».

- [ ] **Step 1 :** dans `Reglages.tsx`, états `mots` et `coupeListe` ; les inclure dans `reglagesCourants()` et `appliquerCeProfil`. Le bouton « Valider » ne les transmet **pas** (les documents sans profil n'ont pas de liste).
- [ ] **Step 2 :** dans `enregistrerCommeProfil`, si un profil de même libellé a des mots et que la liste courante est vide : `window.confirm('Ce profil a une liste de mots. La remplacer par une liste vide ?')`. Refus : rien n'est enregistré.
- [ ] **Step 3 :** créer le composant et la case.
- [ ] **Step 4 :** mode d'emploi, section « Prédiction de mots » et section des profils : créer la liste, durée de vie (autant que le profil), évaluation de l'orthographe et ses limites, renvoi du profil vers un autre appareil.
- [ ] **Step 5 :** `npx vitest run && npx tsc --noEmit && npx vite build` : succès.
- [ ] **Step 6 :** vérification dans le navigateur (`preview_start`) :
  - coller un texte, cocher « cholestérol », enregistrer le profil « Sciences / Sang », lier un document : « cholest » propose « cholestérol » ;
  - cocher examen et orthographe évaluée, mettre à jour le profil, rouvrir : plus de proposition, pas de soulignement ;
  - délier le profil : la liste n'agit plus ;
  - à 375 px de large : aucun débordement.
- [ ] **Step 7 :** commit `feat(reglages): vocabulaire du chapitre`.

### Tâche 5 : le code d'adulte protège le profil du document

Aujourd'hui, le mode verrouillé demande le code pour les Réglages et les suppressions, pas pour la liste « Profil de réglages » du document. Sans cette tâche, l'élève délie le profil et retrouve les mots bloqués.

**Files:**
- Modify: `cahieractif/src/ui/Editeur.tsx` (`choisirProfil`), `src/ui/Reglages.tsx` (texte du mode verrouillé), `public/mode-emploi.html`

**Interfaces:**
- Consumes: `verrou.demander(): Promise<boolean>` (`VerrouContexte`, déjà lu dans `Editeur.tsx`).

- [ ] **Step 1 :** `choisirProfil` devient asynchrone et commence par `if (!(await verrou.demander())) return;`. Lire `dernier.current` après le code. La liste déroulante est contrôlée : un refus la laisse sur le profil actuel.
- [ ] **Step 2 :** texte du mode verrouillé et mode d'emploi : « l'élève ne peut plus ouvrir ces réglages, changer le profil d'un document, ni supprimer un document ou un dossier ».
- [ ] **Step 3 :** `npx vitest run && npx tsc --noEmit && npx vite build` : succès.
- [ ] **Step 4 :** dans le navigateur, verrou actif : changer le profil demande le code ; « Annuler » et un mauvais code gardent le profil ; le bon code le change. Verrou inactif : aucun code.
- [ ] **Step 5 :** commit `feat(verrou): code demandé pour changer le profil d'un document`.

## Hors plan

- Lecture directe du texte d'un PDF (le copier-coller suffit pour une première version).
- Un document neuf ou non lié suit les réglages de l'appareil : les mots de la base n'y sont pas bloqués. Pour une évaluation, préparer l'appareil avec la prédiction décochée et lier le seul document d'évaluation au profil.
