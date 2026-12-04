import { formeDepuisGlisse } from './formes';
import { nouvelId } from './types';
import type { Angle, Droite, GenreDroite, Objet, Point, PointGeo, Texte } from './types';

export type NotionAngle =
  | 'nul' | 'aigu' | 'droit' | 'obtus' | 'plat' | 'rentrant' | 'plein'
  | 'adjacents' | 'complementaires' | 'supplementaires' | 'opposes'
  | 'correspondants' | 'alternes-internes' | 'alternes-externes' | 'meme-cote'
  | 'triangle' | 'quadrilatere' | 'centre-inscrit';

/** `amplitude` réglable : [minimum, maximum, valeur de départ] en degrés ; absent = figure fixe. */
export type DefNotion = { id: NotionAngle; libelle: string; famille: string; definition: string; amplitude?: [number, number, number]; parallelisme?: boolean };

export const NOTIONS: DefNotion[] = [
  { id: 'nul', famille: 'Types', libelle: 'Nul', definition: 'Angle nul : 0°, les deux côtés sont confondus.' },
  { id: 'aigu', famille: 'Types', libelle: 'Aigu', definition: 'Angle aigu : entre 0° et 90°.', amplitude: [5, 85, 45] },
  { id: 'droit', famille: 'Types', libelle: 'Droit', definition: 'Angle droit : 90°.' },
  { id: 'obtus', famille: 'Types', libelle: 'Obtus', definition: 'Angle obtus : entre 90° et 180°.', amplitude: [95, 175, 130] },
  { id: 'plat', famille: 'Types', libelle: 'Plat', definition: 'Angle plat : 180°, les côtés forment une droite.' },
  { id: 'rentrant', famille: 'Types', libelle: 'Rentrant', definition: 'Angle rentrant : entre 180° et 360°.', amplitude: [185, 355, 240] },
  { id: 'plein', famille: 'Types', libelle: 'Plein', definition: 'Angle plein : 360°, un tour complet.' },
  { id: 'adjacents', famille: 'Paires', libelle: 'Adjacents', definition: 'Angles adjacents : même sommet, un côté commun, de part et d’autre de ce côté.', amplitude: [15, 120, 45] },
  { id: 'complementaires', famille: 'Paires', libelle: 'Complémentaires', definition: 'Angles complémentaires : la somme de leurs amplitudes vaut 90° (adjacents ou non).', amplitude: [10, 80, 35] },
  { id: 'supplementaires', famille: 'Paires', libelle: 'Supplémentaires', definition: 'Angles supplémentaires : la somme de leurs amplitudes vaut 180° (adjacents ou non).', amplitude: [10, 170, 55] },
  { id: 'opposes', famille: 'Paires', libelle: 'Opposés par le sommet', definition: 'Angles opposés par le sommet : les côtés de l’un prolongent ceux de l’autre. Ils ont la même amplitude.', amplitude: [15, 165, 50] },
  { id: 'correspondants', famille: 'Droites et sécante', libelle: 'Correspondants', definition: 'Angles correspondants : du même côté de la sécante, l’un entre les deux droites, l’autre non. Droites parallèles : même amplitude.', amplitude: [30, 150, 60], parallelisme: true },
  { id: 'alternes-internes', famille: 'Droites et sécante', libelle: 'Alternes-internes', definition: 'Angles alternes-internes : entre les deux droites, de part et d’autre de la sécante. Droites parallèles : même amplitude.', amplitude: [30, 150, 60], parallelisme: true },
  { id: 'alternes-externes', famille: 'Droites et sécante', libelle: 'Alternes-externes', definition: 'Angles alternes-externes : hors des deux droites, de part et d’autre de la sécante. Droites parallèles : même amplitude.', amplitude: [30, 150, 60], parallelisme: true },
  { id: 'meme-cote', famille: 'Droites et sécante', libelle: 'Intérieurs d’un même côté', definition: 'Angles intérieurs d’un même côté de la sécante. Droites parallèles : ils sont supplémentaires.', amplitude: [30, 150, 60], parallelisme: true },
  { id: 'triangle', famille: 'Figures', libelle: 'Triangle', definition: 'La somme des amplitudes des angles d’un triangle vaut 180°.', amplitude: [30, 100, 70] },
  { id: 'quadrilatere', famille: 'Figures', libelle: 'Quadrilatère', definition: 'La somme des amplitudes des angles d’un quadrilatère convexe vaut 360°.' },
  { id: 'centre-inscrit', famille: 'Figures', libelle: 'Au centre et inscrit', definition: 'Un angle inscrit vaut la moitié de l’angle au centre qui intercepte le même arc.', amplitude: [30, 160, 100] },
];

