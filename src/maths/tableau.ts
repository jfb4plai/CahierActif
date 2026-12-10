import { ptVersMm } from '../lib/units';
import { nouvelId } from '../model/types';
import type { Tableau } from '../model/types';

export const LIGNES_MAX = 30;
export const COLONNES_MAX = 12;
export const TAILLE_TABLEAU_PT = 12;
const LARGEUR_COL_DEFAUT_MM = 30;
const LARGEUR_COL_MIN_MM = 12;
const HAUTEUR_LIGNE_MM = 10;
/** Marge gardée entre le tableau et le bord droit de la page. */
const MARGE_PAGE_MM = 5;

export type ParamsTableau = { lignes: number; colonnes: number };

export function parametresValides(p: ParamsTableau): string | null {
  if (!Number.isInteger(p.lignes) || p.lignes < 1 || p.lignes > LIGNES_MAX) return `Nombre de lignes : entre 1 et ${LIGNES_MAX}.`;
  if (!Number.isInteger(p.colonnes) || p.colonnes < 1 || p.colonnes > COLONNES_MAX) return `Nombre de colonnes : entre 1 et ${COLONNES_MAX}.`;
  return null;
}

/** Lit un nombre entier saisi ; NaN si vide ou invalide (le dialogue affiche alors l'erreur). */
export const lireEntier = (s: string): number => (/^\s*\d+\s*$/.test(s) ? Number(s) : NaN);

/** Largeur d'une colonne : 3 cm si ça tient, sinon réduite pour que le tableau reste dans la page (jamais sous 1,2 cm). */
export function largeurColonne(colonnes: number, x: number, largeurPage: number): number {
  const dispo = Math.max(0, largeurPage - x - MARGE_PAGE_MM);
  return Math.max(LARGEUR_COL_MIN_MM, Math.min(LARGEUR_COL_DEFAUT_MM, dispo / Math.max(1, colonnes)));
}

export function creerTableau(x: number, y: number, p: ParamsTableau, couleur: string, largeurPage: number): Tableau {
  return {
    id: nouvelId(), type: 'tableau', x, y, lignes: p.lignes, colonnes: p.colonnes,
    cases: Array<string>(p.lignes * p.colonnes).fill(''),
    largeurCol: largeurColonne(p.colonnes, x, largeurPage), hauteurLigne: HAUTEUR_LIGNE_MM,
    taillePt: TAILLE_TABLEAU_PT, couleur,
  };
}

export function geometrieTableau(t: Tableau): { largeur: number; hauteur: number } {
  return { largeur: t.colonnes * t.largeurCol, hauteur: t.lignes * t.hauteurLigne };
}

export const indiceCase = (t: Pick<Tableau, 'colonnes'>, ligne: number, col: number) => ligne * t.colonnes + col;

export function ecrireCase(t: Tableau, ligne: number, col: number, valeur: string): Tableau {
  const cases = t.cases.slice();
  cases[indiceCase(t, ligne, col)] = valeur;
  return { ...t, cases };
}

/** Insère une ligne vide après la ligne `apres` (-1 = tout en haut ; défaut = à la fin). */
export function ajouterLigne(t: Tableau, apres: number = t.lignes - 1): Tableau {
  if (t.lignes >= LIGNES_MAX) return t;
  const at = Math.min(Math.max(apres + 1, 0), t.lignes);
  const cases = [...t.cases.slice(0, at * t.colonnes), ...Array<string>(t.colonnes).fill(''), ...t.cases.slice(at * t.colonnes)];
  return { ...t, lignes: t.lignes + 1, cases };
}

/** Insère une colonne vide après la colonne `apres` (-1 = tout à gauche ; défaut = à la fin). */
export function ajouterColonne(t: Tableau, apres: number = t.colonnes - 1, largeurPage?: number): Tableau {
  if (t.colonnes >= COLONNES_MAX) return t;
  const at = Math.min(Math.max(apres + 1, 0), t.colonnes);
  const cases: string[] = [];
  for (let l = 0; l < t.lignes; l++) {
    const ligne = t.cases.slice(l * t.colonnes, (l + 1) * t.colonnes);
    ligne.splice(at, 0, '');
    cases.push(...ligne);
  }
  const colonnes = t.colonnes + 1;
  // Le tableau reste dans la page : les colonnes se resserrent si besoin.
  const largeurCol = largeurPage === undefined ? t.largeurCol : Math.min(t.largeurCol, largeurColonne(colonnes, t.x, largeurPage));
  return { ...t, colonnes, cases, largeurCol };
}

export function supprimerLigne(t: Tableau, ligne: number): Tableau {
  if (t.lignes <= 1 || ligne < 0 || ligne >= t.lignes) return t;
  const cases = [...t.cases.slice(0, ligne * t.colonnes), ...t.cases.slice((ligne + 1) * t.colonnes)];
  return { ...t, lignes: t.lignes - 1, cases };
}

export function supprimerColonne(t: Tableau, col: number): Tableau {
  if (t.colonnes <= 1 || col < 0 || col >= t.colonnes) return t;
  const cases = t.cases.filter((_, i) => i % t.colonnes !== col);
  return { ...t, colonnes: t.colonnes - 1, cases };
}

/** Taille de texte (mm) qui tient dans une case. */
export const taillePolice = (t: Tableau): number => Math.min(ptVersMm(t.taillePt), t.hauteurLigne * 0.7);
