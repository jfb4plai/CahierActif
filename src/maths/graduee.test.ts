import { describe, it, expect } from 'vitest';
import { caler, HAUTEUR_MM, AXE_MM, carreauxParDefaut, creerGraduee, fondDeLaDroite, graduations, libelleGraduation, lireNombre, parametresValides } from './graduee';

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

describe('calage sur le quadrillage, comme le repère', () => {
  const poser = (depart: number, sections: number, fond: 'quadrille5' | 'quadrille10' | 'seyes' | 'aucun', x = 33, y = 47) =>
    caler(creerGraduee(x, y, { depart, pas: 1, sections }, '#000', 210), fond, 210, 297);
  const xDe = (g: ReturnType<typeof poser>, v: string) => g.x + graduations(g).find(t => t.valeur === v)!.x;

  it('pose le 0 sur un coin du quadrillage, et chaque trait sur une ligne', () => {
    const g = poser(0, 10, 'quadrille10');
    expect([xDe(g, '0') % 10, (g.y + AXE_MM) % 10]).toEqual([0, 0]);
    expect(graduations(g).map(t => (g.x + t.x) % 10)).toEqual(Array(11).fill(0));
  });
  it('cale le 0 même quand il est au milieu de la droite', () => {
    const g = poser(-3, 6, 'quadrille5');
    expect(xDe(g, '0') % 5).toBe(0);
  });
  it('en Seyes, compte à partir de la marge', () => {
    const g = poser(0, 5, 'seyes', 60, 50);
    expect([(xDe(g, '0') - 40) % 8, (g.y + AXE_MM) % 8]).toEqual([0, 0]);
  });
  it('reste dans la page', () => {
    const g = poser(0, 20, 'quadrille10', 205, 295);
    expect(g.x).toBeGreaterThanOrEqual(0);
    expect(g.x + g.longueurMm).toBeLessThanOrEqual(210);
    expect(g.y + HAUTEUR_MM).toBeLessThanOrEqual(297);
  });
  it('ne bouge rien sans quadrillage', () => {
    expect(poser(0, 10, 'aucun')).toMatchObject({ x: 33, y: 47, longueurMm: 160 });
  });
});

describe('longueur choisie en carreaux par graduation', () => {
  it('une graduation vaut le nombre de carreaux demandé : 0 à 10, 2 carreaux de 5 mm = 1 cm', () => {
    const g = creerGraduee(20, 40, { ...base, carreaux: 2 }, '#000', 210, 10);
    expect(g.longueurMm).toBe(100);
    expect(caler(g, 'quadrille5', 210, 297).longueurMm).toBe(100);
  });
  it('propose 2 carreaux en 5 mm, 1 en 1 cm et en Seyes', () => {
    expect([carreauxParDefaut('quadrille5'), carreauxParDefaut('quadrille10'), carreauxParDefaut('seyes')]).toEqual([2, 1, 1]);
  });
  it('une page vierge sans fond reçoit le quadrillé 5 mm ; un PDF sans fond reste sans grille', () => {
    expect(fondDeLaDroite('aucun', true)).toBe('quadrille5');
    expect(fondDeLaDroite('aucun', false)).toBe('aucun');
    expect(fondDeLaDroite('seyes', true)).toBe('seyes');
  });
  it('écrit ce que vaut une graduation', () => {
    expect(libelleGraduation('quadrille5', 2)).toBe('1 graduation = 1 cm = 2 carreaux de 5 mm');
    expect(libelleGraduation('quadrille10', 1)).toBe('1 graduation = 1 cm = 1 carreau de 10 mm');
    expect(libelleGraduation('seyes', 1)).toBe('1 graduation = 8 mm = 1 carreau de 8 mm');
    expect(libelleGraduation('quadrille5', 3)).toBe('1 graduation = 1,5 cm = 3 carreaux de 5 mm');
  });
  it('refuse une droite plus longue que la page, et un nombre de carreaux hors 1 à 10', () => {
    const grille = { fond: 'quadrille5' as const, largeurPage: 210 };
    expect(parametresValides({ ...base, sections: 20, carreaux: 2 }, grille)).toMatch(/page/);
    expect(parametresValides({ ...base, carreaux: 0 }, grille)).not.toBeNull();
    expect(parametresValides({ ...base, carreaux: 2 }, grille)).toBeNull();
  });
});
