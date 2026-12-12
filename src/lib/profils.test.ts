import { describe, it, expect } from 'vitest';
import { annuler, retablir } from '../model/history';
import type { CahierDoc } from '../model/types';
import { appliquerProfil, depuisFichierProfils, effaceraitListe, listeNonEnregistree, propagerProfil, ecrireProfils, enregistrerProfil, fusionnerProfils, libelleProfil, lireProfils, nomValide, supprimerProfil, trierProfils, versFichierProfils, versProfil } from './profils';
import type { Reglages } from './reglages';

const base: Reglages = { niveau: 'p3p6', modeEntree: 'stylet', colonne: 'droite', lissage: 'aucun', aimantation: false };
const profilReglages = versProfil({ ...base, niveau: 'secondaire', lissage: 'leger', aimantation: true, suggestions: false, outils: { calculatrice: true }, prediction: { examen: true, coupePhonetique: true, coupeFloue: false } });

function stockageFactice(): Storage {
  const m = new Map<string, string>();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: k => void m.delete(k), clear: () => m.clear(), key: () => null, get length() { return m.size; } } as Storage;
}

describe('profils', () => {
  it('le nom exige matière et chapitre ; le libellé range prénom, matière, chapitre, évaluation', () => {
    expect(nomValide({ matiere: 'Math', chapitre: '' })).toBe(false);
    expect(nomValide({ matiere: ' ', chapitre: 'Fractions' })).toBe(false);
    expect(nomValide({ matiere: 'Math', chapitre: 'Fractions' })).toBe(true);
    expect(libelleProfil({ prenom: ' Léa ', matiere: 'Math', chapitre: 'Fractions', evaluation: 'Interro' })).toBe('Léa · Math · Fractions · Interro');
    expect(libelleProfil({ matiere: 'Math', chapitre: 'Fractions' })).toBe('Math · Fractions');
  });
  it('un profil ne garde ni la colonne ni le mode d’entrée de l’appareil', () => {
    expect('colonne' in profilReglages).toBe(false);
    expect('modeEntree' in profilReglages).toBe(false);
    const r = appliquerProfil(base, profilReglages);
    expect(r.colonne).toBe('droite');
    expect(r.modeEntree).toBe('stylet');
    expect(r.niveau).toBe('secondaire');
    expect(r.aimantation).toBe(true);
    expect(r.suggestions).toBe(false);
    expect(r.prediction?.examen).toBe(true);
  });
  it('appliquer un profil sans prédiction ni outils retire ceux de l’appareil', () => {
    const appareil: Reglages = { ...base, suggestions: false, outils: { trigo: true }, prediction: { examen: false, coupePhonetique: true, coupeFloue: false } };
    const r = appliquerProfil(appareil, versProfil({ ...base }));
    expect(r.prediction).toBeUndefined();
    expect(r.outils).toBeUndefined();
    expect(r.suggestions).toBeUndefined();
  });
  it('enregistrer deux fois le même nom remplace le profil et garde son identité', () => {
    const a = enregistrerProfil([], { matiere: 'Math', chapitre: 'Fractions' }, profilReglages, () => 'id1', 1);
    expect(a.remplace).toBe(false);
    const b = enregistrerProfil(a.liste, { matiere: 'math ', chapitre: 'FRACTIONS' }, versProfil(base), () => 'id2', 2);
    expect(b.remplace).toBe(true);
    expect(b.liste).toHaveLength(1);
    expect(b.profil.id).toBe('id1');
    expect(b.profil.cree).toBe(1);
    expect(b.profil.reglages.niveau).toBe('p3p6');
  });
  it('lecture et écriture dans le stockage, profils illisibles ignorés', () => {
    const s = stockageFactice();
    const { liste } = enregistrerProfil([], { matiere: 'Math', chapitre: 'Fractions' }, profilReglages, () => 'a', 1);
    ecrireProfils(liste, s);
    expect(lireProfils(s)).toEqual(liste);
    s.setItem('cahieractif.profils', JSON.stringify([...liste, { id: 'x', nom: { matiere: 1 } }, 'bof']));
    expect(lireProfils(s)).toHaveLength(1);
    s.setItem('cahieractif.profils', 'pas du json');
    expect(lireProfils(s)).toEqual([]);
  });
  it('tri par matière puis chapitre, sans tenir compte de la casse', () => {
    let l = enregistrerProfil([], { matiere: 'Sciences', chapitre: 'Eau' }, profilReglages, () => '1').liste;
    l = enregistrerProfil(l, { matiere: 'math', chapitre: 'Géométrie' }, profilReglages, () => '2').liste;
    l = enregistrerProfil(l, { matiere: 'Math', chapitre: 'Fractions' }, profilReglages, () => '3').liste;
    expect(trierProfils(l).map(p => p.id)).toEqual(['3', '2', '1']);
  });
  it('suppression', () => {
    const l = enregistrerProfil([], { matiere: 'Math', chapitre: 'Fractions' }, profilReglages, () => 'a').liste;
    expect(supprimerProfil(l, 'a')).toEqual([]);
  });
  it('fichier : aller-retour, fusion, erreurs', async () => {
    const l = enregistrerProfil([], { matiere: 'Math', chapitre: 'Fractions' }, profilReglages, () => 'a', 1).liste;
    const texte = await versFichierProfils(l).text();
    const importes = depuisFichierProfils(texte);
    expect(importes).toEqual(l);
    const f = fusionnerProfils(l, [...importes, ...enregistrerProfil([], { matiere: 'Sciences', chapitre: 'Eau' }, profilReglages, () => 'b').liste]);
    expect(f).toMatchObject({ ajoutes: 1, remplaces: 1 });
    expect(f.liste).toHaveLength(2);
    expect(() => depuisFichierProfils('nimporte quoi')).toThrow();
    expect(() => depuisFichierProfils(JSON.stringify({ format: 'autre', profils: [] }))).toThrow();
    expect(() => depuisFichierProfils(JSON.stringify({ format: 'cahieractif-profils', profils: [{}] }))).toThrow(/aucun profil/);
  });
});

