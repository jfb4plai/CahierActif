import { rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { hexVersRgb01 } from '../lib/couleurs';
import { mmVersPt } from '../lib/units';

export const K = mmVersPt(1); // pt par mm

// Le modèle part du coin haut-gauche de la zone visible (CropBox), pas de la MediaBox.
export type Origine = { x0: number; haut: number };
export const X = (r: Origine, mm: number) => r.x0 + mm * K;
export const Y = (r: Origine, mm: number) => r.haut - mm * K;

export function origine(p: PDFPage): Origine {
  const cb = p.getCropBox();
  return { x0: cb.x, haut: cb.y + cb.height };
}

export const couleur = (hex: string) => {
  const c = hexVersRgb01(hex);
  return rgb(c.r, c.g, c.b);
};

/** Helvetica ne couvre que WinAnsi : tout caractère non encodable devient « ? ». */
export function encodable(font: PDFFont, texte: string): string {
  return Array.from(texte)
    .map(ch => {
      if (ch === '\n') return ch;
      try {
        font.encodeText(ch);
        return ch;
      } catch {
        return '?';
      }
    })
    .join('');
}

/**
 * Découpe un texte en morceaux écrits par la police du texte ou par la police de repli (symboles mathématiques).
 * Sans police de repli, un seul morceau : `encodable` mettra des « ? ».
 */
export function segmenterRepli(font: PDFFont, texte: string): { texte: string; repli: boolean }[] {
  const out: { texte: string; repli: boolean }[] = [];
  for (const ch of texte) {
    const repli = ch !== '\n' && encodable(font, ch) !== ch;
    const dernier = out[out.length - 1];
    if (dernier && dernier.repli === repli) dernier.texte += ch;
    else out.push({ texte: ch, repli });
  }
  return out;
}
