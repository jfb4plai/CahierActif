import type { CorrectionStyle } from '../model/styleTexte';

/**
 * Passerelle entre la barre d'outils (couleur, gras, souligné) et la zone de texte ouverte : quand des mots y sont
 * sélectionnés, la mise en forme ne vaut que pour eux. Une seule zone de texte est ouverte à la fois.
 */
type Appliquer = (c: CorrectionStyle) => boolean;
let courante: Appliquer | null = null;

export function enregistrerSelectionTexte(f: Appliquer): () => void {
  courante = f;
  return () => { if (courante === f) courante = null; };
}

/** Vrai si des mots étaient sélectionnés et ont reçu la mise en forme ; faux : à appliquer au bloc entier. */
export function appliquerSurSelection(c: CorrectionStyle): boolean {
  return courante?.(c) ?? false;
}
