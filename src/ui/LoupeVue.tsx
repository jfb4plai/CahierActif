import Konva from 'konva';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { MM_PAR_PT } from '../lib/units';
import { DIAMETRE_LOUPE_PX, destination, zoneAgrandie } from '../model/loupe';
import type { PDFDocumentProxy } from '../pdf/pdfjs';

type Props = {
  /** Élément de la page : on recopie ses canvas et ses images (PDF, fond, annotations, instruments, photo). */
  racine: RefObject<HTMLElement>;
  pxMm: number;
  x: number;
  y: number;
  facteur: number;
  /** PDF de la page et son numéro (0 = première page) : la loupe en refait un rendu net de la zone agrandie. */
  pdf?: PDFDocumentProxy | null;
  pdfPage?: number;
  /** Change quand le contenu de la page change : le rendu net est alors refait. */
  contenu?: unknown;
  onFin: (centre: { x: number; y: number }) => void;
};

/** Rendu net de la zone agrandie (tout est redessiné à la taille de la loupe, pas étiré depuis l'écran). */
type Nette = { cle: string; pdf: HTMLCanvasElement | null; annotations: HTMLCanvasElement | null };

const DELAI_NETTETE_MS = 120;
/** Opacité de l'image de la loupe : assez pleine pour lire l'agrandissement, assez légère pour voir la page dessous. */
const OPACITE_LOUPE = 0.78;

/**
 * Loupe : cercle posé sur la page, qui montre en direct ce qu'il recouvre en plus grand.
 * Pendant le déplacement : copie rapide des canvas de la page (un peu floue, puisque étirée).
 * Dès que la loupe s'arrête : le PDF et les annotations sont redessinés à la taille de la loupe, donc nets.
 * Elle se déplace en glissant (doigt, stylet ou souris). Ce qu'elle recouvre ne se touche pas : on la déplace d'abord.
 */
