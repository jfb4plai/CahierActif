import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { amorcerDossiers, cheminDossier, DOSSIERS_PAR_DEFAUT, idsAvecSousDossiers, listeAplatie, racines, rechercher, sousDossiersDe, verifierNomDossier } from './dossiers';
import { creerIndexedDBAdapter } from '../storage/indexeddb';

let n = 0;
const base = () => `dossiers-${n++}`;
const memoire = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('amorcerDossiers', () => {
  it('crée les cours par défaut, dans l’ordre', async () => {
    const a = creerIndexedDBAdapter(base());
    await amorcerDossiers(a, memoire());
    expect((await a.listerDossiers()).map(d => d.nom)).toEqual(DOSSIERS_PAR_DEFAUT);
  });
  it('deux amorçages simultanés ne créent pas de doublons', async () => {
    const a = creerIndexedDBAdapter(base());
    await Promise.all([amorcerDossiers(a, memoire()), amorcerDossiers(a, memoire())]);
    expect((await a.listerDossiers()).map(d => d.nom)).toEqual(DOSSIERS_PAR_DEFAUT);
  });
  it('une seule fois : un cours supprimé ne revient pas', async () => {
    const a = creerIndexedDBAdapter(base());
    const mem = memoire();
    await amorcerDossiers(a, mem);
    const [premier] = await a.listerDossiers();
    await a.supprimerDossier(premier.id);
    await amorcerDossiers(a, mem);
    expect((await a.listerDossiers()).map(d => d.nom)).not.toContain(premier.nom);
  });
  it('ne touche pas aux dossiers déjà présents', async () => {
    const a = creerIndexedDBAdapter(base());
    await a.enregistrerDossier({ id: 'x', nom: 'Latin', cree: 1 });
    await amorcerDossiers(a, memoire());
    expect((await a.listerDossiers()).map(d => d.nom)).toEqual(['Latin']);
  });
});

describe('verifierNomDossier', () => {
  const ex = [{ id: '1', nom: 'Français', cree: 1 }];
  it('nettoie les espaces', () => {
    expect(verifierNomDossier('  Travaux   pratiques ', ex)).toEqual({ nom: 'Travaux pratiques' });
  });
  it('refuse vide, trop long et doublon (casse comprise)', () => {
    expect(verifierNomDossier('   ', ex)).toHaveProperty('erreur');
    expect(verifierNomDossier('x'.repeat(41), ex)).toHaveProperty('erreur');
    expect(verifierNomDossier('français', ex)).toHaveProperty('erreur');
  });
  it('renommer en gardant son propre nom est permis', () => {
    expect(verifierNomDossier('Français', ex, '1')).toEqual({ nom: 'Français' });
  });
});

describe('sous-dossiers', () => {
  const fr = { id: 'fr', nom: 'Français', cree: 1 };
  const gram = { id: 'gr', nom: 'Grammaire', cree: 2, parentId: 'fr' };
  const orth = { id: 'or', nom: 'Orthographe', cree: 3, parentId: 'fr' };
  const maths = { id: 'ma', nom: 'Mathématiques', cree: 4 };
  const tous = [fr, gram, orth, maths];

  it('racines, sous-dossiers, chemin et liste aplatie', () => {
    expect(racines(tous).map(d => d.id)).toEqual(['fr', 'ma']);
    expect(sousDossiersDe(tous, 'fr').map(d => d.id)).toEqual(['gr', 'or']);
    expect(idsAvecSousDossiers(tous, 'fr')).toEqual(['fr', 'gr', 'or']);
    expect(cheminDossier(tous, 'gr').map(d => d.nom)).toEqual(['Français', 'Grammaire']);
    expect(listeAplatie(tous).map(x => `${x.niveau}${x.dossier.id}`)).toEqual(['0fr', '1gr', '1or', '0ma']);
  });
  it('un parent disparu ou un 3e niveau remonte au premier niveau (jamais perdu)', () => {
    const orphelin = { id: 'o', nom: 'Orphelin', cree: 5, parentId: 'absent' };
    const petit = { id: 'p', nom: 'Petit', cree: 6, parentId: 'gr' };
    expect(racines([...tous, orphelin, petit]).map(d => d.id)).toEqual(['fr', 'ma', 'o', 'p']);
  });
  it('même nom permis sous deux cours, refusé chez le même parent', () => {
    expect(verifierNomDossier('Grammaire', sousDossiersDe(tous, 'ma'))).toEqual({ nom: 'Grammaire' });
    expect(verifierNomDossier('grammaire', sousDossiersDe(tous, 'fr'))).toHaveProperty('erreur');
  });
  it('supprimer un cours supprime ses sous-dossiers ; les documents passent sans dossier', async () => {
    const a = creerIndexedDBAdapter(base());
    for (const d of tous) await a.enregistrerDossier(d);
    const { nouveauDocVierge } = await import('../model/ops');
    const doc = nouveauDocVierge('Dictée', 'p3p6');
    await a.enregistrer(doc);
    await a.deplacer(doc.id, 'gr');
    await a.supprimerDossier('fr');
    expect((await a.listerDossiers()).map(d => d.id)).toEqual(['ma']);
    expect((await a.lister())[0].dossierId).toBeUndefined();
  });
  it('supprimer un sous-dossier garde le cours', async () => {
    const a = creerIndexedDBAdapter(base());
    for (const d of tous) await a.enregistrerDossier(d);
    await a.supprimerDossier('gr');
    expect((await a.listerDossiers()).map(d => d.id)).toEqual(['fr', 'or', 'ma']);
  });
});

describe('rechercher', () => {
  const dossiers = [
    { id: 'fr', nom: 'Français', cree: 1 },
    { id: 'gr', nom: 'Grammaire', cree: 2, parentId: 'fr' },
  ];
  const docs = [
    { id: '1', titre: 'Dictée 3', dossierId: 'gr' },
    { id: '2', titre: 'École du village', dossierId: 'fr' },
    { id: '3', titre: 'Fractions' },
  ];
  it('sans accent ni casse, dans le titre', () => {
    expect(rechercher('ecole', docs, dossiers).documents.map(r => r.meta.id)).toEqual(['2']);
  });
  it('trouve les dossiers par leur nom, avec leur chemin', () => {
    expect(rechercher('gramm', docs, dossiers).dossiers.map(r => r.chemin)).toEqual(['Français › Grammaire']);
  });
  it('mot du titre + mot du dossier', () => {
    expect(rechercher('grammaire dictée', docs, dossiers).documents).toEqual([{ meta: docs[0], chemin: 'Français › Grammaire' }]);
  });
  it('texte vide : rien', () => {
    expect(rechercher('  ', docs, dossiers)).toEqual({ dossiers: [], documents: [] });
  });
});
