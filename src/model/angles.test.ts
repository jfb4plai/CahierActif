import { describe, it, expect } from 'vitest';
import { creerAngle, distPointAngle, ouvertureDeg, pointsArc, rayonArc } from './angles';
import { boiteObjet } from './boites';
import { objetTouche } from './gomme';
import { ajouterObjet, deplacerObjet, nouveauDocVierge } from './ops';
import type { Angle } from './types';

const S = { x: 50, y: 50 };
// Angle droit : côté vers la droite, côté vers le haut (y vers le bas dans le modèle).
const droit = creerAngle(S, { x: 90, y: 50 }, { x: 50, y: 10 }, '#000000', 0.8)!;

describe('creerAngle', () => {
  it('trois points valides : un angle', () => {
    expect(droit.type).toBe('angle');
    expect(Math.round(ouvertureDeg(droit))).toBe(90);
  });
  it('refuse un côté trop court ou deux côtés presque superposés', () => {
    expect(creerAngle(S, { x: 51, y: 50 }, { x: 50, y: 10 }, '#000000', 0.8)).toBeNull();
    expect(creerAngle(S, { x: 90, y: 50 }, { x: 90, y: 51 }, '#000000', 0.8)).toBeNull();
  });
  it('l’ouverture est toujours l’angle intérieur (jamais plus de 180°)', () => {
    const a = creerAngle(S, { x: 90, y: 50 }, { x: 50, y: 90 }, '#000000', 0.8)!;
    const b = creerAngle(S, { x: 50, y: 90 }, { x: 90, y: 50 }, '#000000', 0.8)!;
    expect(Math.round(ouvertureDeg(a))).toBe(90);
    expect(Math.round(ouvertureDeg(b))).toBe(90);
  });
});

describe('pointsArc', () => {
  it('tous les points sont à la même distance du sommet, de l’un à l’autre côté', () => {
    const pts = pointsArc(droit);
    const r = rayonArc(droit);
    for (const q of pts) expect(Math.hypot(q.x - S.x, q.y - S.y)).toBeCloseTo(r, 6);
    expect(pts[0].x).toBeCloseTo(S.x + r, 6); // côté [sa], vers la droite
    expect(pts[0].y).toBeCloseTo(S.y, 6);
    const fin = pts[pts.length - 1];
    expect(fin.x).toBeCloseTo(S.x, 6); // côté [sb], vers le haut
    expect(fin.y).toBeCloseTo(S.y - r, 6);
  });
  it('l’arc passe à l’intérieur de l’angle (par la bissectrice), pas par l’extérieur', () => {
    const pts = pointsArc(droit);
    const milieu = pts[Math.floor(pts.length / 2)];
    expect(milieu.x).toBeGreaterThan(S.x); // à droite du sommet
    expect(milieu.y).toBeLessThan(S.y); // au-dessus du sommet
  });
  it('le rayon est limité à 8 mm, et à 40 % du côté le plus court', () => {
    expect(rayonArc(droit)).toBe(8);
    const court = creerAngle(S, { x: 60, y: 50 }, { x: 50, y: 10 }, '#000000', 0.8)!;
    expect(rayonArc(court)).toBeCloseTo(4, 6);
  });
  it('un angle obtus : l’arc balaie bien l’angle intérieur', () => {
    const obtus = creerAngle(S, { x: 90, y: 50 }, { x: 20, y: 20 }, '#000000', 0.8)!;
    expect(Math.round(ouvertureDeg(obtus))).toBeGreaterThan(90);
    const pts = pointsArc(obtus);
    expect(pts.length).toBeGreaterThan(10);
  });
});

describe('angle dans le document', () => {
  it('toucher : un côté, l’arc, mais pas le vide', () => {
    expect(distPointAngle({ x: 70, y: 50 }, droit)).toBeCloseTo(0, 6); // sur le côté droit
    expect(distPointAngle({ x: 50 + 8 * Math.cos(Math.PI / 4), y: 50 - 8 * Math.sin(Math.PI / 4) }, droit)).toBeLessThan(0.1); // sur l'arc
    expect(objetTouche(droit, { x: 120, y: 120 }, 1)).toBe(false);
    expect(objetTouche(droit, { x: 70, y: 50 }, 1)).toBe(true);
  });
  it('boîte : contient sommet et deux points', () => {
    const b = boiteObjet(droit);
    expect(b).toEqual({ x: 50, y: 10, largeur: 40, hauteur: 40 });
  });
  it('déplacer : les trois points suivent', () => {
    const doc = ajouterObjet(nouveauDocVierge('t', 'p3p6'), 0, droit);
    const apres = deplacerObjet(doc, 0, droit.id, 5, -3);
    const o = apres.pages[0].objets[0] as Angle;
    expect(o.s).toEqual({ x: 55, y: 47 });
    expect(o.a).toEqual({ x: 95, y: 47 });
    expect(o.b).toEqual({ x: 55, y: 7 });
  });
});
