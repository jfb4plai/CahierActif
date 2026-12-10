import { ptVersMm } from '../lib/units';
import { stylesParCaractere, type StyleCar } from './styleTexte';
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
/** `gras` absent = le gras du bloc ; donné = gras ou non pour ce morceau (texte avec des mots en gras). */
export type Mesure = (s: string, gras?: boolean) => number;

/** Largeur moyenne d'un caractère d'Arial (en fraction de la taille) : sert à estimer une hauteur sans mesurer. */
const LARGEUR_MOYENNE_EM = 0.52;
const LARGEUR_MOYENNE_GRAS_EM = 0.56;
export const mesureApprochee = (taillePt: number, gras = false): Mesure => (s, g = gras) => s.length * (g ? LARGEUR_MOYENNE_GRAS_EM : LARGEUR_MOYENNE_EM) * ptVersMm(taillePt);

/** Un morceau à écrire : `x` est le décalage depuis le bord gauche de la zone, `y` le haut de la ligne (mm). */
/** `couleur` et `gras` : donnés seulement pour un texte avec mise en forme par mots (sinon ceux du bloc). */
export type Segment = { texte: string; x: number; couleur?: string; gras?: boolean };
/** Trait de soulignement d'une ligne : de x1 à x2 (depuis le bord gauche de la zone), à y (depuis le haut de la zone). */
export type Soulignement = { x1: number; x2: number; y: number; couleur?: string };
/** `souligne` : un seul trait pour tout le bloc souligné ; `soulignes` : traits des mots soulignés (texte avec mise en forme par mots). */
export type LigneTexte = { y: number; segments: Segment[]; souligne?: Soulignement; soulignes?: Soulignement[] };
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
  if (t.styles && t.styles.length > 0) return mettreEnPageStylee(t, mesure);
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

type Car = { c: string; s: StyleCar };
type Morceau = { texte: string; s: StyleCar; l: number };
type Mot = { morceaux: Morceau[]; l: number };

/** Regroupe les caractères de même mise en forme et mesure chaque morceau (le gras change la largeur). */
function fabriquerMot(chars: Car[], mesure: Mesure): Mot {
  const morceaux: Morceau[] = [];
  for (const { c, s } of chars) {
    const dernier = morceaux[morceaux.length - 1];
    if (dernier && dernier.s === s) dernier.texte += c;
    else morceaux.push({ texte: c, s, l: 0 });
  }
  let l = 0;
  for (const m of morceaux) { m.l = mesure(m.texte, m.s.gras); l += m.l; }
  return { morceaux, l };
}

/**
 * Même mise en page que mettreEnPage, pour un texte dont certains mots ont leur couleur, leur gras ou leur soulignement :
 * un segment par morceau de même mise en forme. Les espaces entre deux mots sont soulignés si les deux mots voisins le sont.
 */
function mettreEnPageStylee(t: Texte, mesure: Mesure): MiseEnPage {
  const taille = ptVersMm(t.taillePt);
  const interligne = interligneDe(t);
  const hauteurLigne = taille * interligne;
  const align = alignementDe(t);
  const W = Math.max(1, t.largeur);
  const espace = mesure(' ', !!t.gras);
  const styles = stylesParCaractere(t);
  const lignes: LigneTexte[] = [];
  let debut = 0;

  for (const para of t.texte.split('\n')) {
    const caracteres: Car[] = Array.from(para, (c, i) => ({ c, s: styles[debut + i] }));
    debut += para.length + 1;
    const retrait = t.retrait ? Math.min(RETRAIT_MM, W / 2) : 0;
    const mots: Car[][] = [];
    let mot: Car[] = [];
    for (const car of caracteres) {
      if (car.c === ' ') { if (mot.length) { mots.push(mot); mot = []; } } else mot.push(car);
    }
    if (mot.length) mots.push(mot);

    const groupes: Mot[][] = [];
    let courant: Mot[] = [];
    let largeur = 0;
    const dispo = () => (groupes.length === 0 ? W - retrait : W);
    for (const chars of mots) {
      const m = fabriquerMot(chars, mesure);
      if (m.l > dispo()) {
        if (courant.length) { groupes.push(courant); courant = []; largeur = 0; }
        // Mot plus long que la zone : coupé caractère par caractère.
        let morceau: Car[] = [];
        for (const car of chars) {
          if (morceau.length && fabriquerMot([...morceau, car], mesure).l > dispo()) { groupes.push([fabriquerMot(morceau, mesure)]); morceau = [car]; }
          else morceau.push(car);
        }
        const reste = fabriquerMot(morceau, mesure);
        courant = [reste];
        largeur = reste.l;
        continue;
      }
      if (courant.length === 0) { courant = [m]; largeur = m.l; continue; }
      if (largeur + espace + m.l <= dispo()) { courant.push(m); largeur += espace + m.l; }
      else { groupes.push(courant); courant = [m]; largeur = m.l; }
    }
    if (courant.length || groupes.length === 0) groupes.push(courant);

    groupes.forEach((groupe, i) => {
      const premiere = i === 0;
      const derniere = i === groupes.length - 1;
      const debutLigne = premiere ? retrait : 0;
      const place = W - debutLigne;
      const y = lignes.length * hauteurLigne;
      const somme = groupe.reduce((s, m) => s + m.l, 0);
      const total = somme + espace * Math.max(0, groupe.length - 1);
      let x = debutLigne;
      let ecart = espace;
      if (align === 'centre') x += Math.max(0, (place - total) / 2);
      else if (align === 'droite') x += Math.max(0, place - total);
      else if (align === 'justifie' && !derniere && groupe.length > 1) ecart = (place - somme) / (groupe.length - 1);
      const segments: Segment[] = [];
      const traits: Soulignement[] = [];
      const yTrait = y + hauteurLigne / 2 + 0.42 * taille;
      const ajouterTrait = (x1: number, x2: number, couleur: string) => {
        const dernier = traits[traits.length - 1];
        if (dernier && dernier.couleur === couleur && Math.abs(dernier.x2 - x1) < 1e-6) dernier.x2 = x2;
        else traits.push({ x1, x2, y: yTrait, couleur });
      };
      groupe.forEach((m, k) => {
        for (const morceau of m.morceaux) {
          segments.push({ texte: morceau.texte, x, couleur: morceau.s.couleur, gras: morceau.s.gras });
          if (morceau.s.souligne) ajouterTrait(x, x + morceau.l, morceau.s.couleur);
          x += morceau.l;
        }
        const suivant = groupe[k + 1];
        if (suivant) {
          const a = m.morceaux[m.morceaux.length - 1].s;
          const b = suivant.morceaux[0].s;
          if (a.souligne && b.souligne && a.couleur === b.couleur) ajouterTrait(x, x + ecart, a.couleur);
          x += ecart;
        }
      });
      lignes.push({ y, segments, ...(traits.length ? { soulignes: traits } : {}) });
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
