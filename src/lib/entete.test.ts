import { describe, it, expect } from 'vitest';
import { completerEntete, enteteParDefaut, figerEntete, nettoyerEntete, texteEntete } from './entete';
import { appliquerProfil } from './profils';
import { reglagesDepuis } from './reglages';

describe('en-tête de page', () => {
  it('omet les champs vides', () => {
    expect(texteEntete({ code: 'E4', classe: '', date: '21/12/2026' })).toBe('Code : E4   Date : 21/12/2026');
  });
  it('coupe chaque champ à 20 caractères', () => {
    expect(nettoyerEntete({ code: ' ' + 'x'.repeat(30), classe: '', date: '' }).code).toHaveLength(20);
  });
  it('propose la date du jour de création', () => {
    expect(enteteParDefaut(new Date(2026, 11, 21).getTime(), null)).toEqual({ code: '', classe: '', date: '21/12/2026' });
  });
  it('le profil garde « en-tête activé »', () => {
    const base = { niveau: 'p3p6', modeEntree: 'souris', colonne: 'gauche', lissage: 'aucun', aimantation: false } as const;
    expect(reglagesDepuis({ ...base, entete: true })?.entete).toBe(true);
    expect(appliquerProfil(base, { niveau: 'p3p6', lissage: 'aucun', aimantation: false, entete: true }).entete).toBe(true);
  });
});

describe('en-tête figé dans le document', () => {
  type D = { entete?: { code: string; classe: string; date: string }; n: number };
  const e = { code: 'E4', classe: '5B', date: '21/12/2026' };
  const autre = { code: 'E9', classe: '5B', date: '21/12/2026' };

  it('est posé sur tout l’historique, sans créer d’étape « Annuler »', () => {
    const h = figerEntete<D>({ passe: [{ n: 0 }], present: { n: 1 }, futur: [{ n: 2 }] }, e);
    expect([...h.passe, h.present, ...h.futur].map(d => d.entete)).toEqual([e, e, e]);
    expect(h.passe).toHaveLength(1);
  });
  it('ne remplace jamais un en-tête déjà enregistré', () => {
    const h = figerEntete<D>({ passe: [], present: { n: 1, entete: autre }, futur: [] }, e);
    expect(h.present.entete).toEqual(autre);
  });
});

describe('code et classe portés par le profil', () => {
  const jour = new Date(2026, 11, 21).getTime();
  const memoire = { getItem: () => JSON.stringify({ code: 'MEMOIRE', classe: '4A' }), setItem: () => undefined } as unknown as Storage;

  it('le profil passe avant ce que l’appareil a retenu, champ par champ', () => {
    expect(enteteParDefaut(jour, memoire, { code: 'E4' })).toEqual({ code: 'E4', classe: '4A', date: '21/12/2026' });
    expect(enteteParDefaut(jour, memoire, { code: '', classe: '5B' }).code).toBe('MEMOIRE');
  });
  it('complète un en-tête vide sans jamais écraser ce que l’enseignant a écrit', () => {
    expect(completerEntete({ code: '', classe: '', date: '01/01/2026' }, { code: 'E4', classe: '5B', date: 'x' })).toEqual({ code: 'E4', classe: '5B', date: '01/01/2026' });
    expect(completerEntete({ code: 'E9', classe: '', date: 'd' }, { code: 'E4', classe: '5B', date: 'x' })).toEqual({ code: 'E9', classe: '5B', date: 'd' });
  });
  it('un document déjà ouvert reçoit le code d’un profil appliqué ensuite', () => {
    const h = figerEntete<{ entete?: { code: string; classe: string; date: string } }>(
      { passe: [{ entete: { code: '', classe: '', date: 'd' } }], present: { entete: { code: '', classe: '', date: 'd' } }, futur: [] },
      { code: 'E4', classe: '5B', date: 'x' });
    expect(h.present.entete?.code).toBe('E4');
    expect(h.passe[0].entete?.classe).toBe('5B');
  });
  it('le profil garde code et classe, nettoyés et coupés à 20 caractères', () => {
    const r = reglagesDepuis({ niveau: 'p3p6', modeEntree: 'souris', colonne: 'gauche', lissage: 'aucun', aimantation: false, entete: true, enteteCode: '  E4  ', enteteClasse: 'x'.repeat(30) })!;
    expect(r.enteteCode).toBe('E4');
    expect(r.enteteClasse).toHaveLength(20);
    const base = reglagesDepuis({ niveau: 'p3p6', modeEntree: 'souris', colonne: 'gauche', lissage: 'aucun', aimantation: false })!;
    expect(appliquerProfil(base, { ...r, enteteCode: 'E4', enteteClasse: '5B' })).toMatchObject({ entete: true, enteteCode: 'E4', enteteClasse: '5B' });
  });
});
