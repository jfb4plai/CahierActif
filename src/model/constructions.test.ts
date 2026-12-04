import { describe, it, expect } from 'vitest';
import { cibleDe, construireParPoint, construireSur } from './constructions';
import { creerDroite, distPointDroite } from './droites';
import { creerAngle } from './angles';
import { ajouterObjet, nouveauDocVierge } from './ops';
import type { Angle, CahierDoc, Droite, PointGeo } from './types';

const e = { couleur: '#000000', epaisseur: 0.8, marques: 2 };
const seg = creerDroite({ x: 40, y: 100 }, { x: 100, y: 100 }, '#000000', 0.8, 'point', { genre: 'segment', mesure: false, longueurMm: null })!;
const doc = ajouterObjet(nouveauDocVierge('E', 'p3p6'), 0, seg);
const nouveaux = (d: CahierDoc) => d.pages[0].objets.filter(o => o.id !== seg.id);

describe('constructions', () => {
  it('cible : le segment touché, rien à côté', () => {
    expect(cibleDe(doc, 0, 'milieu', { x: 60, y: 101 })?.id).toBe(seg.id);
    expect(cibleDe(doc, 0, 'milieu', { x: 60, y: 130 })).toBeUndefined();
  });
  it('milieu : point au milieu et deux marques par moitié, le tout groupé', () => {
    const n = nouveaux(construireSur(doc, 0, 'milieu', seg, e));
    expect(n.find(o => o.type === 'point') as PointGeo).toMatchObject({ x: 70, y: 100, nom: 'A' });
    expect(n.filter(o => o.type === 'trait')).toHaveLength(4);
    expect(new Set(n.map(o => o.groupe)).size).toBe(1);
  });
  it('médiatrice : perpendiculaire par le milieu', () => {
    const m = nouveaux(construireSur(doc, 0, 'mediatrice', seg, e)).find(o => o.type === 'droite') as Droite;
    expect(m.a.x).toBeCloseTo(70);
    expect(m.b.x).toBeCloseTo(70);
    expect(m.marque).toBe('aucune');
  });
  it('bissectrice : demi-droite à 45° d’un angle droit', () => {
    const ang = creerAngle({ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 0, y: 30 }, '#000000', 0.8) as Angle;
    const b = nouveaux(construireSur(doc, 0, 'bissectrice', ang, e))[0] as Droite;
    expect(b.genre).toBe('demi');
    expect(b.b.x).toBeCloseTo(b.b.y);
  });
  it('parallèle : par le point, les deux codées ; sur la droite : refus', () => {
    const d = construireParPoint(doc, 0, 'parallele', seg, { x: 60, y: 130 }, e)!;
    const [ref, par] = d.pages[0].objets as Droite[];
    expect(ref.paralleles && par.paralleles).toBe(true);
    expect([par.a.y, par.b.y]).toEqual([130, 130]);
    expect(construireParPoint(doc, 0, 'parallele', seg, { x: 60, y: 100.5 }, e)).toBeNull();
  });
  it('perpendiculaire : passe par le point, y compris posé sur la droite', () => {
    for (const p of [{ x: 60, y: 140 }, { x: 60, y: 100 }]) {
      const d = nouveaux(construireParPoint(doc, 0, 'perpendiculaire', seg, p, e)!).find(o => o.type === 'droite') as Droite;
      expect(distPointDroite(p, d.a, d.b)).toBeCloseTo(0);
      expect(d.a.x).toBeCloseTo(d.b.x);
    }
  });
});
