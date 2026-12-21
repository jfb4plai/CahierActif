# Droite graduée, symboles, en-tête — plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajouter à CahierActif une droite graduée, des symboles mathématiques dans le texte et un en-tête « Code, Classe, Date ».

**Architecture:** La droite graduée est un nouvel `Objet` avec sa géométrie pure (`src/maths/graduee.ts`), partagée par l'écran et le PDF. Les symboles passent par l'insertion existante d'`EditeurTexte`, et l'export reçoit une police de repli. L'en-tête est un champ du `CahierDoc`, activé par un réglage.

**Tech Stack:** React 18, TypeScript, react-konva, pdf-lib (+ `@pdf-lib/fontkit`, `dejavu-fonts-ttf`), vitest.

**Spec:** `docs/superpowers/specs/2026-12-21-droite-graduee-symboles-entete-design.md`

## Global Constraints

- Branche `droite-graduee-symboles-entete`. Aucun push. La copie de travail contient des modifications antérieures : `git add` fichier par fichier, jamais `-A`.
- Symboles : `= ≠ < > ≤ ≥ × ÷ π % ° ∠ ∥ ⊥` ; au secondaire en plus `Σ ∫`.
- Cibles tactiles 44 px au moins, texte 16 px au moins.
- Virgule décimale belge.
- En-tête désactivé par défaut ; un code, jamais un nom. Chaque champ : label, placeholder avec exemple, texte d'aide.
- Aucun code repris de Dysmaths. Aucun calcul ni correction pour l'élève. Aucun envoi de données.
- Un ancien `.cahier` s'ouvre sans changement.
- Avant chaque commit : `npm run typecheck` sans erreur. Commits terminés par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

- Pas décimal (0,1) : les graduations affichent « 0,3 », pas « 0,30000000000000004 » (tâche 1).
- Droite posée près du bord droit : elle reste entière dans la page (tâche 1).
- Symbole inséré avec une sélection ouverte : il la remplace et la mise en forme voisine reste (tâche 4, contrôle navigateur ; `inserer` est déjà testé).
- Symbole hors WinAnsi dans un tableau, une fraction ou un nom de point : sort encore en « ? ». Attendu : noté dans le mode d'emploi (tâche 6).
- Code très long dans l'en-tête : coupé à la saisie à 20 caractères (tâche 5).

---

### Task 1: Géométrie de la droite graduée

**Files:** Create `src/maths/graduee.ts`, `src/maths/graduee.test.ts` ; Modify `src/model/types.ts`

**Interfaces — Produces:**
- `type Graduee = { id: string; type: 'graduee'; x: number; y: number; longueurMm: number; depart: number; pas: number; sections: number; nombres?: boolean; couleur: string }` dans `types.ts`, ajouté à l'union `Objet` (hors `ObjetMaths`).
- `type ParamsGraduee = { depart: number; pas: number; sections: number }`
- `SECTIONS_MAX = 20`, `LONGUEUR_MAX_MM = 160`, `HAUTEUR_MM = 14`
- `lireNombre(s: string): number` (virgule ou point ; `NaN` si vide)
- `parametresValides(p: ParamsGraduee): string | null`
- `creerGraduee(x: number, y: number, p: ParamsGraduee, couleur: string, largeurPage: number): Graduee`
- `graduations(o: Graduee): { x: number; valeur: string; affichee: boolean }[]` (x relatif à `o.x`)

- [ ] **Step 1: Tests**

