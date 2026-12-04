import { describe, it, expect } from 'vitest';
import { angleTouche, cercleVise, enRadians, figureTrigo, valeursTrigo } from './cercleTrigo';

describe('cercle trigonométrique', () => {
  it('valeurs exactes et signes', () => {
    expect(valeursTrigo(30)).toEqual({ cos: '√3/2', sin: '1/2', tg: '√3/3' });
    expect(valeursTrigo(120)).toEqual({ cos: '−1/2', sin: '√3/2', tg: '−√3' });
    expect(valeursTrigo(225)).toEqual({ cos: '−√2/2', sin: '−√2/2', tg: '1' });
    expect(valeursTrigo(180)).toEqual({ cos: '−1', sin: '0', tg: '0' });
    expect(valeursTrigo(270)).toEqual({ cos: '0', sin: '−1', tg: 'non définie' });
    expect(valeursTrigo(40).cos).toBe('≈ 0,77');
  });
  it('radians', () => {
    expect([0, 30, 90, 135, 180, 360].map(enRadians)).toEqual(['0', 'π/6', 'π/2', '3π/4', 'π', '2π']);
    expect(enRadians(40)).toBe('2π/9');
    expect(enRadians(37)).toBe('≈ 0,65');
  });
  it('point mobile : le toucher vise le cercle et s’accroche aux angles remarquables', () => {
    const c = { x: 100, y: 100 };
    expect(angleTouche(c, { x: 135, y: 81 })).toBe(30);
    expect(angleTouche(c, { x: 140, y: 101 })).toBe(0);
    const f = figureTrigo(c, { angle: 30, valeurs: false, radians: false }, '#000000', 0.8);
    expect(cercleVise(f, { x: 110, y: 90 })?.centre).toEqual(c);
    expect(cercleVise(f, { x: 180, y: 100 })).toBeNull();
  });
  it('les valeurs restent à compléter tant qu’elles ne sont pas demandées', () => {
    const textes = (valeurs: boolean) => figureTrigo({ x: 100, y: 100 }, { angle: 60, valeurs, radians: false }, '#000000', 0.8)
      .flatMap(o => (o.type === 'texte' ? [o.texte] : []));
    expect(textes(false)).toContain('cos α = ……');
    expect(textes(true)).toContain('cos α = 1/2');
  });
});
