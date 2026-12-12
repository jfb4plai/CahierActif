// COPIE de predicteur-mots/predicteur-core/src/predire.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
import { estBloque } from './blocage.ts';
import { distancePrefixe } from './distance.ts';
import { cleSonore, coutSubstitutionPhonetique } from './g2p.ts';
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
  /**
   * Vocabulaire du chapitre, valable pour cet appel seulement : prioritaire, et proposé même absent du lexique.
   * Passer le même tableau d'un appel à l'autre évite de le préparer à nouveau.
   */
  motsEnseignant?: readonly string[];
  /** Mots à ne jamais proposer (l'emportent sur tout le reste). */
  motsBloques?: readonly string[];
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
const POIDS_FREQ = 0.6; // la fréquence compte, mais ne doit pas écraser un bon accord de sons
const BONUS_HOMOPHONE = 2.5;
const BONUS_ACCORD = 1.5;
const BONUS_COUVERTURE = 2; // plus la saisie couvre de sons du mot, plus la proposition est plausible
const BONUS_VOB = 2; // mot du vocabulaire orthographique de base : à connaître à l'école primaire

function maxPhonetique(longueurCle: number): number {
  if (longueurCle < 2) return -1;
  if (longueurCle === 2) return 0; // deux sons : seuls les mots dont tous les sons sont tapés (scie, eau)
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

  // Listes passées à l'appel : préparées une fois par tableau, jamais ajoutées au prédicteur.
  const inconnus = new Map<string, Entree>();
  const listes = new WeakMap<readonly string[], { toutes: Set<Entree>; horsLexique: Entree[] }>();
  const preparer = (mots: readonly string[]): { toutes: Set<Entree>; horsLexique: Entree[] } => {
    let l = listes.get(mots);
    if (l) return l;
    const toutes = new Set<Entree>();
    const horsLexique = new Set<Entree>();
    for (const brut of mots) {
      const m = brut.trim().toLowerCase();
      if (!m) continue;
      let e = index.get(m);
      if (!e) {
        e = inconnus.get(m) ?? creerEntree(m, FREQ_MOT_AJOUTE);
        inconnus.set(m, e);
        horsLexique.add(e);
      }
      toutes.add(e);
    }
    l = { toutes, horsLexique: [...horsLexique] };
    listes.set(mots, l);
    return l;
  };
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

      const liste = options.motsEnseignant?.length ? preparer(options.motsEnseignant) : null;
      const origineDe = (e: Entree): Origine => (liste?.toutes.has(e) ? 'enseignant' : origines.get(e) ?? 'lexique');
      const retenus = new Map<Entree, { score: number; source: Source }>();
      const proposer = (e: Entree, score: number, source: Source): void => {
        const actuel = retenus.get(e);
        if (!actuel) {
          retenus.set(e, { score, source });
        } else if (actuel.source !== source && source !== 'prefixe' && actuel.source !== 'prefixe') {
          // deux méthodes indépendantes (sons et lettres) désignent le même mot : signal plus fiable
          const garder = score > actuel.score ? { score, source } : actuel;
          retenus.set(e, { score: garder.score + BONUS_ACCORD, source: garder.source });
        } else if (score > actuel.score) {
          // un mot qui commence par les lettres tapées reste étiqueté « prefixe »
          retenus.set(e, { score, source: actuel.source === 'prefixe' ? 'prefixe' : source });
        } else if (source === 'prefixe') {
          retenus.set(e, { score: actuel.score, source });
        }
      };
      const base = (e: Entree): number => POIDS_FREQ * Math.log1p(e.freq) + bonusOrigine(origineDe(e)) + (e.niveauVob ? BONUS_VOB : 0);

      // 1. complétion par les lettres tapées
      for (let k = borneBasse(lettres); k < triees.length && triees[k].ortho.startsWith(lettres); k++) {
        proposer(triees[k], base(triees[k]) + BONUS_PREFIXE, 'prefixe');
      }

      for (const e of liste?.horsLexique ?? []) {
        if (e.ortho.startsWith(lettres)) proposer(e, base(e) + BONUS_PREFIXE, 'prefixe');
      }

      // 2. approximations : phonétique et/ou fautes d'orthographe
      // Trois lectures de ce qui est tapé : mot encore en cours, mot fini, mot fini avec n/m final prononcé ("sèn" -> scène).
      const clesSaisie = phonetiqueActive
        ? [...new Set([cleSonore(saisie.motEnCours, true), cleSonore(saisie.motEnCours, false), cleSonore(saisie.motEnCours, false, false)])]
        : [];
      const dPhon = phonetiqueActive ? Math.max(...clesSaisie.map((c) => maxPhonetique(c.length))) : -1;
      const dFloue = plancheFloue ? maxFloue(lettres.length) : 0;
      if (dPhon >= 0 || dFloue > 0) {
        for (const e of liste?.horsLexique.length ? [...entrees, ...liste.horsLexique] : entrees) {
          if (dPhon >= 0 && (!e.flechie || clesSaisie.some((c) => c[0] === e.cles[0][0] || c[0] === e.cles[e.cles.length - 1][0]))) {
            let meilleur = -Infinity;
            for (const c of clesSaisie) {
              const maxC = maxPhonetique(c.length);
              if (maxC < 0) continue;
              for (const ce of e.cles) {
                if (c.length === 2 && ce !== c) continue;
                if (ce.length < c.length - maxC) continue; // trop court pour contenir la saisie
                const x = maxC === 0 ? (ce.startsWith(c) ? 0 : Infinity) : distancePrefixe(c, ce, maxC, { substitution: coutSubstitutionPhonetique, surcoutInitiale: 1 });
                if (x === Infinity) continue;
                // le mot entier se prononce exactement comme la saisie (move -> mauve) : meilleur signe qu'un simple début de mot
                const v = (ce === c ? BONUS_HOMOPHONE : 0) + BONUS_PHONETIQUE - PENALITE_DISTANCE * x + BONUS_COUVERTURE * Math.min(1, c.length / ce.length);
                if (v > meilleur) meilleur = v;
              }
            }
            if (meilleur > -Infinity) proposer(e, base(e) + meilleur, 'phonetique');
          }
          if (dFloue > 0 && e.ortho.length >= lettres.length - dFloue && (!e.flechie || e.ortho[0] === lettres[0])) {
            const d = distancePrefixe(lettres, e.ortho, dFloue);
            if (d !== Infinity && d > 0) proposer(e, base(e) + BONUS_FLOUE - PENALITE_DISTANCE * d, 'floue');
          }
        }
      }

      const majuscule = /^\p{Lu}/u.test(saisie.motEnCours);
      const saisieMin = saisie.motEnCours.toLowerCase();
      const bloque = estBloque(options.motsBloques);
      const classes = [...retenus.entries()].filter(([e]) => !bloque(e.mot)).sort(
        (x, y) => y[1].score - x[1].score || y[0].freq - x[0].freq || x[0].mot.length - y[0].mot.length,
      );
      let choix = classes.slice(0, max);
      // Le mot déjà écrit en entier reste proposé (le confirmer d'un clic ajoute l'espace), sans prendre la première place.
      const exact = classes.find(([e]) => e.mot === saisieMin);
      if (exact) {
        if (!choix.includes(exact)) choix = [...choix.slice(0, Math.max(0, max - 1)), exact];
        else if (choix[0] === exact && choix.length > 1) choix = [choix[1], exact, ...choix.slice(2)];
      }
      return choix.map(([e, r]) => ({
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