```ts
const base = { depart: 0, pas: 1, sections: 10 };
it('lit la virgule belge', () => { expect(lireNombre('0,5')).toBe(0.5); expect(lireNombre('')).toBeNaN(); });
it('refuse pas nul, sections hors 1..20', () => {
  expect(parametresValides({ ...base, pas: 0 })).not.toBeNull();
  expect(parametresValides({ ...base, sections: 21 })).not.toBeNull();
  expect(parametresValides(base)).toBeNull();
});
it('seuls les deux bouts sont numérotés', () => {
  const g = graduations(creerGraduee(10, 20, base, '#000000', 210));
  expect(g).toHaveLength(11);
  expect(g.filter(t => t.affichee).map(t => t.valeur)).toEqual(['0', '10']);
});
it('« afficher les nombres » les montre tous, sans bruit décimal', () => {
  const o = { ...creerGraduee(10, 20, { depart: 0, pas: 0.1, sections: 3 }, '#000000', 210), nombres: true };
  expect(graduations(o).map(t => t.valeur)).toEqual(['0', '0,1', '0,2', '0,3']);
  expect(graduations(o).every(t => t.affichee)).toBe(true);
});
it('négatifs avec le signe moins typographique', () => {
  expect(graduations(creerGraduee(0, 0, { depart: -2, pas: 1, sections: 2 }, '#000000', 210))[0].valeur).toBe('−2');
});
it('reste dans la page', () => {
  const o = creerGraduee(190, 20, base, '#000000', 210);
  expect(o.x).toBeGreaterThanOrEqual(0);
  expect(o.x + o.longueurMm).toBeLessThanOrEqual(208);
});
```

- [ ] **Step 2:** `npx vitest run src/maths/graduee.test.ts` — Expected: FAIL (module absent).
- [ ] **Step 3:** Implémenter. Longueur = `min(160, largeurPage - 4)` ; décaler `x` vers la gauche si nécessaire. Arrondir au nombre de décimales de `depart` et `pas`.
- [ ] **Step 4:** Même commande — Expected: PASS. Le typecheck signale les `switch` à compléter : ils le sont en tâche 2 ; committer les tâches 1 et 2 ensemble si nécessaire.
- [ ] **Step 5:** Commit `feat(maths): géométrie de la droite graduée`.

### Task 2: Outil « Droite graduée »

**Files:** Modify `src/model/outils.ts`, `src/model/boites.ts`, `src/ui/PageVue.tsx`, `src/ui/maths/Formes.tsx`, `src/ui/iconesOutils.tsx`, `src/ui/BandeauReglages.tsx`, `src/ui/Editeur.tsx`, `src/pdf/export.ts`, `src/pdf/exportMaths.ts` ; Create `src/ui/maths/DialogueGraduee.tsx` ; Test `src/model/outils.test.ts`, `src/pdf/export.test.ts`

**Interfaces — Consumes:** tâche 1. **Produces:** `OutilId` `'graduee'` (libellé « Droite graduée », groupe `maths`, niveaux tous) ; `dessinerGraduee(p: PDFPage, r: Origine, o: Graduee, font: PDFFont)` ; `DialogueGraduee({ onValider(p: ParamsGraduee), onAnnuler() })`.

- [ ] **Step 1: Tests**

```ts
it('droite graduée à tous les niveaux', () => {
  for (const n of ['p1p2', 'p3p6', 'secondaire'] as const) expect(outilsPour(n).map(o => o.id)).toContain('graduee');
});
it('exporte la droite graduée avec ses deux bouts', async () => {
  const d = ajouterObjet(nouveauDocVierge('G', 'p3p6'), 0, creerGraduee(20, 40, { depart: 3, pas: 1, sections: 4 }, '#000000', 210));
  const t = await texteDe(await exporterPdf(d), 1);
  expect(t).toContain('3'); expect(t).toContain('7'); expect(t).not.toContain('5');
});
```

Si un test existant compte les outils par niveau, mettre son nombre à jour.

