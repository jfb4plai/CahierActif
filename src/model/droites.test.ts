import { describe, it, expect } from 'vitest';
import { REGLAGE_DROITE, texteLongueur, creerDroite, distPointDroite, droiteSurPage, prolongerDansRect, poigneesBout, rognerBout, DECALAGE_POIGNEE_MM, LONGUEUR_MIN_MM } from './droites';
import { objetTouche } from './gomme';
import { deplacerObjet, ajouterObjet, nouveauDocVierge } from './ops';
import { boiteObjet } from './boites';
import type { Droite } from './types';

describe('prolongerDansRect', () => {
  it('diagonale : d’un coin à l’autre', () => {
    const s = prolongerDansRect({ x: 20, y: 20 }, { x: 40, y: 40 }, 0, 100, 0, 100)!;
    expect([s.x1, s.y1, s.x2, s.y2].map(Math.round)).toEqual([0, 0, 100, 100]);
  });
  it('horizontale et verticale', () => {
    const h = prolongerDansRect({ x: 10, y: 30 }, { x: 20, y: 30 }, 0, 210, 0, 297)!;
    expect([h.x1, h.y1, h.x2, h.y2]).toEqual([0, 30, 210, 30]);
    const v = prolongerDansRect({ x: 50, y: 10 }, { x: 50, y: 20 }, 0, 210, 0, 297)!;
    expect([v.x1, v.y1, v.x2, v.y2]).toEqual([50, 0, 50, 297]);
  });
  it('pente quelconque : les deux extrémités sont sur le bord et sur la droite', () => {
    const a = { x: 30, y: 60 };
    const b = { x: 60, y: 30 };
    const s = prolongerDansRect(a, b, 0, 210, 0, 297)!;
    for (const [x, y] of [[s.x1, s.y1], [s.x2, s.y2]]) {
      expect(distPointDroite({ x, y }, a, b)).toBeCloseTo(0);
      expect(x === 0 || x === 210 || y === 0 || y === 297 || Math.abs(x) < 1e-9 || Math.abs(y) < 1e-9).toBe(true);
    }
  });
  it('points confondus : null', () => {
    expect(prolongerDansRect({ x: 5, y: 5 }, { x: 5, y: 5 }, 0, 10, 0, 10)).toBeNull();
  });
  it('droite hors du rectangle : null', () => {
    expect(prolongerDansRect({ x: 0, y: 50 }, { x: 10, y: 50 }, 0, 10, 0, 10)).toBeNull();
  });
});

