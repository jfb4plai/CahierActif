// COPIE de predicteur-mots/predicteur-core/src/normaliser.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
/** Minuscules, sans accents ni ligatures. Sert à comparer l'orthographe sans exiger les accents. */
export function sansAccents(mot: string): string {
  return mot
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/** Lettres a-z uniquement, sans accents. */
export function lettresSeules(mot: string): string {
  return sansAccents(mot).replace(/[^a-z]/g, '');
}

/** Sépare un texte en mot en cours (dernier mot, vide si le texte finit par un espace) et mots précédents. */
export function decouper(texte: string): { motEnCours: string; motsPrecedents: string[] } {
  const mots = texte.match(/[\p{L}]+/gu) ?? [];
  if (mots.length === 0 || !/[\p{L}]$/u.test(texte)) {
    return { motEnCours: '', motsPrecedents: mots };
  }
  return { motEnCours: mots[mots.length - 1], motsPrecedents: mots.slice(0, -1) };
}
