import { describe, it, expect } from 'vitest';
import { annuler, creer, peutAnnuler, peutRetablir, pousser, retablir, definitif } from './history';

describe('definitif', () => {
  it('efface le passé et le futur : Annuler ne revient plus avant', () => {
    let h = creer('a');
    h = pousser(h, 'b');
    h = pousser(h, 'c');
    h = annuler(h); // présent b, futur [c]
    const apres = definitif(h, 'flou');
    expect(apres.present).toBe('flou');
    expect(peutAnnuler(apres)).toBe(false);
    expect(peutRetablir(apres)).toBe(false);
    expect(annuler(apres).present).toBe('flou');
    expect(retablir(apres).present).toBe('flou');
  });
});
