/** Zone en pixels : coin haut-gauche (x, y), largeur l, hauteur h. */
export type ZonePx = { x: number; y: number; l: number; h: number };

const BLOC_MM = 4;
const BLOC_MIN_PX = 8;

/** Côté d'un bloc de pixélisation : 4 mm, jamais moins de 8 px (sinon le texte resterait lisible). */
export function blocPx(pxParMm: number): number {
  return Math.max(BLOC_MIN_PX, Math.round(BLOC_MM * pxParMm));
}

/**
 * Pixélise `zone` sur place : chaque bloc de `bloc` px prend la moyenne de ses pixels.
 * Les blocs partent du coin de la zone ; ceux du bord peuvent être plus petits. La zone est bornée à l'image.
 */
export function pixeliser(rgba: Uint8ClampedArray, largeur: number, hauteur: number, zone: ZonePx, bloc: number): void {
  const x0 = Math.max(0, Math.floor(zone.x));
  const y0 = Math.max(0, Math.floor(zone.y));
  const x1 = Math.min(largeur, Math.ceil(zone.x + zone.l));
  const y1 = Math.min(hauteur, Math.ceil(zone.y + zone.h));
  if (x1 <= x0 || y1 <= y0 || bloc < 1) return;
  const pas = Math.floor(bloc);
  for (let by = y0; by < y1; by += pas) {
    for (let bx = x0; bx < x1; bx += pas) {
      const fx = Math.min(bx + pas, x1);
      const fy = Math.min(by + pas, y1);
      const somme = [0, 0, 0, 0];
      for (let y = by; y < fy; y++) {
        for (let x = bx; x < fx; x++) {
          const i = (y * largeur + x) * 4;
          for (let c = 0; c < 4; c++) somme[c] += rgba[i + c];
        }
      }
      const n = (fx - bx) * (fy - by);
      const moy = somme.map(s => Math.round(s / n));
      for (let y = by; y < fy; y++) {
        for (let x = bx; x < fx; x++) {
          const i = (y * largeur + x) * 4;
          for (let c = 0; c < 4; c++) rgba[i + c] = moy[c];
        }
      }
    }
  }
}

/**
 * Bloc adapté à la zone : au moins 4 mm, et au plus 3 blocs sur le petit côté. Avec 4 mm seulement, un nom en gros caractères
 * garde 5 lignes de blocs et reste devinable ; à 3 lignes il ne l'est plus.
 */
export function blocPourZone(zone: { largeur: number; hauteur: number }, pxParMm: number): number {
  const petitCote = Math.min(zone.largeur, zone.hauteur);
  return Math.max(blocPx(pxParMm), Math.round((petitCote / 3) * pxParMm));
}
