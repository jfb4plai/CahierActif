import { nouvelId } from './types';
import type { Droite, GenreDroite, MarqueDroite, Point } from './types';

export type Segment = { x1: number; y1: number; x2: number; y2: number };

/**
 * Droite (AB) prolongée jusqu'aux bords du rectangle [xmin, xmax] × [ymin, ymax] (découpe de Liang-Barsky).
 * null si A et B sont confondus ou si la droite ne traverse pas le rectangle.
 */
export function prolongerDansRect(a: Point, b: Point, xmin: number, xmax: number, ymin: number, ymax: number): Segment | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) return null;
  let t0 = -Infinity;
  let t1 = Infinity;
  // Contrainte p·t ≤ q : p < 0 borne t par le bas, p > 0 par le haut, p = 0 : toujours vraie ou jamais.
  const borne = (p: number, q: number) => {
    if (p === 0) return q >= 0;
    if (p < 0) t0 = Math.max(t0, q / p);
    else t1 = Math.min(t1, q / p);
    return true;
  };
  if (!borne(-dx, a.x - xmin) || !borne(dx, xmax - a.x) || !borne(-dy, a.y - ymin) || !borne(dy, ymax - a.y)) return null;
  if (!(t0 <= t1) || !Number.isFinite(t0) || !Number.isFinite(t1)) return null;
  return { x1: a.x + t0 * dx, y1: a.y + t0 * dy, x2: a.x + t1 * dx, y2: a.y + t1 * dy };
}

