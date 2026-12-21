import { reglagesDepuis, stockageLocal, type Reglages } from './reglages';

/**
 * Profil de réglages : un jeu d'options enregistré sous un nom (matière, chapitre…), à réappliquer en un geste.
 * Le côté de la colonne d'outils (main qui écrit) et le mode d'entrée (stylet ou souris) restent propres à l'appareil
 * et ne font pas partie d'un profil : un profil préparé sur un ordinateur doit rester juste sur la tablette de l'élève.
 */
export type ReglagesProfil = Omit<Reglages, 'colonne' | 'modeEntree'>;

/** Les quatre champs du nom. Matière et chapitre sont obligatoires : ils rendent le profil retrouvable. */
export type NomProfil = { prenom?: string; matiere: string; chapitre: string; evaluation?: string };

export type Profil = { id: string; nom: NomProfil; reglages: ReglagesProfil; cree: number };

/** Copie d'un profil gardée dans le document : il reste juste sur un autre appareil, ou si le profil est supprimé. */
export type ProfilLie = { id: string; libelle: string; reglages: ReglagesProfil };

const CLE = 'cahieractif.profils';
export const FORMAT_PROFILS = 'cahieractif-profils';

const propre = (t: string | undefined): string => (t ?? '').replace(/\s+/g, ' ').trim();

/** Nom nettoyé : espaces en trop retirés, champs facultatifs vides supprimés. */
export function nettoyerNom(n: NomProfil): NomProfil {
  const prenom = propre(n.prenom);
  const evaluation = propre(n.evaluation);
  return { ...(prenom ? { prenom } : {}), matiere: propre(n.matiere), chapitre: propre(n.chapitre), ...(evaluation ? { evaluation } : {}) };
}

export const nomValide = (n: NomProfil): boolean => propre(n.matiere) !== '' && propre(n.chapitre) !== '';

/** « Léa · Math · Fractions · Interro » : prénom, matière, chapitre, évaluation (ceux qui sont remplis). */
export function libelleProfil(n: NomProfil): string {
  const c = nettoyerNom(n);
  return [c.prenom, c.matiere, c.chapitre, c.evaluation].filter(Boolean).join(' · ');
}

/** Ordre de la liste : matière, chapitre, évaluation, prénom (sans tenir compte des accents ni de la casse). */
export function trierProfils(l: Profil[]): Profil[] {
  const cle = (p: Profil) => [p.nom.matiere, p.nom.chapitre, p.nom.evaluation ?? '', p.nom.prenom ?? ''].join('\u0000').toLowerCase();
  return [...l].sort((a, b) => cle(a).localeCompare(cle(b), 'fr', { sensitivity: 'base' }));
}

export function versProfil(r: Reglages): ReglagesProfil {
  const { colonne: _c, modeEntree: _m, ...reste } = r;
  return reste;
}

/** Réglages de l'appareil, remplacés par ceux du profil ; colonne et mode d'entrée restent ceux de l'appareil. */
export function appliquerProfil(base: Reglages, p: ReglagesProfil): Reglages {
  return { colonne: base.colonne, modeEntree: base.modeEntree, niveau: p.niveau, lissage: p.lissage, aimantation: p.aimantation,
    ...(p.suggestions === false ? { suggestions: false } : {}), ...(p.outils ? { outils: p.outils } : {}), ...(p.prediction ? { prediction: p.prediction } : {}), ...(p.entete ? { entete: true } : {}),
    ...(p.entete && p.enteteCode ? { enteteCode: p.enteteCode } : {}), ...(p.entete && p.enteteClasse ? { enteteClasse: p.enteteClasse } : {}) };
}

export const lierProfil = (p: Profil): ProfilLie => ({ id: p.id, libelle: libelleProfil(p.nom), reglages: p.reglages });

function lireReglagesProfil(brut: unknown): ReglagesProfil | null {
  if (!brut || typeof brut !== 'object') return null;
  // Même lecture prudente que les réglages de l'appareil : on leur prête un mode et une colonne, puis on les retire.
  const r = reglagesDepuis({ ...(brut as object), modeEntree: 'souris', colonne: 'gauche' });
  return r ? versProfil(r) : null;
}

function lireProfil(brut: unknown): Profil | null {
  if (!brut || typeof brut !== 'object') return null;
  const b = brut as Record<string, unknown>;
  const n = b.nom as Record<string, unknown> | undefined;
  if (!n || typeof n.matiere !== 'string' || typeof n.chapitre !== 'string') return null;
  const nom = nettoyerNom({ matiere: n.matiere, chapitre: n.chapitre, prenom: typeof n.prenom === 'string' ? n.prenom : undefined, evaluation: typeof n.evaluation === 'string' ? n.evaluation : undefined });
  const reglages = lireReglagesProfil(b.reglages);
  if (!nomValide(nom) || !reglages || typeof b.id !== 'string' || !b.id) return null;
  return { id: b.id, nom, reglages, cree: typeof b.cree === 'number' ? b.cree : 0 };
}

