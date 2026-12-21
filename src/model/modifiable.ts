import type { ObjetMaths, Objet, Texte } from './types';

const AVEC_EDITEUR: Objet['type'][] = ['texte', 'operation', 'fraction', 'expression', 'repere', 'tableau'];

/** Objets qui s'ouvrent dans un éditeur (bouton « Modifier », second toucher). */
export function estModifiable<T extends Pick<Objet, 'type'>>(o: T): o is T & (Texte | ObjetMaths) {
  return AVEC_EDITEUR.includes(o.type);
}
