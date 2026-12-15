import { describe, it, expect } from 'vitest';
import { groupesPour, outilsPour } from './outils';
import { outilsActifs } from './reglageOutils';
import { messageFlouImpossible } from './flou';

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
  it('reste visible sur une page blanche, avec un message qui renvoie à la Gomme', () => {
    expect(messageFlouImpossible({ type: 'vierge' })).toMatch(/page blanche/);
    expect(messageFlouImpossible({ type: 'vierge' })).toMatch(/Gomme/);
    expect(messageFlouImpossible({ type: 'pdf', data: new ArrayBuffer(1) })).toBeNull();
    expect(messageFlouImpossible({ type: 'photos', images: [] })).toBeNull();
  });
});
