import { describe, it, expect } from 'vitest';
import { symbolesPour } from './symboles';

describe('symboles du texte', () => {
  it('liste par niveau', () => {
    expect(symbolesPour('p1p2').join(' ')).toBe('= ≠ < > ≤ ≥ × ÷ π % ° ∠ ∥ ⊥');
    expect(symbolesPour('p3p6').join(' ')).toBe('= ≠ < > ≤ ≥ × ÷ π % ° ∠ ∥ ⊥');
    expect(symbolesPour('secondaire').join(' ')).toBe('= ≠ < > ≤ ≥ × ÷ π % ° ∠ ∥ ⊥ Σ ∫');
  });
});