describe('distPointDroite', () => {
  it('distance à la droite infinie, au-delà des points aussi', () => {
    expect(distPointDroite({ x: 100, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(3);
  });
  it('points confondus : distance au point', () => {
    expect(distPointDroite({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBeCloseTo(5);
  });
});

describe('creerDroite', () => {
  it('trop proches : null', () => {
    expect(creerDroite({ x: 0, y: 0 }, { x: 1, y: 1 }, '#000000', 0.8)).toBeNull();
  });
  it('crée une droite par les deux points', () => {
    const d = creerDroite({ x: 10, y: 10 }, { x: 50, y: 30 }, '#dc2626', 1.6)!;
    expect(d).toMatchObject({ type: 'droite', a: { x: 10, y: 10 }, b: { x: 50, y: 30 }, couleur: '#dc2626', epaisseur: 1.6 });
  });
  it('droiteSurPage : trait passant par A et B', () => {
    const d = creerDroite({ x: 10, y: 10 }, { x: 50, y: 30 }, '#000000', 0.8)!;
    const s = droiteSurPage(d, 210, 297)!;
    expect(distPointDroite({ x: s.x1, y: s.y1 }, d.a, d.b)).toBeCloseTo(0);
    expect(distPointDroite({ x: s.x2, y: s.y2 }, d.a, d.b)).toBeCloseTo(0);
  });
});

describe('droite dans le modèle', () => {
  const d: Droite = { id: 'd', type: 'droite', a: { x: 10, y: 10 }, b: { x: 50, y: 30 }, couleur: '#000000', epaisseur: 0.8 };
  it('gomme : touche la droite tout du long', () => {
    expect(objetTouche(d, { x: 30, y: 20 }, 1)).toBe(true);
    expect(objetTouche(d, { x: 90, y: 50 }, 1)).toBe(true); // au-delà de B, sur le prolongement
    expect(objetTouche(d, { x: 30, y: 50 }, 1)).toBe(false);
  });
  it('boîte : celle des deux points', () => {
    expect(boiteObjet(d)).toEqual({ x: 10, y: 10, largeur: 40, hauteur: 20 });
  });
  it('deplacerObjet décale les deux points', () => {
    const doc = deplacerObjet(ajouterObjet(nouveauDocVierge('E', 'p3p6'), 0, d), 0, 'd', 5, -3);
    const o = doc.pages[0].objets[0] as Droite;
    expect(o.a).toEqual({ x: 15, y: 7 });
    expect(o.b).toEqual({ x: 55, y: 27 });
  });
});

describe('arrêt à 3 cm, demi-droite, segment', () => {
  const A = { x: 60, y: 100 };
  const B = { x: 100, y: 100 };
  const trace = (r: Partial<typeof REGLAGE_DROITE>, a = A, b = B) => {
    const s = droiteSurPage(creerDroite(a, b, '#000000', 0.8, 'point', { ...REGLAGE_DROITE, ...r })!, 210, 297)!;
    return [s.x1, s.y1, s.x2, s.y2].map(v => Math.round(v));
  };
  it('droite : de 3 cm à 3 cm', () => expect(trace({})).toEqual([30, 100, 180, 100]));
  it('demi-droite : part de A', () => {
    expect(trace({ genre: 'demi' })).toEqual([60, 100, 180, 100]);
    expect(trace({ genre: 'demi' }, B, A)).toEqual([100, 100, 30, 100]);
  });
  it('segment : de A à B', () => expect(trace({ genre: 'segment' })).toEqual([60, 100, 100, 100]));
  it('point dans la marge : le trait va quand même jusqu’à lui', () => {
    expect(trace({}, { x: 10, y: 100 })).toEqual([10, 100, 180, 100]);
    expect(trace({}, { x: 10, y: 10 }, { x: 80, y: 10 })).toEqual([10, 10, 80, 10]);
  });
  it('longueur imposée et mesure', () => {
    const d = creerDroite(A, B, '#000000', 0.8, 'point', { genre: 'segment', mesure: true, longueurMm: 55 })!;
    expect(d.b).toEqual({ x: 115, y: 100 });
    expect(texteLongueur(d)).toBe('5,5 cm');
  });
  it('gomme : pas de toucher dans la partie non dessinée', () => {
    const d = creerDroite(A, B, '#000000', 0.8)!;
    expect(objetTouche(d, { x: 10, y: 100 }, 1, { largeurMm: 210, hauteurMm: 297 })).toBe(false);
    expect(objetTouche(d, { x: 150, y: 100 }, 1, { largeurMm: 210, hauteurMm: 297 })).toBe(true);
  });
});

describe('raccourcir une droite', () => {
  const d = (plus: Partial<Droite> = {}): Droite => ({ id: 'd', type: 'droite', a: { x: 100, y: 100 }, b: { x: 110, y: 100 }, couleur: '#000000', epaisseur: 0.8, ...plus });
  const L = 210, H = 297;
  it('sans raccourcissement : jusqu’à 3 cm des bords', () => {
    const s = droiteSurPage(d(), L, H)!;
    expect(s.x1).toBeCloseTo(30, 6);
    expect(s.x2).toBeCloseTo(180, 6);
  });
  it('tmin et tmax raccourcissent chaque bout, jamais en dessous de [AB]', () => {
    const s = droiteSurPage(d({ tmin: -2, tmax: 3 }), L, H)!;
    expect(s.x1).toBeCloseTo(80, 6);
    expect(s.x2).toBeCloseTo(130, 6);
    const min = droiteSurPage(d({ tmin: 5, tmax: 0 }), L, H)!; // valeurs absurdes : on garde au moins A→B
    expect(min.x1).toBeCloseTo(100, 6);
    expect(min.x2).toBeCloseTo(110, 6);
  });
  it('demi-droite : seul le bout B se raccourcit', () => {
    const s = droiteSurPage(d({ genre: 'demi', tmin: -5, tmax: 4 }), L, H)!;
    expect(s.x1).toBeCloseTo(100, 6);
    expect(s.x2).toBeCloseTo(140, 6);
  });
  it('segment : inchangé', () => {
    const s = droiteSurPage(d({ genre: 'segment', tmax: 5 }), L, H)!;
    expect(s.x2).toBeCloseTo(110, 6);
  });
  it('poignées : deux pour une droite, une pour une demi-droite, aucune pour un segment', () => {
    expect(poigneesBout(d(), L, H).map(p => p.cote)).toEqual(['min', 'max']);
    expect(poigneesBout(d({ genre: 'demi' }), L, H).map(p => p.cote)).toEqual(['max']);
    expect(poigneesBout(d({ genre: 'segment' }), L, H)).toEqual([]);
  });
  it('glisser une poignée : le trait suit, borné à l’étendue complète et à [AB]', () => {
    const g = rognerBout(d(), 'max', { x: 140 + DECALAGE_POIGNEE_MM, y: 100 }, L, H);
    expect(g.tmax).toBeCloseTo(4, 6);
    expect(rognerBout(d(), 'max', { x: 104, y: 100 }, L, H).tmax).toBeCloseTo(1, 6); // pas en deçà de B
    expect(rognerBout(d(), 'max', { x: 500, y: 100 }, L, H).tmax).toBeUndefined(); // revenu à l'étendue complète
    expect(rognerBout(d(), 'min', { x: 70 - DECALAGE_POIGNEE_MM, y: 100 }, L, H).tmin).toBeCloseTo(-3, 6);
  });
});

describe('raccourcir une droite construite (points non dessinés)', () => {
  // Bissectrice : demi-droite de 30 mm, sans marque ; départ à 159 mm, donc déjà au bord de la zone de prolongement.
  const bis = (plus: Partial<Droite> = {}): Droite => ({ id: 'b', type: 'droite', genre: 'demi', marque: 'aucune', a: { x: 159, y: 69 }, b: { x: 183, y: 51 }, couleur: '#000000', epaisseur: 0.8, ...plus });
  it('peut être plus courte que [AB] puisque B n’est pas dessiné', () => {
    const n = Math.hypot(24, 18);
    const g = rognerBout(bis(), 'max', { x: 159 + 12 + 0.8 * DECALAGE_POIGNEE_MM, y: 69 - 9 - 0.6 * DECALAGE_POIGNEE_MM }, 210, 297);
    expect(g.tmax).toBeCloseTo(0.5, 5);
    const s = droiteSurPage(bis(g), 210, 297)!;
    expect(Math.hypot(s.x2 - s.x1, s.y2 - s.y1)).toBeCloseTo(n * 0.5, 5);
  });
  it('garde une longueur minimale', () => {
    const g = rognerBout(bis(), 'max', { x: 159, y: 69 }, 210, 297);
    const s = droiteSurPage(bis(g), 210, 297)!;
    expect(Math.hypot(s.x2 - s.x1, s.y2 - s.y1)).toBeCloseTo(LONGUEUR_MIN_MM, 5);
  });
  it('avec des points visibles, le trait va toujours de A à B', () => {
    const g = rognerBout(bis({ marque: 'point' }), 'max', { x: 159, y: 69 }, 210, 297);
    expect(g.tmax).toBeUndefined(); // pas de raccourcissement : le trait reste de A à B (et au-delà s'il se prolonge)
  });
  it('la poignée suit le bout raccourci', () => {
    const p = poigneesBout(bis({ tmax: 0.5 }), 210, 297)[0];
    expect(p.x).toBeCloseTo(159 + 12 + 0.8 * DECALAGE_POIGNEE_MM, 5);
  });
});
