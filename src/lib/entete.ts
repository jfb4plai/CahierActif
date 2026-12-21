import type { Entete } from '../model/types';
import { stockageLocal } from './reglages';

export const LONGUEUR_CHAMP = 20;
/** Position de la ligne sur la page (mm) et taille du texte (pt). */
export const ENTETE_DROITE_MM = 8;
export const ENTETE_HAUT_MM = 6;
export const ENTETE_PT = 11;
const CLE = 'cahieractif.entete';

export function nettoyerEntete(e: Entete): Entete {
  const propre = (t: string) => t.replace(/\s+/g, ' ').trim().slice(0, LONGUEUR_CHAMP);
  return { code: propre(e.code), classe: propre(e.classe), date: propre(e.date) };
}

/** Code et classe retenus sur l'appareil ; date du jour de création du document. */
export function enteteParDefaut(cree: number, memoire: Storage | null = stockageLocal(), profil: { code?: string; classe?: string } = {}): Entete {
  let lu: { code?: unknown; classe?: unknown } = {};
  try {
    lu = JSON.parse(memoire?.getItem(CLE) ?? '{}') ?? {};
  } catch {
    // valeur illisible : champs vides
  }
  const d = new Date(cree);
  const deux = (n: number) => String(n).padStart(2, '0');
  return nettoyerEntete({
    // Le profil passe avant la mémoire de l'appareil, champ par champ.
    code: profil.code || (typeof lu.code === 'string' ? lu.code : ''),
    classe: profil.classe || (typeof lu.classe === 'string' ? lu.classe : ''),
    date: `${deux(d.getDate())}/${deux(d.getMonth() + 1)}/${d.getFullYear()}`,
  });
}

export function retenirEntete(e: Entete, memoire: Storage | null = stockageLocal()): void {
  try {
    memoire?.setItem(CLE, JSON.stringify({ code: e.code, classe: e.classe }));
  } catch {
    // stockage plein ou bloqué : le préremplissage manquera seulement
  }
}

export function texteEntete(e: Entete): string {
  return ([['Code', e.code], ['Classe', e.classe], ['Date', e.date]] as const)
    .filter(([, v]) => v !== '')
    .map(([l, v]) => `${l} : ${v}`)
    .join('   ');
}

/** Remplit le code et la classe laissés vides ; ce que l'enseignant a écrit n'est jamais remplacé. */
export function completerEntete(e: Entete, defaut: Entete): Entete {
  return { ...e, code: e.code || defaut.code, classe: e.classe || defaut.classe };
}

/**
 * Enregistre l'en-tête prérempli dans le document (et dans tout son historique, sans étape « Annuler ») : le code suit
 * alors le fichier, au lieu d'être relu sur l'appareil qui l'ouvre. Un en-tête déjà là garde ce qui y est écrit.
 */
export function figerEntete<T extends { entete?: Entete }>(h: { passe: T[]; present: T; futur: T[] }, entete: Entete): { passe: T[]; present: T; futur: T[] } {
  const poser = (d: T): T => ({ ...d, entete: d.entete ? completerEntete(d.entete, entete) : entete });
  return { passe: h.passe.map(poser), present: poser(h.present), futur: h.futur.map(poser) };
}
