import { describe, it, expect } from 'vitest';
import { recomposerCercle } from './reconnaissance';
import { ajouterObjet, nouveauDocVierge } from './ops';
import { choixPour, pivoter, proposerAlignement } from './suggestions';
import { creerDroite } from './droites';
import type { CahierDoc, PointGeo } from './types';

const t = { couleur: '#000000', epaisseur: 0.8, marque: 'point' as const };
const arc = (de: number, a: number) => Array.from({ length: 40 }, (_, i) => {
  const r = ((de + ((a - de) * i) / 39) * Math.PI) / 180;
  return { x: 100 + 40 * Math.cos(r), y: 100 + 40 * Math.sin(r) };
});
const avecPoints = (...c: [number, number][]): CahierDoc => c.reduce(
  (d, [x, y], k) => ajouterObjet(d, 0, { id: `p${k}`, type: 'point', x, y, nom: 'ABCD'[k], couleur: '#000000' } as PointGeo),
  nouveauDocVierge('E', 'p3p6'));
const libelles = (d: CahierDoc, n: number) => choixPour(d, 0, { type: 'points', ids: ['p0', 'p1', 'p2', 'p3'].slice(0, n) }, t)!.choix.map(c => c.libelle);

describe('recomposerCercle', () => {
  it('trois morceaux d’un même cercle : retrouvé', () => {
    const c = recomposerCercle([arc(0, 200), arc(190, 280), arc(300, 355)])!;
    expect(c.rayon).toBeCloseTo(40, 0);
  });
  it('moins de cinq sixièmes, ou morceaux d’ailleurs : rien', () => {
    expect(recomposerCercle([arc(0, 90), arc(100, 180)])).toBeNull();
    expect(recomposerCercle([arc(0, 300), [{ x: 10, y: 10 }, { x: 40, y: 10 }]])).toBeNull();
  });
});

describe('suggestions', () => {
  const d = (x1: number, y1: number, x2: number, y2: number) => creerDroite({ x: x1, y: y1 }, { x: x2, y: y2 }, '#000000', 0.8)!;
  it('parallèles, perpendiculaires ou rien', () => {
    expect(proposerAlignement(d(0, 0, 50, 0), d(0, 20, 50, 24))?.type).toBe('paralleles');
    expect(proposerAlignement(d(0, 0, 50, 0), d(20, 5, 23, 55))?.type).toBe('perpendiculaires');
    expect(proposerAlignement(d(0, 0, 50, 0), d(0, 0, 40, 40))).toBeNull();
  });
  it('pivoter : même milieu, même longueur, direction de la droite fixe', () => {
    const m = pivoter(d(0, 0, 50, 0), d(50, 24, 0, 20), false);
    expect(m.a.y).toBeCloseTo(22);
    expect(m.b.y).toBeCloseTo(22);
    expect(m.a.x).toBeGreaterThan(m.b.x);
  });
  it('2, 3, 3 alignés, 4 points', () => {
    expect(libelles(avecPoints([10, 10], [50, 10]), 2)).toEqual(['Segment [AB]', 'Droite (AB)', 'Demi-droite [AB)']);
    expect(libelles(avecPoints([10, 10], [50, 10], [30, 40]), 3)).toEqual(['Triangle ABC', 'Cercle par les 3 points']);
    expect(libelles(avecPoints([10, 10], [50, 10], [90, 11]), 3)).toEqual(['Droite']);
    expect(libelles(avecPoints([10, 10], [60, 60], [60, 10], [10, 60]), 4)).toEqual(['Quadrilatère ACBD']);
  });
  it('triangle : trois segments groupés ; objet disparu : plus de proposition', () => {
    const doc = avecPoints([10, 10], [50, 10], [30, 40]);
    const apres = choixPour(doc, 0, { type: 'points', ids: ['p0', 'p1', 'p2'] }, t)!.choix[0].appliquer(doc);
    const cotes = apres.pages[0].objets.filter(o => o.type === 'droite');
    expect(cotes).toHaveLength(3);
    expect(new Set(cotes.map(o => o.groupe)).size).toBe(1);
    expect(choixPour(doc, 0, { type: 'points', ids: ['p0', 'zz'] }, t)).toBeNull();
  });
});
