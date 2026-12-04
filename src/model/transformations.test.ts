import { describe, it, expect } from 'vitest';
import { axiale, centrale, figureDe, homothetie, image, rotation, translation } from './transformations';
import { creerDroite } from './droites';
import { formeDepuisGlisse } from './formes';
import type { Objet, Point, PointGeo } from './types';

const rond = (p: Point) => [Math.round(p.x), Math.round(p.y)];

describe('transformations', () => {
  const p = { x: 10, y: 20 };
  it('les cinq applications', () => {
    expect(rond(axiale({ x: 0, y: 0 }, { x: 0, y: 1 })(p))).toEqual([-10, 20]);
    expect(rond(centrale({ x: 0, y: 0 })(p))).toEqual([-10, -20]);
    expect(rond(translation({ x: 1, y: 1 }, { x: 4, y: 6 })(p))).toEqual([13, 25]);
    // 90° dans le sens inverse des aiguilles : un point à droite du centre passe au-dessus.
    expect(rond(rotation({ x: 0, y: 0 }, 90)({ x: 10, y: 0 }))).toEqual([0, -10]);
    expect(rond(homothetie({ x: 0, y: 0 }, 0.5)(p))).toEqual([5, 10]);
  });
  it('figure : le groupe et les points de ses sommets ; image nommée A’', () => {
    const d = { ...creerDroite({ x: 10, y: 10 }, { x: 40, y: 10 }, '#000000', 0.8)!, groupe: 'g' };
    const pt: PointGeo = { id: 'A', type: 'point', x: 10, y: 10, nom: 'A', couleur: '#000000' };
    const loin: PointGeo = { ...pt, id: 'B', x: 90, y: 90, nom: 'B' };
    const f = figureDe([d, pt, loin] as Objet[], d.id);
    expect(f.map(o => o.id)).toEqual([d.id, 'A']);
    const img = image(f, centrale({ x: 0, y: 0 }), '#dc2626');
    expect(img[1]).toMatchObject({ type: 'point', x: -10, y: -10, nom: "A'", couleur: '#dc2626' });
    expect(new Set(img.map(o => o.groupe)).size).toBe(1);
  });
  it('une forme devient un tracé fermé', () => {
    const r = formeDepuisGlisse('rectangle', { x: 10, y: 10 }, { x: 30, y: 20 }, '#000000', 0.8)!;
    const [t] = image([r], translation({ x: 0, y: 0 }, { x: 5, y: 0 }), '#000000');
    expect(t.type).toBe('trait');
    if (t.type === 'trait') expect(t.points).toHaveLength(5);
  });
});
