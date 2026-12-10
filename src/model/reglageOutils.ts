import { GROUPES, OUTILS, type GroupeId, type Outil, type OutilId } from './outils';
import type { Niveau } from './types';

/** La calculatrice n'est pas un outil de page (elle ne pose rien) : un bouton qui l'ouvre ou la ferme, réglable comme un outil. */
export const CALCULATRICE = 'calculatrice' as const;
export type ElementId = OutilId | typeof CALCULATRICE;
/** Choix explicites de l'adulte : vrai = affiché, faux = caché, absent = valeur par défaut du niveau. */
export type ChoixOutils = Partial<Record<ElementId, boolean>>;

export type ElementReglable = { id: ElementId; libelle: string; aide: string; groupe: GroupeId };

/** Outils cachés par défaut, même au niveau prévu : à cocher quand la matière du moment les demande. */
const OPTIONNELS: OutilId[] = ['transformer', 'figures-angles', 'trigo'];

/** « Gomme fine » est un choix de la gomme, pas un bouton : elle suit la Gomme. */
const SANS_BOUTON: OutilId[] = ['gomme-partielle'];

export const ELEMENTS_REGLABLES: ElementReglable[] = [
  ...OUTILS.filter(o => !SANS_BOUTON.includes(o.id)).map(o => ({ id: o.id, libelle: o.libelle, aide: o.aide, groupe: o.groupe })),
  { id: CALCULATRICE, libelle: 'Calculatrice', aide: 'Quatre opérations, pourcentages et virgule, dans une fenêtre qui se pose sur la page.', groupe: 'maths' },
];

/** Valeur par défaut d'un outil pour un niveau : prévu pour ce niveau, et pas un bloc optionnel. */
export function defautActif(id: ElementId, niveau: Niveau): boolean {
  if (id === CALCULATRICE) return true;
  const o = OUTILS.find(x => x.id === id);
  return !!o && o.niveaux.includes(niveau) && !OPTIONNELS.includes(id);
}

export function estActif(id: ElementId, niveau: Niveau, choix?: ChoixOutils): boolean {
  return choix?.[id] ?? defautActif(id, niveau);
}

/** Outils affichés (hors calculatrice) : valeurs par défaut du niveau, corrigées par les choix de l'adulte. */
export function outilsActifs(niveau: Niveau, choix?: ChoixOutils): Outil[] {
  const actifs = OUTILS.filter(o => !SANS_BOUTON.includes(o.id) && estActif(o.id, niveau, choix));
  const gomme = actifs.some(o => o.id === 'gomme-objet');
  const fine = OUTILS.find(o => o.id === 'gomme-partielle');
  // La gomme fine existe dès P3, avec la gomme.
  return gomme && fine && fine.niveaux.includes(niveau) ? [...actifs, fine] : actifs;
}

export function groupesDe(outils: Outil[]): { id: GroupeId; titre: string; outils: Outil[] }[] {
  return GROUPES.map(g => ({ ...g, outils: outils.filter(o => o.groupe === g.id) })).filter(g => g.outils.length > 0);
}

/** Ne garde que les choix qui diffèrent du défaut du niveau ; undefined s'il n'en reste aucun. */
export function elaguer(choix: ChoixOutils, niveau: Niveau): ChoixOutils | undefined {
  const out: ChoixOutils = {};
  for (const e of ELEMENTS_REGLABLES) {
    const v = choix[e.id];
    if (v !== undefined && v !== defautActif(e.id, niveau)) out[e.id] = v;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}
