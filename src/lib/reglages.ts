import { nettoyerMots } from '../predicteur/vocabulaire';
import { LISSAGES, type Lissage } from '../model/lissage';
import { ELEMENTS_REGLABLES, type ChoixOutils } from '../model/reglageOutils';
import { OUTILS } from '../model/outils';
import type { ModeEntree, Niveau } from '../model/types';

/** Côté de la colonne d'outils (P3 et plus) : à droite pour écrire de la main gauche. */
export type PositionColonne = 'gauche' | 'droite';
/**
 * Prédiction de mots dans les zones de texte. Absente = désactivée (c'est l'adulte qui l'allume).
 * Le mode examen coupe, au choix, la prédiction par la prononciation et/ou la correction des fautes de lettres ;
 * la complétion par les premières lettres tapées reste toujours disponible.
 */
export type ReglagePrediction = {
  examen: boolean; coupePhonetique: boolean; coupeFloue: boolean;
  /** Vocabulaire du chapitre (porté par les profils) : mots proposés en priorité. */
  mots?: string[];
  /** En examen, l'orthographe de ces mots est évaluée : ils ne sont plus proposés. */
  coupeListe?: boolean;
};
export type Reglages = { niveau: Niveau; modeEntree: ModeEntree; colonne: PositionColonne; lissage: Lissage; aimantation: boolean; suggestions?: boolean; outils?: ChoixOutils; prediction?: ReglagePrediction; entete?: boolean; enteteCode?: string; enteteClasse?: string };

function lirePrediction(brut: unknown): { prediction?: ReglagePrediction } {
  if (!brut || typeof brut !== 'object') return {};
  const p = brut as Record<string, unknown>;
  // En examen, la prononciation est coupée sauf indication contraire ; la correction des fautes de lettres reste.
  const mots = nettoyerMots(p.mots);
  return { prediction: { examen: p.examen === true, coupePhonetique: p.coupePhonetique !== false, coupeFloue: p.coupeFloue === true,
    ...(mots.length > 0 ? { mots } : {}), ...(p.coupeListe === true ? { coupeListe: true } : {}) } };
}

const CLE = 'cahieractif.reglages';
const NIVEAUX: Niveau[] = ['p1p2', 'p3p6', 'secondaire'];
const MODES: ModeEntree[] = ['souris', 'stylet'];

function choixOutils(r: Record<string, unknown>): { outils?: ChoixOutils } {
  const choix: ChoixOutils = {};
  // Un ancien bloc coché ne comptait que si le niveau prévoyait l'outil (le cercle trigo : secondaire seulement).
  const prevu = (id: 'transformer' | 'figures-angles' | 'trigo') => OUTILS.find(o => o.id === id)?.niveaux.includes(r.niveau as Niveau);
  if (r.transformations === true && prevu('transformer')) choix.transformer = true;
  if (r.blocAngles === true && prevu('figures-angles')) choix['figures-angles'] = true;
  if (r.blocTrigo === true && prevu('trigo')) choix.trigo = true;
  const brut = r.outils;
  if (brut && typeof brut === 'object') {
    for (const e of ELEMENTS_REGLABLES) {
      const v = (brut as Record<string, unknown>)[e.id];
      if (typeof v === 'boolean') choix[e.id] = v;
    }
  }
  return Object.keys(choix).length > 0 ? { outils: choix } : {};
}

export function stockageLocal(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function lireReglages(s: Storage | null = stockageLocal()): Reglages | null {
  try {
    const brut = s?.getItem(CLE);
    return brut ? reglagesDepuis(JSON.parse(brut)) : null;
  } catch {
    return null;
  }
}

/** Code ou classe de l'en-tête : texte court sans espaces en trop ; absent s'il est vide. */
const champEntete = (cle: 'enteteCode' | 'enteteClasse', v: unknown) => {
  const t = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 20) : '';
  return t ? { [cle]: t } : {};
};

/** Réglages tirés d'une valeur lue (stockage, fichier) : null si elle ne ressemble pas à des réglages. */
export function reglagesDepuis(r: any): Reglages | null {
  try {
    if (!NIVEAUX.includes(r?.niveau) || !MODES.includes(r?.modeEntree)) return null;
    // Réglages enregistrés avant l'existence de la colonne : à gauche par défaut.
    return { niveau: r.niveau, modeEntree: r.modeEntree, colonne: r.colonne === 'droite' ? 'droite' : 'gauche',
      // Réglages enregistrés avant le lissage : aucun lissage, comme avant.
      lissage: LISSAGES.includes(r.lissage) ? r.lissage : 'aucun',
      // Réglages enregistrés avant l'aimantation : désactivée, comme avant.
      aimantation: r.aimantation === true,
      // Suggestions de l'outil Redressé : actives tant que l'élève ou l'enseignant ne les coupe pas.
      ...(r.suggestions === false ? { suggestions: false } : {}),
      ...lirePrediction(r.prediction),
      ...(r.entete === true ? { entete: true } : {}),
      ...champEntete('enteteCode', r.enteteCode), ...champEntete('enteteClasse', r.enteteClasse),
      // Outils cochés ou décochés à la main ; les anciens blocs de géométrie (cases à cocher) deviennent des choix d'outils.
      ...choixOutils(r) };
  } catch {
    return null;
  }
}

export function ecrireReglages(r: Reglages, s: Storage | null = stockageLocal()): void {
  try {
    s?.setItem(CLE, JSON.stringify(r));
  } catch {
    // stockage plein ou bloqué : le réglage vaut pour la session seulement
  }
}
