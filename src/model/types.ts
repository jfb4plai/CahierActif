import type { ProfilLie } from '../lib/profils';
export type Niveau = 'p1p2' | 'p3p6' | 'secondaire';
export type ModeEntree = 'souris' | 'stylet';

/** Point en mm page ; p = pression 0..1 si disponible. */
export type Point = { x: number; y: number; p?: number };

export type Trait = {
  id: string;
  type: 'trait';
  points: Point[];
  couleur: string; // #rrggbb
  epaisseur: number; // mm
  /** Trait de surligneur : large, semi-transparent (opacité fixée par SURLIGNEUR_OPACITE). */
  surligneur?: boolean;
};

export type AlignementTexte = 'gauche' | 'centre' | 'droite' | 'justifie';

/**
 * Mise en forme d'une partie du texte : caractères [debut, fin) (positions dans `texte`). Une propriété absente = celle du bloc
 * (couleur, gras, souligné du Texte). Plages triées, sans chevauchement ni vides (voir model/styleTexte.ts).
 */
export type PlageStyle = { debut: number; fin: number; couleur?: string; gras?: boolean; souligne?: boolean };

export type Texte = {
  id: string;
  type: 'texte';
  x: number; // coin haut-gauche, mm
  y: number;
  largeur: number; // mm
  texte: string;
  taillePt: number;
  couleur: string;
  // Mise en forme ; absent = comme avant (gauche, interligne 1,5, sans retrait).
  alignement?: AlignementTexte;
  interligne?: number; // 1, 1,5 ou 2
  retrait?: boolean; // première ligne de chaque paragraphe décalée de 10 mm
  gras?: boolean; // secondaire
  souligne?: boolean; // secondaire
  /** Mots en couleur, en gras ou soulignés à l'intérieur du bloc ; absent = tout le bloc a la même mise en forme. */
  styles?: PlageStyle[];
};

export type Operateur = '+' | '-' | '×' | '÷';

/** Opération posée : grille de cases (lignes × colonnes, ligne par ligne), '' = case vide. */
export type OperationPosee = {
  id: string;
  type: 'operation';
  x: number; // coin haut-gauche, mm
  y: number;
  operateur: Operateur;
  colonnes: number;
  lignes: number;
  cases: string[];
  retenues: string[]; // une par colonne ; vide pour ÷
  virgule: number | null; // nombre de colonnes décimales à droite ; null = entiers
  diviseur: string[]; // ÷ seulement
  quotient: string[]; // ÷ seulement
  couleurs: boolean;
  /** Position libre : chaque chiffre reste dans la case touchée, le curseur ne bouge pas. */
  libre?: boolean;
  couleur: string;
};

export type Fraction = {
  id: string;
  type: 'fraction';
  x: number;
  y: number;
  numerateur: string;
  denominateur: string;
  taillePt: number;
  couleur: string;
};

export type Expression = {
  id: string;
  type: 'expression';
  x: number;
  y: number;
  latex: string;
  taillePt: number;
  couleur: string;
  largeurMm: number; // calculées au rendu MathJax, servent au toucher et à l'export
  hauteurMm: number;
};

/** Coordonnées en unités du repère. */
export type PointRepere = { nom: string; x: number; y: number };

/** Droite passant par deux points du repère, désignés par leur nom. */
export type DroiteRepere = { a: string; b: string };

export type Repere = {
  id: string;
  type: 'repere';
  x: number;
  y: number;
  xmin: number;
  xmax: number;
  ymin: number;
  ymax: number;
  uniteMm: number;
  points: PointRepere[];
  droites?: DroiteRepere[]; // absent dans les documents créés avant les droites
  couleur: string;
};

/**
 * Tableau : grille de cases de texte (lignes × colonnes, ligne par ligne). Toutes les colonnes ont la même largeur
 * et toutes les lignes la même hauteur (mm) ; on ajoute ou retire des lignes et des colonnes après coup.
 */
export type Tableau = {
  id: string;
  type: 'tableau';
  x: number; // coin haut-gauche, mm
  y: number;
  lignes: number;
  colonnes: number;
  cases: string[]; // lignes × colonnes, ligne par ligne
  largeurCol: number; // mm
  hauteurLigne: number; // mm
  taillePt: number;
  couleur: string;
};

export type ObjetMaths = OperationPosee | Fraction | Expression | Repere | Tableau;

/** Identifiants du catalogue de formes (voir model/formes.ts : ajouter une forme = ajouter une entrée). */
export type TypeForme = 'ligne' | 'rond' | 'carre' | 'rectangle' | 'triangle' | 'fleche-gauche' | 'fleche-droite';

/**
 * Forme géométrique éditable. (x, y) = coin haut-gauche de la boîte avant rotation, en mm ;
 * la rotation (degrés, sens horaire) se fait autour de ce point.
 */