/** Distance (mm) d'un point à la droite infinie (AB). A et B confondus : distance au point. */
export function distPointDroite(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const n = Math.hypot(dx, dy);
  if (n === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  return Math.abs(dx * (p.y - a.y) - dy * (p.x - a.x)) / n;
}

export const ECART_MIN_DROITE = 2; // mm : deux points plus proches ne définissent pas une droite sûre

/** Réglages d'un nouveau tracé ; `longueurMm` et `mesure` ne concernent que le segment (null = longueur libre). */
export type ReglageDroite = { genre: GenreDroite; mesure: boolean; longueurMm: number | null };
export const REGLAGE_DROITE: ReglageDroite = { genre: 'droite', mesure: false, longueurMm: null };

/** Point situé à longueurMm de a, dans la direction de b. */
export function aLongueur(a: Point, b: Point, longueurMm: number): Point {
  const n = Math.hypot(b.x - a.x, b.y - a.y);
  if (n === 0) return { x: b.x, y: b.y };
  return { x: a.x + ((b.x - a.x) / n) * longueurMm, y: a.y + ((b.y - a.y) / n) * longueurMm };
}

/** Second point retenu : celui qui est touché, ou celui qu'impose la longueur d'un segment. */
export const secondPoint = (a: Point, b: Point, r: ReglageDroite): Point =>
  r.genre === 'segment' && r.longueurMm != null ? aLongueur(a, b, r.longueurMm) : b;

/** Droite (demi-droite, segment) par deux points posés sur la feuille ; null s'ils sont trop proches. */
export function creerDroite(a: Point, b: Point, couleur: string, epaisseur: number, marque: MarqueDroite = 'point', reglage: ReglageDroite = REGLAGE_DROITE): Droite | null {
  if (Math.hypot(b.x - a.x, b.y - a.y) < ECART_MIN_DROITE) return null;
  const fin = secondPoint(a, b, reglage);
  const { genre, mesure } = reglage;
  return {
    id: nouvelId(), type: 'droite', a: { x: a.x, y: a.y }, b: { x: fin.x, y: fin.y }, couleur, epaisseur, marque,
    ...(genre !== 'droite' ? { genre } : {}), ...(genre === 'segment' && mesure ? { mesure: true } : {}),
  };
}

export const genreDe = (d: Pick<Droite, 'genre'>): GenreDroite => d.genre ?? 'droite';

export const longueurDroite = (d: Pick<Droite, 'a' | 'b'>): number => Math.hypot(d.b.x - d.a.x, d.b.y - d.a.y);

/** « 5 cm », « 4,3 cm ». */
export const texteLongueur = (d: Pick<Droite, 'a' | 'b'>): string => `${String(Math.round(longueurDroite(d)) / 10).replace('.', ',')} cm`;

/** Centre de la mesure : au milieu du segment, décalé de 3,5 mm au-dessus (à droite d'un segment vertical). */
export function positionLongueur(d: Pick<Droite, 'a' | 'b'>): Point {
  const n = longueurDroite(d) || 1;
  let nx = (d.b.y - d.a.y) / n;
  let ny = -(d.b.x - d.a.x) / n;
  if (ny > 1e-9 || (Math.abs(ny) <= 1e-9 && nx < 0)) { nx = -nx; ny = -ny; }
  const ecart = 3.5 + Math.abs(nx) * 5; // un segment raide demande plus de place pour la largeur du texte
  return { x: (d.a.x + d.b.x) / 2 + nx * ecart, y: (d.a.y + d.b.y) / 2 + ny * ecart };
}

/** Marque d'une droite : les droites enregistrées sans choix gardent leur croix. */
export const marqueDe = (d: Pick<Droite, 'marque'>): MarqueDroite => d.marque ?? 'croix';

/** Demi-côté (mm) de la croix et rayon (mm) du point : le point a un diamètre double de l'épaisseur du trait. */
export const DEMI_CROIX_MM = 1.2;
export const rayonPoint = (epaisseur: number): number => epaisseur;

/** Chevron du codage « parallèles », au milieu de [ab] : les trois points, toujours tourné vers la droite (ou le bas). */
export function chevron(d: Pick<Droite, 'a' | 'b'>): [Point, Point, Point] {
  const n = longueurDroite(d) || 1;
  let ux = (d.b.x - d.a.x) / n, uy = (d.b.y - d.a.y) / n;
  if (ux < -1e-6 || (Math.abs(ux) <= 1e-6 && uy < 0)) { ux = -ux; uy = -uy; }
  const m = { x: (d.a.x + d.b.x) / 2, y: (d.a.y + d.b.y) / 2 };
  const bras = (s: number): Point => ({ x: m.x - ux * 1.6 - uy * 1.6 * s, y: m.y - uy * 1.6 + ux * 1.6 * s });
  return [bras(1), { x: m.x + ux * 0.8, y: m.y + uy * 0.8 }, bras(-1)];
}

export const MARGE_DROITE_MM = 30;

/** Décalage (mm) entre le bout du trait et sa poignée de raccourcissement : elle ne se confond pas avec la poignée d'un point. */
export const DECALAGE_POIGNEE_MM = 6;

/** Longueur minimale (mm) d'un trait raccourci sans points visibles (bissectrice, médiatrice… : leurs points ne sont pas dessinés). */
export const LONGUEUR_MIN_MM = 4;

/**
 * Étendue du trait sur (AB), en positions t (0 en A, 1 en B). `rogner` : tient compte du raccourcissement (tmin, tmax) ;
 * sinon, étendue complète (jusqu'à 3 cm des bords). Le trait va toujours au moins d'un point à l'autre.
 */
function etendue(d: Droite, largeur: number, hauteur: number, rogner: boolean): { t0: number; t1: number } | null {
  const { a, b } = d;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const n2 = dx * dx + dy * dy;
  if (n2 === 0) return null;
  const genre = genreDe(d);
  const m = MARGE_DROITE_MM;
  const s = genre === 'segment' ? null : prolongerDansRect(a, b, m, largeur - m, m, hauteur - m);
  const t = (x: number, y: number) => ((x - a.x) * dx + (y - a.y) * dy) / n2;
  let t0 = s && genre === 'droite' ? Math.min(0, t(s.x1, s.y1)) : 0;
  let t1 = s ? Math.max(1, t(s.x2, s.y2)) : 1;
  if (rogner && genre !== 'segment') {
    const eps = LONGUEUR_MIN_MM / Math.sqrt(n2);
    // Points visibles : le trait va au moins de A à B. Sans points visibles, il peut être plus court que [AB].
    const libre = marqueDe(d) === 'aucune';
    if (d.tmax !== undefined) t1 = Math.min(t1, Math.max(libre ? t0 + eps : 1, d.tmax));
    if (genre === 'droite' && d.tmin !== undefined) t0 = Math.max(t0, Math.min(libre ? t1 - eps : 0, d.tmin));
  }
  return { t0, t1 };
}

export const pointSur = (d: Pick<Droite, 'a' | 'b'>, t: number): Point => ({ x: d.a.x + t * (d.b.x - d.a.x), y: d.a.y + t * (d.b.y - d.a.y) });

/** Trait à dessiner sur une page de largeur × hauteur (mm) : le prolongement s'arrête à 3 cm des bords (ou avant, si le trait a été raccourci). */
export function droiteSurPage(d: Droite, largeur: number, hauteur: number): Segment | null {
  const e = etendue(d, largeur, hauteur, true);
  if (!e) return null;
  const p0 = pointSur(d, e.t0);
  const p1 = pointSur(d, e.t1);
  return { x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y };
}

/** Poignées de raccourcissement : au bout du trait, un peu au-delà. Droite : deux ; demi-droite : une (côté B) ; segment : aucune. */
export function poigneesBout(d: Droite, largeur: number, hauteur: number): { cote: 'min' | 'max'; x: number; y: number }[] {
  const genre = genreDe(d);
  const e = etendue(d, largeur, hauteur, true);
  if (!e || genre === 'segment') return [];
  const n = Math.hypot(d.b.x - d.a.x, d.b.y - d.a.y);
  const dt = DECALAGE_POIGNEE_MM / n;
  const out: { cote: 'min' | 'max'; x: number; y: number }[] = [];
  if (genre === 'droite') out.push({ cote: 'min', ...pointSur(d, e.t0 - dt) });
  out.push({ cote: 'max', ...pointSur(d, e.t1 + dt) });
  return out;
}

/**
 * Raccourcit un bout du trait en glissant sa poignée vers `p`. Le trait reste au moins de A à B et ne dépasse jamais son étendue
 * complète ; revenu à l'étendue complète, le raccourcissement disparaît.
 */
export function rognerBout(d: Droite, cote: 'min' | 'max', p: Point, largeur: number, hauteur: number): Pick<Droite, 'tmin' | 'tmax'> {
  const e = etendue(d, largeur, hauteur, false);
  const dx = d.b.x - d.a.x;
  const dy = d.b.y - d.a.y;
  const n2 = dx * dx + dy * dy;
  if (!e || n2 === 0) return {};
  const n = Math.sqrt(n2);
  const dt = DECALAGE_POIGNEE_MM / n;
  const eps = LONGUEUR_MIN_MM / n;
  const libre = marqueDe(d) === 'aucune';
  // Bout opposé tel qu'il est maintenant : la longueur minimale se mesure depuis lui.
  const actuel = etendue(d, largeur, hauteur, true) ?? e;
  const t = ((p.x - d.a.x) * dx + (p.y - d.a.y) * dy) / n2;
  if (cote === 'max') {
    const v = Math.min(e.t1, Math.max(libre ? actuel.t0 + eps : 1, t - dt));
    return { tmax: v >= e.t1 - 1e-9 ? undefined : v };
  }
  const v = Math.max(e.t0, Math.min(libre ? actuel.t1 - eps : 0, t + dt));
  return { tmin: v <= e.t0 + 1e-9 ? undefined : v };
}
