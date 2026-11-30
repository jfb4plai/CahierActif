import { ptVersMm } from '../lib/units';
import type { AlignementTexte, Texte } from './types';

/** Tailles de texte proposées (points) ; 12 par défaut. La police est toujours Arial. */
export const TAILLES_TEXTE_PT = [10, 12, 14, 16, 20];
export const TAILLE_TEXTE_DEFAUT_PT = 12;

/** Mise en forme proposée : alignement, interligne (1, 1,5 ou 2) et retrait de la première ligne de chaque paragraphe. */
export const ALIGNEMENTS: { id: AlignementTexte; libelle: string; aide: string }[] = [
  { id: 'gauche', libelle: 'Gauche', aide: 'Texte aligné à gauche' },
  { id: 'centre', libelle: 'Centré', aide: 'Texte centré dans la zone' },
  { id: 'droite', libelle: 'Droite', aide: 'Texte aligné à droite' },
  { id: 'justifie', libelle: 'Justifié', aide: 'Texte étiré sur toute la largeur de la zone' },
];
export const INTERLIGNES = [
  { valeur: 1, libelle: 'Serré', aide: 'Interligne simple (1)' },
  { valeur: 1.5, libelle: 'Normal', aide: 'Interligne 1,5' },
  { valeur: 2, libelle: 'Large', aide: 'Interligne double (2)' },
];
export const ALIGNEMENT_DEFAUT: AlignementTexte = 'gauche';
export const INTERLIGNE_DEFAUT = 1.5;
/** Retrait de la première ligne d'un paragraphe (mm), quand il est activé : environ 1 cm. */
export const RETRAIT_MM = 10;
/** Largeur minimale d'une zone de texte (mm) quand on la rétrécit avec les poignées. */
export const LARGEUR_MIN_TEXTE_MM = 15;

export const alignementDe = (t: Pick<Texte, 'alignement'>): AlignementTexte => t.alignement ?? ALIGNEMENT_DEFAUT;
export const interligneDe = (t: Pick<Texte, 'interligne'>): number => t.interligne ?? INTERLIGNE_DEFAUT;

/** Largeur (mm) d'un morceau de texte à la taille du texte. */
export type Mesure = (s: string) => number;

/** Largeur moyenne d'un caractère d'Arial (en fraction de la taille) : sert à estimer une hauteur sans mesurer. */
const LARGEUR_MOYENNE_EM = 0.52;
const LARGEUR_MOYENNE_GRAS_EM = 0.56;
export const mesureApprochee = (taillePt: number, gras = false): Mesure => s => s.length * (gras ? LARGEUR_MOYENNE_GRAS_EM : LARGEUR_MOYENNE_EM) * ptVersMm(taillePt);

/** Un morceau à écrire : `x` est le décalage depuis le bord gauche de la zone, `y` le haut de la ligne (mm). */
export type Segment = { texte: string; x: number };
/** Trait de soulignement d'une ligne : de x1 à x2 (depuis le bord gauche de la zone), à y (depuis le haut de la zone). */
export type Soulignement = { x1: number; x2: number; y: number };
export type LigneTexte = { y: number; segments: Segment[]; souligne?: Soulignement };
/** Épaisseur (mm) du trait de soulignement pour une taille de texte donnée. */
export const epaisseurSouligne = (taillePt: number): number => Math.max(0.15, ptVersMm(taillePt) * 0.06);
export type MiseEnPage = { lignes: LigneTexte[]; hauteur: number; hauteurLigne: number };

/** Coupe un mot trop long pour la zone, caractère par caractère. */
function couperMot(mot: string, place: number, largeurMax: number, mesure: Mesure): string[] {
  const morceaux: string[] = [];
  let courant = '';
  let limite = place;
  for (const c of Array.from(mot)) {
    if (courant && mesure(courant + c) > limite) {
      morceaux.push(courant);
      courant = c;
      limite = largeurMax;
    } else courant += c;
  }
  if (courant) morceaux.push(courant);
  return morceaux;
}

/**
 * Découpe le texte en lignes selon la largeur de la zone, puis place chaque ligne selon l'alignement.
 * Même calcul à l'écran et dans le PDF (seule la fonction de mesure change) : ce qu'on voit est ce qui s'exporte.
 * Un saut de ligne = un nouveau paragraphe ; la dernière ligne d'un paragraphe justifié reste alignée à gauche.
 */
