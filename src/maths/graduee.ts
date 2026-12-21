import { nouvelId } from '../model/types';
import type { Fond, Graduee } from '../model/types';
import { calerAxe, GRILLE_FOND } from './repere';

export type ParamsGraduee = { depart: number; pas: number; sections: number };

export const SECTIONS_MAX = 20;
export const LONGUEUR_MAX_MM = 160;
/** Hauteur de la boîte : la droite est à AXE_MM du haut, les nombres sont dessous. */
export const HAUTEUR_MM = 14;
export const AXE_MM = 4;
export const DEMI_TRAIT_MM = 2.5;
const BORD_MM = 2;

export function lireNombre(s: string): number {
  const t = s.trim().replace(',', '.').replace('−', '-');
  return t === '' ? NaN : Number(t);
}

export function parametresValides(p: ParamsGraduee): string | null {
  if (!Number.isFinite(p.depart)) return 'Écrire le nombre de départ.';
  if (!Number.isFinite(p.pas) || p.pas <= 0) return 'Écrire un pas plus grand que 0.';
  if (!Number.isInteger(p.sections) || p.sections < 1 || p.sections > SECTIONS_MAX) return `Choisir de 1 à ${SECTIONS_MAX} sections.`;
  return null;
}

export function creerGraduee(x: number, y: number, p: ParamsGraduee, couleur: string, largeurPage: number): Graduee {
  const longueurMm = Math.min(LONGUEUR_MAX_MM, largeurPage - 2 * BORD_MM);
  return {
    id: nouvelId(), type: 'graduee', couleur, longueurMm,
    x: Math.max(0, Math.min(x, largeurPage - BORD_MM - longueurMm)), y,
    depart: p.depart, pas: p.pas, sections: p.sections,
  };
}

const decimales = (n: number) => {
  const s = String(n);
  if (s.includes('e-')) return Number(s.split('e-')[1]);
  return s.split('.')[1]?.length ?? 0;
};

export function graduations(o: Graduee): { x: number; valeur: string; affichee: boolean }[] {
  const d = Math.min(10, Math.max(decimales(o.depart), decimales(o.pas)));
  return Array.from({ length: o.sections + 1 }, (_, i) => ({
    x: (o.longueurMm * i) / o.sections,
    valeur: String(Number((o.depart + i * o.pas).toFixed(d))).replace('.', ',').replace('-', '−'),
    affichee: o.nombres === true || i === 0 || i === o.sections,
  }));
}

/**
 * Comme le repère : le 0 (ou le départ, si la droite ne passe pas par 0) tombe sur un coin du quadrillage, et chaque
 * section fait un nombre entier de carreaux quand la place le permet.
 */
export function caler(o: Graduee, fond: Fond, largeurPage: number, hauteurPage: number): Graduee {
  const g = GRILLE_FOND[fond];
  if (!g) return o;
  const carreaux = Math.floor(o.longueurMm / o.sections / g.px);
  const longueurMm = carreaux ? carreaux * g.px * o.sections : o.longueurMm;
  const zero = -o.depart / o.pas;
  const i = Number.isInteger(zero) && zero >= 0 && zero <= o.sections ? zero : 0;
  const ancre = (longueurMm * i) / o.sections;
  return {
    ...o, longueurMm,
    x: calerAxe(o.x + ancre, o.x, longueurMm, largeurPage, g.x0, g.px),
    y: calerAxe(o.y + AXE_MM, o.y, HAUTEUR_MM, hauteurPage, 0, g.py),
  };
}
