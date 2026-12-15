# Outil Flouter (pixélisation définitive) — conception courte

Date : 2026-12-15. Demande de JF : un outil pour flouter (pixéliser) une partie du document ; une fois flouté, impossible de revenir en arrière ; confirmation demandée après le floutage. Choix de JF : flou **destructif** (pixels réellement remplacés).

## But
Cacher un nom, un visage ou une donnée personnelle avant de partager ou d'imprimer un document. Le flou doit cacher réellement : dans l'application, dans le PDF exporté et dans le fichier `.cahier`.

## Constat (code lu)
- Les annotations sont des objets (`Objet`, `src/model/types.ts`) dessinés par-dessus la source. `src/pdf/export.ts` les dessine par-dessus les octets du PDF d'origine : un simple objet « flou » laisserait le texte d'origine dans le fichier.
- `source` (PDF, photos) est stockée dans le `CahierDoc` et donc dans le `.cahier`.
- `src/model/history.ts` : Annuler remonte jusqu'à 200 états, donc remettrait la source d'origine.
- Précédent : `remplacerPhoto` (`src/model/ops.ts`) remplace l'image d'une page dans la source.

## Objectifs
1. Outil « Flouter » (groupe Corriger, P3 et plus, documents PDF et photos ; absent en P1-P2 dont les outils sont réduits au minimum, l'adulte peut l'ajouter dans les réglages) : glisser un rectangle, rectangle d'aperçu hachuré, confirmation, puis pixélisation appliquée.
2. Après confirmation : le contenu d'origine de la zone n'existe plus nulle part dans le document, l'export ni le `.cahier`.
3. Impossible de défaire : Annuler/Rétablir n'y reviennent pas, la Gomme et Sélectionner ne le touchent pas.

## Non-objectifs / anti-objectifs
- Pas de flou gaussien « joli » : pixélisation en gros blocs, assez grossiers pour qu'une inversion soit impossible.
- Jamais de flou posé comme simple couche réversible présentée comme sûre.
- Pas de formes non rectangulaires dans cette étape.
- Pas d'application automatique (détection de noms, de visages) : le geste reste celui de l'utilisateur.

## Approches
- A. Objet « flou » par-dessus, réversible : simple, mais le texte reste dans le PDF et le `.cahier`. Écartée (fausse protection).
- B. Remplacement des pixels dans la source, au moment de la confirmation : **retenue**.
- C. Page entière rasterisée à l'export seulement : le `.cahier` garde l'original. Écartée.

## Conception
**Fonction pure** `flouterZone(pixels, zone, tailleBloc)` dans `src/lib/flou.ts` : moyenne par blocs (carrés d'au moins 4 mm et jamais sous 8 px, et au plus 3 blocs sur le petit côté de la zone : constaté à l'essai, des blocs de 4 mm laissent un nom en gros caractères devinable), testée sans navigateur.
**Photos** : l'image de la page (source) est décodée, la zone pixélisée, l'image ré-encodée (même type) puis remplacée dans `source.images`. Les annotations qui touchent la zone sont dessinées dans l'image avant pixélisation, puis supprimées de la page (leurs pixels sont dans la zone floutée). Les autres annotations restent.
**PDF** : la page concernée est rendue à 200 dpi (pdf.js) avec les annotations qui touchent la zone, pixélisée, puis la page est remplacée dans les octets du PDF par une image (pdf-lib). `source.data` change, donc `.cahier` et export sont propres. Conséquence annoncée : cette page n'a plus de texte sélectionnable et le fichier grossit.
**Vierge** (appel de l'auteur, simplification) : l'outil n'est pas proposé sur un document sans source (page blanche) ; l'aide dit d'utiliser la Gomme. Rien n'est caché sous une page blanche.
**Annotations dans la zone** (appel de l'auteur) : toute annotation dont la boîte touche la zone est supprimée (sinon elle resterait lisible par-dessus le flou) ; la boîte de confirmation annonce leur nombre.
**Confirmation** : après le tracé, boîte « Flouter définitivement ? Ce floutage ne pourra pas être annulé. » (Flouter / Annuler). Annuler = rien n'est modifié. Étiquettes en gros caractères, texte court.
**Irréversibilité** : à la confirmation, l'historique (`passe`/`futur`) est remplacé par un historique vide. Une phrase prévient : « Annuler ne reviendra plus avant ce moment. »

## Vérification prévue
Tests vitest : pixélisation (blocs uniformes, hors zone inchangé, zone en limite de page), historique vidé après confirmation, annotations hors zone conservées. Essai réel : PDF avec texte (le texte de la zone ne doit plus être extrait du fichier exporté, contrôlé avec `pdf/extraire`), photo, page vierge. Essai sur iPad par JF : **non vérifié** tant qu'il ne l'a pas fait.

## Laissé au constructeur
Taille exacte des blocs, résolution de rendu PDF, libellés, icône, placement dans la colonne d'outils, poids maximal toléré pour une page PDF rasterisée.
