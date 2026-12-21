import { BlendMode, LineCapStyle, PDFDocument, PDFFont, PDFPage, StandardFonts } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { ENTETE_DROITE_MM, ENTETE_HAUT_MM, ENTETE_PT, texteEntete } from '../lib/entete';
import { SURLIGNEUR_OPACITE } from '../lib/couleurs';
import { DEMI_CROIX_MM, chevron, droiteSurPage, marqueDe, positionLongueur, rayonPoint, texteLongueur } from '../model/droites';
import { ptVersMm } from '../lib/units';
import { positionMesure, pointsMarque, texteMesure } from '../model/angles';
import { cheminsPage } from '../model/formes';
import { epaisseurSouligne, interligneDe, mettreEnPage } from '../model/texte';
import { motifFond } from '../model/fonds';
import type { CahierDoc, Objet, Page } from '../model/types';
import { K, X, Y, couleur, encodable, origine, segmenterRepli } from './origine';
import { dessinerExpression, dessinerFraction, dessinerOperation, dessinerRepere, dessinerGraduee, dessinerTableau, type RendreExpression } from './exportMaths';

export type OptionsExport = {
  rendreExpression?: RendreExpression;
  /** Police (TTF) pour les caractères qu'Helvetica ne connaît pas ; chargée seulement si un texte en a besoin. */
  policeSymboles?: () => Promise<Uint8Array>;
  /** Écrit l'en-tête du document en haut à droite de chaque page. */
  entete?: boolean;
};

/** Police de repli incorporée (sous-ensemble) ; absente si inutile ou impossible à charger. */
async function policeDeRepli(out: PDFDocument, doc: CahierDoc, font: PDFFont, charger?: () => Promise<Uint8Array>): Promise<PDFFont | undefined> {
  const utile = doc.pages.some(p => p.objets.some(o => o.type === 'texte' && segmenterRepli(font, o.texte).some(s => s.repli)));
  if (!utile || !charger) return undefined;
  try {
    const octets = await charger();
    out.registerFontkit(fontkit);
    return await out.embedFont(octets, { subset: true });
  } catch {
    return undefined; // hors ligne ou fichier illisible : l'export se fait quand même, avec des « ? »
  }
}

function dessinerFond(p: PDFPage, page: Page) {
  const r0 = origine(p);
  const m = motifFond(page.fond, page.largeurMm, page.hauteurMm);
  for (const l of m.lignes) {
    p.drawLine({ start: { x: X(r0, l.x1), y: Y(r0, l.y1) }, end: { x: X(r0, l.x2), y: Y(r0, l.y2) }, thickness: l.epaisseur * K, color: couleur(l.couleur) });
  }
  for (const r of m.ronds) p.drawCircle({ x: X(r0, r.x), y: Y(r0, r.y), size: r.r * K, color: couleur(r.couleur) });
}

