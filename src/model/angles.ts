import { distPointSegmentXY } from './geometrie';
import { nouvelId } from './types';
import type { Angle, Point } from './types';

/** Côté le plus court accepté (mm) : en dessous, le sommet et le point se confondent. */
export const COTE_MIN_ANGLE_MM = 4;
/** Ouverture minimale (degrés) : deux côtés presque superposés ne forment pas un angle lisible. */
export const OUVERTURE_MIN_DEG = 3;
/** Rayon maximal de l'arc (mm) ; il diminue si un côté est court. */
export const RAYON_ARC_MAX_MM = 8;

const RAD = Math.PI / 180;

/** Direction (radians) du sommet vers un point. */
const direction = (s: Point, q: Point): number => Math.atan2(q.y - s.y, q.x - s.x);

/** Ouverture signée de l'angle (radians) de [sa] vers [sb], ramenée dans ]-π, π] : toujours l'angle intérieur (≤ 180°). */
export function ouvertureSignee(s: Point, a: Point, b: Point): number {
  let d = direction(s, b) - direction(s, a);
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d <= -Math.PI) d += 2 * Math.PI;
  return d;
}

/** Ouverture de l'angle en degrés, entre 0 et 180. */
export const ouvertureDeg = (o: Pick<Angle, 's' | 'a' | 'b'>): number => Math.abs(ouvertureSignee(o.s, o.a, o.b)) / RAD;

/** Angle valide : trois points, côtés assez longs, ouverture lisible. null sinon (un toucher raté ne crée rien). */
export function creerAngle(s: Point, a: Point, b: Point, couleur: string, epaisseur: number, mesure = false): Angle | null {
  if (Math.hypot(a.x - s.x, a.y - s.y) < COTE_MIN_ANGLE_MM || Math.hypot(b.x - s.x, b.y - s.y) < COTE_MIN_ANGLE_MM) return null;
  if (Math.abs(ouvertureSignee(s, a, b)) / RAD < OUVERTURE_MIN_DEG) return null;
  return { id: nouvelId(), type: 'angle', s: { ...s }, a: { ...a }, b: { ...b }, couleur, epaisseur, ...(mesure ? { mesure: true } : {}) };
}

/** Rayon de l'arc : 8 mm au plus, et jamais plus de 40 % du côté le plus court. */
export function rayonArc(o: Pick<Angle, 's' | 'a' | 'b'>): number {
  const c = Math.min(Math.hypot(o.a.x - o.s.x, o.a.y - o.s.y), Math.hypot(o.b.x - o.s.x, o.b.y - o.s.y));
  return Math.min(RAYON_ARC_MAX_MM, 0.4 * c);
}

/** Points de l'arc de cercle à l'intérieur de l'angle (du côté [sa] vers le côté [sb]), un point tous les 4° environ. */
export function pointsArc(o: Pick<Angle, 's' | 'a' | 'b'>): Point[] {
  const d = ouvertureSignee(o.s, o.a, o.b);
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

/** Un angle de 90° (à 1,5° près : les points se posent au doigt) se marque d'un coin, pas d'un arc. */
export const TOLERANCE_DROIT_DEG = 1.5;
export const COTE_COIN_MM = 4;
export const estDroit = (o: Pick<Angle, 's' | 'a' | 'b'>): boolean => Math.abs(ouvertureDeg(o) - 90) <= TOLERANCE_DROIT_DEG;

/**
 * Marque de l'angle droit « à la belge » : deux petits traits perpendiculaires formant le coin d'un carré posé dans l'angle
 * (le carré n'est pas fermé sur les côtés de l'angle). Trois points : sur un côté, le coin, sur l'autre côté. null si l'angle n'est pas droit.
 */
export function pointsCoinDroit(o: Pick<Angle, 's' | 'a' | 'b'>): Point[] | null {
  if (!estDroit(o)) return null;
  const la = Math.hypot(o.a.x - o.s.x, o.a.y - o.s.y);
  const lb = Math.hypot(o.b.x - o.s.x, o.b.y - o.s.y);
  const d = Math.min(COTE_COIN_MM, 0.4 * Math.min(la, lb));
  const u = { x: (o.a.x - o.s.x) / la, y: (o.a.y - o.s.y) / la };
  const v = { x: (o.b.x - o.s.x) / lb, y: (o.b.y - o.s.y) / lb };
  const p1 = { x: o.s.x + u.x * d, y: o.s.y + u.y * d };
  const p2 = { x: o.s.x + v.x * d, y: o.s.y + v.y * d };
  return [p1, { x: p1.x + v.x * d, y: p1.y + v.y * d }, p2];
}

/** Marque tracée à l'intérieur de l'angle : le coin si l'angle est droit, sinon l'arc de cercle. */
export const pointsMarque = (o: Pick<Angle, 's' | 'a' | 'b'>): Point[] => pointsCoinDroit(o) ?? pointsArc(o);

/** Mesure écrite (degrés entiers) et son centre : sur la bissectrice, au-delà de la marque. */
export const texteMesure = (o: Pick<Angle, 's' | 'a' | 'b'>): string => `${Math.round(ouvertureDeg(o))}°`;
export function positionMesure(o: Pick<Angle, 's' | 'a' | 'b'>): Point {
  const d = ouvertureSignee(o.s, o.a, o.b);
  const t = direction(o.s, o.a) + d / 2;
  const r = rayonArc(o) + 4.5;
  return { x: o.s.x + r * Math.cos(t), y: o.s.y + r * Math.sin(t) };
}

/** Distance (mm) d'un point au dessin de l'angle (deux côtés et marque) : sert à toucher, choisir et gommer. */
export function distPointAngle(p: Point, o: Pick<Angle, 's' | 'a' | 'b'>): number {
  const arc = pointsMarque(o);
  let d = Math.min(distPointSegmentXY(p, o.s, o.a), distPointSegmentXY(p, o.s, o.b));
  for (let i = 1; i < arc.length; i++) d = Math.min(d, distPointSegmentXY(p, arc[i - 1], arc[i]));
  return d;
}
