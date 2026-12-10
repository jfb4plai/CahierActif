const LETTRE = /\p{L}/u;
const SEPARATEUR_APRES = /^[\s.,;:!?)»”]/;

/** Mot en cours = les lettres juste avant le curseur. Null si le curseur est au milieu d'un mot ou si aucune lettre ne précède. */
export function motAuCurseur(valeur: string, caret: number): { debut: number; mot: string } | null {
  if (LETTRE.test(valeur.charAt(caret))) return null;
  let debut = caret;
  while (debut > 0 && LETTRE.test(valeur.charAt(debut - 1))) debut--;
  if (debut === caret) return null;
  return { debut, mot: valeur.slice(debut, caret) };
}

/** Remplace le mot en cours par la proposition choisie, suivie d'une espace si rien ne la suit déjà. */
export function appliquerProposition(valeur: string, caret: number, proposition: string): { valeur: string; caret: number } | null {
  const m = motAuCurseur(valeur, caret);
  if (!m) return null;
  const apres = valeur.slice(caret);
  const espace = apres === '' || !SEPARATEUR_APRES.test(apres) ? ' ' : '';
  const nouveau = valeur.slice(0, m.debut) + proposition + espace + apres;
  return { valeur: nouveau, caret: m.debut + proposition.length + espace.length };
}
