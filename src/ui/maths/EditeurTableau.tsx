import { useEffect, useRef, useState } from 'react';
import {
  COLONNES_MAX, LIGNES_MAX, ajouterColonne, ajouterLigne, ecrireCase, indiceCase, supprimerColonne, supprimerLigne, taillePolice,
} from '../../maths/tableau';
import type { Tableau } from '../../model/types';

type Props = { o: Tableau; pxMm: number; largeurPage: number; onChange: (o: Tableau) => void; onFin: (o: Tableau) => void };

/** Saisie du tableau : une zone de texte par case posée sur la page, et un panneau pour ajouter ou retirer lignes et colonnes. */
export function EditeurTableau({ o, pxMm, largeurPage, onChange, onFin }: Props) {
  const courant = useRef(o);
  courant.current = o;
  const [active, setActive] = useState<{ l: number; c: number } | null>(null);
  const champs = useRef<Map<string, HTMLInputElement>>(new Map());
  const aFocaliser = useRef<{ l: number; c: number } | null>({ l: 0, c: 0 });

  // Focus différé : le toucher qui a ouvert le tableau redonnerait sinon le focus à la page.
  useEffect(() => {
    const t = setTimeout(() => champs.current.get('0:0')?.focus(), 0);
    return () => clearTimeout(t);
  }, []);
  // Après un ajout ou une suppression, la case visée existe de nouveau : on y remet le curseur.
  useEffect(() => {
    const f = aFocaliser.current;
    if (!f) return;
    aFocaliser.current = null;
    champs.current.get(`${f.l}:${f.c}`)?.focus();
  });

  const taille = taillePolice(o) * pxMm;
  const l = active?.l ?? o.lignes - 1;
  const c = active?.c ?? o.colonnes - 1;
  const aide = active
    ? `Ligne ${active.l + 1}, colonne ${active.c + 1} choisie : les ajouts se font juste après.`
    : 'Aucune case choisie : les ajouts se font à la fin du tableau.';

  const appliquer = (t: Tableau, focus: { l: number; c: number }) => {
    aFocaliser.current = focus;
    setActive(focus);
    onChange(t);
  };
  const touches = (e: React.KeyboardEvent, ligne: number, col: number) => {
    if (e.key === 'Escape') { e.preventDefault(); onFin(courant.current); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      champs.current.get(`${Math.min(ligne + 1, o.lignes - 1)}:${col}`)?.focus();
    }
  };

  return (
    <>
      <div style={{ position: 'absolute', left: o.x * pxMm, top: o.y * pxMm, zIndex: 10, display: 'grid',
        gridTemplateColumns: `repeat(${o.colonnes}, ${o.largeurCol * pxMm}px)`, gridAutoRows: `${o.hauteurLigne * pxMm}px` }}>
        {Array.from({ length: o.lignes * o.colonnes }, (_, i) => {
          const ligne = Math.floor(i / o.colonnes);
          const col = i % o.colonnes;
          return (
            <input key={`${ligne}:${col}`} ref={el => { if (el) champs.current.set(`${ligne}:${col}`, el); else champs.current.delete(`${ligne}:${col}`); }}
              aria-label={`Ligne ${ligne + 1}, colonne ${col + 1}`} value={o.cases[indiceCase(o, ligne, col)] ?? ''} maxLength={60}
              onFocus={() => setActive({ l: ligne, c: col })} onKeyDown={e => touches(e, ligne, col)}
              onChange={e => onChange(ecrireCase(courant.current, ligne, col, e.target.value))}
              style={{ boxSizing: 'border-box', width: '100%', height: '100%', textAlign: 'center', fontFamily: 'Arial, sans-serif', fontSize: taille,
                color: o.couleur, background: 'transparent', border: 'none', outline: '1px dashed #0f6e56', padding: 0 }} />
          );
        })}
      </div>
      <div role="region" aria-label="Lignes et colonnes du tableau"
        className="fixed bottom-4 left-1/2 z-[60] max-h-[70vh] w-[min(92vw,32rem)] -translate-x-1/2 overflow-y-auto rounded-xl bg-[var(--surface)] p-4 text-base shadow-lg">
        <p className="mb-2">{o.lignes} ligne{o.lignes > 1 ? 's' : ''} × {o.colonnes} colonne{o.colonnes > 1 ? 's' : ''}. Toucher une case pour écrire dedans. {aide}</p>
        <div className="mb-2 flex flex-wrap gap-2">
          <button type="button" className="plai-btn min-h-[44px] !text-base" disabled={o.lignes >= LIGNES_MAX}
            onClick={() => appliquer(ajouterLigne(o, l), { l: l + 1, c: active?.c ?? 0 })}>Ajouter une ligne</button>
          <button type="button" className="plai-btn min-h-[44px] !text-base" disabled={o.colonnes >= COLONNES_MAX}
            onClick={() => appliquer(ajouterColonne(o, c, largeurPage), { l: active?.l ?? 0, c: c + 1 })}>Ajouter une colonne</button>
        </div>
        <div className="mb-2 flex flex-wrap gap-2">
          <button type="button" className="plai-btn-secondaire min-h-[44px] !text-base" disabled={o.lignes <= 1}
            title="Retire la ligne de la case choisie (ou la dernière)"
            onClick={() => appliquer(supprimerLigne(o, l), { l: Math.max(0, l - 1), c: active?.c ?? 0 })}>Retirer cette ligne</button>
          <button type="button" className="plai-btn-secondaire min-h-[44px] !text-base" disabled={o.colonnes <= 1}
            title="Retire la colonne de la case choisie (ou la dernière)"
            onClick={() => appliquer(supprimerColonne(o, c), { l: active?.l ?? 0, c: Math.max(0, c - 1) })}>Retirer cette colonne</button>
        </div>
        <button type="button" className="plai-btn min-h-[44px] !text-base" onClick={() => onFin(o)}>Terminé</button>
      </div>
    </>
  );
}
