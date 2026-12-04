import { describe, it, expect } from 'vitest';
import { pointTouche, reconnaitre } from './reconnaissance';

// Tremblement déterministe : le test donne le même résultat à chaque fois.
const bruit = (i: number) => Math.sin(i * 12.9898) * 0.5;
const arcTrace = (deg: number, r = 30) => Array.from({ length: 80 }, (_, i) => {
  const a = ((deg * i) / 79) * (Math.PI / 180);
  return { x: 100 + (r + bruit(i)) * Math.cos(a), y: 100 + (r + bruit(i + 7)) * Math.sin(a) };
});
const ligneBrisee = (...s: [number, number][]) => s.slice(1).flatMap(([x, y], k) =>
  Array.from({ length: 30 }, (_, i) => ({ x: s[k][0] + ((x - s[k][0]) * i) / 30, y: s[k][1] + ((y - s[k][1]) * i) / 30 })));

describe('reconnaitre', () => {
  it('ligne tremblée : segment entre le début et la fin', () => {
    const f = reconnaitre(Array.from({ length: 60 }, (_, i) => ({ x: 20 + i, y: 50 + bruit(i) })));
    expect(f?.type).toBe('segment');
  });
  it('tour complet : cercle, bon centre et bon rayon', () => {
    const f = reconnaitre(arcTrace(355));
    expect(f?.type).toBe('cercle');
    if (f?.type !== 'cercle') return;
    expect(f.rayon).toBeCloseTo(30, 0);
    expect(f.centre.x).toBeCloseTo(100, 0);
  });
  it('quart de tour : arc avec son balayage signé', () => {
    const f = reconnaitre(arcTrace(-90));
    expect(f?.type).toBe('arc');
    if (f?.type === 'arc') expect((f.balayage * 180) / Math.PI).toBeCloseTo(-90, -1);
  });
  it('carré, triangle, angle droit et point : non reconnus', () => {
    expect(reconnaitre(ligneBrisee([0, 0], [40, 0], [40, 40], [0, 40], [0, 0]))).toBeNull();
    expect(reconnaitre(ligneBrisee([0, 0], [50, 0], [25, 40], [0, 0]))).toBeNull();
    expect(reconnaitre(ligneBrisee([0, 0], [40, 0], [40, 40]))).toBeNull();
    expect(reconnaitre([{ x: 1, y: 1 }, { x: 2, y: 1 }])).toBeNull();
  });
});

describe('pointTouche', () => {
  it('petit dérapage du doigt : un point, au milieu du tracé', () => {
    expect(pointTouche([{ x: 50, y: 40 }, { x: 50, y: 42 }, { x: 50.4, y: 44 }])).toEqual({ x: 50.2, y: 42 });
    expect(pointTouche([{ x: 5, y: 5 }])).toEqual({ x: 5, y: 5 });
  });
  it('au-delà de 5 mm : un trait', () => {
    expect(pointTouche([{ x: 0, y: 0 }, { x: 0, y: 7 }])).toBeNull();
  });
});
