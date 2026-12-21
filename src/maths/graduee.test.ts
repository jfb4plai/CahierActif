import { describe, it, expect } from 'vitest';
import { creerGraduee, graduations, lireNombre, parametresValides } from './graduee';

const base = { depart: 0, pas: 1, sections: 10 };

describe('droite graduée', () => {
  it('lit la virgule belge', () => {
    expect(lireNombre('0,5')).toBe(0.5);
    expect(lireNombre('')).toBeNaN();
  });
  it('refuse un pas nul et des sections hors 1..20', () => {
    expect(parametresValides({ ...base, pas: 0 })).not.toBeNull();
    expect(parametresValides({ ...base, sections: 21 })).not.toBeNull();
    expect(parametresValides({ ...base, sections: 2.5 })).not.toBeNull();
    expect(parametresValides({ ...base, depart: NaN })).not.toBeNull();
    expect(parametresValides(base)).toBeNull();
  });
  it('seuls les deux bouts sont numérotés', () => {
    const g = graduations(creerGraduee(10, 20, base, '#000000', 210));
    expect(g).toHaveLength(11);
    expect(g.filter(t => t.affichee).map(t => t.valeur)).toEqual(['0', '10']);
  });
  it('« afficher les nombres » les montre tous, sans bruit décimal', () => {
    const o = { ...creerGraduee(10, 20, { depart: 0, pas: 0.1, sections: 3 }, '#000000', 210), nombres: true };
    expect(graduations(o).map(t => t.valeur)).toEqual(['0', '0,1', '0,2', '0,3']);
    expect(graduations(o).every(t => t.affichee)).toBe(true);
  });
  it('négatifs avec le signe moins typographique', () => {
    expect(graduations(creerGraduee(0, 0, { depart: -2, pas: 1, sections: 2 }, '#000000', 210))[0].valeur).toBe('−2');
  });
  it('reste dans la page', () => {
    const o = creerGraduee(190, 20, base, '#000000', 210);
    expect(o.x).toBeGreaterThanOrEqual(0);
    expect(o.x + o.longueurMm).toBeLessThanOrEqual(208);
  });
});
