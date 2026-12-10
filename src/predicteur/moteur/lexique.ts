// COPIE de predicteur-mots/predicteur-core/src/lexique.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
import { sansAccents } from './normaliser.ts';
import { cleSonore } from './g2p.ts';

export interface EntreeBrute {
  mot: string;
  /** Fréquence relative (par million de mots ou équivalent) ; sert de poids. */
  freq: number;
}

export interface Entree {
  /** Forme avec accents, en minuscules : ce qui est proposé. */
  mot: string;
  freq: number;
  /** Forme sans accents : sert à la comparaison orthographique. */
  ortho: string;
  /** Clé sonore du mot complet. */
  cle: string;
}

export interface Lexique {
  entrees: Entree[];
}

export function creerEntree(mot: string, freq: number): Entree {
  const m = mot.trim().toLowerCase();
  return { mot: m, freq, ortho: sansAccents(m), cle: cleSonore(m, false) };
}

/** Fusionne les doublons (garde la plus forte fréquence) et calcule les clés. */
export function construireLexique(brut: readonly EntreeBrute[]): Lexique {
  const parMot = new Map<string, Entree>();
  for (const b of brut) {
    const m = b.mot.trim().toLowerCase();
    if (!m) continue;
    const existante = parMot.get(m);
    if (existante) {
      if (b.freq > existante.freq) existante.freq = b.freq;
      continue;
    }
    parMot.set(m, creerEntree(m, b.freq));
  }
  return { entrees: [...parMot.values()] };
}

export type NiveauManuLemme = 'P1' | 'P2' | 'P1_5';

/** Convertit le format de phonoactif/data/lexique.json (ManuLemme) en entrées brutes. */
export function depuisManuLemme(
  json: ReadonlyArray<{ ortho: string; freq: Record<string, number> }>,
  niveau: NiveauManuLemme = 'P2',
): EntreeBrute[] {
  return json.map((x) => ({ mot: x.ortho, freq: x.freq[niveau] ?? 0 }));
}
