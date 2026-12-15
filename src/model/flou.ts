import type { Boite } from './boites';
import { boiteDe } from './selection';
import type { Objet, Point, Source, TaillePage } from './types';

/** Côté minimal d'une zone de flou : en dessous, c'est un toucher, pas un rectangle voulu. */
export const ZONE_MIN_MM = 3;

/** Rectangle normalisé (quel que soit le sens du glissé), borné à la page ; null si un côté est trop petit. */
export function zoneDepuisPoints(a: Point, b: Point, page: TaillePage): Boite | null {
  const x0 = Math.max(0, Math.min(a.x, b.x));
  const y0 = Math.max(0, Math.min(a.y, b.y));
  const x1 = Math.min(page.largeurMm, Math.max(a.x, b.x));
  const y1 = Math.min(page.hauteurMm, Math.max(a.y, b.y));
  if (x1 - x0 < ZONE_MIN_MM || y1 - y0 < ZONE_MIN_MM) return null;
  return { x: x0, y: y0, largeur: x1 - x0, hauteur: y1 - y0 };
}

/** Objets dont la boîte chevauche la zone (contact par le bord compris). */
export function objetsTouchesParZone(objets: Objet[], zone: Boite): Objet[] {
  return objets.filter(o => {
    const b = boiteDe(o);
    return b.x <= zone.x + zone.largeur && b.x + b.largeur >= zone.x && b.y <= zone.y + zone.hauteur && b.y + b.hauteur >= zone.y;
  });
}

/** Flouter agit sur la source (PDF, photos) : sur une page blanche il n'y a rien dessous à cacher. Renvoie le message à montrer, ou null si le flou est possible. */
export function messageFlouImpossible(source: Source): string | null {
  return source.type === 'vierge' ? 'Rien à flouter sur une page blanche : utiliser la Gomme pour effacer ce qui a été écrit.' : null;
}