export const defNotion = (id: NotionAngle): DefNotion => NOTIONS.find(n => n.id === id)!;

export type OptionsFigure = { amplitude: number; mesures: boolean; paralleles: boolean };

const ROUGE = '#dc2626';
const BLEU = '#1d4ed8';
const VERT = '#15803d';
const COTE = 20; // mm : côtés des angles marqués

/** Point à r mm de c dans la direction `deg` (sens mathématique : vers le haut quand deg croît depuis la droite). */
const vers = (c: Point, deg: number, r: number): Point => ({ x: c.x + r * Math.cos((deg * Math.PI) / 180), y: c.y - r * Math.sin((deg * Math.PI) / 180) });

/** Figure d'angles centrée en `c`, en objets ordinaires (modifiables, gommables, exportés en PDF). */
export function figureAngle(id: NotionAngle, c: Point, o: OptionsFigure, couleur: string, epaisseur: number): Objet[] {
  const [min, max, depart] = defNotion(id).amplitude ?? [0, 0, 0];
  const t = Math.min(max, Math.max(min, Number.isFinite(o.amplitude) ? o.amplitude : depart));
  const base = () => ({ id: nouvelId(), couleur, epaisseur });
  const ligne = (a: Point, b: Point, genre: GenreDroite = 'segment', paralleles = false): Droite =>
    ({ ...base(), type: 'droite', a, b, marque: 'aucune', ...(genre !== 'droite' ? { genre } : {}), ...(paralleles ? { paralleles: true } : {}) });
  const objets: Objet[] = [];
  // Angle marqué de la direction d1 à d2 (d2 > d1) ; son numéro est écrit quand l'amplitude reste cachée.
  const marquer = (s: Point, d1: number, d2: number, teinte: string, numero?: number, cote = COTE) => {
    const ouverture = d2 - d1;
    const angle: Angle = { id: nouvelId(), type: 'angle', s, a: vers(s, d1, cote), b: vers(s, d2 === d1 + 180 ? d2 - 0.01 : d2, cote), couleur: teinte, epaisseur,
      ...(o.mesures ? { mesure: true } : {}), ...(ouverture > 180 ? { rentrant: true } : {}) };
    objets.push(angle);
    if (numero !== undefined && !o.mesures) {
      const p = vers(s, (d1 + d2) / 2, Math.min(8, 0.4 * cote) + 4);
      objets.push({ id: nouvelId(), type: 'texte', x: p.x - 3, y: p.y - 3, largeur: 8, texte: String(numero), taillePt: 14, couleur: teinte } as Texte);
    }
  };
  // Point sans nom, et la lettre écrite à l'extérieur de la figure (à l'opposé de `centre`) pour ne pas couvrir l'angle.
  const nommer = (p: Point, nom: string, centre: Point) => {
    const d = Math.hypot(p.x - centre.x, p.y - centre.y);
    const u = d > 0 ? { x: (p.x - centre.x) / d, y: (p.y - centre.y) / d } : { x: 0, y: -1 };
    objets.push({ id: nouvelId(), type: 'point', x: p.x, y: p.y, nom: '', couleur } as PointGeo,
      { id: nouvelId(), type: 'texte', x: p.x + 5 * u.x - 2, y: p.y + 5 * u.y - 3, largeur: 8, texte: nom, taillePt: 14, couleur } as Texte);
  };

  switch (id) {
    case 'nul':
    case 'plein': {
      objets.push(ligne(c, vers(c, 0, 35), 'segment'));
      if (id === 'plein') {
        const rond = formeDepuisGlisse('rond', { x: c.x - 8, y: c.y - 8 }, { x: c.x + 8, y: c.y + 8 }, ROUGE, epaisseur);
        if (rond) objets.push(rond);
      }
      if (o.mesures) objets.push({ id: nouvelId(), type: 'texte', x: c.x - 4, y: c.y - 17, largeur: 16, texte: id === 'nul' ? '0°' : '360°', taillePt: 14, couleur: ROUGE } as Texte);
      break;
    }
    case 'aigu': case 'droit': case 'obtus': case 'plat': case 'rentrant':
      marquer(c, 0, id === 'droit' ? 90 : id === 'plat' ? 180 : t, couleur, undefined, 30);
      break;
    case 'adjacents': case 'complementaires': case 'supplementaires': {
      const total = id === 'complementaires' ? 90 : id === 'supplementaires' ? 180 : t + 50;
      for (const d of [0, t, total]) objets.push(ligne(c, vers(c, d, 32)));
      marquer(c, 0, t, ROUGE, 1);
      marquer(c, t, total, BLEU, 2, 16);
      break;
    }
    case 'opposes':
      objets.push(ligne(vers(c, 180, 32), vers(c, 0, 32)), ligne(vers(c, t + 180, 32), vers(c, t, 32)));
      marquer(c, 0, t, ROUGE, 1);
      marquer(c, 180, 180 + t, BLEU, 2);
      break;
    case 'correspondants': case 'alternes-internes': case 'alternes-externes': case 'meme-cote': {
      const phi = o.paralleles ? 0 : 10; // inclinaison de la seconde droite
      const tan = Math.tan((t * Math.PI) / 180);
      const haut = { x: c.x + 18 / tan, y: c.y - 18 };
      const bas = { x: c.x - 18 / tan, y: c.y + 18 };
      objets.push(
        ligne(vers(haut, 180, 24), vers(haut, 0, 56), 'segment', o.paralleles),
        ligne(vers(bas, 180 + phi, 24), vers(bas, phi, 56), 'segment', o.paralleles),
        ligne(vers(bas, t + 180, 22), vers(haut, t, 22)),
      );
      const paire: Record<typeof id, [[number, number], [number, number]]> = {
        correspondants: [[0, t], [phi, t]],
        'alternes-internes': [[180, t + 180], [phi, t]],
        'alternes-externes': [[0, t], [180 + phi, t + 180]],
        'meme-cote': [[t + 180, 360], [phi, t]],
      };
      const [h, b] = paire[id];
      marquer(haut, h[0], h[1], ROUGE, 1, 14);
      marquer(bas, b[0], b[1], BLEU, 2, 14);
      break;
    }
    case 'triangle': case 'quadrilatere': {
      let s: Point[];
      if (id === 'triangle') {
        const A = { x: c.x - 30, y: c.y + 20 };
        const beta = Math.min(50, 160 - t);
        const ac = (60 * Math.sin((beta * Math.PI) / 180)) / Math.sin(((t + beta) * Math.PI) / 180);
        s = [A, { x: c.x + 30, y: c.y + 20 }, vers(A, t, ac)];
      } else {
        s = [{ x: c.x - 32, y: c.y + 20 }, { x: c.x + 28, y: c.y + 24 }, { x: c.x + 18, y: c.y - 20 }, { x: c.x - 20, y: c.y - 14 }];
      }
      s.forEach((p, k) => objets.push(ligne(p, s[(k + 1) % s.length])));
      s.forEach((p, k) => {
        const dir = (q: Point) => (Math.atan2(p.y - q.y, q.x - p.x) * 180) / Math.PI;
        let d1 = dir(s[(k + 1) % s.length]);
        let d2 = dir(s[(k + s.length - 1) % s.length]);
        if (d2 < d1) d2 += 360;
        if (d2 - d1 > 180) [d1, d2] = [d2, d1 + 360];
        marquer(p, d1, d2, [ROUGE, BLEU, VERT, couleur][k], k + 1, 14);
        nommer(p, 'ABCD'[k], c);
      });
      break;
    }
    case 'centre-inscrit': {
      const R = 30;
      const A = vers(c, 270 - t / 2, R), B = vers(c, 270 + t / 2, R), M = vers(c, 90, R);
      const cercle = formeDepuisGlisse('rond', { x: c.x - R, y: c.y - R }, { x: c.x + R, y: c.y + R }, couleur, epaisseur);
      if (cercle) objets.push(cercle);
      objets.push(ligne(c, A), ligne(c, B), ligne(M, A), ligne(M, B));
      const dir = (s: Point, q: Point) => ((Math.atan2(s.y - q.y, q.x - s.x) * 180) / Math.PI + 360) % 360;
      marquer(c, 270 - t / 2, 270 + t / 2, ROUGE, 1, 18);
      marquer(M, dir(M, A), dir(M, B), BLEU, 2, 18);
      nommer(c, 'O', vers(c, 270, 1)); nommer(A, 'A', c); nommer(B, 'B', c); nommer(M, 'M', c);
      break;
    }
  }
  const groupe = nouvelId();
  return objets.map(x => ({ ...x, groupe }));
}
