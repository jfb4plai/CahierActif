// COPIE de predicteur-mots/predicteur-core/src/distance.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
const TAILLE = 64;
const lignes = [new Float64Array(TAILLE), new Float64Array(TAILLE), new Float64Array(TAILLE)];

export interface OptionsDistance {
  /** Coût d'une substitution entre deux caractères différents. Défaut 1. */
  substitution?: (x: string, y: string) => number;
  /** Surcoût d'une erreur sur le premier caractère : on se trompe moins souvent sur l'initiale. Défaut 0. */
  surcoutInitiale?: number;
}

/**
 * Plus petite distance (Damerau restreinte : insertion, suppression, substitution,
 * transposition) entre `a` entier et un préfixe quelconque de `b`.
 * Sert à comparer un mot en cours de frappe avec le début d'un mot du lexique.
 * Renvoie Infinity si la distance dépasse `max`.
 */
export function distancePrefixe(a: string, b: string, max: number, options: OptionsDistance = {}): number {
  const n = a.length;
  if (n === 0) return 0;
  const m = Math.min(b.length, n + Math.ceil(max)); // au-delà, aucun préfixe de b ne peut respecter max
  if (m + 1 > TAILLE) return Infinity;
  const sub = options.substitution;
  const ca0 = a.charCodeAt(0);
  const pen = options.surcoutInitiale ?? 0;
  let avantAvant = lignes[0];
  let avant = lignes[1];
  let cour = lignes[2];
  for (let j = 0; j <= m; j++) avant[j] = j > 0 ? j + pen : 0;
  for (let i = 1; i <= n; i++) {
    cour[0] = i + pen;
    let minLigne = cour[0];
    for (let j = 1; j <= m; j++) {
      const ca = a.charCodeAt(i - 1);
      const cb = b.charCodeAt(j - 1);
      let cout = 0;
      if (ca !== cb) cout = (sub ? sub(a[i - 1], b[j - 1]) : 1) + (i === 1 && j === 1 ? pen : 0);
      let v = avant[j] + 1 + (i === 1 ? pen : 0);
      const ins = cour[j - 1] + 1;
      if (ins < v) v = ins;
      const sb = avant[j - 1] + cout;
      if (sb < v) v = sb;
      if (i > 1 && j > 1 && ca === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === cb) {
        const tr = avantAvant[j - 2] + 1;
        if (tr < v) v = tr;
      }
      cour[j] = v;
      if (v < minLigne) minLigne = v;
    }
    if (minLigne > max + 1e-9) return Infinity;
    const t = avantAvant;
    avantAvant = avant;
    avant = cour;
    cour = t;
  }
  let meilleur = Infinity;
  for (let j = 0; j <= m; j++) if (avant[j] < meilleur) meilleur = avant[j];
  return meilleur <= max + 1e-9 ? meilleur : Infinity;
}
