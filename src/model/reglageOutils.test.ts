import { describe, expect, it } from 'vitest';
import { defautActif, elaguer, estActif, groupesDe, outilsActifs } from './reglageOutils';

const ids = (n: Parameters<typeof outilsActifs>[0], c?: Parameters<typeof outilsActifs>[1]) => outilsActifs(n, c).map(o => o.id);

describe('choix d’outils', () => {
  it('sans choix : les outils du niveau, blocs optionnels cachés', () => {
    expect(ids('p1p2')).toEqual(['main', 'stylo', 'gomme-objet', 'texte', 'operation', 'graduee']);
    expect(ids('p3p6')).not.toContain('transformer');
    expect(ids('secondaire')).not.toContain('trigo');
    expect(ids('p3p6')).toContain('gomme-partielle');
  });
  it('un outil hors niveau peut être coché', () => {
    expect(ids('p1p2', { surligneur: true })).toContain('surligneur');
    expect(ids('p3p6', { repere: true })).toContain('repere');
  });
  it('un outil du niveau peut être décoché', () => {
    expect(ids('p3p6', { fraction: false })).not.toContain('fraction');
    expect(ids('p3p6', { 'gomme-objet': false })).not.toContain('gomme-partielle');
  });
  it('un bloc optionnel se coche', () => {
    expect(ids('secondaire', { trigo: true })).toContain('trigo');
  });
  it('calculatrice : active à tous les niveaux, décochable', () => {
    expect(estActif('calculatrice', 'p1p2')).toBe(true);
    expect(estActif('calculatrice', 'p1p2', { calculatrice: false })).toBe(false);
  });
  it('élague les choix égaux au défaut', () => {
    expect(elaguer({ stylo: true, surligneur: true }, 'p1p2')).toEqual({ surligneur: true });
    expect(elaguer({ stylo: true }, 'p1p2')).toBeUndefined();
    expect(defautActif('stylo', 'p1p2')).toBe(true);
  });
  it('groupes sans groupe vide', () => {
    expect(groupesDe(outilsActifs('p3p6', { texte: false, stylo: false, surligneur: false, tableau: false })).map(g => g.id)).not.toContain('ecrire');
  });
});
