import { describe, it, expect } from 'vitest';
import { creerAngle, dansSecteur, deplacerParSommet, distPointAngle, estDroit, ouvertureDeg, pointsArc, pointsCoinDroit, pointsMarque, positionMesure, rayonArc, texteMesure } from './angles';
import { boiteObjet } from './boites';
import { objetTouche } from './gomme';
import { ajouterObjet, deplacerObjet, mesurerAngles, modifierAngles, nouveauDocVierge } from './ops';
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
    expect(distPointAngle({ x: 52.5, y: 47.5 }, droit)).toBeLessThan(0.1); // sur le coin de l'angle droit
    const ouvert = creerAngle(S, { x: 90, y: 50 }, { x: 20, y: 20 }, '#000000', 0.8)!; // angle obtus : arc
    const surArc = pointsArc(ouvert)[Math.floor(pointsArc(ouvert).length / 2)];
    expect(distPointAngle(surArc, ouvert)).toBeLessThan(0.1); // sur l'arc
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

describe('angle droit : coin « à la belge »', () => {
  it('un angle de 90° est marqué d’un petit angle droit parallèle aux côtés, qui ne les touche pas (pas un carré fermé)', () => {
    const coin = pointsCoinDroit(droit)!;
    expect(coin).toHaveLength(3);
    // sommet (50,50), côtés vers la droite et vers le haut : le coin est à 2,5 mm de chaque côté, ses traits font 4,5 mm
    expect(coin[1].x).toBeCloseTo(52.5, 6);
    expect(coin[1].y).toBeCloseTo(47.5, 6);
    expect(coin[0].x).toBeCloseTo(57, 6); // trait parallèle au côté « vers la droite »
    expect(coin[0].y).toBeCloseTo(47.5, 6);
    expect(coin[2].x).toBeCloseTo(52.5, 6); // trait parallèle au côté « vers le haut »
    expect(coin[2].y).toBeCloseTo(43, 6);
    // aucun point de la marque ne se trouve sur un côté : elle ne touche ni l'un ni l'autre
    for (const q of coin) {
      expect(Math.abs(q.y - 50)).toBeGreaterThan(1); // pas sur le côté horizontal
      expect(Math.abs(q.x - 50)).toBeGreaterThan(1); // pas sur le côté vertical
    }
    expect(pointsMarque(droit)).toEqual(coin);
  });
  it('à 1,5° près seulement : 91° est droit, 93° ne l’est pas (arc)', () => {
    const a91 = creerAngle(S, { x: 90, y: 50 }, { x: 50 - 40 * Math.sin(Math.PI / 180), y: 50 - 40 * Math.cos(Math.PI / 180) }, '#000000', 0.8)!;
    const a93 = creerAngle(S, { x: 90, y: 50 }, { x: 50 - 40 * Math.sin(3 * Math.PI / 180), y: 50 - 40 * Math.cos(3 * Math.PI / 180) }, '#000000', 0.8)!;
    expect(estDroit(a91)).toBe(true);
    expect(estDroit(a93)).toBe(false);
    expect(pointsCoinDroit(a93)).toBeNull();
    expect(pointsMarque(a93)).toEqual(pointsArc(a93));
  });
  it('côtés courts : la marque est réduite et reste dans la première moitié des côtés', () => {
    const court = creerAngle(S, { x: 60, y: 50 }, { x: 50, y: 10 }, '#000000', 0.8)!; // plus petit côté : 10 mm
    expect(pointsCoinDroit(court)![0].x - 50).toBeCloseTo(5, 6); // d + l = 5 mm au plus (la moitié de 10 mm)
    const tresCourt = creerAngle(S, { x: 55, y: 50 }, { x: 50, y: 10 }, '#000000', 0.8)!;
    expect(pointsCoinDroit(tresCourt)![0].x - 50).toBeCloseTo(2.5, 6);
  });
});

