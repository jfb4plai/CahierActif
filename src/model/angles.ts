import { distPointSegmentXY } from './geometrie';
import { nouvelId } from './types';
import type { Angle, Point } from './types';

/** Ce qu'il faut pour calculer un angle : sommet, deux points et, si l'angle dépasse 180°, `rentrant`. */
type GeoAngle = Pick<Angle, 's' | 'a' | 'b'> & { rentrant?: boolean };

/** Côté le plus court accepté (mm) : en dessous, le sommet et le point se confondent. */
export const COTE_MIN_ANGLE_MM = 4;
/** Ouverture minimale (degrés) : deux côtés presque superposés ne forment pas un angle lisible. */
export const OUVERTURE_MIN_DEG = 3;
/** Rayon maximal de l'arc (mm) ; il diminue si un côté est court. */
export const RAYON_ARC_MAX_MM = 8;

const RAD = Math.PI / 180;

/** Direction (radians) du sommet vers un point. */
const direction = (s: Point, q: Point): number => Math.atan2(q.y - s.y, q.x - s.x);

/**
 * Ouverture signée de l'angle (radians) de [sa] vers [sb] : par défaut l'angle intérieur, ramené dans ]-π, π] (≤ 180°) ;
 * `rentrant` : l'autre angle, celui de plus de 180° (même sens de balayage inversé).
 */
export function ouvertureSignee(s: Point, a: Point, b: Point, rentrant = false): number {
  let d = direction(s, b) - direction(s, a);
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d <= -Math.PI) d += 2 * Math.PI;
  if (rentrant) d = d > 0 ? d - 2 * Math.PI : d + 2 * Math.PI;
  return d;
}

/** Ouverture de l'angle en degrés : entre 0 et 180, ou entre 180 et 360 pour un angle rentrant. */
export const ouvertureDeg = (o: GeoAngle): number => Math.abs(ouvertureSignee(o.s, o.a, o.b, o.rentrant)) / RAD;

/** Angle valide : trois points, côtés assez longs, ouverture lisible. null sinon (un toucher raté ne crée rien). */
export function creerAngle(s: Point, a: Point, b: Point, couleur: string, epaisseur: number, mesure = false, rentrant = false): Angle | null {
  if (Math.hypot(a.x - s.x, a.y - s.y) < COTE_MIN_ANGLE_MM || Math.hypot(b.x - s.x, b.y - s.y) < COTE_MIN_ANGLE_MM) return null;
  if (Math.abs(ouvertureSignee(s, a, b)) / RAD < OUVERTURE_MIN_DEG) return null;
  return { id: nouvelId(), type: 'angle', s: { ...s }, a: { ...a }, b: { ...b }, couleur, epaisseur, ...(mesure ? { mesure: true } : {}), ...(rentrant ? { rentrant: true } : {}) };
}

/** Rayon de l'arc : 8 mm au plus, et jamais plus de 40 % du côté le plus court. */
export function rayonArc(o: GeoAngle): number {
  const c = Math.min(Math.hypot(o.a.x - o.s.x, o.a.y - o.s.y), Math.hypot(o.b.x - o.s.x, o.b.y - o.s.y));
  return Math.min(RAYON_ARC_MAX_MM, 0.4 * c);
}

/** Points de l'arc de cercle à l'intérieur de l'angle (du côté [sa] vers le côté [sb]), un point tous les 4° environ. */
export function pointsArc(o: GeoAngle): Point[] {
  const d = ouvertureSignee(o.s, o.a, o.b, o.rentrant);
  const r = rayonArc(o);
  const n = Math.max(2, Math.ceil(Math.abs(d) / (4 * RAD)));
  const dep = direction(o.s, o.a);
  const pts: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const t = dep + (d * i) / n;
    pts.push({ x: o.s.x + r * Math.cos(t), y: o.s.y + r * Math.sin(t) });
  }
  return pts;
}

/** Un angle de 90° (à 1,5° près : les points se posent au doigt) se marque d'un coin, pas d'un arc ; jamais un angle rentrant. */
export const TOLERANCE_DROIT_DEG = 1.5;
export const estDroit = (o: GeoAngle): boolean => Math.abs(ouvertureDeg(o) - 90) <= TOLERANCE_DROIT_DEG;

/** Coin « à la belge » : décalage (mm) du coin par rapport à chaque côté, et longueur de chacun de ses deux petits traits. */
export const DECALAGE_COIN_MM = 2.5;
export const BRANCHE_COIN_MM = 4.5;

