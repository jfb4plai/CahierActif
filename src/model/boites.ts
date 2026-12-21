import { boiteForme } from './formes';
import { HAUTEUR_MM } from '../maths/graduee';
import { geometrieFraction } from '../maths/fraction';
import { geometrieOperation } from '../maths/operation';
import { geometrieRepere } from '../maths/repere';
import { geometrieTableau } from '../maths/tableau';
import { mesureApprochee, mettreEnPage } from './texte';
import type { Objet, Texte, Trait } from './types';

export type Boite = { x: number; y: number; largeur: number; hauteur: number };
export type ObjetBoite = Exclude<Objet, Trait>;

/** Hauteur estimée (sans mesurer la police) : retours à la ligne selon la largeur de la zone, interligne choisi. */
export function hauteurTexte(t: Texte): number {
  return mettreEnPage(t, mesureApprochee(t.taillePt, t.gras)).hauteur;
}

export function boiteObjet(o: ObjetBoite): Boite {
  switch (o.type) {
    case 'texte':
      return { x: o.x, y: o.y, largeur: o.largeur, hauteur: hauteurTexte(o) };
    case 'operation': {
      const g = geometrieOperation(o);
      return { x: o.x, y: o.y, largeur: g.largeur, hauteur: g.hauteur };
    }
    case 'fraction': {
      const g = geometrieFraction(o);
      return { x: o.x, y: o.y, largeur: g.largeur, hauteur: g.hauteur };
    }
    case 'expression':
      return { x: o.x, y: o.y, largeur: Math.max(5, o.largeurMm), hauteur: Math.max(5, o.hauteurMm) };
    case 'repere': {
      const g = geometrieRepere(o);
      return { x: o.x, y: o.y, largeur: g.largeur, hauteur: g.hauteur };
    }
    case 'tableau': {
      const g = geometrieTableau(o);
      return { x: o.x, y: o.y, largeur: g.largeur, hauteur: g.hauteur };
    }
    case 'graduee':
      return { x: o.x, y: o.y, largeur: o.longueurMm, hauteur: HAUTEUR_MM };
    case 'point':
      return { x: o.x - 1.5, y: o.y - 5, largeur: 6, hauteur: 6.5 };
    case 'forme':
      return boiteForme(o);
    case 'angle': {
      const x = Math.min(o.s.x, o.a.x, o.b.x);
      const y = Math.min(o.s.y, o.a.y, o.b.y);
      return { x, y, largeur: Math.max(o.s.x, o.a.x, o.b.x) - x, hauteur: Math.max(o.s.y, o.a.y, o.b.y) - y };
    }
    case 'droite': {
      const x = Math.min(o.a.x, o.b.x);
      const y = Math.min(o.a.y, o.b.y);
      return { x, y, largeur: Math.abs(o.b.x - o.a.x), hauteur: Math.abs(o.b.y - o.a.y) };
    }
  }
}
