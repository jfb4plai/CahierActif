import { describe, it, expect } from 'vitest';
import { ZONE_MIN_MM, objetsTouchesParZone, zoneDepuisPoints } from './flou';
import type { Objet, Texte, Trait } from './types';

const PAGE = { largeurMm: 210, hauteurMm: 297 };
const trait = (id: string, pts: [number, number][]): Trait => ({ id, type: 'trait', points: pts.map(([x, y]) => ({ x, y })), couleur: '#000000', epaisseur: 0.8 });
const texte = (id: string, x: number, y: number): Texte => ({ id, type: 'texte', x, y, largeur: 20, texte: 'Nom', taillePt: 12, couleur: '#000000' });

describe('zoneDepuisPoints', () => {
  it('normalise un glissé vers le haut-gauche', () => {
    expect(zoneDepuisPoints({ x: 50, y: 50 }, { x: 10, y: 20 }, PAGE)).toEqual({ x: 10, y: 20, largeur: 40, hauteur: 30 });
  });
  it('borne la zone à la page', () => {
    expect(zoneDepuisPoints({ x: -5, y: -5 }, { x: 30, y: 30 }, PAGE)).toEqual({ x: 0, y: 0, largeur: 30, hauteur: 30 });
    expect(zoneDepuisPoints({ x: 200, y: 290 }, { x: 250, y: 320 }, PAGE)).toEqual({ x: 200, y: 290, largeur: 10, hauteur: 7 });
  });
  it('ignore une zone trop petite', () => {
    expect(ZONE_MIN_MM).toBe(3);
    expect(zoneDepuisPoints({ x: 10, y: 10 }, { x: 12, y: 40 }, PAGE)).toBeNull();
  });
  it('ignore une zone entièrement hors page', () => {
    expect(zoneDepuisPoints({ x: 300, y: 10 }, { x: 350, y: 60 }, PAGE)).toBeNull();
  });
});

describe('objetsTouchesParZone', () => {
  const zone = { x: 50, y: 50, largeur: 40, hauteur: 20 };
  it('trouve un trait qui traverse, un texte dedans, et écarte un objet voisin', () => {
    const traverse = trait('a', [[40, 60], [100, 60]]);
    const dedans = texte('b', 55, 55);
    const loin = texte('c', 150, 200);
    const voisin = trait('d', [[0, 0], [10, 10]]);
    const objets: Objet[] = [traverse, dedans, loin, voisin];
    expect(objetsTouchesParZone(objets, zone).map(o => o.id).sort()).toEqual(['a', 'b']);
  });
  it('compte un contact par le bord', () => {
    const colle = trait('e', [[90, 60], [120, 60]]);
    expect(objetsTouchesParZone([colle], zone)).toHaveLength(1);
  });
});
