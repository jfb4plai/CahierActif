// COPIE de predicteur-mots/predicteur-core/src/predire.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
import { distancePrefixe } from './distance.ts';
import { cleSonore } from './g2p.ts';
import { creerEntree, type Entree, type Lexique } from './lexique.ts';
import { lettresSeules } from './normaliser.ts';

/** Mécanisme qui a produit la proposition. */
export type Source = 'prefixe' | 'phonetique' | 'floue';
/** D'où vient le mot. */
export type Origine = 'lexique' | 'enseignant' | 'perso';

export interface Proposition {
  mot: string;
  source: Source;
  origine: Origine;
  score: number;
}

export interface Saisie {
  /** Lettres déjà tapées du mot en cours (peut contenir des accents et une majuscule). */
  motEnCours: string;
  /** Réservé : le contexte (mots précédents) n'est pas encore exploité. */
  motsPrecedents?: readonly string[];
}

export interface ReglagesExamen {
  /** Couper la prédiction phonétique pendant l'examen. Défaut true. */
  phonetique?: boolean;
  /** Couper la tolérance aux fautes de lettres pendant l'examen. Défaut false. */
  floue?: boolean;
}

export interface OptionsPrediction {
  /** Nombre maximum de propositions. Défaut 5. */
  max?: number;
  /**
   * Mode examen. Ce que l'examen coupe se règle dans `reglagesExamen`
   * (par défaut : prédiction phonétique seule). Une fonction coupée par l'examen
   * ne peut pas être rallumée par `phonetique` ou `floue` : l'examen l'emporte.
   * La complétion par les lettres tapées reste toujours active.
   */
  examen?: boolean;
  /** Ce que coupe le mode examen (true = coupé). Défaut : { phonetique: true, floue: false }. */
  reglagesExamen?: ReglagesExamen;
  /** Prédiction phonétique (écrire comme ça se prononce). Défaut true, ignoré en mode examen. */
  phonetique?: boolean;
  /** Tolérance aux fautes d'orthographe de type lettre en trop, manquante ou inversée. Défaut true. */
  floue?: boolean;
  /** Nombre minimal de lettres tapées avant de proposer. Défaut 2. */
  minLettres?: number;
}

export interface ConfigPredicteur {
  lexique: Lexique;
  /** Vocabulaire de la classe ou du métier, apporté par l'enseignant. Prioritaire. */
  motsEnseignant?: readonly string[];
  /** Mots propres à l'élève. */
  motsPerso?: readonly string[];
}

export interface Predicteur {
  predire(saisie: Saisie, options?: OptionsPrediction): Proposition[];
  /** Ajoute un mot au vocabulaire personnel de l'élève. */
  apprendre(mot: string): void;
}

const BONUS_PREFIXE = 4;
const BONUS_PHONETIQUE = 3;
const BONUS_FLOUE = 2.5;
const PENALITE_DISTANCE = 1.5;
const BONUS_ENSEIGNANT = 3;
const BONUS_PERSO = 2.5;
const FREQ_MOT_AJOUTE = 1;

function maxPhonetique(longueurCle: number): number {
  if (longueurCle < 3) return -1;
  if (longueurCle === 3) return 0;
  return longueurCle <= 5 ? 1 : 2;
}

function maxFloue(lettres: number): number {
  if (lettres <= 3) return 0;
  return lettres <= 6 ? 1 : 2;
}

