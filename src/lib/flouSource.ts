import { PDFDocument } from 'pdf-lib';
import { PIXELS_CANVAS_MAX } from './units';
import { PHOTO_QUALITE_JPEG } from './photo';
import { blocPourZone, pixeliser, type ZonePx } from './flou';
import { K } from '../pdf/origine';
import { ouvrirPdf } from '../pdf/pdfjs';
import type { Boite } from '../model/boites';
import { objetsTouchesParZone } from '../model/flou';
import { origineDe, supprimerObjets } from '../model/ops';
import type { CahierDoc, ImageSource, TaillePage } from '../model/types';

const DPI_PDF = 200;
const MM_PAR_POUCE = 25.4;

/** Remplace la page `indexSource` du PDF par une page de même taille portant `image` en plein cadre : plus aucun texte dessous. */
export async function remplacerPageParImage(data: ArrayBuffer, indexSource: number, image: ImageSource, largeurMm: number, hauteurMm: number): Promise<ArrayBuffer> {
  const src = await PDFDocument.load(data.slice(0));
  const n = src.getPageCount();
  if (indexSource < 0 || indexSource >= n) throw new RangeError('page absente de la source');
  // Nouveau document et copie des autres pages : retirer la page du document d'origine laisserait ses objets
  // (donc son texte) dans le fichier enregistré. copyPages ne reprend que ce que les pages gardées utilisent.
  const out = await PDFDocument.create();
  const emb = image.mime === 'image/png' ? await out.embedPng(image.data) : await out.embedJpg(image.data);
  for (let i = 0; i < n; i++) {
    if (i === indexSource) {
      const p = out.addPage([largeurMm * K, hauteurMm * K]);
      p.drawImage(emb, { x: 0, y: 0, width: p.getWidth(), height: p.getHeight() });
    } else {
      const [copie] = await out.copyPages(src, [i]);
      out.addPage(copie);
    }
  }
  const o = await out.save();
  return o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength) as ArrayBuffer;
}

const enZonePx = (zone: Boite, pxParMm: number): ZonePx => ({ x: zone.x * pxParMm, y: zone.y * pxParMm, l: zone.largeur * pxParMm, h: zone.hauteur * pxParMm });

function versBlob(c: HTMLCanvasElement, mime: 'image/jpeg' | 'image/png'): Promise<Blob> {
  return new Promise((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error('Encodage impossible'))), mime, mime === 'image/jpeg' ? PHOTO_QUALITE_JPEG : undefined));
}

/** Photo : décode, pixélise la zone (mm de page, la photo remplit la page), ré-encode au même format. */
export async function flouterImage(image: ImageSource, zone: Boite, page: TaillePage): Promise<ImageSource> {
  const bmp = await createImageBitmap(new Blob([image.data], { type: image.mime }));
  try {
    const c = document.createElement('canvas');
    c.width = bmp.width;
    c.height = bmp.height;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponible');
    ctx.drawImage(bmp, 0, 0);
    const pxParMm = bmp.width / page.largeurMm;
    const z = enZonePx(zone, pxParMm);
    const px = ctx.getImageData(0, 0, c.width, c.height);
    pixeliser(px.data, c.width, c.height, z, blocPourZone(zone, pxParMm));
    ctx.putImageData(px, 0, 0);
    return { mime: image.mime, data: await (await versBlob(c, image.mime)).arrayBuffer() };
  } finally {
    bmp.close();
  }
}

/** PDF : rend la page à 200 dpi (réduit si le canvas serait trop grand), pixélise, remplace la page par l'image. */
export async function flouterPagePdf(data: ArrayBuffer, indexSource: number, zone: Boite, page: TaillePage): Promise<ArrayBuffer> {
  const pdf = await ouvrirPdf(data);
  try {
    const pg = await pdf.getPage(indexSource + 1);
    const base = pg.getViewport({ scale: 1 }); // px = pt
    let echelle = DPI_PDF / 72;
    const surface = base.width * base.height * echelle * echelle;
    if (surface > PIXELS_CANVAS_MAX) echelle *= Math.sqrt(PIXELS_CANVAS_MAX / surface);
    const vp = pg.getViewport({ scale: echelle });
    const c = document.createElement('canvas');
    c.width = Math.floor(vp.width);
    c.height = Math.floor(vp.height);
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponible');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: ctx, viewport: vp }).promise;
    const pxParMm = c.width / page.largeurMm;
    const px = ctx.getImageData(0, 0, c.width, c.height);
    pixeliser(px.data, c.width, c.height, enZonePx(zone, pxParMm), blocPourZone(zone, pxParMm));
    ctx.putImageData(px, 0, 0);
    const image: ImageSource = { mime: 'image/jpeg', data: await (await versBlob(c, 'image/jpeg')).arrayBuffer() };
    return await remplacerPageParImage(data, indexSource, image, page.largeurMm, page.hauteurMm);
  } finally {
    void pdf.destroy();
  }
}

/**
 * Nouveau document où la zone de la page `pageIndex` est pixélisée dans la source, et les annotations qui la touchent supprimées.
 * Le document d'origine n'est pas modifié ; en cas d'erreur rien n'est renvoyé.
 */
export async function flouterDoc(doc: CahierDoc, pageIndex: number, zone: Boite): Promise<CahierDoc> {
  const page = doc.pages[pageIndex];
  if (!page) throw new RangeError('page absente');
  const idx = origineDe(doc, pageIndex);
  let source = doc.source;
  if (doc.source.type === 'pdf') {
    source = { type: 'pdf', data: await flouterPagePdf(doc.source.data, idx, zone, page) };
  } else if (doc.source.type === 'photos') {
    const images = doc.source.images.slice();
    images[idx] = await flouterImage(images[idx], zone, page);
    source = { type: 'photos', images };
  } else {
    throw new Error('Rien à flouter sur une page blanche : utilisez la Gomme.');
  }
  const ids = objetsTouchesParZone(page.objets, zone).map(o => o.id);
  const sansNotes = ids.length > 0 ? supprimerObjets(doc, pageIndex, ids) : doc;
  return { ...sansNotes, source, modifie: Date.now() };
}