function dessinerObjet(p: PDFPage, o: Objet, font: PDFFont, page: Page, fontGras: PDFFont, repli?: PDFFont) {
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
    if (o.paralleles) {
      const [u, v, w] = chevron(o);
      trait(u.x, u.y, v.x, v.y);
      trait(v.x, v.y, w.x, w.y);
    }
    if (o.genre === 'segment' && o.mesure) {
      const m = positionLongueur(o);
      const texte = encodable(font, texteLongueur(o));
      const taille = 10; // points
      p.drawText(texte, { x: X(r0, m.x) - font.widthOfTextAtSize(texte, taille) / 2, y: Y(r0, m.y) - taille * 0.35, size: taille, font, color: couleur(o.couleur) });
    }
    for (const q of marqueDe(o) === 'aucune' ? [] : [o.a, o.b]) { // une marque sur chaque point : rond plein (diamètre = 2 × épaisseur) ou croix
      if (marqueDe(o) === 'point') {
        p.drawCircle({ x: X(r0, q.x), y: Y(r0, q.y), size: rayonPoint(o.epaisseur) * K, color: couleur(o.couleur) });
      } else {
        trait(q.x - DEMI_CROIX_MM, q.y - DEMI_CROIX_MM, q.x + DEMI_CROIX_MM, q.y + DEMI_CROIX_MM);
        trait(q.x - DEMI_CROIX_MM, q.y + DEMI_CROIX_MM, q.x + DEMI_CROIX_MM, q.y - DEMI_CROIX_MM);
      }
    }
    return;
  }
  if (o.type === 'point') {
    p.drawCircle({ x: X(r0, o.x), y: Y(r0, o.y), size: 0.9 * K, color: couleur(o.couleur) });
    p.drawText(encodable(font, o.nom), { x: X(r0, o.x + 1.4), y: Y(r0, o.y - 1.5), size: 4.2 * K, font, color: couleur(o.couleur) });
    return;
  }
  if (o.type === 'angle') {
    const trait = (x1: number, y1: number, x2: number, y2: number) =>
      p.drawLine({ start: { x: X(r0, x1), y: Y(r0, y1) }, end: { x: X(r0, x2), y: Y(r0, y2) }, thickness: o.epaisseur * K, color: couleur(o.couleur), lineCap: LineCapStyle.Round });
    trait(o.s.x, o.s.y, o.a.x, o.a.y);
    trait(o.s.x, o.s.y, o.b.x, o.b.y);
    const marque = pointsMarque(o); // arc de cercle, ou coin pour un angle droit
    for (let i = 1; i < marque.length; i++) trait(marque[i - 1].x, marque[i - 1].y, marque[i].x, marque[i].y);
    if (o.mesure) {
      const m = positionMesure(o);
      const s = encodable(font, texteMesure(o));
      const taille = 10; // points
      p.drawText(s, { x: X(r0, m.x) - font.widthOfTextAtSize(s, taille) / 2, y: Y(r0, m.y) - taille * 0.35, size: taille, font, color: couleur(o.couleur) });
    }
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
  if (o.type === 'tableau') return dessinerTableau(p, r0, o, font);
  if (o.type === 'graduee') return dessinerGraduee(p, r0, o, font);
  if (o.type === 'expression') return; // asynchrone : traité dans exporterPdf
  if (!o.texte.trim()) return;
  // Mêmes lignes qu'à l'écran (mettreEnPage), mesurées avec la police du PDF (Helvetica = les mêmes largeurs qu'Arial).
  // Ligne de base : haut de la ligne + demi-interligne + jambage supérieur.
  const f = o.gras ? fontGras : font; // gras : Helvetica Bold (mêmes largeurs qu'Arial Gras)
  const taille = ptVersMm(o.taillePt);
  const morceaux = (s: string, police: PDFFont) =>
    (repli ? segmenterRepli(police, s) : [{ texte: s, repli: false }]).map(m =>
      m.repli ? { texte: encodable(repli!, m.texte), police: repli! } : { texte: encodable(police, m.texte), police });
  const mesure = (s: string, g?: boolean) =>
    morceaux(s, g === undefined ? f : g ? fontGras : font).reduce((l, m) => l + (m.police.widthOfTextAtSize(m.texte, 100) / 100) * taille, 0);
  const decalage = (interligneDe(o) / 2 + 0.3) * o.taillePt;
  for (const ligne of mettreEnPage(o, mesure).lignes) {
    for (const seg of ligne.segments) {
      const police = seg.gras === undefined ? f : seg.gras ? fontGras : font;
      let x = X(r0, o.x + seg.x);
      for (const m of morceaux(seg.texte, police)) {
        p.drawText(m.texte, { x, y: Y(r0, o.y + ligne.y) - decalage, size: o.taillePt, font: m.police, color: couleur(seg.couleur ?? o.couleur) });
        x += m.police.widthOfTextAtSize(m.texte, o.taillePt);
      }
    }
    for (const u of ligne.soulignes ?? []) {
      p.drawLine({
        start: { x: X(r0, o.x + u.x1), y: Y(r0, o.y + u.y) }, end: { x: X(r0, o.x + u.x2), y: Y(r0, o.y + u.y) },
        thickness: epaisseurSouligne(o.taillePt) * K, color: couleur(u.couleur ?? o.couleur),
      });
    }
    if (ligne.souligne) {
      p.drawLine({
        start: { x: X(r0, o.x + ligne.souligne.x1), y: Y(r0, o.y + ligne.souligne.y) },
        end: { x: X(r0, o.x + ligne.souligne.x2), y: Y(r0, o.y + ligne.souligne.y) },
        thickness: epaisseurSouligne(o.taillePt) * K, color: couleur(o.couleur),
      });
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
  const fontGras = await out.embedFont(StandardFonts.HelveticaBold);
  const repli = await policeDeRepli(out, doc, font, options.policeSymboles);
  const entete = options.entete && doc.entete ? encodable(font, texteEntete(doc.entete)) : '';
  for (let i = 0; i < doc.pages.length; i++) {
    const page = doc.pages[i];
    const p = out.getPage(i);
    dessinerFond(p, page);
    if (entete) {
      const r0 = origine(p);
      p.drawText(entete, { x: X(r0, page.largeurMm - ENTETE_DROITE_MM) - font.widthOfTextAtSize(entete, ENTETE_PT), y: Y(r0, ENTETE_HAUT_MM) - ENTETE_PT * 0.8, size: ENTETE_PT, font, color: couleur('#111111') });
    }
    for (const o of page.objets) {
      if (o.type === 'expression') await dessinerExpression(p, origine(p), o, font, out, options.rendreExpression);
      else dessinerObjet(p, o, font, page, fontGras, repli);
    }
  }
  return out.save();
}