export function mettreEnPage(t: Texte, mesure: Mesure): MiseEnPage {
  const taille = ptVersMm(t.taillePt);
  const interligne = interligneDe(t);
  const hauteurLigne = taille * interligne;
  const align = alignementDe(t);
  const W = Math.max(1, t.largeur);
  const espace = mesure(' ');
  const lignes: LigneTexte[] = [];

  const paragraphes = t.texte.split('\n');
  for (const para of paragraphes) {
    const retrait = t.retrait ? Math.min(RETRAIT_MM, W / 2) : 0;
    const mots = para.split(' ').filter(m => m !== '');
    // Lignes du paragraphe : liste de mots, avec la place disponible de chacune.
    const groupes: string[][] = [];
    let courant: string[] = [];
    let largeur = 0;
    const dispo = () => (groupes.length === 0 ? W - retrait : W);
    for (const mot of mots) {
      const lm = mesure(mot);
      if (lm > dispo()) {
        if (courant.length) { groupes.push(courant); courant = []; largeur = 0; }
        const morceaux = couperMot(mot, dispo(), W, mesure);
        for (let i = 0; i < morceaux.length - 1; i++) groupes.push([morceaux[i]]);
        courant = [morceaux[morceaux.length - 1]];
        largeur = mesure(courant[0]);
        continue;
      }
      if (courant.length === 0) { courant = [mot]; largeur = lm; continue; }
      if (largeur + espace + lm <= dispo()) { courant.push(mot); largeur += espace + lm; }
      else { groupes.push(courant); courant = [mot]; largeur = lm; }
    }
    if (courant.length || groupes.length === 0) groupes.push(courant);

    groupes.forEach((groupe, i) => {
      const premiere = i === 0;
      const derniere = i === groupes.length - 1;
      const debut = premiere ? retrait : 0;
      const place = W - debut;
      const texte = groupe.join(' ');
      const larg = mesure(texte);
      const y = lignes.length * hauteurLigne;
      let segments: Segment[];
      if (!texte) segments = [];
      else if (align === 'centre') segments = [{ texte, x: debut + Math.max(0, (place - larg) / 2) }];
      else if (align === 'droite') segments = [{ texte, x: debut + Math.max(0, place - larg) }];
      else if (align === 'justifie' && !derniere && groupe.length > 1) {
        const total = groupe.reduce((s, m) => s + mesure(m), 0);
        const ecart = (place - total) / (groupe.length - 1);
        let x = debut;
        segments = groupe.map(m => { const s = { texte: m, x }; x += mesure(m) + ecart; return s; });
      } else segments = [{ texte, x: debut }];
      // Souligné : un seul trait par ligne, du premier au dernier mot (pas de trous entre les mots d'un texte justifié).
      let souligne: Soulignement | undefined;
      if (t.souligne && segments.length > 0) {
        const dernier = segments[segments.length - 1];
        souligne = { x1: segments[0].x, x2: dernier.x + mesure(dernier.texte), y: y + hauteurLigne / 2 + 0.42 * taille };
      }
      lignes.push({ y, segments, ...(souligne ? { souligne } : {}) });
    });
  }
  return { lignes, hauteur: Math.max(1, lignes.length) * hauteurLigne, hauteurLigne };
}

/** Largeur d'une zone dont le bord droit est tiré : au moins la largeur minimale, sans sortir de la page. */
export const largeurTexteBornee = (largeur: number, x: number, largeurPage: number): number =>
  Math.max(LARGEUR_MIN_TEXTE_MM, Math.min(largeur, largeurPage - x));

/** Zone dont le bord gauche est tiré en `nouveauX` : le bord droit ne bouge pas, la largeur reste au-dessus du minimum. */
export function bordGaucheTexte(x: number, largeur: number, nouveauX: number): { x: number; largeur: number } {
  const droit = x + largeur;
  const nx = Math.min(Math.max(0, nouveauX), droit - LARGEUR_MIN_TEXTE_MM);
  return { x: nx, largeur: droit - nx };
}
