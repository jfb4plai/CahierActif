/** Préparation de la liste « Vocabulaire du chapitre » : tout se fait sur l'appareil. */
export const MAX_MOTS = 200;

/**
 * Mots d'un texte collé, prêts pour la liste : minuscules, au moins 3 lettres, sans doublons.
 * Les mots composés sont découpés exprès : la prédiction repart après un trait d'union (voir insertion.ts).
 */
export function decouperMots(texte: string): string[] {
  const propre = texte
    .normalize('NFKC') // ligatures et accents décomposés des PDF
    .replace(/(\p{L})[-\u00ad\u2010\u2011][ \t]*\r?\n\s*(?=\p{Ll})/gu, '$1') // césure de fin de ligne
    .replace(/\u00ad/g, ''); // traits d'union conditionnels restés au milieu d'un mot
  const mots = (propre.match(/\p{L}+/gu) ?? []).map(m => m.toLowerCase()).filter(m => m.length >= 3);
  return [...new Set(mots)];
}

/** Liste lue d'un fichier ou du stockage : on n'en garde que ce qui est exploitable. */
export function nettoyerMots(brut: unknown): string[] {
  if (!Array.isArray(brut)) return [];
  const mots = brut.flatMap(x => (typeof x === 'string' ? decouperMots(x) : []));
  return [...new Set(mots)].slice(0, MAX_MOTS);
}

export function motsInconnus(texte: string, connait: (mot: string) => boolean): string[] {
  return decouperMots(texte).filter(m => !connait(m));
}