describe('vocabulaire du chapitre dans un fichier de profils', () => {
  it('la liste et la case sont exportées puis reprises', async () => {
    const reglages = versProfil({ ...base, prediction: { examen: true, coupePhonetique: true, coupeFloue: false, mots: ['glucide'], coupeListe: true } });
    const { liste } = enregistrerProfil([], { matiere: 'Sciences', chapitre: 'Sang' }, reglages, () => 'p1', 1);
    const [repris] = depuisFichierProfils(await versFichierProfils(liste).text());
    expect(repris.reglages.prediction).toEqual(reglages.prediction);
  });
});

describe('remplacement d’un profil qui a une liste de mots', () => {
  const sans = versProfil({ ...base, prediction: { examen: false, coupePhonetique: true, coupeFloue: false } });
  const avec = { ...sans, prediction: { ...sans.prediction!, mots: ['glucide'] } };
  const nom = { matiere: 'Sciences', chapitre: 'Sang' };
  const { liste } = enregistrerProfil([], nom, avec, () => 'p1', 1);
  it('signale qu’une liste vide l’effacerait, même avec une autre casse', () => {
    expect(effaceraitListe(liste, { matiere: 'sciences', chapitre: 'SANG' }, sans)).toBe(true);
  });
  it('ne signale rien si la liste reste, ou si le profil est nouveau', () => {
    expect(effaceraitListe(liste, nom, avec)).toBe(false);
    expect(effaceraitListe(liste, { matiere: 'Math', chapitre: 'Sang' }, sans)).toBe(false);
  });
});

describe('profil du document et Annuler', () => {
  const lie = { id: 'p1', libelle: 'Sciences · Sang', reglages: versProfil(base) };
  const doc = (titre: string, profil?: typeof lie) => ({ titre, ...(profil ? { profil } : {}) }) as unknown as CahierDoc;
  const h = { passe: [doc('a')], present: doc('b'), futur: [doc('c')] };
  it('Annuler et Rétablir ne retirent pas le profil lié', () => {
    const r = propagerProfil(h, doc('b', lie));
    expect(annuler(r).present.profil).toEqual(lie);
    expect(retablir(r).present.profil).toEqual(lie);
    expect(annuler(r).present as object).toHaveProperty('titre', 'a');
  });
  it('ni ne le font revenir après qu’il a été retiré', () => {
    const r = propagerProfil(propagerProfil(h, doc('b', lie)), doc('b'));
    expect(annuler(r).present).not.toHaveProperty('profil');
  });
});

describe('liste non enregistrée dans un profil', () => {
  it('est signalée si les mots ou la case ont changé', () => {
    const gardee = { mots: ['glucide'], coupeListe: false };
    expect(listeNonEnregistree({ mots: ['glucide'], coupeListe: false }, gardee)).toBe(false);
    expect(listeNonEnregistree({ mots: ['glucide', 'lipide'], coupeListe: false }, gardee)).toBe(true);
    expect(listeNonEnregistree({ mots: ['glucide'], coupeListe: true }, gardee)).toBe(true);
    expect(listeNonEnregistree({ mots: [], coupeListe: false }, { mots: [], coupeListe: false })).toBe(false);
  });
});
