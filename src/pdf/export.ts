import { BlendMode, LineCapStyle, PDFDocument, PDFFont, PDFPage, StandardFonts } from 'pdf-lib';
import { SURLIGNEUR_OPACITE } from '../lib/couleurs';
import { DEMI_CROIX_MM, droiteSurPage, marqueDe, rayonPoint } from '../model/droites';
import { ptVersMm } from '../lib/units';
import { pointsArc } from '../model/angles';
import { cheminsPage } from '../model/formes';
import { interligneDe, mettreEnPage } from '../model/texte';
import { motifFond } from '../model/fonds';
import type { CahierDoc, Objet, Page } from '../model/types';
import { K, X, Y, couleur, encodable, origine } from './origine';
import { dessinerExpression, dessinerFraction, dessinerOperation, dessinerRepere, type RendreExpression } from './exportMaths';

export type OptionsExport = { rendreExpression?: RendreExpression };

function dessinerFond(p: PDFPage, page: Page) {
  const r0 = origine(p);
  const m = motifFond(page.fond, page.largeurMm, page.hauteurMm);
  for (const l of m.lignes) {
    p.drawLine({ start: { x: X(r0, l.x1), y: Y(r0, l.y1) }, end: { x: X(r0, l.x2), y: Y(r0, l.y2) }, thickness: l.epaisseur * K, color: couleur(l.couleur) });
  }
  for (const r of m.ronds) p.drawCircle({ x: X(r0, r.x), y: Y(r0, r.y), size: r.r * K, color: couleur(r.couleur) });
}

function dessinerObjet(p: PDFPage, o: Objet, font: PDFFont, page: Page) {
  const r0 = origine(p);
  if (o.type === 'trait') {
    if (o.points.length === 1) {
      p.drawCircle({
        x: X(r0, o.points[0].x), y: Y(r0, o.points[0].y), size: (o.epaisseur / 2) * K, color: couleur(o.couleur),
        ...(o.surligneur ? { opacity: SURLIGNEUR_OPACITE, blendMode: BlendMode.Multiply } : {}),
      });
      return;
    }
    // drawSvgPath : origine au coin haut-gauche de la CropBox, axe y vers le bas comme dans le modèle.
    const chemin = o.points.map((q, i) => `${i === 0 ? 'M' : 'L'} ${(q.x * K).toFixed(2)} ${(q.y * K).toFixed(2)}`).join(' ');
    p.drawSvgPath(chemin, {
      x: r0.x0, y: r0.haut, borderColor: couleur(o.couleur), borderWidth: o.epaisseur * K,
      borderLineCap: o.surligneur ? LineCapStyle.Butt : LineCapStyle.Round,
      ...(o.surligneur ? { borderOpacity: SURLIGNEUR_OPACITE, blendMode: BlendMode.Multiply } : {}),
    });
    return;
  }
  if (o.type === 'droite') {
    const trait = (x1: number, y1: number, x2: number, y2: number) =>
      p.drawLine({ start: { x: X(r0, x1), y: Y(r0, y1) }, end: { x: X(r0, x2), y: Y(r0, y2) }, thickness: o.epaisseur * K, color: couleur(o.couleur), lineCap: LineCapStyle.Round });
    const s = droiteSurPage(o, page.largeurMm, page.hauteurMm);
    if (s) trait(s.x1, s.y1, s.x2, s.y2);
    for (const q of [o.a, o.b]) { // une marque sur chaque point : rond plein (diamètre = 2 × épaisseur) ou croix
      if (marqueDe(o) === 'point') {
        p.drawCircle({ x: X(r0, q.x), y: Y(r0, q.y), size: rayonPoint(o.epaisseur) * K, color: couleur(o.couleur) });
      } else {
        trait(q.x - DEMI_CROIX_MM, q.y - DEMI_CROIX_MM, q.x + DEMI_CROIX_MM, q.y + DEMI_CROIX_MM);
        trait(q.x - DEMI_CROIX_MM, q.y + DEMI_CROIX_MM, q.x + DEMI_CROIX_MM, q.y - DEMI_CROIX_MM);
      }
    }
    return;
  }
  if (o.type === 'angle') {
    const trait = (x1: number, y1: number, x2: number, y2: number) =>
      p.drawLine({ start: { x: X(r0, x1), y: Y(r0, y1) }, end: { x: X(r0, x2), y: Y(r0, y2) }, thickness: o.epaisseur * K, color: couleur(o.couleur), lineCap: LineCapStyle.Round });
    trait(o.s.x, o.s.y, o.a.x, o.a.y);
    trait(o.s.x, o.s.y, o.b.x, o.b.y);
    const arc = pointsArc(o);
    for (let i = 1; i < arc.length; i++) trait(arc[i - 1].x, arc[i - 1].y, arc[i].x, arc[i].y);
    return;
  }
  if (o.type === 'forme') {
    for (const c of cheminsPage(o)) {
      if (c.pts.length < 2) continue;
      const d = c.pts.map((q, i) => `${i === 0 ? 'M' : 'L'} ${(q.x * K).toFixed(2)} ${(q.y * K).toFixed(2)}`).join(' ') + (c.ferme ? ' Z' : '');
      p.drawSvgPath(d, { x: r0.x0, y: r0.haut, borderColor: couleur(o.couleur), borderWidth: o.epaisseur * K, borderLineCap: LineCapStyle.Round });
    }
    return;
  }
  if (o.type === 'operation') return dessinerOperation(p, r0, o, font);
  if (o.type === 'fraction') return dessinerFraction(p, r0, o, font);
  if (o.type === 'repere') return dessinerRepere(p, r0, o, font);
  if (o.type === 'expression') return; // asynchrone : traité dans exporterPdf
  if (!o.texte.trim()) return;
  // Mêmes lignes qu'à l'écran (mettreEnPage), mesurées avec la police du PDF (Helvetica = les mêmes largeurs qu'Arial).
  // Ligne de base : haut de la ligne + demi-interligne + jambage supérieur.
  const taille = ptVersMm(o.taillePt);
  const mesure = (s: string) => (font.widthOfTextAtSize(encodable(font, s), 100) / 100) * taille;
  const decalage = (interligneDe(o) / 2 + 0.3) * o.taillePt;
  for (const ligne of mettreEnPage(o, mesure).lignes) {
    for (const seg of ligne.segments) {
      p.drawText(encodable(font, seg.texte), { x: X(r0, o.x + seg.x), y: Y(r0, o.y + ligne.y) - decalage, size: o.taillePt, font, color: couleur(o.couleur) });
    }
  }
}

