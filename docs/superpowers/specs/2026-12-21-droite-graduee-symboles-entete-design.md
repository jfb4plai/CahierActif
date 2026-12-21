# Droite graduée, symboles dans le texte, en-tête de page — conception courte

Date : 2026-12-21. Demande de JF : ajouter à CahierActif les apports repérés dans Dysmaths, sans la police OpenDyslexic. Conception approuvée par JF le 2026-12-21.

## But
Éviter à un élève de changer d'application pour tracer une droite graduée, taper un symbole mathématique ou identifier sa feuille. L'application compense le geste, elle ne fait pas l'exercice.

## Constat (code lu)
- Le clavier mathématique a π, ≤, ≥, ≠, racine et puissance (`src/maths/mathlive.ts`), mais seulement dans l'outil Expression (secondaire).
- Aucune droite graduée ni en-tête de page.
- L'export PDF écrit le texte en Helvetica standard (`src/pdf/export.ts`) ; `encodable` (`src/pdf/origine.ts`) remplace tout caractère non pris en charge par « ? ». ≠ ≤ ≥ π ∠ ∥ ⊥ Σ ∫ seraient donc perdus à l'export si rien ne change.

## Approches
- A. Étendre l'existant : un objet « droite graduée », une rangée de symboles dans la zone de texte, un en-tête enregistré dans le document. **Retenue.**
- B. Blocs guidés comme Dysmaths (un formulaire par objet mathématique) : double le clavier mathématique et les opérations posées. Écartée.
- C. Fond de page « droite graduée » : pas déplaçable, pas réglable par exercice. Écartée.

## Conception

### 1. Droite graduée (tous les niveaux)
- Outil « Droite graduée », groupe Maths. Réglages avant de poser : départ, pas, nombre de sections. Toucher la page la pose ; elle se déplace, se supprime et se recolore comme les autres objets.
- Seuls les deux bouts sont numérotés. L'élève place et écrit le reste avec Stylo ou Texte.
- « Afficher les nombres » écrit toutes les graduations ; éteint au départ, comme « Afficher la mesure » des angles.
- Virgule décimale belge.
- Exportée dans le PDF.

### 2. Symboles dans le texte
- Pendant l'écriture avec l'outil Texte, un bouton « Symboles » déplie une rangée : = ≠ < > ≤ ≥ × ÷ π % ° ∠ ∥ ⊥ ; au secondaire, Σ et ∫ en plus.
- Le symbole s'insère au curseur ; la zone de texte reste ouverte.
- Cibles tactiles de 44 px au moins.
- L'export PDF doit rendre ces symboles : police incorporée couvrant ces caractères, utilisée pour ceux qu'Helvetica ne connaît pas.

### 3. En-tête « Code, Classe, Date »
- Désactivé par défaut ; activé dans les réglages.
- Affiché sur chaque page et dans le PDF exporté.
- Un code, jamais un nom : l'aide sous le champ le dit.
- Chaque champ a un label, un exemple en placeholder et un texte d'aide.

## Non-objectifs
- Pas de police OpenDyslexic.
- Pas de blocs guidés pour puissances et racines.
- Aucun calcul ni correction.
- Aucun code repris de Dysmaths (AGPL-3.0, incompatible avec PolyForm Noncommercial).

## Appels de l'auteur, à vérifier
- « Afficher les nombres » est un bouton sur l'objet (pas un réglage verrouillable).
- Code et classe sont enregistrés dans le document (ils suivent le `.cahier`) et préremplis depuis l'appareil ; la date est celle du jour de création, modifiable. Un profil de réglages garde seulement « en-tête activé ».
- L'en-tête est une ligne en haut à droite, dans la marge ; il peut recouvrir une fiche sans marge, d'où le réglage désactivé par défaut.

## Vérification prévue
Tests vitest : calcul des graduations (décimales, négatifs), relecture d'un `.cahier` ancien sans les nouveaux champs, export PDF dont le texte extrait contient les symboles et l'en-tête. Essai dans le navigateur à la taille tablette. Essai sur vraie tablette et avec un élève : non fait.

## Laissé au constructeur
Bornes des réglages, dimensions, icônes, libellés, police incorporée.
