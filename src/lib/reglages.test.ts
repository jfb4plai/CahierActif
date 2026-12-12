import { describe, it, expect } from 'vitest';
import { lireReglages, ecrireReglages } from './reglages';

function memoire(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: k => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: k => void m.delete(k),
    clear: () => m.clear(),
    key: i => Array.from(m.keys())[i] ?? null,
    get length() { return m.size; },
  };
}

describe('reglages', () => {
  it('rien d’enregistré → null', () => {
    expect(lireReglages(memoire())).toBeNull();
  });
  it('aller-retour', () => {
    const s = memoire();
    ecrireReglages({ niveau: 'secondaire', modeEntree: 'stylet', colonne: 'droite', lissage: 'fort', aimantation: true }, s);
    expect(lireReglages(s)).toEqual({ niveau: 'secondaire', modeEntree: 'stylet', colonne: 'droite', lissage: 'fort', aimantation: true });
  });
  it('valeur corrompue → null', () => {
    const s = memoire();
    s.setItem('cahieractif.reglages', '{"niveau":"lycee","modeEntree":"stylet"}');
    expect(lireReglages(s)).toBeNull();
    s.setItem('cahieractif.reglages', 'pas du json');
    expect(lireReglages(s)).toBeNull();
  });
  it('stockage indisponible → null sans exception', () => {
    expect(lireReglages(null)).toBeNull();
    expect(() => ecrireReglages({ niveau: 'p1p2', modeEntree: 'souris', colonne: 'gauche', lissage: 'aucun', aimantation: false }, null)).not.toThrow();
  });
  it('réglages d’avant la colonne : colonne à gauche par défaut', () => {
    const s = memoire();
    s.setItem('cahieractif.reglages', '{"niveau":"p3p6","modeEntree":"souris"}');
    expect(lireReglages(s)).toEqual({ niveau: 'p3p6', modeEntree: 'souris', colonne: 'gauche', lissage: 'aucun', aimantation: false });
    s.setItem('cahieractif.reglages', '{"niveau":"p3p6","modeEntree":"souris","colonne":"haut"}');
    expect(lireReglages(s)?.colonne).toBe('gauche');
  });
});

describe('reglages : choix d’outils', () => {
  const base = { niveau: 'p3p6', modeEntree: 'stylet' };
  it('aller-retour des choix', () => {
    const s = memoire();
    ecrireReglages({ niveau: 'p1p2', modeEntree: 'stylet', colonne: 'gauche', lissage: 'aucun', aimantation: false, outils: { surligneur: true, calculatrice: false } }, s);
    expect(lireReglages(s)?.outils).toEqual({ surligneur: true, calculatrice: false });
  });
  it('anciens blocs cochés → choix d’outils (si prévus au niveau)', () => {
    const s = memoire();
    s.setItem('cahieractif.reglages', JSON.stringify({ ...base, transformations: true, blocAngles: true, blocTrigo: true }));
    expect(lireReglages(s)?.outils).toEqual({ transformer: true, 'figures-angles': true });
  });
  it('choix inconnus ignorés', () => {
    const s = memoire();
    s.setItem('cahieractif.reglages', JSON.stringify({ ...base, outils: { bidon: true, stylo: 'oui' } }));
    expect(lireReglages(s)?.outils).toBeUndefined();
  });
});

describe('reglages : choix d’outils', () => {
  const base = { niveau: 'p3p6', modeEntree: 'stylet' };
  it('aller-retour des choix', () => {
    const s = memoire();
    ecrireReglages({ niveau: 'p1p2', modeEntree: 'stylet', colonne: 'gauche', lissage: 'aucun', aimantation: false, outils: { surligneur: true, calculatrice: false } }, s);
    expect(lireReglages(s)?.outils).toEqual({ surligneur: true, calculatrice: false });
  });
  it('anciens blocs cochés → choix d’outils (si prévus au niveau)', () => {
    const s = memoire();
    s.setItem('cahieractif.reglages', JSON.stringify({ ...base, transformations: true, blocAngles: true, blocTrigo: true }));
    expect(lireReglages(s)?.outils).toEqual({ transformer: true, 'figures-angles': true });
  });
  it('choix inconnus ignorés', () => {
    const s = memoire();
    s.setItem('cahieractif.reglages', JSON.stringify({ ...base, outils: { bidon: true, stylo: 'oui' } }));
    expect(lireReglages(s)?.outils).toBeUndefined();
  });
  it('prédiction : aller-retour, absente par défaut', () => {
    const s = memoire();
    const base = { niveau: 'p3p6', modeEntree: 'souris', colonne: 'gauche', lissage: 'aucun', aimantation: false } as const;
    ecrireReglages(base, s);
    expect(lireReglages(s)?.prediction).toBeUndefined();
    ecrireReglages({ ...base, prediction: { examen: true, coupePhonetique: true, coupeFloue: true } }, s);
    expect(lireReglages(s)?.prediction).toEqual({ examen: true, coupePhonetique: true, coupeFloue: true });
  });
  it('prédiction : valeurs manquantes → examen coupé seulement la prononciation', () => {
    const s = memoire();
    s.setItem('cahieractif.reglages', '{"niveau":"p3p6","modeEntree":"souris","prediction":{"examen":true}}');
    expect(lireReglages(s)?.prediction).toEqual({ examen: true, coupePhonetique: true, coupeFloue: false });
  });
  it('prédiction : valeur invalide ignorée', () => {
    const s = memoire();
    s.setItem('cahieractif.reglages', '{"niveau":"p3p6","modeEntree":"souris","prediction":"oui"}');
    expect(lireReglages(s)?.prediction).toBeUndefined();
  });
});

describe('vocabulaire du chapitre dans la prédiction', () => {
  const memoire = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage; };
  const reglages = { niveau: 'p3p6', modeEntree: 'souris', colonne: 'gauche', lissage: 'aucun', aimantation: false } as const;
  it('la liste et la case reviennent à la lecture', () => {
    const s = memoire();
    const prediction = { examen: true, coupePhonetique: true, coupeFloue: false, mots: ['glucide'], coupeListe: true };
    ecrireReglages({ ...reglages, prediction }, s);
    expect(lireReglages(s)?.prediction).toEqual(prediction);
  });
  it('une liste qui n’en est pas une est oubliée', () => {
    const s = memoire();
    ecrireReglages({ ...reglages, prediction: { examen: false, coupePhonetique: true, coupeFloue: false, mots: 'x' as unknown as string[] } }, s);
    expect(lireReglages(s)?.prediction).not.toHaveProperty('mots');
  });
});
