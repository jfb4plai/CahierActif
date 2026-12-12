// COPIE de predicteur-mots/predicteur-core/src/blocage.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
/**
 * Mots que la prédiction et la relecture ne doivent pas montrer (orthographe évaluée).
 * Comparaison en minuscules et avec les accents : bloquer « côte » ne bloque pas « cote ».
 * Les pluriels en s et x sont bloqués avec le mot ; les autres formes sont à inscrire dans la liste.
 */
export function estBloque(liste: readonly string[] | undefined): (mot: string) => boolean {
  const interdits = new Set<string>();
  for (const m of liste ?? []) {
    const mot = m.trim().toLowerCase();
    if (mot) interdits.add(mot).add(`${mot}s`).add(`${mot}x`);
  }
  return (mot) => interdits.has(mot.toLowerCase());
}
