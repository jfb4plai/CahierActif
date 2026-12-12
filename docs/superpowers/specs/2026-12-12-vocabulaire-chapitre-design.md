# Vocabulaire du chapitre (prédiction de mots)

Statut : proposition, à valider. Rien n'est développé.

## Pourquoi
Le moteur ne propose que les mots de ses listes. « cholestérol », « glucide », « lipide », « protéine » et « photosynthèse » n'y sont pas (vérifié le 2026-12-12). L'enseignant ajoute le vocabulaire de son cours.

## Approches envisagées
| Approche | Pour | Contre |
|---|---|---|
| Liste par profil (retenue) | Ciblée, apport de l'enseignant, le moteur gère déjà des mots ajoutés | À préparer |
| Élargir la base générale | Rien à préparer | Fichier plus lourd, mots parasites, trous restants |
| Mots appris de l'élève | Automatique | Peut apprendre des fautes |

## Créer la liste
- Dans le profil : un champ où coller le texte du chapitre. Lecture du texte d'un PDF à étudier (pas pour les photos).
- L'application relève les mots absents de ses listes. Sur l'appareil, sans IA ni envoi.
- L'enseignant coche les mots à garder et peut en ajouter à la main. Rien n'est ajouté sans sa validation.
- Label : « Vocabulaire du chapitre ». Exemple : « cholestérol, artère, glucide ». Aide : « Ces mots seront proposés en priorité à l'élève. Vérifiez leur orthographe : ils seront proposés tels quels. »

## Durée de vie
- Aucune expiration automatique : la liste vit aussi longtemps que le profil.
- Elle agit seulement sur les documents liés à ce profil.
- « Reprendre les mots d'un autre profil » pour un examen sur plusieurs chapitres.

## Évaluation de l'orthographe
- Dans « Mode examen », une case : « L'orthographe de ces mots est évaluée ». Décochée par défaut.
- Cochée : aucun mot de la liste n'est proposé, ni par la prédiction ni par « Relire ».
- Cela vaut aussi pour les mots de la liste déjà présents dans la base : retirer seulement les mots ajoutés les laisserait proposés.
- Les pluriels en s ou x sont bloqués aussi. Les autres formes (verbes conjugués, féminins) ne le sont pas : les inscrire dans la liste si besoin.
- Les autres mots gardent l'aide prévue par le mode examen.
- Ajout (au moment du plan) : le correcteur orthographique du navigateur est coupé quand la case est cochée. Les suggestions du clavier d'une tablette ne dépendent pas de l'application.
- Aide sous la case : « Les mots du vocabulaire du chapitre ne seront pas proposés. Les autres mots restent aidés. Pour couper toute aide, utilisez un profil sans prédiction. »
- Si la prédiction est un aménagement raisonnable de l'élève, vérifier que la coupure reste conforme à ce qui a été convenu.

## Mode verrouillé
Le code d'adulte est demandé pour changer le profil d'un document (décision du 2026-12-12). Sinon l'élève retrouve les mots bloqués.

## Contraintes techniques
- La liste et la case vont dans `ReglagePrediction` (`src/lib/reglages.ts`) ; `lirePrediction` doit les lire, sinon elles sont perdues au rechargement.
- Le moteur est partagé entre les documents (`src/predicteur/chargement.ts`) : changer de liste ne doit ni recharger le lexique ni laisser les mots d'un autre profil.
- Le moteur se modifie dans `predicteur-mots/predicteur-core`, puis se copie avec le script de synchronisation.
- Le document emporte une copie du profil faite au moment du lien. Une liste complétée ensuite n'arrive sur un autre appareil que si le profil est renvoyé ou le document relié avant l'envoi.

## Hors périmètre
Génération de la liste par IA, traces d'usage de l'élève, date d'expiration.

## Laissé au développement
Disposition des écrans, longueur maximale de la liste, règle de découpage du texte collé (noms propres, élisions, mots composés).