- [ ] **Step 2:** `npx vitest run src/model/outils.test.ts src/pdf/export.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Brancher sur le modèle du tableau : `creer` dans `PageVue.tsx` ouvre le dialogue (`type: 'graduee'`), la validation ajoute l'objet directement (pas d'éditeur maths). Boîte : `{ x, y, largeur: longueurMm, hauteur: HAUTEUR_MM }`. En sortie PDF, le signe `−` devient `-`.
- [ ] **Step 4:** Dialogue : champs Départ (`ex. 0`), Pas (`ex. 0,5`), Nombre de sections (`ex. 10`), chacun avec label et aide ; bouton désactivé si `parametresValides` renvoie un message.
- [ ] **Step 5:** Bandeau : bouton « Afficher les nombres » quand des droites graduées sont sélectionnées, sur le modèle de « Afficher la mesure ». Sélectionner, déplacer, recolorer, supprimer : vérifier que l'objet suit le chemin des objets à `x, y`.
- [ ] **Step 6:** `npm test && npm run typecheck` — Expected: tout passe.
- [ ] **Step 7:** Commit `feat(outils): droite graduée`.

### Task 3: Police de repli à l'export

**Files:** Modify `package.json`, `src/pdf/origine.ts`, `src/pdf/export.ts`, `vite.config.ts` (ajouter `ttf` à `globPatterns`), appelants d'`exporterPdf` ; Test `src/pdf/export.test.ts`

**Interfaces — Produces:** `segmenterRepli(font: PDFFont, texte: string): { texte: string; repli: boolean }[]` ; `OptionsExport.policeSymboles?: () => Promise<Uint8Array>`.

- [ ] **Step 1:** `npm install @pdf-lib/fontkit dejavu-fonts-ttf`
- [ ] **Step 2: Tests** — remplacer l'attente `'Réponse élève ? 3'` par les deux cas :

```ts
const police = async () => new Uint8Array(readFileSync('node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf'));
it('écrit tous les symboles avec la police de repli', async () => {
  const s = '≠ ≤ ≥ π ∠ ∥ ⊥ Σ ∫';
  const d = ajouterObjet(nouveauDocVierge('S', 'secondaire'), 0, { id: 't', type: 'texte', x: 20, y: 30, largeur: 150, texte: s, taillePt: 14, couleur: '#000000' });
  const t = await texteDe(await exporterPdf(d, { policeSymboles: police }), 1);
  for (const ch of s.replaceAll(' ', '')) expect(t).toContain(ch);
});
it('sans police de repli : « ? », pas d’erreur', async () => { /* même document */ expect(t).toContain('?'); });
```

- [ ] **Step 3:** `npx vitest run src/pdf/export.test.ts` — Expected: FAIL.
- [ ] **Step 4:** Incorporer la police (`registerFontkit`, `subset: true`) seulement si un texte en a besoin. Mesure et dessin des objets `texte` passent par `segmenterRepli`, segment par segment. Dans l'app, `policeSymboles` charge la police via un import `?url` puis `fetch`.
- [ ] **Step 5:** `npm test && npm run build` — Expected: tout passe, le `.ttf` est listé dans le précache.
- [ ] **Step 6:** Commit `fix(export): symboles mathématiques conservés dans le PDF`.

### Task 4: Rangée « Symboles » dans la zone de texte

**Files:** Create `src/lib/symboles.ts`, `src/lib/symboles.test.ts`, `src/ui/BarreSymboles.tsx` ; Modify `src/ui/EditeurTexte.tsx`, `src/ui/PageVue.tsx` (passer `niveau`)

**Interfaces — Produces:** `symbolesPour(n: Niveau): string[]` ; `BarreSymboles({ niveau, onSymbole(s: string) })`.

- [ ] **Step 1: Test**

```ts
it('liste par niveau', () => {
  expect(symbolesPour('p3p6').join(' ')).toBe('= ≠ < > ≤ ≥ × ÷ π % ° ∠ ∥ ⊥');
  expect(symbolesPour('secondaire').join(' ')).toBe('= ≠ < > ≤ ≥ × ÷ π % ° ∠ ∥ ⊥ Σ ∫');
});
```

- [ ] **Step 2:** `npx vitest run src/lib/symboles.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Implémenter `symbolesPour`, puis `BarreSymboles` : bouton « Symboles » qui déplie la rangée, `onMouseDown`/`onPointerDown` avec `preventDefault` (la zone de texte garde le focus), boutons de 44 px. Insertion par `inserer_` existant d'`EditeurTexte`. P1-P2 : même liste que P3-P6.
- [ ] **Step 4:** Navigateur (taille tablette) : insérer au milieu d'un mot en gras, remplacer une sélection ; la zone reste ouverte et ne recouvre pas la barre de propositions.
- [ ] **Step 5:** `npm test && npm run typecheck` puis commit `feat(texte): rangée de symboles mathématiques`.

