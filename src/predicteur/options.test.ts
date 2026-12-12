import { describe, expect, it } from 'vitest';
import { listeBloquee, optionsMoteur } from './options';

const base = { examen: false, coupePhonetique: true, coupeFloue: false };

describe('options du moteur et vocabulaire', () => {
  it('hors examen, la liste est prioritaire et rien n’est bloqué', () => {
    const o = optionsMoteur({ ...base, mots: ['glucide'], coupeListe: true });
    expect(o.motsEnseignant).toEqual(['glucide']);
    expect(o.motsBloques).toBeUndefined();
  });
  it('en examen avec orthographe évaluée, la liste est bloquée', () => {
    const o = optionsMoteur({ ...base, examen: true, mots: ['glucide'], coupeListe: true });
    expect(o.motsBloques).toEqual(['glucide']);
    expect(o.motsEnseignant).toBeUndefined();
  });
  it('en examen sans orthographe évaluée, la liste reste prioritaire', () => {
    expect(optionsMoteur({ ...base, examen: true, mots: ['glucide'] }).motsEnseignant).toEqual(['glucide']);
  });
  it('ignore une liste abîmée (copie dans un document)', () => {
    const o = optionsMoteur({ ...base, examen: true, coupeListe: true, mots: 'abc' as unknown as string[] });
    expect(o.motsBloques).toBeUndefined();
    expect(o.motsEnseignant).toBeUndefined();
    expect(listeBloquee({ ...base, examen: true, coupeListe: true, mots: 'abc' as unknown as string[] })).toBeUndefined();
  });
});
