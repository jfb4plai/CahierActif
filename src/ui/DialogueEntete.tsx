import { useState } from 'react';
import { LONGUEUR_CHAMP } from '../lib/entete';
import type { Entete } from '../model/types';

type Props = { initial: Entete; onValider: (e: Entete) => void; onAnnuler: () => void };

const CHAMPS = [
  { id: 'code', libelle: 'Code', exemple: 'ex. E4', aide: 'Un code, jamais un nom : il apparaît sur chaque page du PDF rendu.' },
  { id: 'classe', libelle: 'Classe', exemple: 'ex. 5B', aide: 'Écrite à côté du code. Vide : rien n’est affiché.' },
  { id: 'date', libelle: 'Date', exemple: 'ex. 21/12/2026', aide: 'Date du travail. Vide : rien n’est affiché.' },
] as const;

export function DialogueEntete({ initial, onValider, onAnnuler }: Props) {
  const [v, setV] = useState(initial);
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/30 p-4" role="dialog" aria-modal="true" aria-labelledby="titre-entete">
      <form className="plai-card max-h-[90vh] w-full max-w-md overflow-auto bg-[var(--surface)] p-5 text-base" onSubmit={e => { e.preventDefault(); onValider(v); }}>
        <h2 id="titre-entete" className="mb-3 text-2xl font-extrabold">En-tête de la feuille</h2>
        {CHAMPS.map(c => (
          <div key={c.id} className="mb-3">
            <label htmlFor={`entete-${c.id}`} className="block font-semibold">{c.libelle}</label>
            <input id={`entete-${c.id}`} type="text" autoComplete="off" maxLength={LONGUEUR_CHAMP} className="plai-input min-h-[44px] w-full !text-base" placeholder={c.exemple}
              value={v[c.id]} onChange={e => setV({ ...v, [c.id]: e.target.value })} />
            <p className="text-[var(--text2)]">{c.aide}</p>
          </div>
        ))}
        <div className="flex gap-2">
          <button type="submit" className="plai-btn min-h-[44px] !text-base">Valider</button>
          <button type="button" className="plai-btn min-h-[44px] !text-base" onClick={onAnnuler}>Annuler</button>
        </div>
      </form>
    </div>
  );
}
