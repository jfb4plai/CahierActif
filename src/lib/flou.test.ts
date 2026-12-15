import { describe, it, expect } from 'vitest';
import { blocPourZone, blocPx, pixeliser } from './flou';

/** Image RGBA l×h dont chaque pixel a la valeur donnée par f(x, y) sur les trois canaux (alpha 255). */
function image(l: number, h: number, f: (x: number, y: number) => number): Uint8ClampedArray {
  const d = new Uint8ClampedArray(l * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < l; x++) {
      const i = (y * l + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = f(x, y);
      d[i + 3] = 255;
    }
  }
  return d;
}

describe('pixeliser', () => {
  it('rend chaque bloc uniforme, égal à la moyenne d’origine', () => {
    const d = image(8, 8, x => x * 10); // colonnes 0..7 → 0..70
    pixeliser(d, 8, 8, { x: 0, y: 0, l: 8, h: 8 }, 4);
    // bloc de gauche : colonnes 0..3 → moyenne 15 ; bloc de droite : colonnes 4..7 → moyenne 55
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) expect(d[(y * 8 + x) * 4]).toBe(x < 4 ? 15 : 55);
    }
  });

  it('ne touche pas les pixels hors zone', () => {
    const d = image(8, 8, (x, y) => x * 8 + y);
    const avant = d.slice();
    pixeliser(d, 8, 8, { x: 2, y: 2, l: 4, h: 4 }, 4);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const dedans = x >= 2 && x < 6 && y >= 2 && y < 6;
        const i = (y * 8 + x) * 4;
        if (!dedans) expect(d[i]).toBe(avant[i]);
      }
    }
  });

  it('borne une zone qui dépasse l’image sans erreur', () => {
    const d = image(8, 8, x => x * 10);
    expect(() => pixeliser(d, 8, 8, { x: -5, y: -5, l: 100, h: 100 }, 4)).not.toThrow();
    expect(d[0]).toBe(15);
  });

  it('laisse l’image intacte quand la zone est vide', () => {
    const d = image(8, 8, x => x * 10);
    const avant = d.slice();
    pixeliser(d, 8, 8, { x: 3, y: 3, l: 0, h: 5 }, 4);
    expect(Array.from(d)).toEqual(Array.from(avant));
  });

  it('un bloc plus grand que la zone donne une seule couleur', () => {
    const d = image(8, 8, x => x * 10);
    pixeliser(d, 8, 8, { x: 0, y: 0, l: 4, h: 4 }, 50);
    for (let x = 0; x < 4; x++) expect(d[x * 4]).toBe(15);
  });

  it('la détruit : l’original n’est plus lisible dans la zone', () => {
    const d = image(8, 8, (x, y) => (x + y) % 2 === 0 ? 0 : 255); // damier fin
    pixeliser(d, 8, 8, { x: 0, y: 0, l: 8, h: 8 }, 4);
    const valeurs = new Set<number>();
    for (let i = 0; i < d.length; i += 4) valeurs.add(d[i]);
    expect(valeurs.size).toBe(1); // un damier 4×4 a la même moyenne partout
  });
});

describe('blocPx', () => {
  it('vaut 4 mm en pixels, jamais moins de 8', () => {
    expect(blocPx(1)).toBe(8);
    expect(blocPx(10)).toBe(40);
  });
});

describe('blocPourZone', () => {
  it('au plus 3 blocs sur le petit côté : un gros texte ne reste pas déchiffrable', () => {
    expect(blocPourZone({ largeur: 100, hauteur: 20 }, 10)).toBe(Math.round((20 / 3) * 10));
    expect(blocPourZone({ largeur: 20, hauteur: 100 }, 10)).toBe(Math.round((20 / 3) * 10));
  });
  it('jamais sous 4 mm (ni 8 px) pour une petite zone', () => {
    expect(blocPourZone({ largeur: 100, hauteur: 6 }, 10)).toBe(40);
    expect(blocPourZone({ largeur: 100, hauteur: 6 }, 1)).toBe(8);
  });
});
