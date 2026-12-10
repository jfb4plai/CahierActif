// COPIE de predicteur-mots/predicteur-core/src/lexique.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
import { sansAccents } from './normaliser.ts';
import { cleSonore, reduirePhono } from './g2p.ts';

export interface EntreeBrute {
  mot: string;
  /** Fréquence relative (par million de mots ou équivalent) ; sert de poids. */
  freq: number;
  /** Transcription de ManuLemme ou de Lexique, si connue : plus fiable que les règles pour les mots irréguliers. */
  phono?: string;
  /** Plus petit niveau (1 à 6) où le mot figure au vocabulaire orthographique de base (VOB). */
  niveauVob?: number;
  /** Forme conjuguée ou accordée d'un mot du lexique de base (Lexique 4.15) : cherchée plus économiquement. */
  flechie?: boolean;
}

export interface Entree {
  /** Forme avec accents, en minuscules : ce qui est proposé. */
  mot: string;
  freq: number;
  /** Forme sans accents : sert à la comparaison orthographique. */
  ortho: string;
  /** Clés sonores du mot complet : la prononciation connue (si fournie) et celle déduite de l'écriture. */
  cles: string[];
  niveauVob?: number;
  flechie?: boolean;
}

export interface Lexique {
  entrees: Entree[];
}

export function creerEntree(mot: string, freq: number, phono?: string, niveauVob?: number, flechie?: boolean): Entree {
  const m = mot.trim().toLowerCase();
  const cleEcriture = cleSonore(m, false);
  const cles = [cleEcriture];
  if (phono) {
    const clePhono = reduirePhono(phono);
    if (clePhono && clePhono !== cleEcriture) cles.unshift(clePhono);
  }
  return { mot: m, freq, ortho: sansAccents(m), cles, ...(niveauVob ? { niveauVob } : {}), ...(flechie ? { flechie } : {}) };
}

/** Fusionne les doublons (plus forte fréquence, première prononciation, plus bas niveau VOB) et calcule les clés. */
export function construireLexique(brut: readonly EntreeBrute[]): Lexique {
  const fusion = new Map<string, EntreeBrute>();
  for (const b of brut) {
    const m = b.mot.trim().toLowerCase();
    if (!m) continue;
    const e = fusion.get(m);
    if (!e) {
      fusion.set(m, { ...b, mot: m });
      continue;
    }
    if (b.freq > e.freq) e.freq = b.freq;
    if (!e.phono && b.phono) e.phono = b.phono;
    if (e.flechie && !b.flechie) e.flechie = false; // le mot figure aussi au lexique de base
    if (b.niveauVob && (!e.niveauVob || b.niveauVob < e.niveauVob)) e.niveauVob = b.niveauVob;
  }
  return { entrees: [...fusion.values()].map((b) => creerEntree(b.mot, b.freq, b.phono, b.niveauVob, b.flechie)) };
}

/** Format compact du fichier de lexique : [mot, fréquence, prononciation ('' si inconnue), niveau VOB (0 si absent)]. */
export type LigneCompacte = [string, number, string, number, number?];

export function depuisCompact(lignes: readonly LigneCompacte[]): EntreeBrute[] {
  return lignes.map(([mot, freq, phono, vob, flechie]) => ({
    mot,
    freq,
    ...(phono ? { phono } : {}),
    ...(vob ? { niveauVob: vob } : {}),
    ...(flechie ? { flechie: true } : {}),
  }));
}

interface LigneManuLemme {
  ortho: string;
  phono?: string;
  freq?: Record<string, number>;
}
interface EntreeVob {
  mot: string;
  niveau: string;
}

/**
 * Lexique ManuLemme (fréquences par niveau + prononciation) enrichi du VOB.
 * Les mots du VOB absents de ManuLemme (formes féminines, œuf, cœur...) sont ajoutés avec une fréquence neutre.
 * Les expressions de plusieurs mots du VOB sont ignorées.
 */
export function depuisManuLemme(
  json: readonly LigneManuLemme[],
  niveau = 'P1_5',
  vob: readonly EntreeVob[] = [],
): EntreeBrute[] {
  const niveauVob = new Map<string, number>();
  for (const v of vob) {
    const mot = v.mot.trim().toLowerCase();
    const n = Number(/\d/.exec(v.niveau)?.[0]);
    if (!mot || /\s/.test(mot) || !n) continue;
    const avant = niveauVob.get(mot);
    if (!avant || n < avant) niveauVob.set(mot, n);
  }
  const sortie: EntreeBrute[] = [];
  const vus = new Set<string>();
  for (const l of json) {
    const mot = l.ortho.trim().toLowerCase();
    if (!mot || /\s/.test(mot)) continue;
    vus.add(mot);
    const n = niveauVob.get(mot);
    sortie.push({ mot, freq: l.freq?.[niveau] ?? 0, ...(l.phono ? { phono: l.phono } : {}), ...(n ? { niveauVob: n } : {}) });
  }
  for (const [mot, n] of niveauVob) if (!vus.has(mot)) sortie.push({ mot, freq: 1, niveauVob: n });
  return sortie;
}
