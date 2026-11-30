import { describe, it, expect } from 'vitest';
import { hauteurTexte } from './boites';
import { bordGaucheTexte, largeurTexteBornee, LARGEUR_MIN_TEXTE_MM, mettreEnPage, RETRAIT_MM, type Mesure } from './texte';
import { ptVersMm } from '../lib/units';
import { ajouterObjet, formaterTextes, nouveauDocVierge } from './ops';
import type { Texte } from './types';

// Chaque caractère fait 2 mm : une zone de 40 mm tient 20 caractères.
const mesure: Mesure = s => s.length * 2;
const t = (texte: string, plus: Partial<Texte> = {}): Texte => ({ id: 't', type: 'texte', x: 10, y: 10, largeur: 40, texte, taillePt: 12, couleur: '#000000', ...plus });
const lignesDe = (o: Texte) => mettreEnPage(o, mesure).lignes.map(l => l.segments.map(s => s.texte).join(' '));

describe('mettreEnPage', () => {
  it('une ligne courte reste seule, alignée à gauche, comme avant', () => {
    const m = mettreEnPage(t('Bonjour'), mesure);
    expect(m.lignes).toHaveLength(1);
    expect(m.lignes[0].segments).toEqual([{ texte: 'Bonjour', x: 0 }]);
    expect(m.hauteurLigne).toBeCloseTo(ptVersMm(12) * 1.5, 6);
  });
  it('passe à la ligne selon la largeur de la zone', () => {
    expect(lignesDe(t('un deux trois quatre cinq six'))).toEqual(['un deux trois quatre', 'cinq six']);
  });
  it('un saut de ligne = un nouveau paragraphe (une ligne vide reste une ligne)', () => {
    expect(lignesDe(t('a\n\nb'))).toEqual(['a', '', 'b']);
  });
  it('un mot plus long que la zone est coupé', () => {
    const l = lignesDe(t('x'.repeat(45)));
    expect(l).toEqual(['x'.repeat(20), 'x'.repeat(20), 'x'.repeat(5)]);
  });
  it('élargir la zone réduit le nombre de lignes', () => {
    const court = mettreEnPage(t('un deux trois quatre cinq six', { largeur: 40 }), mesure).lignes.length;
    const large = mettreEnPage(t('un deux trois quatre cinq six', { largeur: 80 }), mesure).lignes.length;
    expect(large).toBeLessThan(court);
  });
});

describe('alignement', () => {
  it('centré et à droite : décalage calculé sur la largeur de la zone', () => {
    // « Bonjour » = 14 mm dans une zone de 40 mm
    expect(mettreEnPage(t('Bonjour', { alignement: 'centre' }), mesure).lignes[0].segments[0].x).toBeCloseTo(13, 6);
    expect(mettreEnPage(t('Bonjour', { alignement: 'droite' }), mesure).lignes[0].segments[0].x).toBeCloseTo(26, 6);
  });
  it('justifié : les mots s’étirent de bord à bord, sauf la dernière ligne du paragraphe', () => {
    const m = mettreEnPage(t('un deux trois quatre cinq six', { alignement: 'justifie' }), mesure);
    const premiere = m.lignes[0].segments; // un | deux | trois | quatre
    expect(premiere.map(s => s.texte)).toEqual(['un', 'deux', 'trois', 'quatre']);
    expect(premiere[0].x).toBe(0);
    const dernier = premiere[premiere.length - 1];
    expect(dernier.x + mesure(dernier.texte)).toBeCloseTo(40, 6); // finit au bord droit
    expect(m.lignes[1].segments).toEqual([{ texte: 'cinq six', x: 0 }]); // dernière ligne : à gauche
  });
});

describe('interligne et retrait', () => {
  it('l’interligne change la hauteur des lignes', () => {
    const a = mettreEnPage(t('a\nb', { interligne: 1 }), mesure);
    const b = mettreEnPage(t('a\nb', { interligne: 2 }), mesure);
    expect(a.lignes[1].y).toBeCloseTo(ptVersMm(12), 6);
    expect(b.lignes[1].y).toBeCloseTo(ptVersMm(12) * 2, 6);
    expect(b.hauteur).toBeCloseTo(2 * ptVersMm(12) * 2, 6);
  });
  it('retrait : première ligne de chaque paragraphe décalée, les suivantes non', () => {
    const m = mettreEnPage(t('un deux trois quatre cinq six\nsept', { retrait: true }), mesure);
    expect(m.lignes[0].segments[0].x).toBe(RETRAIT_MM);
    expect(m.lignes[1].segments[0].x).toBe(0);
    const dernierParagraphe = m.lignes[m.lignes.length - 1].segments[0];
    expect(dernierParagraphe).toEqual({ texte: 'sept', x: RETRAIT_MM });
  });
  it('le retrait réduit la place de la première ligne', () => {
    expect(lignesDe(t('un deux trois quatre', { retrait: true }))).toEqual(['un deux trois', 'quatre']);
  });
});