describe('angle de plus de 180° (rentrant)', () => {
  const rentrant = creerAngle(S, { x: 90, y: 50 }, { x: 50, y: 10 }, '#000000', 0.8, false, true)!;
  it('l’ouverture est le complément à 360° : 270° au lieu de 90°', () => {
    expect(rentrant.rentrant).toBe(true);
    expect(Math.round(ouvertureDeg(rentrant))).toBe(270);
    expect(texteMesure(rentrant)).toBe('270°');
    expect(droit.rentrant).toBeUndefined(); // par défaut : l'angle de moins de 180°
  });
  it('l’arc balaie l’autre côté (par le bas et la gauche), pas l’intérieur du coin haut-droit', () => {
    const pts = pointsArc(rentrant);
    const milieu = pts[Math.floor(pts.length / 2)];
    expect(milieu.x).toBeLessThan(S.x); // à gauche du sommet
    expect(milieu.y).toBeGreaterThan(S.y); // sous le sommet
    expect(Math.hypot(pts[0].x - S.x, pts[0].y - S.y)).toBeCloseTo(8, 6);
  });
  it('un angle rentrant n’est jamais marqué du coin : 270° n’est pas un angle droit', () => {
    expect(estDroit(rentrant)).toBe(false);
    expect(pointsCoinDroit(rentrant)).toBeNull();
  });
  it('la mesure se place du côté de l’angle rentrant', () => {
    const m = positionMesure(rentrant);
    expect(m.x).toBeLessThan(S.x);
    expect(m.y).toBeGreaterThan(S.y);
  });
  it('l’outil Modifier peut basculer un angle déjà tracé', () => {
    let doc = ajouterObjet(nouveauDocVierge('t', 'p3p6'), 0, droit);
    doc = modifierAngles(doc, 0, [droit.id], { rentrant: true });
    expect((doc.pages[0].objets[0] as Angle).rentrant).toBe(true);
    expect(Math.round(ouvertureDeg(doc.pages[0].objets[0] as Angle))).toBe(270);
  });
});

describe('mesure de l’angle', () => {
  it('texte en degrés entiers, posé sur la bissectrice à l’intérieur de l’angle', () => {
    expect(texteMesure(droit)).toBe('90°');
    const m = positionMesure(droit);
    expect(m.x).toBeGreaterThan(S.x); // à droite du sommet
    expect(m.y).toBeLessThan(S.y); // au-dessus du sommet
    expect(m.x - S.x).toBeCloseTo(S.y - m.y, 6); // bissectrice à 45°
  });
  it('par défaut la mesure est cachée ; elle s’affiche sur demande, angle par angle', () => {
    expect(droit.mesure).toBeUndefined();
    expect(creerAngle(S, { x: 90, y: 50 }, { x: 50, y: 10 }, '#000000', 0.8, true)!.mesure).toBe(true);
    let doc = ajouterObjet(nouveauDocVierge('t', 'p3p6'), 0, droit);
    doc = mesurerAngles(doc, 0, [droit.id], true);
    expect((doc.pages[0].objets[0] as Angle).mesure).toBe(true);
    doc = mesurerAngles(doc, 0, [droit.id], false);
    expect((doc.pages[0].objets[0] as Angle).mesure).toBe(false);
  });
});

describe('déplacer un angle', () => {
  it('glisser le sommet déplace tout l’angle (les trois points), sans le déformer', () => {
    const r = deplacerParSommet(droit, { x: 70, y: 30 });
    expect(r.s).toEqual({ x: 70, y: 30 });
    expect(r.a).toEqual({ x: 110, y: 30 });
    expect(r.b).toEqual({ x: 70, y: -10 });
    expect(Math.round(ouvertureDeg({ ...r }))).toBe(90);
  });
  it('on saisit l’angle en visant le petit secteur autour du sommet, pas seulement les traits fins', () => {
    // à 5 mm du sommet, en plein milieu de l'angle droit (loin des deux côtés)
    expect(dansSecteur({ x: 53, y: 47 }, droit, 9)).toBe(true);
    expect(distPointAngle({ x: 53, y: 47 }, droit)).toBe(0);
    // de l'autre côté du sommet (hors de l'angle) : pas saisi
    expect(dansSecteur({ x: 46, y: 54 }, droit, 9)).toBe(false);
    expect(distPointAngle({ x: 46, y: 54 }, droit)).toBeGreaterThan(2.5);
  });
  it('angle rentrant : le secteur est de l’autre côté', () => {
    const r = creerAngle(S, { x: 90, y: 50 }, { x: 50, y: 10 }, '#000000', 0.8, false, true)!;
    expect(dansSecteur({ x: 46, y: 54 }, r, 9)).toBe(true);
    expect(dansSecteur({ x: 53, y: 47 }, r, 9)).toBe(false);
  });
});
