import { describe, it, expect } from 'vitest';
import { enteteParDefaut, nettoyerEntete, texteEntete } from './entete';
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
