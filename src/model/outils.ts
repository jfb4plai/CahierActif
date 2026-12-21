import type { Niveau, Objet } from './types';

export type OutilId =
  | 'main' | 'selectionner' | 'stylo' | 'surligneur' | 'figure' | 'formes' | 'droite' | 'angle' | 'construire' | 'transformer' | 'figures-angles' | 'trigo' | 'gomme-objet' | 'gomme-partielle' | 'flouter' | 'texte'
  | 'operation' | 'fraction' | 'expression' | 'repere' | 'tableau' | 'graduee';
export type GroupeId = 'choisir' | 'ecrire' | 'geometrie' | 'maths' | 'corriger';
export type Outil = { id: OutilId; libelle: string; aide: string; niveaux: Niveau[]; groupe: GroupeId };

/** Groupes de la colonne d'outils (P3 et plus), du plus fréquent au moins fréquent : les derniers sont ceux qui défilent. */
export const GROUPES: { id: GroupeId; titre: string }[] = [
  { id: 'choisir', titre: 'Choisir' },
  { id: 'ecrire', titre: 'Écrire' },
  { id: 'corriger', titre: 'Corriger' },
  { id: 'geometrie', titre: 'Géométrie' },
  { id: 'maths', titre: 'Maths' },
];
const GROUPE_DE: Record<OutilId, GroupeId> = {
  main: 'choisir', selectionner: 'choisir',
  stylo: 'ecrire', surligneur: 'ecrire', texte: 'ecrire', tableau: 'ecrire', graduee: 'maths',
  figure: 'geometrie', formes: 'geometrie', droite: 'geometrie', angle: 'geometrie', construire: 'geometrie', transformer: 'geometrie', 'figures-angles': 'geometrie', trigo: 'geometrie',
  operation: 'maths', fraction: 'maths', expression: 'maths', repere: 'maths',
  'gomme-objet': 'corriger', 'gomme-partielle': 'corriger', flouter: 'corriger',
};

const TOUS: Niveau[] = ['p1p2', 'p3p6', 'secondaire'];

