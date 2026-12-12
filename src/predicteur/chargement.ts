import { construireLexique, depuisCompact, type LigneCompacte } from './moteur/lexique.ts';
import { creerPredicteur, type Predicteur } from './moteur/predire.ts';
import { creerRelecteur, type Relecteur } from './moteur/relire.ts';

/** Prédiction pendant la frappe + relecture des homophones, sur le même lexique. */
export type Moteur = Predicteur & {
  relecteur: Relecteur;
  /** Le mot (en minuscules) figure au lexique chargé. */
  connait: (mot: string) => boolean;
};

let promesse: Promise<Moteur | null> | null = null;

/**
 * Charge le lexique une seule fois (fichier local, mis en cache pour le hors ligne).
 * Renvoie null si le chargement échoue : l'écriture continue sans propositions.
 */
export function chargerPredicteur(): Promise<Moteur | null> {
  if (!promesse) {
    const lire = (nom: string) =>
      fetch(`${import.meta.env.BASE_URL}predicteur/${nom}`).then(r => {
        if (!r.ok) throw new Error(`${nom} : ${r.status}`);
        return r.json() as Promise<LigneCompacte[]>;
      });
    // formes conjuguées/accordées : facultatives (absentes de certains déploiements), jamais bloquantes
    const flechies = lire('flechies.json').catch(() => [] as LigneCompacte[]);
    promesse = Promise.all([lire('lexique.json'), flechies])
      .then(([base, formes]) => {
        const lexique = construireLexique(depuisCompact([...base, ...formes]));
        const connus = new Set(lexique.entrees.map(e => e.mot));
        return { ...creerPredicteur({ lexique }), relecteur: creerRelecteur(lexique), connait: (mot: string) => connus.has(mot) };
      })
      .catch(() => {
        promesse = null; // nouvel essai à la prochaine ouverture d'un texte
        return null;
      });
  }
  return promesse;
}