describe('hauteurTexte (estimation)', () => {
  it('un texte plus long que la zone est plus haut qu’une seule ligne', () => {
    const court = hauteurTexte(t('Oui', { largeur: 60 }));
    const long = hauteurTexte(t('Une phrase assez longue pour passer à la ligne plusieurs fois dans cette zone', { largeur: 30 }));
    expect(long).toBeGreaterThan(court * 2);
  });
  it('interligne double : deux fois plus haut qu’un interligne simple', () => {
    expect(hauteurTexte(t('a\nb', { interligne: 2 }))).toBeCloseTo(2 * hauteurTexte(t('a\nb', { interligne: 1 })), 6);
  });
});

describe('poignées de largeur', () => {
  it('bord droit : jamais sous le minimum ni hors de la page', () => {
    expect(largeurTexteBornee(5, 20, 210)).toBe(LARGEUR_MIN_TEXTE_MM);
    expect(largeurTexteBornee(500, 20, 210)).toBe(190);
    expect(largeurTexteBornee(80, 20, 210)).toBe(80);
  });
  it('bord gauche : le bord droit ne bouge pas', () => {
    expect(bordGaucheTexte(40, 100, 20)).toEqual({ x: 20, largeur: 120 });
    expect(bordGaucheTexte(40, 100, 130)).toEqual({ x: 125, largeur: 15 }); // minimum de 15 mm
    expect(bordGaucheTexte(40, 100, -30)).toEqual({ x: 0, largeur: 140 }); // reste dans la page
  });
});

describe('formaterTextes', () => {
  it('applique alignement, interligne et retrait aux textes choisis, pas aux autres', () => {
    let doc = nouveauDocVierge('t', 'p3p6');
    doc = ajouterObjet(doc, 0, t('un', { id: 'a' }));
    doc = ajouterObjet(doc, 0, t('deux', { id: 'b' }));
    const apres = formaterTextes(doc, 0, ['a'], { alignement: 'centre', interligne: 2, retrait: true });
    const [a, b] = apres.pages[0].objets as Texte[];
    expect(a).toMatchObject({ alignement: 'centre', interligne: 2, retrait: true });
    expect(b.alignement).toBeUndefined();
  });
});

describe('gras et souligné', () => {
  it('souligné : un seul trait par ligne, du premier au dernier mot, y compris en justifié', () => {
    const m = mettreEnPage(t('un deux trois quatre cinq six', { souligne: true, alignement: 'justifie' }), mesure);
    const l0 = m.lignes[0];
    expect(l0.souligne).toBeDefined();
    expect(l0.souligne!.x1).toBe(0);
    expect(l0.souligne!.x2).toBeCloseTo(40, 6); // jusqu'au bord droit : pas de trous entre les mots
    expect(l0.souligne!.y).toBeGreaterThan(l0.y); // sous le haut de la ligne
    expect(m.lignes[1].souligne!.x2).toBeCloseTo(mesure('cinq six'), 6);
  });
  it('pas de trait sans souligné ni sur une ligne vide', () => {
    expect(mettreEnPage(t('un'), mesure).lignes[0].souligne).toBeUndefined();
    expect(mettreEnPage(t('a\n\nb', { souligne: true }), mesure).lignes[1].souligne).toBeUndefined();
  });
  it('le gras élargit les lettres : plus de lignes dans une même zone (estimation)', () => {
    const phrase = 'Une phrase assez longue pour passer à la ligne plusieurs fois dans cette zone';
    expect(hauteurTexte(t(phrase, { gras: true, largeur: 50 }))).toBeGreaterThanOrEqual(hauteurTexte(t(phrase, { largeur: 50 })));
  });
  it('formaterTextes applique gras et souligné aux textes choisis', () => {
    let doc = ajouterObjet(nouveauDocVierge('t', 'secondaire'), 0, t('un', { id: 'g' }));
    doc = formaterTextes(doc, 0, ['g'], { gras: true, souligne: true });
    expect(doc.pages[0].objets[0]).toMatchObject({ gras: true, souligne: true });
  });
});
