// COPIE de predicteur-mots/predicteur-core/src/relire.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
import { estBloque } from './blocage.ts';
import type { Entree, Lexique } from './lexique.ts';

export interface MotAVerifier {
  /** Position du mot dans le texte (début inclus, fin exclue). */
  debut: number;
  fin: number;
  mot: string;
  /** Mots qui se prononcent de la même façon, du plus courant au moins courant. */
  alternatives: string[];
}

export interface OptionsRelecture {
  /** Nombre maximum d'alternatives par mot. Défaut 4. */
  maxAlternatives?: number;
  /** Une alternative doit représenter au moins cette part des emplois des deux mots réunis. Défaut 0,1. */
  partMinimale?: number;
  /** Mots à ne jamais montrer comme alternative (orthographe évaluée). */
  motsBloques?: readonly string[];
}

export interface Relecteur {
  /** Mots du texte qui ont un ou plusieurs homophones, dans l'ordre du texte. Aucune décision : l'élève choisit. */
  relire(texte: string, options?: OptionsRelecture): MotAVerifier[];
  /** Homophones d'un seul mot. */
  homophones(mot: string, options?: OptionsRelecture): string[];
}

/**
 * Relecture sans contexte : repère les mots qui s'écrivent autrement quand on les entend de la même façon
 * (sans / sens / cent / sang ; son / sont ; mange / manges / mangent). Utilise la prononciation fournie par
 * ManuLemme ou Lexique, jamais celle déduite des règles : un faux homophone serait pire qu'un oubli.
 * Sans contexte, le moteur ne sait pas quel mot est faux : il montre les possibilités, l'élève décide.
 */
export function creerRelecteur(lexique: Lexique): Relecteur {
  const parCle = new Map<string, Entree[]>();
  const parMot = new Map<string, Entree>();
  for (const e of lexique.entrees) {
    parMot.set(e.mot, e);
    for (const c of e.clesReelles ?? []) {
      const g = parCle.get(c);
      if (g) g.push(e);
      else parCle.set(c, [e]);
    }
  }

  // Fréquence de Lexique 4.15 quand elle existe (même échelle pour tous les mots) ; sinon celle du lexique de base.
  const poids = (e: Entree): number => e.freqLex ?? e.freq;

  const alternativesDe = (e: Entree, o: OptionsRelecture): string[] => {
    const max = o.maxAlternatives ?? 4;
    const part = o.partMinimale ?? 0.1;
    const trouves = new Set<Entree>();
    for (const c of e.clesReelles ?? []) for (const a of parCle.get(c) ?? []) if (a !== e) trouves.add(a);
    const bloque = estBloque(o.motsBloques);
    return [...trouves]
      .filter((a) => !bloque(a.mot))
      .filter((a) => poids(a) / (poids(a) + poids(e) || 1) >= part)
      .sort((x, y) => poids(y) - poids(x) || x.mot.length - y.mot.length)
      .slice(0, max)
      .map((a) => a.mot);
  };

  const avecCasse = (modele: string, mot: string): string =>
    /^\p{Lu}/u.test(modele) ? mot.charAt(0).toUpperCase() + mot.slice(1) : mot;

  return {
    homophones(mot, options = {}) {
      const e = parMot.get(mot.toLowerCase());
      return e ? alternativesDe(e, options).map((a) => avecCasse(mot, a)) : [];
    },
    relire(texte, options = {}) {
      const sortie: MotAVerifier[] = [];
      for (const m of texte.matchAll(/\p{L}+/gu)) {
        const e = parMot.get(m[0].toLowerCase());
        if (!e) continue;
        const alternatives = alternativesDe(e, options).map((a) => avecCasse(m[0], a));
        if (alternatives.length > 0) sortie.push({ debut: m.index, fin: m.index + m[0].length, mot: m[0], alternatives });
      }
      return sortie;
    },
  };
}
