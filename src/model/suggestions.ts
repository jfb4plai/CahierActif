import { creerDroite, distPointDroite } from './droites';
import { formeDepuisGlisse } from './formes';
import { ajouterObjet, remplacerObjet, supprimerObjets } from './ops';
import { nouvelId } from './types';
import type { CahierDoc, Droite, GenreDroite, MarqueDroite, Objet, Point, PointGeo } from './types';

/** Ce que l'application peut proposer après un geste de l'outil Redressé. Rien n'est tracé sans validation. */
export type Suggestion =
  | { type: 'points'; ids: string[] }
  | { type: 'cercle'; ids: string[]; centre: Point; rayon: number }
  | { type: 'paralleles' | 'perpendiculaires'; ids: [string, string] }; // [droite qui ne bouge pas, droite qui pivote]

export type Choix = { libelle: string; appliquer: (doc: CahierDoc) => CahierDoc };
export type Trait2 = { couleur: string; epaisseur: number; marque: MarqueDroite };

const ECART_MAX_DEG = 10;

/** Angle entre les directions de deux segments, de 0 à 90 degrés. */
function angleEntre(a: Droite, b: Droite): number {
  const dir = (d: Droite) => Math.atan2(d.b.y - d.a.y, d.b.x - d.a.x);
  const e = Math.abs(((dir(a) - dir(b)) * 180) / Math.PI) % 180;
  return Math.min(e, 180 - e);
}

export function proposerAlignement(fixe: Droite, mobile: Droite): Suggestion | null {
  const e = angleEntre(fixe, mobile);
  if (e < ECART_MAX_DEG) return { type: 'paralleles', ids: [fixe.id, mobile.id] };
  if (90 - e < ECART_MAX_DEG) return { type: 'perpendiculaires', ids: [fixe.id, mobile.id] };
  return null;
}

/** `mobile` pivoté autour de son milieu pour être parallèle (ou perpendiculaire) à `fixe` ; sa longueur ne change pas. */
export function pivoter(fixe: Droite, mobile: Droite, perpendiculaire: boolean): Droite {
  const m = { x: (mobile.a.x + mobile.b.x) / 2, y: (mobile.a.y + mobile.b.y) / 2 };
  const demi = Math.hypot(mobile.b.x - mobile.a.x, mobile.b.y - mobile.a.y) / 2;
  let angle = Math.atan2(fixe.b.y - fixe.a.y, fixe.b.x - fixe.a.x) + (perpendiculaire ? Math.PI / 2 : 0);
  // Des deux sens possibles, celui qui reste proche du tracé : le point a reste du côté de a.
  if (Math.cos(angle) * (mobile.b.x - mobile.a.x) + Math.sin(angle) * (mobile.b.y - mobile.a.y) < 0) angle += Math.PI;
  const dx = demi * Math.cos(angle), dy = demi * Math.sin(angle);
  return { ...mobile, a: { x: m.x - dx, y: m.y - dy }, b: { x: m.x + dx, y: m.y + dy } };
}

