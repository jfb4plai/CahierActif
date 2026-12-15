import { describe, it, expect } from 'vitest';
import { groupesPour, outilsPour } from './outils';
import { outilsActifs } from './reglageOutils';
import { sansFlouSiVierge } from './flou';

describe('outil Flouter', () => {
  it('existe dès P3, dans le groupe Corriger, et pas en P1-P2 (outils réduits au minimum)', () => {
    expect(outilsPour('p1p2').some(o => o.id === 'flouter')).toBe(false);
    for (const n of ['p3p6', 'secondaire'] as const) {
      expect(outilsPour(n).some(o => o.id === 'flouter')).toBe(true);
      expect(groupesPour(n).find(g => g.id === 'corriger')?.outils.map(o => o.id)).toContain('flouter');
    }
  });
  it('est actif par défaut', () => {
    expect(outilsActifs('p3p6').some(o => o.id === 'flouter')).toBe(true);
  });
  it('est retiré sur un document sans source (page blanche), gardé sinon', () => {
    const tous = outilsActifs('p3p6');
    expect(sansFlouSiVierge(tous, { type: 'vierge' }).some(o => o.id === 'flouter')).toBe(false);
    expect(sansFlouSiVierge(tous, { type: 'vierge' })).toHaveLength(tous.length - 1);
    expect(sansFlouSiVierge(tous, { type: 'pdf', data: new ArrayBuffer(1) }).some(o => o.id === 'flouter')).toBe(true);
    expect(sansFlouSiVierge(tous, { type: 'photos', images: [] }).some(o => o.id === 'flouter')).toBe(true);
  });
});
