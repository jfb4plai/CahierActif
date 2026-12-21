import { describe, it, expect } from 'vitest';
import { estModifiable } from './modifiable';

describe('bouton « Modifier »', () => {
  it('pour les textes et les objets de maths, pas pour ce qui n’a pas d’éditeur', () => {
    expect(['texte', 'operation', 'fraction', 'expression', 'repere', 'tableau'].every(t => estModifiable({ type: t as never }))).toBe(true);
    expect(['trait', 'forme', 'droite', 'angle', 'point', 'graduee'].some(t => estModifiable({ type: t as never }))).toBe(false);
  });
});
