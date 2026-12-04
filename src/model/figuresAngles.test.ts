import { describe, it, expect } from 'vitest';
import { defNotion, figureAngle, NOTIONS, type NotionAngle } from './figuresAngles';
import { ouvertureDeg } from './angles';
import type { Angle } from './types';

const amplitudes = (id: NotionAngle, amplitude: number, paralleles = true) =>
  figureAngle(id, { x: 100, y: 100 }, { amplitude, mesures: true, paralleles }, '#000000', 0.8)
    .filter((o): o is Angle => o.type === 'angle').map(o => Math.round(ouvertureDeg(o)));

describe('figures d’angles', () => {
  it('types', () => {
    expect(amplitudes('droit', 0)).toEqual([90]);
    expect(amplitudes('plat', 0)).toEqual([180]);
    expect(amplitudes('rentrant', 240)).toEqual([240]);
    expect(amplitudes('aigu', 200)).toEqual([85]); // ramené dans les bornes
  });
  it('paires', () => {
    expect(amplitudes('complementaires', 35)).toEqual([35, 55]);
    expect(amplitudes('supplementaires', 55)).toEqual([55, 125]);
    expect(amplitudes('adjacents', 45)).toEqual([45, 50]);
    expect(amplitudes('opposes', 50)).toEqual([50, 50]);
  });
  it('sécante : égaux ou supplémentaires si parallèles, différents sinon', () => {
    for (const t of [40, 60, 130]) {
      for (const id of ['correspondants', 'alternes-internes', 'alternes-externes'] as const) expect(amplitudes(id, t)).toEqual([t, t]);
      const [a, b] = amplitudes('meme-cote', t);
      expect(a + b).toBe(180);
    }
    const [a, b] = amplitudes('correspondants', 60, false);
    expect(a).not.toBe(b);
  });
  it('triangle, quadrilatère, angle au centre', () => {
    const somme = (v: number[]) => v.reduce((x, y) => x + y, 0);
    for (const t of [30, 70, 100]) expect(somme(amplitudes('triangle', t))).toBeCloseTo(180, -0.5);
    expect(somme(amplitudes('quadrilatere', 0))).toBeCloseTo(360, -0.5);
    expect(amplitudes('centre-inscrit', 100)).toEqual([100, 50]);
  });
  it('chaque notion donne une figure groupée et une définition', () => {
    for (const n of NOTIONS) {
      const f = figureAngle(n.id, { x: 100, y: 100 }, { amplitude: defNotion(n.id).amplitude?.[2] ?? 0, mesures: false, paralleles: true }, '#000000', 0.8);
      expect(f.length).toBeGreaterThan(0);
      expect(new Set(f.map(o => o.groupe)).size).toBe(1);
      expect(n.definition.length).toBeGreaterThan(10);
    }
  });
});
