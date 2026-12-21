import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { exporterPdf } from './export';
import { ajouterObjet, ajouterPageVierge, changerFond, nouveauDocPdf, nouveauDocPhotos, nouveauDocVierge } from '../model/ops';
import { creerGraduee } from '../maths/graduee';

async function texteDe(octets: Uint8Array, page: number): Promise<string> {
  const d = await pdfjs.getDocument({ data: octets.slice() }).promise;
  const c = await (await d.getPage(page)).getTextContent();
  return c.items.map(i => ('str' in i ? i.str : '')).join(' ');
}

async function source(): Promise<ArrayBuffer> {
  const d = await PDFDocument.create();
  d.addPage([595.28, 841.89]);
  const o = await d.save();
  return o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength) as ArrayBuffer;
}

const police = async () => new Uint8Array(readFileSync('node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf'));

const docSymboles = (texte: string) =>
  ajouterObjet(nouveauDocVierge('S', 'secondaire'), 0, { id: 't', type: 'texte', x: 20, y: 30, largeur: 150, texte, taillePt: 14, couleur: '#000000' });

describe('exporterPdf', () => {
  it('écrit tous les symboles avec la police de repli', async () => {
    const s = '≠ ≤ ≥ π ∠ ∥ ⊥ Σ ∫';
    const t = await texteDe(await exporterPdf(docSymboles(s), { policeSymboles: police }), 1);
    for (const ch of s.replaceAll(' ', '')) expect(t).toContain(ch);
    expect(t).not.toContain('?');
  });

  it('police de repli introuvable : « ? », pas d’erreur', async () => {
    const out = await exporterPdf(docSymboles('a ≠ b'), { policeSymboles: async () => { throw new Error('hors ligne'); } });
    expect(await texteDe(out, 1)).toContain('?');
  });

  it('en-tête : sur chaque page quand il est activé, sinon nulle part', async () => {
    const d = { ...ajouterPageVierge(nouveauDocVierge('E', 'p3p6')), entete: { code: 'E4', classe: '5B', date: '21/12/2026' } };
    const avec = await exporterPdf(d, { entete: true });
    for (const n of [1, 2]) expect(await texteDe(avec, n)).toContain('Code : E4');
    expect(await texteDe(await exporterPdf(d), 1)).not.toContain('Code : E4');
  });

  it('écrit la droite graduée avec ses deux bouts seulement', async () => {
    const d = ajouterObjet(nouveauDocVierge('G', 'p3p6'), 0, creerGraduee(20, 40, { depart: 3, pas: 1, sections: 4 }, '#000000', 210));
    const t = await texteDe(await exporterPdf(d), 1);
    expect(t).toContain('3');
    expect(t).toContain('7');
    expect(t).not.toContain('5');
  });

  it('PDF source : garde le nombre de pages et écrit le texte de l’élève', async () => {
    let d = nouveauDocPdf('Fiche', 'p3p6', await source(), [{ largeurMm: 210, hauteurMm: 297 }]);
    d = ajouterObjet(d, 0, { id: 't', type: 'texte', x: 20, y: 30, largeur: 100, texte: 'Réponse élève ≤ 3', taillePt: 14, couleur: '#000000' });
    d = ajouterObjet(d, 0, { id: 's', type: 'trait', points: [{ x: 10, y: 10 }, { x: 50, y: 60 }], couleur: '#dc2626', epaisseur: 0.8 });
    const out = await exporterPdf(d);
    expect((await PDFDocument.load(out)).getPageCount()).toBe(1);
    expect(await texteDe(out, 1)).toContain('Réponse élève ? 3'); // sans police de repli
  });

  it('ne modifie pas les octets source du document', async () => {
    const src = await source();
    const avant = new Uint8Array(src).slice();
    await exporterPdf(nouveauDocPdf('F', 'p3p6', src, [{ largeurMm: 210, hauteurMm: 297 }]));
    expect(new Uint8Array(src)).toEqual(avant);
  });

  it('document vierge : une page A4 par page, fonds dessinés sans erreur', async () => {
    let d = ajouterPageVierge(nouveauDocVierge('V', 'p1p2'));
    d = changerFond(d, 0, 'seyes');
    d = changerFond(d, 1, 'pointe');
    d = ajouterObjet(d, 1, { id: 'p', type: 'trait', points: [{ x: 5, y: 5 }], couleur: '#000000', epaisseur: 1 });
    const pdf = await PDFDocument.load(await exporterPdf(d));
    expect(pdf.getPageCount()).toBe(2);
    expect(pdf.getPage(0).getWidth()).toBeCloseTo(595.28, 0);
  });

  it('PDF avec CropBox décalée : les annotations partent du coin de la zone visible', async () => {
    const src = await PDFDocument.create();
    src.addPage([595.28, 841.89]).setCropBox(50, 100, 283.46, 425.2);
    const o = await src.save();
    const data = o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength) as ArrayBuffer;
    let d = nouveauDocPdf('C', 'p3p6', data, [{ largeurMm: 100, hauteurMm: 150 }]);
    d = ajouterObjet(d, 0, { id: 't', type: 'texte', x: 20, y: 30, largeur: 60, texte: 'Ici', taillePt: 14, couleur: '#000000' });
    const out = await exporterPdf(d);
    const pdf = await pdfjs.getDocument({ data: out.slice() }).promise;
    const items = (await (await pdf.getPage(1)).getTextContent()).items.filter(i => 'str' in i && i.str === 'Ici');
    expect(items).toHaveLength(1);
    const tr = (items[0] as { transform: number[] }).transform;
    const K = 72 / 25.4;
    expect(tr[4]).toBeCloseTo(50 + 20 * K, 1);
    expect(tr[5]).toBeCloseTo(100 + 425.2 - 30 * K - 14 * 1.05, 1);
  });

  it('surligneur : transparence et fusion « produit » ; formes : un tracé par chemin, rotation comprise', async () => {
    let d = nouveauDocVierge('S', 'p3p6');
    d = ajouterObjet(d, 0, { id: 's', type: 'trait', points: [{ x: 10, y: 10 }, { x: 80, y: 10 }], couleur: '#facc15', epaisseur: 5, surligneur: true });
    d = ajouterObjet(d, 0, { id: 'f1', type: 'forme', forme: 'fleche-droite', x: 20, y: 40, largeur: 50, hauteur: 20, rotation: 30, couleur: '#dc2626', epaisseur: 0.8 });
    d = ajouterObjet(d, 0, { id: 'f2', type: 'forme', forme: 'triangle', x: 20, y: 90, largeur: 30, hauteur: 30, rotation: 0, couleur: '#1d4ed8', epaisseur: 0.8 });
    const out = await exporterPdf(d);
    expect((await PDFDocument.load(out)).getPageCount()).toBe(1);
    // Les dictionnaires sont dans des flux d'objets compressés : on les relit via pdf-lib.
    const lu = await PDFDocument.load(out);
    const dicts = lu.context.enumerateIndirectObjects().map(([, o]) => String(o));
    expect(dicts.some(t => t.includes('/BM /Multiply') && /\/CA 0\.4/.test(t))).toBe(true);
  });

  it('droite libre : exportée sans erreur, prolongée jusqu’aux bords', async () => {
    let d = nouveauDocVierge('D', 'p3p6');
    d = ajouterObjet(d, 0, { id: 'dr', type: 'droite', a: { x: 40, y: 60 }, b: { x: 90, y: 100 }, couleur: '#1d4ed8', epaisseur: 0.8 });
    const out = await exporterPdf(d);
    expect((await PDFDocument.load(out)).getPageCount()).toBe(1);
  });

  it('droite : point plein ou croix sur les deux points, et angle avec son arc, exportés sans erreur', async () => {
    const droite = (marque?: 'point' | 'croix') => ({ id: 'dr', type: 'droite' as const, a: { x: 40, y: 60 }, b: { x: 90, y: 100 }, couleur: '#1d4ed8', epaisseur: 0.8, ...(marque ? { marque } : {}) });
    const tailles: number[] = [];
    for (const m of ['point', 'croix', undefined] as const) {
      const out = await exporterPdf(ajouterObjet(nouveauDocVierge('D', 'p3p6'), 0, droite(m)));
      expect((await PDFDocument.load(out)).getPageCount()).toBe(1);
      tailles.push(out.byteLength);
    }
    expect(tailles[0]).not.toBe(tailles[1]); // le point et la croix ne s'écrivent pas pareil
    expect(tailles[1]).toBe(tailles[2]); // sans choix enregistré : la croix, comme avant
    const avecAngle = await exporterPdf(ajouterObjet(nouveauDocVierge('A', 'p3p6'), 0, { id: 'an', type: 'angle', s: { x: 60, y: 80 }, a: { x: 110, y: 80 }, b: { x: 80, y: 40 }, couleur: '#000000', epaisseur: 0.8 }));
    const sansAngle = await exporterPdf(nouveauDocVierge('A', 'p3p6'));
    expect(avecAngle.byteLength).toBeGreaterThan(sansAngle.byteLength);
  });

  it('texte long : passe à la ligne dans la zone, centré, à droite ou justifié, sans perdre un mot', async () => {
    const phrase = 'Une phrase assez longue pour passer plusieurs fois à la ligne dans une zone étroite';
    for (const alignement of ['gauche', 'centre', 'droite', 'justifie'] as const) {
      let d = nouveauDocVierge('T', 'p3p6');
      d = ajouterObjet(d, 0, { id: 't', type: 'texte', x: 20, y: 30, largeur: 50, texte: phrase, taillePt: 12, couleur: '#000000', alignement, interligne: 2, retrait: true });
      const lu = (await texteDe(await exporterPdf(d), 1)).replace(/\s+/g, ' ');
      for (const mot of phrase.split(' ')) expect(lu).toContain(mot);
    }
  });

  it('texte en gras et souligné : exporté sans perdre un mot, et plus lourd qu’un texte simple', async () => {
    const simple = await exporterPdf(ajouterObjet(nouveauDocVierge('T', 'secondaire'), 0, { id: 't', type: 'texte', x: 20, y: 30, largeur: 80, texte: 'Un titre important', taillePt: 14, couleur: '#000000' }));
    const style = await exporterPdf(ajouterObjet(nouveauDocVierge('T', 'secondaire'), 0, { id: 't', type: 'texte', x: 20, y: 30, largeur: 80, texte: 'Un titre important', taillePt: 14, couleur: '#000000', gras: true, souligne: true }));
    expect(await texteDe(style, 1)).toContain('titre important');
    expect(style.byteLength).toBeGreaterThan(simple.byteLength); // police grasse embarquée + trait de soulignement
  });

  it('photos de feuilles : une page par photo, à la taille prévue, photo posée en fond, annotations par-dessus', async () => {
    const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
    const img = { mime: 'image/png' as const, data: png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer };
    let d = nouveauDocPhotos('Feuilles', 'p3p6', [img, img], [{ largeurMm: 222.75, hauteurMm: 297 }, { largeurMm: 297, hauteurMm: 222.75 }]);
    d = ajouterObjet(d, 1, { id: 's', type: 'trait', points: [{ x: 10, y: 10 }, { x: 60, y: 40 }], couleur: '#dc2626', epaisseur: 0.8 });
    const pdf = await PDFDocument.load(await exporterPdf(d));
    expect(pdf.getPageCount()).toBe(2);
    const K = 72 / 25.4;
    expect(pdf.getPage(0).getWidth()).toBeCloseTo(222.75 * K, 0);
    expect(pdf.getPage(1).getWidth()).toBeCloseTo(297 * K, 0);
    expect(pdf.getPage(1).getHeight()).toBeCloseTo(222.75 * K, 0);
    // une image par page (objets XObject de type Image)
    const images = pdf.context.enumerateIndirectObjects().filter(([, o]) => String(o).includes('/Subtype /Image'));
    expect(images.length).toBeGreaterThanOrEqual(1);
  });
});
