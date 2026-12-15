import { describe, it, expect } from 'vitest';
import { inflateSync } from 'node:zlib';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { flouterDoc, remplacerPageParImage } from './flouSource';
import { ajouterObjet, nouveauDocVierge } from '../model/ops';

const K = 72 / 25.4;
// PNG 1×1 valide.
const PNG_1X1 = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
const png = { mime: 'image/png' as const, data: PNG_1X1.buffer.slice(PNG_1X1.byteOffset, PNG_1X1.byteOffset + PNG_1X1.byteLength) as ArrayBuffer };
const enHex = (s: string) => Array.from(s).map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('').toUpperCase();
const vers = (o: Uint8Array) => o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength) as ArrayBuffer;

async function pdf3(): Promise<ArrayBuffer> {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  for (const [i, w] of [100, 120, 140].entries()) {
    const p = d.addPage([w * K, 200 * K]);
    p.drawText(i === 1 ? 'SECRET' : 'public', { x: 20, y: 300, size: 18, font: f });
  }
  return vers(await d.save());
}
/** Texte de tous les flux du PDF, décompressés (pdf-lib compresse les contenus de page). */
function fluxDecompresses(octets: Uint8Array): string {
  const brut = Buffer.from(octets).toString('latin1'); // vrai latin1 : un octet = un caractère
  let sortie = brut;
  for (const m of brut.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    try { sortie += inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1'); } catch { /* flux non compressé */ }
  }
  return sortie;
}
const contient = (octets: Uint8Array, mot: string) => {
  const t = fluxDecompresses(octets);
  return t.includes(mot) || t.toUpperCase().includes(`<${enHex(mot)}>`);
};

describe('remplacerPageParImage', () => {
  it('remplace seulement la page visée et détruit son texte', async () => {
    const src = await pdf3();
    expect(contient(new Uint8Array(src), 'SECRET')).toBe(true); // le test détecte bien le texte avant
    const sortie = await remplacerPageParImage(src, 1, png, 120, 200);
    const out = await PDFDocument.load(sortie);
    expect(out.getPageCount()).toBe(3);
    expect(out.getPages().map(p => Math.round(p.getWidth() / K))).toEqual([100, 120, 140]);
    expect(contient(new Uint8Array(sortie), 'SECRET')).toBe(false);
    expect(contient(new Uint8Array(sortie), 'public')).toBe(true); // les autres pages gardent leur texte
  });
});

describe('flouterDoc', () => {
  it('refuse un document sans source (page blanche)', async () => {
    const doc = ajouterObjet(nouveauDocVierge('V', 'p3p6'), 0, { id: 't', type: 'trait', points: [{ x: 1, y: 1 }, { x: 5, y: 5 }], couleur: '#000000', epaisseur: 0.8 });
    await expect(flouterDoc(doc, 0, { x: 0, y: 0, largeur: 20, hauteur: 20 })).rejects.toThrow();
  });
});
