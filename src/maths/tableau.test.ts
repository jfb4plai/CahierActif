import { describe, expect, it } from 'vitest';
import { ajouterColonne, ajouterLigne, creerTableau, ecrireCase, geometrieTableau, largeurColonne, parametresValides, supprimerColonne, supprimerLigne } from './tableau';

const base = () => {
  let t = creerTableau(10, 20, { lignes: 2, colonnes: 3 }, '#000000', 210);
  t = ecrireCase(t, 0, 0, 'a'); t = ecrireCase(t, 0, 2, 'c'); t = ecrireCase(t, 1, 1, 'e');
  return t;
};

describe('tableau', () => {
  it('crée une grille vide de la bonne taille', () => {
    const t = creerTableau(0, 0, { lignes: 4, colonnes: 5 }, '#000000', 210);
    expect(t.cases).toHaveLength(20);
    expect(geometrieTableau(t)).toEqual({ largeur: 5 * t.largeurCol, hauteur: 4 * t.hauteurLigne });
  });
  it('valide les dimensions', () => {
    expect(parametresValides({ lignes: 3, colonnes: 3 })).toBeNull();
    expect(parametresValides({ lignes: 0, colonnes: 3 })).not.toBeNull();
    expect(parametresValides({ lignes: 3, colonnes: NaN })).not.toBeNull();
    expect(parametresValides({ lignes: 99, colonnes: 3 })).not.toBeNull();
  });
  it('ajoute une ligne après la ligne donnée, contenu conservé', () => {
    const t = ajouterLigne(base(), 0);
    expect(t.lignes).toBe(3);
    expect(t.cases).toEqual(['a', '', 'c', '', '', '', '', 'e', '']);
  });
  it('ajoute une colonne après la colonne donnée, contenu conservé', () => {
    const t = ajouterColonne(base(), 0);
    expect(t.colonnes).toBe(4);
    expect(t.cases).toEqual(['a', '', '', 'c', '', '', 'e', '']);
  });
  it('ajoute en fin par défaut', () => {
    expect(ajouterLigne(base()).cases.slice(6)).toEqual(['', '', '']);
    expect(ajouterColonne(base()).cases).toEqual(['a', '', 'c', '', '', 'e', '', '']);
  });
  it('retire une ligne ou une colonne, mais jamais la dernière', () => {
    expect(supprimerLigne(base(), 0).cases).toEqual(['', 'e', '']);
    expect(supprimerColonne(base(), 1).cases).toEqual(['a', 'c', '', '']);
    const un = creerTableau(0, 0, { lignes: 1, colonnes: 1 }, '#000000', 210);
    expect(supprimerLigne(un, 0)).toBe(un);
    expect(supprimerColonne(un, 0)).toBe(un);
  });
  it('resserre les colonnes pour rester dans la page', () => {
    expect(largeurColonne(12, 10, 210)).toBeLessThan(30);
    expect(largeurColonne(3, 10, 210)).toBe(30);
    const t = ajouterColonne(creerTableau(10, 0, { lignes: 1, colonnes: 6 }, '#000000', 210), 5, 210);
    expect(t.largeurCol * t.colonnes + t.x).toBeLessThanOrEqual(210);
  });
});