### Task 5: En-tête « Code, Classe, Date »

**Files:** Create `src/lib/entete.ts`, `src/lib/entete.test.ts`, `src/ui/DialogueEntete.tsx` ; Modify `src/model/types.ts`, `src/lib/reglages.ts`, `src/lib/profils.ts`, `src/ui/Reglages.tsx`, `src/ui/Editeur.tsx`, `src/ui/PageVue.tsx`, `src/pdf/export.ts`

**Interfaces — Produces:**
- `type Entete = { code: string; classe: string; date: string }` ; `CahierDoc.entete?: Entete` ; `Reglages.entete?: boolean`
- `enteteParDefaut(cree: number, memoire: Storage | null): Entete` (clé `cahieractif.entete` pour code et classe ; date `JJ/MM/AAAA`)
- `texteEntete(e: Entete): string` → `"Code : E4   Classe : 5B   Date : 21/12/2026"`, champs vides omis
- `nettoyerEntete(e: Entete): Entete` (espaces retirés, 20 caractères au plus)
- `OptionsExport.entete?: boolean`

- [ ] **Step 1: Tests**

```ts
it('omet les champs vides', () => expect(texteEntete({ code: 'E4', classe: '', date: '21/12/2026' })).toBe('Code : E4   Date : 21/12/2026'));
it('coupe à 20 caractères', () => expect(nettoyerEntete({ code: ' ' + 'x'.repeat(30), classe: '', date: '' }).code).toHaveLength(20));
it('date du jour de création', () => expect(enteteParDefaut(new Date(2026, 11, 21).getTime(), null).date).toBe('21/12/2026'));
it('le profil garde « en-tête activé », pas les valeurs', () => {
  const base = { niveau: 'p3p6', modeEntree: 'souris', colonne: 'gauche', lissage: 'aucun', aimantation: false } as const;
  expect(reglagesDepuis({ ...base, entete: true })?.entete).toBe(true);
  expect(appliquerProfil(base, { niveau: 'p3p6', lissage: 'aucun', aimantation: false, entete: true }).entete).toBe(true);
});
```

Dans `export.test.ts` : avec `entete: true`, un document de deux pages contient `Code : E4` sur chacune ; sans l'option, sur aucune. Dans `src/fichier/cahier.test.ts` : aller-retour avec et sans `entete`.

- [ ] **Step 2:** `npx vitest run src/lib/entete.test.ts src/pdf/export.test.ts src/fichier/cahier.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Implémenter les fonctions ; dans `Reglages.tsx`, case « Afficher l'en-tête » avec aide, ajoutée à **`reglagesCourants` et au bouton Valider** (deux constructions distinctes).
- [ ] **Step 4:** Bouton « En-tête » dans « Plus d'options » (visible si activé) → `DialogueEntete` : Code (`ex. E4`, aide « Un code, jamais un nom : il apparaît sur le PDF rendu. »), Classe (`ex. 5B`), Date (`ex. 21/12/2026`). Ligne dessinée en haut à droite (8 mm du bord droit, 6 mm du haut), à l'écran et dans le PDF.
- [ ] **Step 5:** `npm test && npm run typecheck` puis commit `feat: en-tête code, classe, date`.

### Task 6: Mode d'emploi et vérification

**Files:** Modify `public/mode-emploi.html`

- [ ] **Step 1:** Ajouter droite graduée, symboles, en-tête ; limite « dans un tableau, une fraction ou un nom de point, ces symboles peuvent sortir en « ? » à l'export » ; « essayé dans un navigateur à la taille tablette, pas sur une vraie tablette ni avec un élève ».
- [ ] **Step 2:** `npm test && npm run build` — Expected: tout passe.
- [ ] **Step 3:** Parcours dans le navigateur : poser une droite graduée, taper chaque symbole, remplir l'en-tête, exporter, relire le PDF.
- [ ] **Step 4:** Commit `docs(mode-emploi): droite graduée, symboles, en-tête`.
