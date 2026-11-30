import type { Dossier } from '../model/types';
import type { StorageAdapter } from '../storage/adapter';

/** Cours proposés au premier lancement ; l'élève peut les renommer, les supprimer et en ajouter. */
export const DOSSIERS_PAR_DEFAUT = ['Français', 'Mathématiques', 'Sciences', 'Histoire', 'Géographie', 'Langues'];

const CLE_AMORCE = 'cahieractif.dossiers-amorces';
export const NOM_MAX = 40;

/** Crée les cours par défaut une seule fois par appareil : un cours supprimé ne revient pas. */
export async function amorcerDossiers(stockage: StorageAdapter, mem: Pick<Storage, 'getItem' | 'setItem'> = localStorage): Promise<void> {
  if (mem.getItem(CLE_AMORCE)) return;
  if ((await stockage.listerDossiers()).length === 0) {
    const t0 = Date.now();
    // Identifiants fixes : deux amorçages simultanés (double montage React, deux onglets) écrivent les mêmes fiches.
    for (const [i, nom] of DOSSIERS_PAR_DEFAUT.entries()) {
      await stockage.enregistrerDossier({ id: `defaut-${i}`, nom, cree: t0 + i });
    }
  }
  mem.setItem(CLE_AMORCE, '1');
}

// --- Sous-dossiers : 2 niveaux au maximum (cours > sous-dossier) ---

/** Parent réel : un parentId qui ne pointe sur aucun cours de premier niveau est ignoré (le dossier remonte au premier niveau). */
export function parentReel(d: Dossier, dossiers: Dossier[]): Dossier | undefined {
  if (!d.parentId || d.parentId === d.id) return undefined;
  const p = dossiers.find(x => x.id === d.parentId);
  return p && !p.parentId ? p : undefined;
}

export const racines = (dossiers: Dossier[]): Dossier[] => dossiers.filter(d => !parentReel(d, dossiers));
export const sousDossiersDe = (dossiers: Dossier[], parentId: string): Dossier[] =>
  dossiers.filter(d => parentReel(d, dossiers)?.id === parentId);

/** Le dossier et ses sous-dossiers (identifiants). */
export const idsAvecSousDossiers = (dossiers: Dossier[], id: string): string[] => [id, ...sousDossiersDe(dossiers, id).map(d => d.id)];

/** Du cours vers le dossier : [Français, Grammaire]. */
export function cheminDossier(dossiers: Dossier[], id: string | undefined): Dossier[] {
  const d = dossiers.find(x => x.id === id);
  if (!d) return [];
  const p = parentReel(d, dossiers);
  return p ? [p, d] : [d];
}

export const nomChemin = (dossiers: Dossier[], id: string | undefined): string => cheminDossier(dossiers, id).map(d => d.nom).join(' › ');

/** Dossier utilisable pour la couleur : celle du sous-dossier, sinon celle de son cours. */
export function dossierPourCouleur(d: Dossier | undefined, dossiers: Dossier[]): Dossier | undefined {
  if (!d) return undefined;
  return parentReel(d, dossiers) ?? d;
}

/** Cours puis leurs sous-dossiers, avec le niveau (0 ou 1) : pour les listes déroulantes. */
export function listeAplatie(dossiers: Dossier[]): { dossier: Dossier; niveau: 0 | 1 }[] {
  return racines(dossiers).flatMap(r => [{ dossier: r, niveau: 0 as const }, ...sousDossiersDe(dossiers, r.id).map(s => ({ dossier: s, niveau: 1 as const }))]);
}

/** Minuscules sans accents : « ecole » trouve « École ». */
export const normaliser = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr').trim();

export type Recherche<M extends { id: string; titre: string; dossierId?: string }> = {
  dossiers: { dossier: Dossier; chemin: string }[];
  documents: { meta: M; chemin: string }[];
};

/** Titres de documents et noms de dossiers qui contiennent le texte (tous les mots, dans n'importe quel ordre). */
export function rechercher<M extends { id: string; titre: string; dossierId?: string }>(texte: string, docs: M[], dossiers: Dossier[]): Recherche<M> {
  const mots = normaliser(texte).split(/\s+/).filter(Boolean);
  if (mots.length === 0) return { dossiers: [], documents: [] };
  const ok = (s: string) => { const n = normaliser(s); return mots.every(m => n.includes(m)); };
  return {
    dossiers: dossiers.filter(d => ok(d.nom)).map(d => ({ dossier: d, chemin: nomChemin(dossiers, d.id) })),
    documents: docs
      .map(m => ({ meta: m, chemin: nomChemin(dossiers, m.dossierId) }))
      // Un mot peut venir du titre ou du dossier : « grammaire dictée » trouve « Dictée 3 » rangée dans Grammaire.
      .filter(({ meta, chemin }) => ok(`${meta.titre} ${chemin}`)),
  };
}

/** Nom nettoyé, ou le message à montrer à l'élève. `existants` = les dossiers du même niveau (frères). */
export function verifierNomDossier(brut: string, existants: Dossier[], ignorerId?: string): { nom: string } | { erreur: string } {
  const nom = brut.replace(/\s+/g, ' ').trim();
  if (!nom) return { erreur: 'Écrire un nom pour le dossier.' };
  if (nom.length > NOM_MAX) return { erreur: `Nom trop long : ${NOM_MAX} lettres au maximum.` };
  const cle = nom.toLocaleLowerCase('fr');
  if (existants.some(d => d.id !== ignorerId && d.nom.toLocaleLowerCase('fr') === cle)) {
    return { erreur: `Un dossier « ${nom} » existe déjà.` };
  }
  return { nom };
}