export function LoupeVue({ racine, pxMm, x, y, facteur, pdf, pdfPage, contenu, onFin }: Props) {
  const D = DIAMETRE_LOUPE_PX;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [centre, setCentre] = useState({ x, y }); // mm de page
  const centreRef = useRef(centre);
  centreRef.current = centre;
  const prise = useRef<{ id: number; clientX: number; clientY: number; x: number; y: number } | null>(null);
  useEffect(() => setCentre({ x, y }), [x, y]);

  // Rendu net : clé = ce qu'il montre (centre, facteur, zoom, contenu). Une autre clé = il est périmé et ignoré.
  const nette = useRef<Nette | null>(null);
  const versionContenu = useRef(0);
  const contenuVu = useRef<unknown>(contenu);
  if (contenuVu.current !== contenu) { contenuVu.current = contenu; versionContenu.current += 1; }
  const cleDe = (c: { x: number; y: number }) => `${c.x.toFixed(2)}|${c.y.toFixed(2)}|${facteur}|${pxMm}|${versionContenu.current}`;

  useEffect(() => {
    const dpr = window.devicePixelRatio || 1;
    let image = 0;
    const dessiner = () => {
      const c = canvas.current, page = racine.current;
      if (c && page) {
        if (c.width !== Math.round(D * dpr)) { c.width = Math.round(D * dpr); c.height = Math.round(D * dpr); }
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.imageSmoothingQuality = 'high';
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, D, D);
          const rp = page.getBoundingClientRect();
          const cx = centreRef.current.x * pxMm, cy = centreRef.current.y * pxMm;
          const n = nette.current && nette.current.cle === cleDe(centreRef.current) ? nette.current : null;
          let annotationsDessinees = false;
          for (const el of page.querySelectorAll<HTMLCanvasElement | HTMLImageElement>('canvas, img')) {
            if (el.closest('[data-loupe]')) continue;
            if (el instanceof HTMLImageElement && !el.complete) continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            // PDF et annotations : le rendu net remplace la copie étirée (une seule fois pour toutes les couches Konva).
            if (n?.pdf && el.hasAttribute('data-pdf')) { ctx.drawImage(n.pdf, 0, 0, D, D); continue; }
            if (n?.annotations && el.closest('.konvajs-content')) {
              if (!annotationsDessinees) { ctx.drawImage(n.annotations, 0, 0, D, D); annotationsDessinees = true; }
              continue;
            }
            const d = destination(r.left - rp.left, r.top - rp.top, r.width, r.height, cx, cy, D, facteur);
            try { ctx.drawImage(el, d.x, d.y, d.l, d.h); } catch { /* canvas indisponible : on saute cette image */ }
          }
          // Petite croix au centre : le point que la loupe regarde.
          ctx.strokeStyle = 'rgba(29, 78, 216, 0.55)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(D / 2 - 8, D / 2); ctx.lineTo(D / 2 + 8, D / 2);
          ctx.moveTo(D / 2, D / 2 - 8); ctx.lineTo(D / 2, D / 2 + 8);
          ctx.stroke();
        }
      }
      image = requestAnimationFrame(dessiner);
    };
    image = requestAnimationFrame(dessiner);
    return () => cancelAnimationFrame(image);
  }, [racine, pxMm, facteur, D]);

  // Quand la loupe s'arrête (ou que la page change), on redessine la zone nette, une fois.
  useEffect(() => {
    const dpr = window.devicePixelRatio || 1;
    let annule = false;
    let tache: { cancel(): void; promise: Promise<void> } | null = null;
    const c = centre;
    const cle = cleDe(c);
    const minuterie = setTimeout(async () => {
      const page = racine.current;
      if (!page) return;
      const zone = zoneAgrandie(c.x * pxMm, c.y * pxMm, D, facteur); // px de page à l'écran
      const taille = Math.round(D * dpr);
      const resultat: Nette = { cle, pdf: null, annotations: null };

      // Annotations et fond (Konva) : redessinés par Konva à la taille de la loupe.
      const scene = Konva.stages.find(s => page.contains(s.container()));
      if (scene) {
        try { resultat.annotations = scene.toCanvas({ x: zone.x, y: zone.y, width: zone.cote, height: zone.cote, pixelRatio: taille / zone.cote }); } catch { /* repli : copie étirée */ }
      }

      // PDF : pdf.js redessine seulement la zone, à l'échelle de la loupe.
      if (pdf && pdfPage !== undefined) {
        try {
          const p = await pdf.getPage(pdfPage + 1);
          if (annule) return;
          const echelle = pxMm * MM_PAR_PT * facteur * dpr; // px de la loupe par point du PDF
          const vp = p.getViewport({ scale: echelle, offsetX: -zone.x * facteur * dpr, offsetY: -zone.y * facteur * dpr });
          const hors = document.createElement('canvas');
          hors.width = taille;
          hors.height = taille;
          tache = p.render({ canvasContext: hors.getContext('2d')!, viewport: vp });
          await tache.promise;
          if (annule) return;
          resultat.pdf = hors;
        } catch { /* annulé ou illisible : copie étirée */ }
      }
      if (!annule) nette.current = resultat;
    }, DELAI_NETTETE_MS);
    return () => { annule = true; clearTimeout(minuterie); tache?.cancel(); };
    // cleDe lit versionContenu : `contenu` est dans les dépendances pour relancer le rendu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centre.x, centre.y, facteur, pxMm, pdf, pdfPage, contenu, racine, D]);

  return (
    <div
      data-loupe
      role="img"
      aria-label={`Loupe ×${facteur}. Glisser pour la déplacer.`}
      className="absolute select-none overflow-hidden rounded-full"
      style={{
        left: centre.x * pxMm - D / 2, top: centre.y * pxMm - D / 2, width: D, height: D,
        border: '4px solid #1d4ed8', boxShadow: '0 6px 20px rgba(0,0,0,0.35)', touchAction: 'none', cursor: 'grab', zIndex: 30,
      }}
      onPointerDown={e => {
        if (prise.current) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        prise.current = { id: e.pointerId, clientX: e.clientX, clientY: e.clientY, x: centre.x, y: centre.y };
      }}
      onPointerMove={e => {
        const p = prise.current;
        if (!p || e.pointerId !== p.id) return;
        setCentre({ x: p.x + (e.clientX - p.clientX) / pxMm, y: p.y + (e.clientY - p.clientY) / pxMm });
      }}
      onPointerUp={e => {
        const p = prise.current;
        if (!p || e.pointerId !== p.id) return;
        prise.current = null;
        onFin(centreRef.current);
      }}
      onPointerCancel={() => { prise.current = null; onFin(centreRef.current); }}
    >
      {/* Translucide : l'image agrandie laisse deviner la page dessous (le cadre bleu et le ×N restent pleins). */}
      <canvas ref={canvas} style={{ width: D, height: D, display: 'block', pointerEvents: 'none', opacity: OPACITE_LOUPE }} />
      <span aria-hidden className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-[#1d4ed8] px-2 text-sm font-bold text-white">×{facteur}</span>
    </div>
  );
}
