import { describe, expect, it } from 'vitest';
import { appliquerProposition, motAuCurseur } from './insertion';
import { optionsMoteur } from './options';

describe('motAuCurseur', () => {
  it('lettres juste avant le curseur', () => {
    expect(motAuCurseur('le chat mang', 12)).toEqual({ debut: 8, mot: 'mang' });
  });
  it('rien après une espace', () => {
    expect(motAuCurseur('le chat ', 8)).toBeNull();
  });
  it('curseur au milieu d’un mot : pas de proposition', () => {
    expect(motAuCurseur('manger', 3)).toBeNull();
  });
  it('apostrophe : seul le mot après l’apostrophe compte', () => {
    expect(motAuCurseur("l'ecol", 6)).toEqual({ debut: 2, mot: 'ecol' });
  });
  it('lettres accentuées', () => {
    expect(motAuCurseur('une éco', 7)).toEqual({ debut: 4, mot: 'éco' });
  });
});

describe('appliquerProposition', () => {
  it('remplace le mot en cours et ajoute une espace en fin de texte', () => {
    expect(appliquerProposition('le chat mang', 12, 'manger')).toEqual({ valeur: 'le chat manger ', caret: 15 });
  });
  it('pas d’espace en trop si une espace suit déjà', () => {
    expect(appliquerProposition('le ecol bleue', 7, 'école')).toEqual({ valeur: 'le école bleue', caret: 8 });
  });
  it('pas d’espace avant une ponctuation', () => {
    expect(appliquerProposition('voici ma mais.', 13, 'maison')).toEqual({ valeur: 'voici ma maison.', caret: 15 });
  });
  it('curseur au milieu d’un mot : rien', () => {
    expect(appliquerProposition('manger', 3, 'maison')).toBeNull();
  });
});

describe('optionsMoteur', () => {
  it('traduit les réglages de l’enseignant', () => {
    expect(optionsMoteur({ examen: true, coupePhonetique: true, coupeFloue: false })).toEqual({
      max: 5, examen: true, reglagesExamen: { phonetique: true, floue: false },
    });
  });
});