export type Forme = {
  id: string;
  type: 'forme';
  forme: TypeForme;
  x: number;
  y: number;
  largeur: number; // mm, ≥ 0
  hauteur: number; // mm, ≥ 0
  rotation: number;
  inverse?: boolean; // retournée de haut en bas (ligne montante, triangle pointe en bas)
  couleur: string;
  epaisseur: number; // mm
};

/** Marque posée sur les deux points d'une droite : un point plein (diamètre = 2 × l'épaisseur du trait) ou une croix. */
export type MarqueDroite = 'point' | 'croix' | 'aucune'; // aucune : droites construites

/** Ce que trace l'outil Droite : droite entière, demi-droite [AB) limitée par A, ou segment [AB]. */
export type GenreDroite = 'droite' | 'demi' | 'segment';

/**
 * Droite, demi-droite ou segment par deux points posés sur la feuille. Droite et demi-droite s'arrêtent à 3 cm des bords de
 * la page. Les deux points sont modifiables. `genre` absent = droite ; `mesure` : longueur affichée (segment seulement).
 * `marque` absent = croix (documents créés avant le choix du point).
 */
export type Droite = {
  id: string;
  type: 'droite';
  a: Point;
  b: Point;
  couleur: string;
  epaisseur: number; // mm
  marque?: MarqueDroite;
  genre?: Exclude<GenreDroite, 'droite'>;
  mesure?: boolean;
  paralleles?: boolean; // codage « parallèles » : un chevron au milieu
  /**
   * Trait raccourci (droite et demi-droite) : positions limites le long de (AB), 0 en A et 1 en B. `tmin` (≤ 0) raccourcit
   * le côté de A, `tmax` (≥ 1) celui de B. Absent = prolongé jusqu'aux bords de la page.
   */
  tmin?: number;
  tmax?: number;
};

/**
 * Angle : sommet `s` et deux points `a` et `b` (un sur chaque côté), avec un petit arc de cercle à l'intérieur de l'angle
 * (la marque d'un angle en géométrie). Les trois points sont modifiables.
 */
export type Angle = {
  id: string;
  type: 'angle';
  s: Point;
  a: Point;
  b: Point;
  couleur: string;
  epaisseur: number; // mm
  mesure?: boolean; // affiche la mesure de l'angle en degrés (absent = non : l'élève la lit d'abord lui-même)
  rentrant?: boolean; // l'angle marqué est celui de plus de 180° (de l'autre côté des deux côtés)
};

/** Point nommé (A, B, C…) posé avec l'outil Redressé. */
export type PointGeo = { id: string; type: 'point'; x: number; y: number; nom: string; couleur: string };

/** Droite graduée horizontale : (x, y) = coin haut-gauche, `longueurMm` d'un bout à l'autre. */
export type Graduee = {
  id: string;
  type: 'graduee';
  x: number;
  y: number;
  longueurMm: number;
  depart: number;
  pas: number;
  sections: number;
  nombres?: boolean; // toutes les graduations écrites (absent : les deux bouts seulement)
  couleur: string;
};

/** Étendu par le plan 2 (géométrie). */
export type Objet = (Trait | Texte | ObjetMaths | Forme | Droite | Angle | PointGeo | Graduee) & AvecGroupe;

/** Objets qui portent le même identifiant de groupe : choisis, déplacés, recolorés et supprimés ensemble. */
export type AvecGroupe = { groupe?: string };

/** Dossier (cours) de la bibliothèque : classement local, hors du document. */
export type Dossier = { id: string; nom: string; cree: number; couleur?: string; parentId?: string };

export type Fond = 'aucun' | 'quadrille5' | 'quadrille10' | 'seyes' | 'pointe';

export type Page = {
  largeurMm: number;
  hauteurMm: number;
  fond: Fond;
  objets: Objet[];
  /**
   * Rang de la page dans la source (page du PDF, photo). Absent = même rang que sa position.
   * Posé dès qu'on réordonne ou ajoute des pages, pour que chaque page garde son fond.
   */
  origine?: number;
};

export type ImageSource = { mime: 'image/jpeg' | 'image/png'; data: ArrayBuffer };

export type Source =
  | { type: 'pdf'; data: ArrayBuffer }
  | { type: 'vierge' }
  | { type: 'photos'; images: ImageSource[] };

/** Ligne en haut de chaque page : un code d'élève (jamais un nom), la classe et la date. */
export type Entete = { code: string; classe: string; date: string };

export type CahierDoc = {
  id: string;
  titre: string;
  niveau: Niveau;
  cree: number;
  modifie: number;
  source: Source;
  pages: Page[];
  /** Profil de réglages lié au document : ses options remplacent celles de l'appareil à l'ouverture (copie, voir lib/profils). */
  profil?: ProfilLie;
  /** En-tête saisi pour ce document ; affiché seulement si le réglage « en-tête » est activé. */
  entete?: Entete;
};

export type TaillePage = { largeurMm: number; hauteurMm: number };

export const A4: TaillePage = { largeurMm: 210, hauteurMm: 297 };

export function nouvelId(): string {
  return crypto.randomUUID();
}
