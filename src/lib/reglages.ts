import { LISSAGES, type Lissage } from '../model/lissage';
import { ELEMENTS_REGLABLES, type ChoixOutils } from '../model/reglageOutils';
import { OUTILS } from '../model/outils';
import type { ModeEntree, Niveau } from '../model/types';

/** Côté de la colonne d'outils (P3 et plus) : à droite pour écrire de la main gauche. */
export type PositionColonne = 'gauche' | 'droite';
export type Reglages = { niveau: Niveau; modeEntree: ModeEntree; colonne: PositionColonne; lissage: Lissage; aimantation: boolean; suggestions?: boolean; outils?: ChoixOutils };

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
    if (!brut) return null;
    const r = JSON.parse(brut);
    if (!NIVEAUX.includes(r?.niveau) || !MODES.includes(r?.modeEntree)) return null;
    // Réglages enregistrés avant l'existence de la colonne : à gauche par défaut.
    return { niveau: r.niveau, modeEntree: r.modeEntree, colonne: r.colonne === 'droite' ? 'droite' : 'gauche',
      // Réglages enregistrés avant le lissage : aucun lissage, comme avant.
      lissage: LISSAGES.includes(r.lissage) ? r.lissage : 'aucun',
      // Réglages enregistrés avant l'aimantation : désactivée, comme avant.
      aimantation: r.aimantation === true,
      // Suggestions de l'outil Redressé : actives tant que l'élève ou l'enseignant ne les coupe pas.
      ...(r.suggestions === false ? { suggestions: false } : {}),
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