export function lireProfils(s: Storage | null = stockageLocal()): Profil[] {
  try {
    const brut = s?.getItem(CLE);
    const l = brut ? JSON.parse(brut) : [];
    return Array.isArray(l) ? l.flatMap(x => lireProfil(x) ?? []) : [];
  } catch {
    return [];
  }
}

export function ecrireProfils(l: Profil[], s: Storage | null = stockageLocal()): void {
  try {
    s?.setItem(CLE, JSON.stringify(l));
  } catch {
    // stockage plein ou bloqué : les profils valent pour la session seulement
  }
}

/** Ajoute le profil ; un profil de même nom est remplacé (il garde son identité, donc ses documents liés). */
export function enregistrerProfil(l: Profil[], nom: NomProfil, reglages: ReglagesProfil, id: () => string = () => crypto.randomUUID(), maintenant = Date.now()): { liste: Profil[]; profil: Profil; remplace: boolean } {
  const n = nettoyerNom(nom);
  const libelle = libelleProfil(n);
  const existant = l.find(p => libelleProfil(p.nom).toLowerCase() === libelle.toLowerCase());
  const profil: Profil = { id: existant?.id ?? id(), nom: n, reglages, cree: existant?.cree ?? maintenant };
  return { liste: existant ? l.map(p => (p.id === existant.id ? profil : p)) : [...l, profil], profil, remplace: !!existant };
}

/** Vrai si enregistrer ces réglages sous ce nom ferait disparaître la liste de mots d'un profil existant. */
export function effaceraitListe(l: Profil[], nom: NomProfil, reglages: ReglagesProfil): boolean {
  const libelle = libelleProfil(nom).toLowerCase();
  const existant = l.find(p => libelleProfil(p.nom).toLowerCase() === libelle);
  return !!existant?.reglages.prediction?.mots?.length && !reglages.prediction?.mots?.length;
}

/** Vrai si la liste de mots ou sa case diffèrent de ce qu'un profil a gardé : quitter les Réglages les perdrait. */
export function listeNonEnregistree(actuelle: { mots: string[]; coupeListe: boolean }, gardee: { mots: string[]; coupeListe: boolean }): boolean {
  return actuelle.mots.join(' ') !== gardee.mots.join(' ') || (actuelle.mots.length > 0 && actuelle.coupeListe !== gardee.coupeListe);
}

/**
 * Change le profil lié dans tout l'historique : sinon « Annuler » rendrait l'ancien profil, sans code d'adulte,
 * et avec lui l'aide qu'on venait de retirer.
 */
export function propagerProfil<T extends { profil?: ProfilLie }>(h: { passe: T[]; present: T; futur: T[] }, present: T): { passe: T[]; present: T; futur: T[] } {
  const aligner = (d: T): T => {
    const { profil: _ancien, ...sans } = d;
    return (present.profil ? { ...sans, profil: present.profil } : sans) as T;
  };
  return { passe: h.passe.map(aligner), present, futur: h.futur.map(aligner) };
}

export const supprimerProfil = (l: Profil[], id: string): Profil[] => l.filter(p => p.id !== id);

/** Contenu d'un fichier de profils (un ou plusieurs). */
export function versFichierProfils(l: Profil[]): Blob {
  return new Blob([JSON.stringify({ format: FORMAT_PROFILS, version: 1, profils: l })], { type: 'application/json' });
}

/** Profils d'un fichier, avec de nouveaux identifiants : importer ne remplace pas un profil de l'appareil sans le dire. */
export function depuisFichierProfils(texte: string): Profil[] {
  let o: unknown;
  try { o = JSON.parse(texte); } catch { throw new Error('Ce fichier n’est pas un fichier de profils CahierActif.'); }
  const f = o as { format?: unknown; profils?: unknown };
  if (!f || f.format !== FORMAT_PROFILS || !Array.isArray(f.profils)) throw new Error('Ce fichier n’est pas un fichier de profils CahierActif.');
  const l = f.profils.flatMap(x => lireProfil(x) ?? []);
  if (l.length === 0) throw new Error('Ce fichier ne contient aucun profil lisible.');
  return l;
}

/** Fusionne des profils importés : même nom = remplacé, sinon ajouté. */
export function fusionnerProfils(l: Profil[], importes: Profil[]): { liste: Profil[]; ajoutes: number; remplaces: number } {
  let liste = l, ajoutes = 0, remplaces = 0;
  for (const p of importes) {
    const r = enregistrerProfil(liste, p.nom, p.reglages, () => p.id, p.cree);
    liste = r.liste;
    if (r.remplace) remplaces++; else ajoutes++;
  }
  return { liste, ajoutes, remplaces };
}
