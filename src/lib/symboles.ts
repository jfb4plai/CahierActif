import type { Niveau } from '../model/types';

const COMMUNS = ['=', '≠', '<', '>', '≤', '≥', '×', '÷', 'π', '%', '°', '∠', '∥', '⊥'];

/** Symboles proposés pendant l'écriture d'un texte ; somme et intégrale au secondaire seulement. */
export function symbolesPour(n: Niveau): string[] {
  return n === 'secondaire' ? [...COMMUNS, 'Σ', '∫'] : COMMUNS;
}
