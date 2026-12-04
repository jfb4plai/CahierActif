import { cheminsPage } from './formes';
import { membresDuGroupe } from './ops';
import { nouvelId } from './types';
import type { Droite, Objet, Point, PointGeo } from './types';

export type GenreTransformation = 'axiale' | 'centrale' | 'translation' | 'rotation' | 'homothetie';

export const TRANSFORMATIONS: { id: GenreTransformation; libelle: string; consignes: string[] }[] = [
  { id: 'axiale', libelle: 'Symétrie orthogonale', consignes: ['Toucher la figure.', 'Toucher l’axe (une droite ou un segment).'] },
  { id: 'centrale', libelle: 'Symétrie centrale', consignes: ['Toucher la figure.', 'Toucher le centre.'] },
  { id: 'translation', libelle: 'Translation', consignes: ['Toucher la figure.', 'Toucher le point de départ du déplacement.', 'Toucher le point d’arrivée.'] },
  { id: 'rotation', libelle: 'Rotation', consignes: ['Toucher la figure.', 'Toucher le centre.'] },
  { id: 'homothetie', libelle: 'Agrandir / réduire', consignes: ['Toucher la figure.', 'Toucher le centre.'] },
];

export type Application = (p: Point) => Point;

/** Symétrie orthogonale par rapport à la droite (ab). */
export const axiale = (a: Point, b: Point): Application => p => {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return { x: 2 * (a.x + t * dx) - p.x, y: 2 * (a.y + t * dy) - p.y };
};
export const centrale = (c: Point): Application => p => ({ x: 2 * c.x - p.x, y: 2 * c.y - p.y });
export const translation = (de: Point, vers: Point): Application => p => ({ x: p.x + vers.x - de.x, y: p.y + vers.y - de.y });
/** Angle positif = sens inverse des aiguilles d'une montre à l'écran (l'axe y de la page va vers le bas). */
export const rotation = (c: Point, degres: number): Application => p => {
  const r = (degres * Math.PI) / 180;
  const dx = p.x - c.x, dy = p.y - c.y;
  return { x: c.x + dx * Math.cos(r) + dy * Math.sin(r), y: c.y - dx * Math.sin(r) + dy * Math.cos(r) };
};
export const homothetie = (c: Point, rapport: number): Application => p => ({ x: c.x + (p.x - c.x) * rapport, y: c.y + (p.y - c.y) * rapport });

const TRANSFORMABLES: Objet['type'][] = ['trait', 'droite', 'angle', 'forme', 'point'];

const sommets = (o: Objet): Point[] => (o.type === 'droite' ? [o.a, o.b] : o.type === 'angle' ? [o.s] : []);

/**
 * Figure désignée par l'objet touché : son groupe, plus les points nommés posés sur ses sommets (les lettres suivent la
 * figure). Les textes et les objets de maths ne se transforment pas.
 */
export function figureDe(objets: Objet[], id: string): Objet[] {
  const ids = new Set(membresDuGroupe(objets, id));
  const base = objets.filter(o => ids.has(o.id) && TRANSFORMABLES.includes(o.type));
  const s = base.flatMap(sommets);
  const noms = objets.filter(o => o.type === 'point' && !ids.has(o.id) && s.some(q => Math.hypot(q.x - o.x, q.y - o.y) <= 1.5));
  return [...base, ...noms];
}

/** Image d'une figure : nouveaux objets, groupés, à la couleur choisie ; le point A devient A'. */
export function image(figure: Objet[], f: Application, couleur: string): Objet[] {
  const groupe = nouvelId();
  const commun = () => ({ id: nouvelId(), couleur, groupe });
  return figure.flatMap((o): Objet[] => {
    switch (o.type) {
      case 'trait': return [{ ...o, ...commun(), points: o.points.map(q => ({ ...q, ...f(q) })) }];
      case 'droite': return [{ ...(o as Droite), ...commun(), a: f(o.a), b: f(o.b) }];
      case 'angle': return [{ ...o, ...commun(), s: f(o.s), a: f(o.a), b: f(o.b) }];
      case 'point': return [{ ...(o as PointGeo), ...commun(), ...f(o), nom: `${o.nom}'` }];
      // Une forme devient un tracé : une symétrie ou une rotation ne peut pas toujours s'écrire avec sa boîte.
      case 'forme': return cheminsPage(o).map(c => ({ ...commun(), type: 'trait', epaisseur: o.epaisseur, points: (c.ferme ? [...c.pts, c.pts[0]] : c.pts).map(f) }));
      default: return [];
    }
  });
}

/** Une partie de l'image sort-elle de la page ? */
export function sortDeLaPage(objets: Objet[], largeur: number, hauteur: number): boolean {
  const pts = objets.flatMap(o => (o.type === 'trait' ? o.points : o.type === 'droite' ? [o.a, o.b] : o.type === 'angle' ? [o.s, o.a, o.b] : o.type === 'point' ? [o] : []));
  return pts.some(p => p.x < 0 || p.y < 0 || p.x > largeur || p.y > hauteur);
}
