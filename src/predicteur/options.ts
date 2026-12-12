import type { ReglagePrediction } from '../lib/reglages';
import type { OptionsPrediction } from './moteur/predire.ts';
import { nettoyerMots } from './vocabulaire';

/** La liste à bloquer quand son orthographe est évaluée ; sinon undefined. La copie liée à un document n'est pas fiable : on la nettoie. */
export function listeBloquee(r: ReglagePrediction): string[] | undefined {
  const mots = nettoyerMots(r.mots);
  return r.examen && r.coupeListe && mots.length > 0 ? mots : undefined;
}

/** Traduit les réglages de l'enseignant en options du moteur. */
export function optionsMoteur(r: ReglagePrediction): OptionsPrediction {
  const bloques = listeBloquee(r);
  const mots = bloques ? [] : nettoyerMots(r.mots);
  return {
    max: 5, examen: r.examen, reglagesExamen: { phonetique: r.coupePhonetique, floue: r.coupeFloue },
    ...(mots.length > 0 ? { motsEnseignant: mots } : {}),
    ...(bloques ? { motsBloques: bloques } : {}),
  };
}
