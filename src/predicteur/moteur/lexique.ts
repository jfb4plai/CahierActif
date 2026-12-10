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
  /** Autres prononciations du même mot écrit (« est » : verbe et point cardinal). Sert aux homophones. */
  phonosSupp?: string[];
  /** Fréquence dans Lexique 4.15, même échelle pour tous les mots : sert à comparer des homophones. */
  freqLex?: number;
  /** Ligne qui complète un mot déjà présent (prononciation, fréquence) sans en créer un. */
  complement?: boolean;
}

export interface Entree {
  /** Forme avec accents, en minuscules : ce qui est proposé. */
  mot: string;
  freq: number;
  /** Forme sans accents : sert à la comparaison orthographique. */
  ortho: string;
  /** Clés sonores du mot complet : la prononciation connue (si fournie) et celle déduite de l'écriture. */
  cles: string[];
  /** Prononciations fournies par ManuLemme/Lexique (et non déduites des règles), réduites en clés sonores. */
  clesReelles?: string[];
  freqLex?: number;
  niveauVob?: number;
  flechie?: boolean;
}

export interface Lexique {
  entrees: Entree[];
}

export function creerEntree(mot: string, freq: number, phono?: string, niveauVob?: number, flechie?: boolean, phonosSupp: readonly string[] = [], freqLex?: number): Entree {
  const m = mot.trim().toLowerCase();
  const cleEcriture = cleSonore(m, false);
  const reelles = [...new Set([phono, ...phonosSupp].filter((x): x is string => !!x).map(reduirePhono).filter(Boolean))];
  const cles = [...new Set([...reelles, cleEcriture])];
  return {
    mot: m,
    freq,
    ortho: sansAccents(m),
    cles,
    ...(reelles.length ? { clesReelles: reelles } : {}),
    ...(freqLex ? { freqLex } : {}),
    ...(niveauVob ? { niveauVob } : {}),
    ...(flechie ? { flechie } : {}),
  };
}

/** Fusionne les doublons (plus forte fréquence, prononciations, plus bas niveau VOB) et calcule les clés. */
export function construireLexique(brut: readonly EntreeBrute[]): Lexique {
  const fusion = new Map<string, EntreeBrute>();
  const ajouterPhono = (e: EntreeBrute, p?: string): void => {
    if (!p || p === e.phono || e.phonosSupp?.includes(p)) return;
    if (!e.phono) e.phono = p;
    else (e.phonosSupp ??= []).push(p);
  };
  for (const b of brut) {
    if (b.complement) continue;
    const m = b.mot.trim().toLowerCase();
    if (!m) continue;
    const e = fusion.get(m);
    if (!e) {
      fusion.set(m, { ...b, mot: m, phonosSupp: [...(b.phonosSupp ?? [])] });
      continue;
    }
    if (b.freq > e.freq) e.freq = b.freq;
    ajouterPhono(e, b.phono);
    if (e.flechie && !b.flechie) e.flechie = false; // le mot figure aussi au lexique de base
    if (b.niveauVob && (!e.niveauVob || b.niveauVob < e.niveauVob)) e.niveauVob = b.niveauVob;
    if (b.freqLex && !e.freqLex) e.freqLex = b.freqLex;
  }
  for (const b of brut) {
    if (!b.complement) continue;
    const e = fusion.get(b.mot.trim().toLowerCase());
    if (!e) continue;
    ajouterPhono(e, b.phono);
    for (const p of b.phonosSupp ?? []) ajouterPhono(e, p);
    if (b.freqLex && !e.freqLex) e.freqLex = b.freqLex;
  }
  return { entrees: [...fusion.values()].map((b) => creerEntree(b.mot, b.freq, b.phono, b.niveauVob, b.flechie, b.phonosSupp, b.freqLex)) };
}

/**
 * Format compact : [mot, fréquence, prononciation ('' si inconnue), niveau VOB (0 si absent), type, fréquence Lexique].
 * type : 0 ou absent = mot du lexique de base ; 1 = forme conjuguée ou accordée ;
 * 2 = autre prononciation d'un mot déjà présent ; 3 = fréquence Lexique d'un mot déjà présent.
 */
export type LigneCompacte = [string, number, string, number, number?, number?];

export function depuisCompact(lignes: readonly LigneCompacte[]): EntreeBrute[] {
  return lignes.map(([mot, freq, phono, vob, type, freqLex]) => ({
    mot,
    freq,
    ...(phono ? { phono } : {}),
    ...(vob ? { niveauVob: vob } : {}),
    ...(type === 1 ? { flechie: true } : {}),
    ...(type === 2 || type === 3 ? { complement: true } : {}),
    ...(freqLex ? { freqLex } : {}),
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
