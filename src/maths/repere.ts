import { prolongerDansRect } from '../model/droites';
import { nouvelId } from '../model/types';
import type { Fond, PointRepere, Repere } from '../model/types';

export const MARGE_MM = 6; // place des étiquettes autour du quadrillage
export const UNITES_MM = [5, 10, 20];
const LARGEUR_MAX_MM = 180;
const HAUTEUR_MAX_MM = 260;

export type ParamsRepere = { xmin: number; xmax: number; ymin: number; ymax: number; uniteMm: number };
export type Graduation = { valeur: number; position: number }; // position absolue en mm (x pour l'axe X, y pour l'axe Y)
export type GeometrieRepere = {
  largeur: number;
  hauteur: number;
  origine: { x: number; y: number }; // absolue, mm
  graduationsX: Graduation[];
  graduationsY: Graduation[];
};

/** Borne saisie au clavier : accepte le signe moins typographique et la virgule ; vide ou illisible = NaN (refusé). */
export function lireBorne(s: string): number {
  const t = s.trim().replace(/[−–]/g, '-').replace(',', '.');
  return t === '' || t === '-' ? NaN : Number(t);
}

export function parametresValides(p: ParamsRepere): string | null {
  const nombres = [p.xmin, p.xmax, p.ymin, p.ymax];
  if (!nombres.every(Number.isInteger)) return 'Les bornes doivent être des nombres entiers.';
  if (!(p.xmin <= 0 && 0 <= p.xmax && p.ymin <= 0 && 0 <= p.ymax)) return 'Chaque axe doit contenir 0 (minimum ≤ 0 ≤ maximum).';
  if (p.xmax - p.xmin < 1 || p.ymax - p.ymin < 1) return 'Chaque axe doit couvrir au moins une unité.';
  if (!UNITES_MM.includes(p.uniteMm)) return 'Choisissez une unité de 5 mm, 1 cm ou 2 cm.';
  if ((p.xmax - p.xmin) * p.uniteMm > LARGEUR_MAX_MM || (p.ymax - p.ymin) * p.uniteMm > HAUTEUR_MAX_MM) {
    return 'Le repère dépasse la page : réduisez l’étendue des axes ou l’unité.';
  }
  return null;
}

export function creerRepere(x: number, y: number, p: ParamsRepere, couleur: string): Repere {
  return { id: nouvelId(), type: 'repere', x, y, ...p, points: [], couleur };
}

export function versMm(r: Repere, ux: number, uy: number): { x: number; y: number } {
  return { x: r.x + MARGE_MM + (ux - r.xmin) * r.uniteMm, y: r.y + MARGE_MM + (r.ymax - uy) * r.uniteMm };
}

export function versUnites(r: Repere, xmm: number, ymm: number): { x: number; y: number } {
  return { x: r.xmin + (xmm - r.x - MARGE_MM) / r.uniteMm, y: r.ymax - (ymm - r.y - MARGE_MM) / r.uniteMm };
}

export function geometrieRepere(r: Repere): GeometrieRepere {
  const graduationsX: Graduation[] = [];
  for (let v = r.xmin; v <= r.xmax; v++) graduationsX.push({ valeur: v, position: versMm(r, v, 0).x });
  const graduationsY: Graduation[] = [];
  for (let v = r.ymin; v <= r.ymax; v++) graduationsY.push({ valeur: v, position: versMm(r, 0, v).y });
  return {
    largeur: (r.xmax - r.xmin) * r.uniteMm + 2 * MARGE_MM,
    hauteur: (r.ymax - r.ymin) * r.uniteMm + 2 * MARGE_MM,
    origine: versMm(r, 0, 0),
    graduationsX,
    graduationsY,
  };
}

/** Pas du quadrillage de chaque fond : x à partir de `x0` (marge du Seyes), y à partir du haut. */
export const GRILLE_FOND: Partial<Record<Fond, { x0: number; px: number; py: number }>> = {
  quadrille5: { x0: 0, px: 5, py: 5 },
  quadrille10: { x0: 0, px: 10, py: 10 },
  pointe: { x0: 0, px: 5, py: 5 },
  seyes: { x0: 40, px: 8, py: 8 },
};

/**
 * Position d'un objet (bord `depart`, longueur `taille`) pour que son point `o` tombe sur une ligne du quadrillage
 * (`x0` + multiple de `pas`), la plus proche possible en gardant l'objet dans la page.
 */
export function calerAxe(o: number, depart: number, taille: number, page: number, x0: number, pas: number): number {
  const decalage = o - depart; // distance du bord de l'objet à son point d'ancrage
  const k = Math.round((o - x0) / pas);
  const kMin = Math.ceil((decalage - x0) / pas);
  const kMax = Math.floor((page - taille + decalage - x0) / pas);
  return x0 + (kMin <= kMax ? Math.min(kMax, Math.max(kMin, k)) : k) * pas - decalage;
}

/** Déplace le repère pour que son origine (0 ; 0) tombe sur un coin du quadrillage, le plus près possible et dans la page. */
export function caler(r: Repere, fond: Fond, largeurPage: number, hauteurPage: number): Repere {
  const g = GRILLE_FOND[fond];
  if (!g) return r;
  const { origine, largeur, hauteur } = geometrieRepere(r);
  return { ...r, x: calerAxe(origine.x, r.x, largeur, largeurPage, g.x0, g.px), y: calerAxe(origine.y, r.y, hauteur, hauteurPage, 0, g.py) };
}

