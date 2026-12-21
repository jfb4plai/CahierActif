import { describe, it, expect } from 'vitest';
import { enteteParDefaut, figerEntete, nettoyerEntete, texteEntete } from './entete';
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
