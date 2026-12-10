import type { ReglagePrediction } from '../lib/reglages';
import type { OptionsPrediction } from './moteur/predire.ts';

/** Traduit les réglages de l'enseignant en options du moteur. */
export function optionsMoteur(r: ReglagePrediction): OptionsPrediction {
  return { max: 5, examen: r.examen, reglagesExamen: { phonetique: r.coupePhonetique, floue: r.coupeFloue } };
}