export const OUTILS: Outil[] = [
  { id: 'main', libelle: 'Main', aide: 'Faire défiler la page sans écrire', niveaux: TOUS, groupe: GROUPE_DE['main'] },
  { id: 'selectionner', libelle: 'Sélectionner', aide: 'Toucher un objet pour le choisir, le glisser pour le déplacer, le toucher encore pour le modifier', niveaux: ['p3p6', 'secondaire'], groupe: GROUPE_DE['selectionner'] },
  { id: 'stylo', libelle: 'Stylo', aide: 'Écrire ou dessiner à main levée', niveaux: TOUS, groupe: GROUPE_DE['stylo'] },
  { id: 'surligneur', libelle: 'Surligneur', aide: 'Surligner un mot ou une ligne, en 6 couleurs', niveaux: ['p3p6', 'secondaire'], groupe: GROUPE_DE['surligneur'] },
  { id: 'figure', libelle: 'Redressé', aide: 'Tracer au doigt une ligne, un cercle ou un arc : le trait est redressé', niveaux: ['p3p6', 'secondaire'], groupe: GROUPE_DE['figure'] },
  { id: 'formes', libelle: 'Formes', aide: 'Glisser sur la page pour tracer une forme ; la toucher pour la modifier ou la déplacer', niveaux: ['p3p6', 'secondaire'], groupe: GROUPE_DE['formes'] },
  { id: 'droite', libelle: 'Droite', aide: 'Droite, demi-droite ou segment : toucher deux points de la page', niveaux: ['p3p6', 'secondaire'], groupe: GROUPE_DE['droite'] },
  { id: 'angle', libelle: 'Angle', aide: 'Toucher le sommet, puis un point sur chaque côté : un arc de cercle est tracé dans l’angle (un coin pour un angle droit)', niveaux: ['p3p6', 'secondaire'], groupe: GROUPE_DE['angle'] },
  { id: 'construire', libelle: 'Construire', aide: 'Milieu, médiatrice, bissectrice, parallèle, perpendiculaire et codage des côtés égaux', niveaux: ['p3p6', 'secondaire'], groupe: GROUPE_DE['construire'] },
  { id: 'transformer', libelle: 'Transformer', aide: 'Symétries, translation, rotation, agrandissement d’une figure', niveaux: ['p3p6', 'secondaire'], groupe: GROUPE_DE['transformer'] },
  { id: 'figures-angles', libelle: 'Les angles', aide: 'Figures des types et des paires d’angles : toucher la page pour les poser', niveaux: ['p3p6', 'secondaire'], groupe: GROUPE_DE['figures-angles'] },
  { id: 'trigo', libelle: 'Cercle trigo', aide: 'Cercle trigonométrique : toucher la page pour le poser, puis le cercle pour déplacer le point', niveaux: ['secondaire'], groupe: GROUPE_DE.trigo },
  { id: 'gomme-objet', libelle: 'Gomme', aide: 'Toucher un trait ou un texte pour l’effacer en entier', niveaux: TOUS, groupe: GROUPE_DE['gomme-objet'] },
  { id: 'gomme-partielle', libelle: 'Gomme fine', aide: 'Effacer seulement une partie d’un trait', niveaux: ['p3p6', 'secondaire'], groupe: GROUPE_DE['gomme-partielle'] },
  { id: 'flouter', libelle: 'Flouter', aide: 'Glisser un rectangle sur ce qu’il faut cacher, puis confirmer : le flou est définitif', niveaux: ['p3p6', 'secondaire'], groupe: GROUPE_DE['flouter'] },
  { id: 'texte', libelle: 'Texte', aide: 'Toucher la page pour écrire au clavier ; glisser un texte pour le déplacer', niveaux: TOUS, groupe: GROUPE_DE['texte'] },
  { id: 'tableau', libelle: 'Tableau', aide: 'Toucher la page pour poser un tableau (lignes × colonnes) ; toucher un tableau pour le remplir ou ajouter des lignes et des colonnes', niveaux: ['p3p6', 'secondaire'], groupe: GROUPE_DE['tableau'] },
  { id: 'operation', libelle: 'Opération', aide: 'Toucher la page pour poser une opération en colonnes ; toucher une opération pour la compléter', niveaux: TOUS, groupe: GROUPE_DE['operation'] },
  { id: 'graduee', libelle: 'Droite graduée', aide: 'Choisir le départ, le pas et le nombre de sections, puis poser la droite sur la page', niveaux: TOUS, groupe: GROUPE_DE['graduee'] },
  { id: 'fraction', libelle: 'Fraction', aide: 'Toucher la page pour écrire une fraction', niveaux: ['p3p6', 'secondaire'], groupe: GROUPE_DE['fraction'] },
  { id: 'expression', libelle: 'Expression', aide: 'Écrire une expression mathématique avec le clavier mathématique', niveaux: ['secondaire'], groupe: GROUPE_DE['expression'] },
  { id: 'repere', libelle: 'Repère', aide: 'Poser un repère cartésien, puis toucher le repère pour placer des points', niveaux: ['secondaire'], groupe: GROUPE_DE['repere'] },
];

export function outilsPour(n: Niveau): Outil[] {
  return OUTILS.filter(o => o.niveaux.includes(n));
}

/** Outils qui créent un objet en touchant la page, et le modifient ou le déplacent ensuite. */
export const OUTIL_TYPE: Partial<Record<OutilId, Exclude<Objet['type'], 'trait' | 'forme' | 'droite' | 'angle' | 'point'>>> = {
  texte: 'texte',
  operation: 'operation',
  fraction: 'fraction',
  expression: 'expression',
  repere: 'repere',
  tableau: 'tableau',
  graduee: 'graduee',
};

/** Outils d'un niveau regroupés pour la colonne ; les groupes vides sont omis. */
export function groupesPour(n: Niveau): { id: GroupeId; titre: string; outils: Outil[] }[] {
  const outils = outilsPour(n);
  return GROUPES.map(g => ({ ...g, outils: outils.filter(o => o.groupe === g.id) })).filter(g => g.outils.length > 0);
}