/** Titre et choix proposés ; null si un objet concerné n'existe plus (annulé ou effacé). */
export function choixPour(doc: CahierDoc, i: number, s: Suggestion, t: Trait2): { titre: string; choix: Choix[] } | null {
  const objets = doc.pages[i]?.objets ?? [];
  const trouves = s.ids.map(id => objets.find(o => o.id === id));
  if (trouves.some(o => !o)) return null;

  if (s.type === 'cercle') {
    const { centre: c, rayon: r } = s;
    const rond = formeDepuisGlisse('rond', { x: c.x - r, y: c.y - r }, { x: c.x + r, y: c.y + r }, t.couleur, t.epaisseur);
    return rond && { titre: 'Ces morceaux forment un cercle.', choix: [{ libelle: 'Faire un cercle', appliquer: d => ajouterObjet(supprimerObjets(d, i, s.ids), i, rond) }] };
  }

  if (s.type !== 'points') {
    const [fixe, mobile] = trouves as Droite[];
    const perp = s.type === 'perpendiculaires';
    return {
      titre: perp ? 'Ces deux traits sont presque perpendiculaires.' : 'Ces deux traits sont presque parallèles.',
      choix: [{
        libelle: perp ? 'Rendre perpendiculaires' : 'Rendre parallèles',
        appliquer: d => {
          const tourne = pivoter(fixe, mobile, perp);
          if (perp) return remplacerObjet(d, i, mobile.id, [tourne]);
          return remplacerObjet(remplacerObjet(d, i, fixe.id, [{ ...fixe, paralleles: true }]), i, mobile.id, [{ ...tourne, paralleles: true }]);
        },
      }],
    };
  }

  const pts = trouves as PointGeo[];
  if (pts.length < 2 || pts.length > 4) return null;
  const noms = pts.map(p => p.nom).join('');
  const droite = (a: Point, b: Point, genre: GenreDroite): Droite | null =>
    creerDroite(a, b, t.couleur, t.epaisseur, t.marque, { genre, mesure: false, longueurMm: null });
  const ajouter = (liste: (Objet | null)[]) => (d: CahierDoc) => {
    const groupe = liste.length > 1 ? nouvelId() : undefined;
    return liste.reduce((acc, o) => (o ? ajouterObjet(acc, i, groupe ? { ...o, groupe } : o) : acc), d);
  };
  const polygone = (sommets: Point[]) => ajouter(sommets.map((a, k) => droite(a, sommets[(k + 1) % sommets.length], 'segment')));

  if (pts.length === 2) {
    return {
      titre: `Points ${pts[0].nom} et ${pts[1].nom} :`,
      choix: [
        { libelle: `Segment [${noms}]`, appliquer: ajouter([droite(pts[0], pts[1], 'segment')]) },
        { libelle: `Droite (${noms})`, appliquer: ajouter([droite(pts[0], pts[1], 'droite')]) },
        { libelle: `Demi-droite [${noms})`, appliquer: ajouter([droite(pts[0], pts[1], 'demi')]) },
      ],
    };
  }
  if (pts.length === 3) {
    const [a, b, c] = pts;
    const cote = Math.max(Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - a.x, c.y - a.y), Math.hypot(c.x - b.x, c.y - b.y));
    const ecartDroite = Math.min(distPointDroite(c, a, b), distPointDroite(a, b, c), distPointDroite(b, a, c));
    if (ecartDroite < Math.max(2, 0.03 * cote)) {
      const tries = [...pts].sort((p, q) => p.x - q.x || p.y - q.y);
      return { titre: `Les points ${noms} sont alignés.`, choix: [{ libelle: 'Droite', appliquer: ajouter([droite(tries[0], tries[2], 'droite')]) }] };
    }
    const choix: Choix[] = [{ libelle: `Triangle ${noms}`, appliquer: polygone(pts) }];
    // Cercle passant par les trois points (centre = intersection des médiatrices).
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    const q = (p: Point) => p.x * p.x + p.y * p.y;
    const x = (q(a) * (b.y - c.y) + q(b) * (c.y - a.y) + q(c) * (a.y - b.y)) / d;
    const y = (q(a) * (c.x - b.x) + q(b) * (a.x - c.x) + q(c) * (b.x - a.x)) / d;
    const r = Math.hypot(a.x - x, a.y - y);
    const rond = r <= 150 ? formeDepuisGlisse('rond', { x: x - r, y: y - r }, { x: x + r, y: y + r }, t.couleur, t.epaisseur) : null;
    if (rond) choix.push({ libelle: 'Cercle par les 3 points', appliquer: ajouter([rond]) });
    return { titre: `Points ${noms} :`, choix };
  }
  // Quatre points : pris en tournant autour de leur centre, pour que les côtés ne se croisent pas.
  const cx = pts.reduce((v, p) => v + p.x, 0) / 4, cy = pts.reduce((v, p) => v + p.y, 0) / 4;
  const tour = [...pts].sort((p, q) => Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx));
  return { titre: `Points ${noms} :`, choix: [{ libelle: `Quadrilatère ${tour.map(p => p.nom).join('')}`, appliquer: polygone(tour) }] };
}