// Source PDF : copie des octets (le document en mémoire reste intact). Sinon : pages créées, photo en fond.
async function preparer(doc: CahierDoc): Promise<PDFDocument> {
  if (doc.source.type === 'pdf') {
    const src = await PDFDocument.load(doc.source.data.slice(0));
    const origines = doc.pages.map((p, i) => p.origine ?? i);
    if (origines.length === src.getPageCount() && origines.every((o, i) => o === i)) return src;
    // Pages réordonnées : le PDF de sortie reprend les pages de la source dans le nouvel ordre.
    const out = await PDFDocument.create();
    for (const pg of await out.copyPages(src, origines)) out.addPage(pg);
    return out;
  }
  const out = await PDFDocument.create();
  for (let i = 0; i < doc.pages.length; i++) {
    const page = doc.pages[i];
    const p = out.addPage([page.largeurMm * K, page.hauteurMm * K]);
    const img = doc.source.type === 'photos' ? doc.source.images[page.origine ?? i] : undefined;
    if (img) {
      const emb = img.mime === 'image/png' ? await out.embedPng(img.data) : await out.embedJpg(img.data);
      p.drawImage(emb, { x: 0, y: 0, width: p.getWidth(), height: p.getHeight() });
    }
  }
  return out;
}

export async function exporterPdf(doc: CahierDoc, options: OptionsExport = {}): Promise<Uint8Array> {
  const out = await preparer(doc);
  out.setTitle(doc.titre);
  out.setCreator('CahierActif (PLAI)');
  const font = await out.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < doc.pages.length; i++) {
    const page = doc.pages[i];
    const p = out.getPage(i);
    dessinerFond(p, page);
    for (const o of page.objets) {
      if (o.type === 'expression') await dessinerExpression(p, origine(p), o, font, out, options.rendreExpression);
      else dessinerObjet(p, o, font, page);
    }
  }
  return out.save();
}
