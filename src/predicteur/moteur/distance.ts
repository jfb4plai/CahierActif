// COPIE de predicteur-mots/predicteur-core/src/distance.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
const TAILLE = 64;
const lignes = [new Int32Array(TAILLE), new Int32Array(TAILLE), new Int32Array(TAILLE)];

/**
 * Plus petite distance (Damerau restreinte : insertion, suppression, substitution,
 * transposition) entre `a` entier et un préfixe quelconque de `b`.
 * Sert à comparer un mot en cours de frappe avec le début d'un mot du lexique.
 * Renvoie Infinity si la distance dépasse `max`.
 */
export function distancePrefixe(a: string, b: string, max: number): number {
  const n = a.length;
  if (n === 0) return 0;
  const m = Math.min(b.length, n + max); // au-delà, aucun préfixe de b ne peut respecter max
  if (m + 1 > TAILLE) return Infinity;
  let avantAvant = lignes[0];
  let avant = lignes[1];
  let cour = lignes[2];
  for (let j = 0; j <= m; j++) avant[j] = j;
  for (let i = 1; i <= n; i++) {
    cour[0] = i;
    let minLigne = i;
    for (let j = 1; j <= m; j++) {
      const cout = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      let v = avant[j] + 1;
      const ins = cour[j - 1] + 1;
      if (ins < v) v = ins;
      const sub = avant[j - 1] + cout;
      if (sub < v) v = sub;
      if (i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) {
        const tr = avantAvant[j - 2] + 1;
        if (tr < v) v = tr;
      }
      cour[j] = v;
      if (v < minLigne) minLigne = v;
    }
    if (minLigne > max) return Infinity;
    const t = avantAvant;
    avantAvant = avant;
    avant = cour;
    cour = t;
  }
  let meilleur = Infinity;
  for (let j = 0; j <= m; j++) if (avant[j] < meilleur) meilleur = avant[j];
  return meilleur <= max ? meilleur : Infinity;
}