/**
 * Marque de l'angle droit « à la belge » : un petit angle droit (deux traits perpendiculaires) posé à l'intérieur de l'angle,
 * parallèle aux côtés, qui ne touche pas les côtés (ce n'est pas le petit carré fermé à la française).
 * Son coin pointe vers le sommet, décalé de DECALAGE_COIN_MM le long de chaque côté ; chaque trait file ensuite parallèlement au côté.
 * Trois points : bout du trait parallèle au premier côté, coin, bout du trait parallèle au second côté.
 * Réduit proportionnellement si un côté est court. null si l'angle n'est pas droit.
 */
export function pointsCoinDroit(o: GeoAngle): Point[] | null {
  if (!estDroit(o)) return null;
  const la = Math.hypot(o.a.x - o.s.x, o.a.y - o.s.y);
  const lb = Math.hypot(o.b.x - o.s.x, o.b.y - o.s.y);
  const k = Math.min(1, (0.5 * Math.min(la, lb)) / (DECALAGE_COIN_MM + BRANCHE_COIN_MM));
  const d = DECALAGE_COIN_MM * k;
  const l = BRANCHE_COIN_MM * k;
  const u = { x: (o.a.x - o.s.x) / la, y: (o.a.y - o.s.y) / la };
  const v = { x: (o.b.x - o.s.x) / lb, y: (o.b.y - o.s.y) / lb };
  const coin = { x: o.s.x + (u.x + v.x) * d, y: o.s.y + (u.y + v.y) * d };
  return [{ x: coin.x + u.x * l, y: coin.y + u.y * l }, coin, { x: coin.x + v.x * l, y: coin.y + v.y * l }];
}

/** Marque tracée à l'intérieur de l'angle : le coin si l'angle est droit, sinon l'arc de cercle. */
export const pointsMarque = (o: GeoAngle): Point[] => pointsCoinDroit(o) ?? pointsArc(o);

/** Mesure écrite (degrés entiers) et son centre : sur la bissectrice, au-delà de la marque. */
export const texteMesure = (o: GeoAngle): string => `${Math.round(ouvertureDeg(o))}°`;
export function positionMesure(o: GeoAngle): Point {
  const d = ouvertureSignee(o.s, o.a, o.b, o.rentrant);
  const t = direction(o.s, o.a) + d / 2;
  const r = rayonArc(o) + 4.5;
  return { x: o.s.x + r * Math.cos(t), y: o.s.y + r * Math.sin(t) };
}

/** Vrai si p est dans la part de disque (rayon `rayon` mm autour du sommet) que balaie l'angle, côté marqué compris. */
export function dansSecteur(p: Point, o: GeoAngle, rayon: number): boolean {
  if (Math.hypot(p.x - o.s.x, p.y - o.s.y) > rayon) return false;
  const d = ouvertureSignee(o.s, o.a, o.b, o.rentrant);
  const u = direction(o.s, p) - direction(o.s, o.a);
  const w = ((((d >= 0 ? u : -u) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
  return w <= Math.abs(d);
}

/** Glisser le sommet déplace tout l'angle : les trois points suivent le sommet (les côtés gardent leur forme). */
export function deplacerParSommet(o: Pick<Angle, 's' | 'a' | 'b'>, nouveauS: Point): Pick<Angle, 's' | 'a' | 'b'> {
  const dx = nouveauS.x - o.s.x;
  const dy = nouveauS.y - o.s.y;
  return { s: { ...nouveauS }, a: { x: o.a.x + dx, y: o.a.y + dy }, b: { x: o.b.x + dx, y: o.b.y + dy } };
}

/**
 * Distance (mm) d'un point au dessin de l'angle (deux côtés et marque) : sert à toucher, choisir et gommer.
 * 0 à l'intérieur de la marque (le petit secteur autour du sommet) : on peut saisir l'angle sans viser un trait fin.
 */
export function distPointAngle(p: Point, o: GeoAngle): number {
  if (dansSecteur(p, o, rayonArc(o) + 1)) return 0;
  const arc = pointsMarque(o);
  let d = Math.min(distPointSegmentXY(p, o.s, o.a), distPointSegmentXY(p, o.s, o.b));
  for (let i = 1; i < arc.length; i++) d = Math.min(d, distPointSegmentXY(p, arc[i - 1], arc[i]));
  return d;
}