export function creerPredicteur(config: ConfigPredicteur): Predicteur {
  const entrees: Entree[] = [...config.lexique.entrees];
  const origines = new Map<Entree, Origine>();
  const index = new Map<string, Entree>();
  for (const e of entrees) index.set(e.mot, e);

  const marquer = (mot: string, origine: Origine): void => {
    const m = mot.trim().toLowerCase();
    if (!m) return;
    let e = index.get(m);
    if (!e) {
      e = creerEntree(m, FREQ_MOT_AJOUTE);
      entrees.push(e);
      index.set(m, e);
    }
    // l'enseignant l'emporte sur l'élève, l'élève sur le lexique
    const actuelle = origines.get(e);
    if (actuelle === 'enseignant' && origine === 'perso') return;
    origines.set(e, origine);
  };
  for (const m of config.motsPerso ?? []) marquer(m, 'perso');
  for (const m of config.motsEnseignant ?? []) marquer(m, 'enseignant');

  // Liste triée par orthographe sans accents : permet de trouver les mots qui commencent par ce qui est tapé.
  let triees = [...entrees].sort((a, b) => (a.ortho < b.ortho ? -1 : a.ortho > b.ortho ? 1 : 0));

  const borneBasse = (prefixe: string): number => {
    let bas = 0;
    let haut = triees.length;
    while (bas < haut) {
      const milieu = (bas + haut) >>> 1;
      if (triees[milieu].ortho < prefixe) bas = milieu + 1;
      else haut = milieu;
    }
    return bas;
  };

  const origineDe = (e: Entree): Origine => origines.get(e) ?? 'lexique';
  const bonusOrigine = (o: Origine): number => (o === 'enseignant' ? BONUS_ENSEIGNANT : o === 'perso' ? BONUS_PERSO : 0);

  return {
    predire(saisie, options = {}) {
      const max = options.max ?? 5;
      const minLettres = options.minLettres ?? 2;
      const examen = options.examen === true;
      const coupeExamen = { phonetique: true, floue: false, ...options.reglagesExamen };
      // verrou : ce que l'examen coupe ne peut pas être rallumé par les autres options
      const phonetiqueActive = !(examen && coupeExamen.phonetique) && options.phonetique !== false;
      const plancheFloue = !(examen && coupeExamen.floue) && options.floue !== false;

      const lettres = lettresSeules(saisie.motEnCours);
      if (lettres.length < minLettres) return [];

      const retenus = new Map<Entree, { score: number; source: Source }>();
      const proposer = (e: Entree, score: number, source: Source): void => {
        const actuel = retenus.get(e);
        if (!actuel || score > actuel.score) retenus.set(e, { score, source });
      };
      const base = (e: Entree): number => Math.log1p(e.freq) + bonusOrigine(origineDe(e));

      // 1. complétion par les lettres tapées
      for (let k = borneBasse(lettres); k < triees.length && triees[k].ortho.startsWith(lettres); k++) {
        proposer(triees[k], base(triees[k]) + BONUS_PREFIXE, 'prefixe');
      }

      // 2. approximations : phonétique et/ou fautes d'orthographe
      const cle = phonetiqueActive ? cleSonore(saisie.motEnCours, true) : '';
      const dPhon = phonetiqueActive ? maxPhonetique(cle.length) : -1;
      const dFloue = plancheFloue ? maxFloue(lettres.length) : 0;
      if (dPhon >= 0 || dFloue > 0) {
        for (const e of entrees) {
          if (dPhon >= 0) {
            const d = distancePrefixe(cle, e.cle, dPhon);
            if (d !== Infinity) proposer(e, base(e) + BONUS_PHONETIQUE - PENALITE_DISTANCE * d, 'phonetique');
          }
          if (dFloue > 0) {
            const d = distancePrefixe(lettres, e.ortho, dFloue);
            if (d !== Infinity && d > 0) proposer(e, base(e) + BONUS_FLOUE - PENALITE_DISTANCE * d, 'floue');
          }
        }
      }

      const saisieMin = saisie.motEnCours.toLowerCase();
      const majuscule = /^\p{Lu}/u.test(saisie.motEnCours);
      return [...retenus.entries()]
        .filter(([e]) => e.mot !== saisieMin)
        .sort((x, y) => y[1].score - x[1].score || y[0].freq - x[0].freq || x[0].mot.length - y[0].mot.length)
        .slice(0, max)
        .map(([e, r]) => ({
          mot: majuscule ? e.mot.charAt(0).toUpperCase() + e.mot.slice(1) : e.mot,
          source: r.source,
          origine: origineDe(e),
          score: r.score,
        }));
    },

    apprendre(mot) {
      const avant = entrees.length;
      marquer(mot, 'perso');
      if (entrees.length > avant) {
        triees = [...entrees].sort((a, b) => (a.ortho < b.ortho ? -1 : a.ortho > b.ortho ? 1 : 0));
      }
    },
  };
}
