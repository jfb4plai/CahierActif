import type { Point } from './types';

/**
 * Redressement d'un trait tracé au doigt : segment, cercle ou arc de cercle, rien d'autre (pas de polygones).
 * null = geste non reconnu : le trait reste tel qu'il a été tracé. Longueurs en mm, angles en radians.
 */
export type Figure =
  | { type: 'segment'; a: Point; b: Point }
  | { type: 'cercle'; centre: Point; rayon: number }
  | { type: 'arc'; centre: Point; rayon: number; depart: number; balayage: number };

const LONGUEUR_MIN_MM = 8;
const RAYON_MAX_MM = 200;
const BALAYAGE_CERCLE = (320 * Math.PI) / 180;
const BALAYAGE_ARC_MIN = (30 * Math.PI) / 180;

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Cercle des moindres carrés (méthode de Kåsa) ; null si les points sont alignés. */
function cercleAjuste(pts: Point[]): { centre: Point; rayon: number } | null {
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p.x, 0) / n;
  const my = pts.reduce((s, p) => s + p.y, 0) / n;
  let suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
  for (const p of pts) {
    const u = p.x - mx, v = p.y - my;
    suu += u * u; svv += v * v; suv += u * v;
    suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u;
  }
  const det = suu * svv - suv * suv;
  if (Math.abs(det) < 1e-6) return null;
  const c = (suuu + suvv) / 2, d = (svvv + svuu) / 2;
  const uc = (c * svv - d * suv) / det, vc = (d * suu - c * suv) / det;
  return { centre: { x: uc + mx, y: vc + my }, rayon: Math.sqrt(uc * uc + vc * vc + (suu + svv) / n) };
}

/** Points régulièrement espacés : un doigt qui ralentit ne doit pas peser plus lourd dans l'ajustement. */
function reechantillonner(pts: Point[], pas: number): Point[] {
  const out = [pts[0]];
  let reste = pas;
  for (let i = 1; i < pts.length; i++) {
    let a = pts[i - 1];
    const b = pts[i];
    let d = dist(a, b);
    while (d >= reste) {
      a = { x: a.x + ((b.x - a.x) * reste) / d, y: a.y + ((b.y - a.y) * reste) / d };
      out.push(a);
      d -= reste;
      reste = pas;
    }
    reste -= d;
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function reconnaitre(trait: Point[]): Figure | null {
  if (trait.length < 2) return null;
  const longueur = trait.slice(1).reduce((s, p, i) => s + dist(trait[i], p), 0);
  if (longueur < LONGUEUR_MIN_MM) return null;
  const pts = reechantillonner(trait, Math.max(0.5, longueur / 150));
  const a = trait[0], b = trait[trait.length - 1];
  const corde = dist(a, b);
  if (corde > 0 && longueur / corde < 1.2) {
    const ecart = Math.max(...pts.map(p => Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / corde));
    if (ecart <= Math.max(1.5, 0.05 * corde)) return { type: 'segment', a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y } };
  }
  const c = cercleAjuste(pts);
  if (!c || c.rayon < 3 || c.rayon > RAYON_MAX_MM) return null;
  const ecarts = pts.map(p => Math.abs(dist(p, c.centre) - c.rayon) / c.rayon);
  // Un carré ou un triangle s'écartent trop du cercle : ils restent à main levée.
  if (Math.max(...ecarts) > 0.2 || Math.sqrt(ecarts.reduce((s, e) => s + e * e, 0) / ecarts.length) > 0.08) return null;
  const angle = (p: Point) => Math.atan2(p.y - c.centre.y, p.x - c.centre.x);
  let balayage = 0;
  for (let i = 1; i < pts.length; i++) {
    let d = angle(pts[i]) - angle(pts[i - 1]);
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    balayage += d;
  }
  if (Math.abs(balayage) >= BALAYAGE_CERCLE) return { type: 'cercle', ...c };
  if (Math.abs(balayage) < BALAYAGE_ARC_MIN) return null;
  return { type: 'arc', ...c, depart: angle(pts[0]), balayage };
}

/**
 * Cercle recomposé à partir de plusieurs morceaux (le doigt a décroché en cours de route) : null si les morceaux ne
 * suivent pas un même cercle ou n'en couvrent pas au moins les cinq sixièmes.
 */
export function recomposerCercle(morceaux: Point[][]): { centre: Point; rayon: number } | null {
  if (morceaux.length < 2) return null;
  const pts = morceaux.flatMap(m => (m.length < 2 ? m : reechantillonner(m, 1)));
  if (pts.length < 20) return null;
  const c = cercleAjuste(pts);
  if (!c || c.rayon < 5 || c.rayon > RAYON_MAX_MM) return null;
  const ecarts = pts.map(p => Math.abs(dist(p, c.centre) - c.rayon) / c.rayon);
  if (Math.max(...ecarts) > 0.15 || Math.sqrt(ecarts.reduce((s, e) => s + e * e, 0) / ecarts.length) > 0.06) return null;
  const secteurs = new Set(pts.map(p => Math.floor(((Math.atan2(p.y - c.centre.y, p.x - c.centre.x) + Math.PI) / (2 * Math.PI)) * 36) % 36));
  return secteurs.size >= 30 ? c : null;
}

/** Plus grande dimension (mm) d'un geste encore compris comme « poser un point » : un doigt dérape de quelques millimètres. */
const POINT_MAX_MM = 5;

/** Le geste est-il un toucher ? Rend alors le milieu du petit tracé, où poser le point ; null pour un vrai trait. */
export function pointTouche(trait: Point[]): Point | null {
  const xs = trait.map(q => q.x), ys = trait.map(q => q.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return Math.hypot(x1 - x0, y1 - y0) <= POINT_MAX_MM ? { x: (x0 + x1) / 2, y: (y0 + y1) / 2 } : null;
}
