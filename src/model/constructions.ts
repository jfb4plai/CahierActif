import { genreDe, longueurDroite } from './droites';
import { ouvertureSignee } from './angles';
import { objetTouche } from './gomme';
import { ajouterObjet, remplacerObjet } from './ops';
import { nouvelId } from './types';
import type { Angle, CahierDoc, Droite, GenreDroite, Objet, Point, PointGeo, Trait } from './types';
import { nomSuivant } from '../maths/repere';

export type Construction = 'milieu' | 'mediatrice' | 'bissectrice' | 'parallele' | 'perpendiculaire' | 'egaux';
export type Encre = { couleur: string; epaisseur: number; marques: number }; // marques : 1, 2 ou 3 petits traits

export const CONSTRUCTIONS: { id: Construction; libelle: string; consigne: string }[] = [
  { id: 'milieu', libelle: 'Milieu', consigne: 'Toucher un segment : son milieu est placé et les deux moitiés sont codées.' },
  { id: 'mediatrice', libelle: 'Médiatrice', consigne: 'Toucher un segment : sa médiatrice est tracée, avec l’angle droit et les moitiés égales.' },
  { id: 'bissectrice', libelle: 'Bissectrice', consigne: 'Toucher un angle (tracé avec l’outil Angle) : sa bissectrice est tracée.' },
  { id: 'parallele', libelle: 'Parallèle', consigne: 'Toucher une droite ou un segment, puis le point par où passe la parallèle.' },
  { id: 'perpendiculaire', libelle: 'Perpendiculaire', consigne: 'Toucher une droite ou un segment, puis le point par où passe la perpendiculaire.' },
  { id: 'egaux', libelle: 'Côtés égaux', consigne: 'Toucher chaque segment de même longueur : il reçoit le même codage.' },
];

const LONGUEUR_REPERE_MM = 30; // écart entre les deux points qui définissent une droite construite
const COTE_CODE_MM = 8;

const plus = (p: Point, u: Point, k: number): Point => ({ x: p.x + u.x * k, y: p.y + u.y * k });
const unite = (a: Point, b: Point): Point => {
  const n = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / n, y: (b.y - a.y) / n };
};
const normale = (u: Point): Point => ({ x: -u.y, y: u.x });
const milieuDe = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

const droite = (a: Point, b: Point, e: Encre, genre: GenreDroite): Droite =>
  ({ id: nouvelId(), type: 'droite', a, b, couleur: e.couleur, epaisseur: e.epaisseur, marque: 'aucune', ...(genre !== 'droite' ? { genre } : {}) });

/** Petits traits obliques au milieu de [ab] : le codage des longueurs égales. */
export function codeEgalite(a: Point, b: Point, e: Encre): Trait[] {
  const u = unite(a, b);
  const n = normale(u);
  const m = milieuDe(a, b);
  const biais = unite({ x: 0, y: 0 }, plus(n, u, 0.4));
  return Array.from({ length: e.marques }, (_, k) => {
    const c = plus(m, u, (k - (e.marques - 1) / 2) * 1.4);
    return { id: nouvelId(), type: 'trait', points: [plus(c, biais, -1.8), plus(c, biais, 1.8)], couleur: e.couleur, epaisseur: e.epaisseur };
  });
}

/** Coin d'angle droit en s, entre les directions u et v. */
const codeDroit = (s: Point, u: Point, v: Point, e: Encre): Angle =>
  ({ id: nouvelId(), type: 'angle', s, a: plus(s, u, COTE_CODE_MM), b: plus(s, v, COTE_CODE_MM), couleur: e.couleur, epaisseur: e.epaisseur });

const grouper = (liste: Objet[]): Objet[] => {
  const groupe = nouvelId();
  return liste.map(o => ({ ...o, groupe }));
};
const ajouter = (doc: CahierDoc, i: number, liste: Objet[]) => grouper(liste).reduce((d, o) => ajouterObjet(d, i, o), doc);

export const estSegment = (o: Objet): o is Droite => o.type === 'droite' && genreDe(o) === 'segment';

/** Objet que la construction attend à l'endroit touché. */
export function cibleDe(doc: CahierDoc, i: number, c: Construction, q: Point): Droite | Angle | undefined {
  const page = doc.pages[i];
  return [...page.objets].reverse().find((o): o is Droite | Angle => {
    const bonType = c === 'bissectrice' ? o.type === 'angle' : c === 'parallele' || c === 'perpendiculaire' ? o.type === 'droite' : estSegment(o);
    return bonType && objetTouche(o, q, 3, page);
  });
}

/** Constructions faites d'un seul toucher. */
export function construireSur(doc: CahierDoc, i: number, c: Construction, cible: Droite | Angle, e: Encre): CahierDoc {
  if (cible.type === 'angle') {
    if (c !== 'bissectrice') return doc;
    const depart = Math.atan2(cible.a.y - cible.s.y, cible.a.x - cible.s.x);
    const t = depart + ouvertureSignee(cible.s, cible.a, cible.b, cible.rentrant) / 2;
    return ajouter(doc, i, [droite(cible.s, plus(cible.s, { x: Math.cos(t), y: Math.sin(t) }, LONGUEUR_REPERE_MM), e, 'demi')]);
  }
  const { a, b } = cible;
  const m = milieuDe(a, b);
  if (c === 'egaux') return ajouter(doc, i, codeEgalite(a, b, e));
  const moities = [...codeEgalite(a, m, e), ...codeEgalite(m, b, e)];
  if (c === 'milieu') {
    const noms = doc.pages[i].objets.flatMap(o => (o.type === 'point' ? [{ nom: o.nom, x: 0, y: 0 }] : []));
    const point: PointGeo = { id: nouvelId(), type: 'point', x: m.x, y: m.y, nom: nomSuivant(noms), couleur: e.couleur };
    return ajouter(doc, i, [point, ...moities]);
  }
  if (c !== 'mediatrice') return doc;
  const u = unite(a, b);
  const n = normale(u);
  const demi = Math.max(LONGUEUR_REPERE_MM, longueurDroite(cible) / 2) / 2;
  return ajouter(doc, i, [droite(plus(m, n, -demi), plus(m, n, demi), e, 'droite'), codeDroit(m, u, n, e), ...moities]);
}

/** Parallèle ou perpendiculaire à `ref` passant par `p` ; null si la parallèle se confondrait avec `ref`. */
export function construireParPoint(doc: CahierDoc, i: number, c: 'parallele' | 'perpendiculaire', ref: Droite, p: Point, e: Encre): CahierDoc | null {
  const u = unite(ref.a, ref.b);
  const t = (p.x - ref.a.x) * u.x + (p.y - ref.a.y) * u.y;
  const pied = plus(ref.a, u, t);
  const ecart = Math.hypot(p.x - pied.x, p.y - pied.y);
  if (c === 'parallele') {
    if (ecart < 2) return null;
    const neuve: Droite = { ...droite(plus(p, u, -LONGUEUR_REPERE_MM / 2), plus(p, u, LONGUEUR_REPERE_MM / 2), e, 'droite'), paralleles: true };
    return ajouterObjet(remplacerObjet(doc, i, ref.id, [{ ...ref, paralleles: true }]), i, neuve);
  }
  const n = ecart < 0.5 ? normale(u) : unite(pied, p);
  const longueur = Math.max(LONGUEUR_REPERE_MM, ecart);
  return ajouter(doc, i, [droite(pied, plus(pied, n, longueur), e, 'droite'), codeDroit(pied, u, n, e)]);
}
