import { useEffect, useRef, useState } from 'react';
import { affichage, appuyer, calculEnAttente, ETAT_INITIAL, toucheClavier, type ToucheCalc } from '../maths/calculatrice';

type Props = { onFermer: () => void; grand: boolean };

const TOUCHES: { t: ToucheCalc; libelle: string; nom: string; genre: 'chiffre' | 'op' | 'action' | 'egal' }[][] = [
  [{ t: 'C', libelle: 'C', nom: 'Tout effacer', genre: 'action' }, { t: 'eff', libelle: '⌫', nom: 'Effacer le dernier chiffre', genre: 'action' }, { t: '%', libelle: '%', nom: 'Pourcentage', genre: 'op' }, { t: '÷', libelle: '÷', nom: 'Divisé par', genre: 'op' }],
  [{ t: '7', libelle: '7', nom: '7', genre: 'chiffre' }, { t: '8', libelle: '8', nom: '8', genre: 'chiffre' }, { t: '9', libelle: '9', nom: '9', genre: 'chiffre' }, { t: '×', libelle: '×', nom: 'Fois', genre: 'op' }],
  [{ t: '4', libelle: '4', nom: '4', genre: 'chiffre' }, { t: '5', libelle: '5', nom: '5', genre: 'chiffre' }, { t: '6', libelle: '6', nom: '6', genre: 'chiffre' }, { t: '-', libelle: '−', nom: 'Moins', genre: 'op' }],
  [{ t: '1', libelle: '1', nom: '1', genre: 'chiffre' }, { t: '2', libelle: '2', nom: '2', genre: 'chiffre' }, { t: '3', libelle: '3', nom: '3', genre: 'chiffre' }, { t: '+', libelle: '+', nom: 'Plus', genre: 'op' }],
  [{ t: '0', libelle: '0', nom: '0', genre: 'chiffre' }, { t: ',', libelle: ',', nom: 'Virgule', genre: 'chiffre' }, { t: '=', libelle: '=', nom: 'Égale', genre: 'egal' }],
];

const COULEUR = {
  chiffre: 'bg-white text-[#1a1814] hover:bg-[#f4f2ee]',
  op: 'bg-[#e8e6de] text-[#1d4ed8] hover:bg-[#dedbd0]',
  action: 'bg-[#e8e6de] text-[#55514a] hover:bg-[#dedbd0]',
  egal: 'bg-[#1d4ed8] text-white hover:bg-[#1e3a8a]',
};

/** Calculatrice flottante : se pose par-dessus la page, ne pose rien dessus. Touches de 56 px (64 px en P1-P2). */
export function Calculatrice({ onFermer, grand }: Props) {
  const [etat, setEtat] = useState(ETAT_INITIAL);
  const racine = useRef<HTMLDivElement>(null);
  useEffect(() => { racine.current?.focus(); }, []);
  const taille = grand ? 72 : 56;
  const attente = calculEnAttente(etat);
  return (
    <div ref={racine} role="dialog" aria-label="Calculatrice" tabIndex={-1}
      onKeyDown={e => {
        if (e.key === 'Escape') { onFermer(); return; }
        const t = toucheClavier(e.key);
        if (t) { e.preventDefault(); setEtat(s => appuyer(s, t)); }
      }}
      className="carte-flottante fixed bottom-4 right-4 z-[65] rounded-2xl bg-[var(--surface)] p-3 shadow-2xl ring-1 ring-[var(--border2)] outline-none">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-base font-semibold">Calculatrice</span>
        <button type="button" className="plai-btn-secondaire min-h-[44px] !px-3 !text-base" onClick={onFermer} aria-label="Fermer la calculatrice">Fermer</button>
      </div>
      <div className="mb-2 rounded-xl bg-[#f4f2ee] px-3 py-2 text-right" style={{ width: taille * 4 + 24 }}>
        <div className="min-h-[1.5rem] text-base text-[var(--text2)]" aria-hidden>{attente}</div>
        <output aria-live="polite" className="block truncate text-3xl font-bold">{affichage(etat)}</output>
      </div>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(4, ${taille}px)` }}>
        {TOUCHES.flat().map(k => (
          <button key={k.t} type="button" aria-label={k.nom} onClick={() => { setEtat(s => appuyer(s, k.t)); racine.current?.focus(); }}
            className={`rounded-xl text-2xl font-bold shadow-sm ring-1 ring-black/10 transition-colors ${COULEUR[k.genre]} ${k.t === '=' ? 'col-span-2' : ''}`}
            style={{ height: taille }}>
            {k.libelle}
          </button>
        ))}
      </div>
    </div>
  );
}
