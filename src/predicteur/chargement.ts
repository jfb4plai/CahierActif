import { construireLexique, depuisCompact, type LigneCompacte } from './moteur/lexique.ts';
import { creerPredicteur, type Predicteur } from './moteur/predire.ts';

let promesse: Promise<Predicteur | null> | null = null;

/**
 * Charge le lexique une seule fois (fichier local, mis en cache pour le hors ligne).
 * Renvoie null si le chargement échoue : l'écriture continue sans propositions.
 */
export function chargerPredicteur(): Promise<Predicteur | null> {
  if (!promesse) {
    promesse = fetch(`${import.meta.env.BASE_URL}predicteur/lexique.json`)
      .then(r => {
        if (!r.ok) throw new Error(`lexique : ${r.status}`);
        return r.json() as Promise<LigneCompacte[]>;
      })
      .then(t => creerPredicteur({ lexique: construireLexique(depuisCompact(t)) }))
      .catch(() => {
        promesse = null; // nouvel essai à la prochaine ouverture d'un texte
        return null;
      });
  }
  return promesse;
}
