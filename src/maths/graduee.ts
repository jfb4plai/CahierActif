import { nouvelId } from '../model/types';
import type { Fond, Graduee } from '../model/types';
import { calerAxe, GRILLE_FOND } from './repere';

/** `carreaux` : carreaux du quadrillage entre deux graduations (absent : page sans quadrillage). */
export type ParamsGraduee = { depart: number; pas: number; sections: number; carreaux?: number };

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

export const CARREAUX_MAX = 10;
export const longueurMax = (largeurPage: number) => Math.min(LONGUEUR_MAX_MM, largeurPage - 2 * BORD_MM);

export function parametresValides(p: ParamsGraduee, grille?: { fond: Fond; largeurPage: number }): string | null {
  if (!Number.isFinite(p.depart)) return 'Écrire le nombre de départ.';
  if (!Number.isFinite(p.pas) || p.pas <= 0) return 'Écrire un pas plus grand que 0.';
  if (!Number.isInteger(p.sections) || p.sections < 1 || p.sections > SECTIONS_MAX) return `Choisir de 1 à ${SECTIONS_MAX} sections.`;
  if (grille && p.carreaux !== undefined) {
    if (!Number.isInteger(p.carreaux) || p.carreaux < 1 || p.carreaux > CARREAUX_MAX) return `Choisir de 1 à ${CARREAUX_MAX} carreaux par graduation.`;
    const mm = p.carreaux * (GRILLE_FOND[grille.fond]?.px ?? 0) * p.sections;
    if (mm > longueurMax(grille.largeurPage)) return `La droite ferait ${Math.round(mm / 10)} cm, la page n'en offre que ${Math.floor(longueurMax(grille.largeurPage) / 10)}. Moins de sections ou moins de carreaux par graduation.`;
  }
  return null;
}

/** Fond du quadrillage sur lequel la droite se cale : une page vierge sans fond reçoit le quadrillé 5 mm. */
export function fondDeLaDroite(fondPage: Fond, vierge: boolean): Fond {
  return fondPage === 'aucun' && vierge ? 'quadrille5' : fondPage;
}

/** Une graduation vaut 1 cm quand c'est possible (2 carreaux de 5 mm), sinon 1 carreau. */
export const carreauxParDefaut = (fond: Fond): number => (GRILLE_FOND[fond]?.px === 5 ? 2 : 1);

export function libelleGraduation(fond: Fond, carreaux: number): string {
  const px = GRILLE_FOND[fond]?.px ?? 0;
  const mm = carreaux * px;
  const long = mm % 10 === 0 ? `${mm / 10} cm` : mm === 15 || mm === 25 ? `${mm / 10} cm`.replace('.', ',') : `${mm} mm`;
  const unite = fond === 'pointe' ? 'écart' : 'carreau';
  return `1 graduation = ${long} = ${carreaux} ${unite}${carreaux > 1 ? 'x' : ''} de ${px} mm`.replace('écartx', 'écarts');
}

export function creerGraduee(x: number, y: number, p: ParamsGraduee, couleur: string, largeurPage: number, sectionMm?: number): Graduee {
  const longueurMm = sectionMm ? sectionMm * p.sections : longueurMax(largeurPage);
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
  const carreaux = Math.floor(o.longueurMm / o.sections / g.px + 1e-9);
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