const arrondirDemi = (v: number) => Math.round(v * 2) / 2;

/** Les axes dépassent la dernière graduation de 3,5 mm (dans la marge de 6 mm) pour porter une flèche vers le +infini. */
export const PROLONGEMENT_AXE_MM = 3.5;
const TETE_LONGUEUR_MM = 2;
const TETE_DEMI_LARGEUR_MM = 1;
type Pt = { x: number; y: number };
export type AxesAvecFleches = {
  axeX: { x1: number; y1: number; x2: number; y2: number }; // de la gauche du quadrillage au bout de la flèche
  axeY: { x1: number; y1: number; x2: number; y2: number }; // du bas du quadrillage au bout de la flèche
  teteX: [Pt, Pt, Pt]; // chevron en bout d'axe X (vers la droite), coordonnées absolues en mm
  teteY: [Pt, Pt, Pt]; // chevron en bout d'axe Y (vers le haut)
};

/** Axes du repère, prolongés d'une flèche vers les valeurs croissantes (droite pour x, haut pour y). Coordonnées absolues en mm. */
export function axesAvecFleches(r: Repere): AxesAvecFleches {
  const g = geometrieRepere(r);
  const gauche = r.x + MARGE_MM;
  const droite = r.x + g.largeur - MARGE_MM;
  const haut = r.y + MARGE_MM;
  const bas = r.y + g.hauteur - MARGE_MM;
  const bx = droite + PROLONGEMENT_AXE_MM;
  const by = haut - PROLONGEMENT_AXE_MM;
  return {
    axeX: { x1: gauche, y1: g.origine.y, x2: bx, y2: g.origine.y },
    axeY: { x1: g.origine.x, y1: bas, x2: g.origine.x, y2: by },
    teteX: [{ x: bx - TETE_LONGUEUR_MM, y: g.origine.y - TETE_DEMI_LARGEUR_MM }, { x: bx, y: g.origine.y }, { x: bx - TETE_LONGUEUR_MM, y: g.origine.y + TETE_DEMI_LARGEUR_MM }],
    teteY: [{ x: g.origine.x - TETE_DEMI_LARGEUR_MM, y: by + TETE_LONGUEUR_MM }, { x: g.origine.x, y: by }, { x: g.origine.x + TETE_DEMI_LARGEUR_MM, y: by + TETE_LONGUEUR_MM }],
  };
}

export function nomSuivant(points: PointRepere[]): string {
  const pris = new Set(points.map(p => p.nom));
  for (let tour = 0; ; tour++) {
    for (let i = 0; i < 26; i++) {
      const nom = String.fromCharCode(65 + i) + (tour === 0 ? '' : String(tour));
      if (!pris.has(nom)) return nom;
    }
  }
}

/** Toucher hors du quadrillage ou sur un point existant : repère inchangé (même référence). */
export function ajouterPoint(r: Repere, xmm: number, ymm: number): Repere {
  const u = versUnites(r, xmm, ymm);
  const x = arrondirDemi(u.x);
  const y = arrondirDemi(u.y);
  if (x < r.xmin || x > r.xmax || y < r.ymin || y > r.ymax) return r;
  if (r.points.some(p => p.x === x && p.y === y)) return r;
  return { ...r, points: [...r.points, { nom: nomSuivant(r.points), x, y }] };
}

/** Supprimer un point supprime aussi les droites qui passent par lui. */
export function supprimerPoint(r: Repere, nom: string): Repere {
  const reste = (r.droites ?? []).filter(d => d.a !== nom && d.b !== nom);
  const out: Repere = { ...r, points: r.points.filter(p => p.nom !== nom) };
  if (r.droites) out.droites = reste;
  return out;
}

/** Deux points distincts du repère, droite pas encore tracée (AB et BA sont la même droite) : sinon repère inchangé. */
export function ajouterDroite(r: Repere, a: string, b: string): Repere {
  const connus = new Set(r.points.map(p => p.nom));
  if (a === b || !connus.has(a) || !connus.has(b)) return r;
  const droites = r.droites ?? [];
  if (droites.some(d => (d.a === a && d.b === b) || (d.a === b && d.b === a))) return r;
  return { ...r, droites: [...droites, { a, b }] };
}

export function supprimerDroite(r: Repere, a: string, b: string): Repere {
  return { ...r, droites: (r.droites ?? []).filter(d => !(d.a === a && d.b === b)) };
}

export const nomDroite = (d: { a: string; b: string }) => `(${d.a}${d.b})`;

/**
 * Extrémités (mm page) de la droite (ab), prolongée jusqu'aux bords du quadrillage (découpe de Liang-Barsky).
 * null si un point manque (document modifié à la main) ou si les deux points sont confondus.
 */
export function extremitesDroite(r: Repere, a: string, b: string): { x1: number; y1: number; x2: number; y2: number } | null {
  const A = r.points.find(p => p.nom === a);
  const B = r.points.find(p => p.nom === b);
  if (!A || !B) return null;
  const s = prolongerDansRect(A, B, r.xmin, r.xmax, r.ymin, r.ymax);
  if (!s) return null;
  const p0 = versMm(r, s.x1, s.y1);
  const p1 = versMm(r, s.x2, s.y2);
  return { x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y };
}

export function formatNombre(v: number): string {
  return String(v).replace('.', ',');
}

export function etiquettePoint(p: PointRepere): string {
  return `${p.nom}(${formatNombre(p.x)} ; ${formatNombre(p.y)})`;
}
