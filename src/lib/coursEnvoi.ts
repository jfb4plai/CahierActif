import { depuisCours, versCours, type CoursRecu } from '../fichier/cours';
import { nouvelId } from '../model/types';
import type { CahierDoc, Dossier } from '../model/types';
import type { StorageAdapter } from '../storage/adapter';
import { PALETTE_COURS, SANS_COULEUR, premiereCouleurLibre } from './couleursCours';
import { idsAvecSousDossiers, NOM_MAX, racines, sousDossiersDe } from './dossiers';

/** Charge les documents du cours (sous-dossiers compris) et en fait un fichier .cahiers ; null si le cours est vide. */
export async function preparerEnvoi(stockage: StorageAdapter, cours: Dossier): Promise<{ fichier: Blob; nombre: number } | null> {
  const dossiers = await stockage.listerDossiers();
  const ids = new Set(idsAvecSousDossiers(dossiers, cours.id));
  const metas = (await stockage.lister()).filter(m => m.dossierId && ids.has(m.dossierId));
  const documents: CahierDoc[] = [];
  const sousDossiers: (string | null)[] = [];
  for (const m of metas) {
    const d = await stockage.charger(m.id);
    if (!d) continue;
    documents.push(d);
    sousDossiers.push(m.dossierId === cours.id ? null : (dossiers.find(x => x.id === m.dossierId)?.nom ?? null));
  }
  if (documents.length === 0) return null;
  return { fichier: await versCours(cours, documents, sousDossiers), nombre: documents.length };
}

/**
 * Range un cours reçu : le cours du même nom s'il existe déjà (sans doublon de cours), sinon un nouveau cours avec
 * la couleur envoyée (si elle est connue) ou la première couleur libre. Les sous-dossiers sont recréés (ou réutilisés
 * s'ils existent déjà dans ce cours). Les documents reçus sont des copies neuves.
 */
export async function recevoirCours(
  stockage: StorageAdapter,
  recu: CoursRecu,
  dossiersExistants: Dossier[],
): Promise<{ dossier: Dossier; cree: boolean }> {
  const nom = recu.nom.trim().slice(0, NOM_MAX);
  const cle = nom.toLocaleLowerCase('fr');
  const cours = racines(dossiersExistants);
  let dossier = cours.find(d => d.nom.toLocaleLowerCase('fr') === cle);
  let cree = false;
  if (!dossier) {
    const connue = recu.couleur === SANS_COULEUR || PALETTE_COURS.some(c => c.id === recu.couleur);
    dossier = { id: nouvelId(), nom, cree: Date.now(), couleur: connue ? recu.couleur : premiereCouleurLibre(cours) };
    await stockage.enregistrerDossier(dossier);
    cree = true;
  }
  const sous = new Map(sousDossiersDe(dossiersExistants, dossier.id).map(s => [s.nom.toLocaleLowerCase('fr'), s.id]));
  for (const [i, d] of recu.documents.entries()) {
    let cible = dossier.id;
    const nomSous = recu.sousDossiers[i]?.replace(/\s+/g, ' ').trim().slice(0, NOM_MAX);
    if (nomSous) {
      const k = nomSous.toLocaleLowerCase('fr');
      let id = sous.get(k);
      if (!id) {
        id = nouvelId();
        await stockage.enregistrerDossier({ id, nom: nomSous, cree: Date.now(), parentId: dossier.id });
        sous.set(k, id);
      }
      cible = id;
    }
    await stockage.enregistrer(d);
    await stockage.deplacer(d.id, cible);
  }
  return { dossier, cree };
}

/** Lit un fichier .cahiers puis le range (voir recevoirCours). */
export async function importerCours(stockage: StorageAdapter, data: ArrayBuffer, dossiersExistants: Dossier[]) {
  const recu = await depuisCours(data);
  const r = await recevoirCours(stockage, recu, dossiersExistants);
  return { ...r, nombre: recu.documents.length };
}
