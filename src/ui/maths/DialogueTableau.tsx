import { useState } from 'react';
import { COLONNES_MAX, LIGNES_MAX, lireEntier, parametresValides, type ParamsTableau } from '../../maths/tableau';

type Props = { onValider: (p: ParamsTableau) => void; onAnnuler: () => void };

export function DialogueTableau({ onValider, onAnnuler }: Props) {
  // Texte saisi tel quel : un champ vide en cours de frappe ne doit pas redevenir un nombre.
  const [lignes, setLignes] = useState('3');
  const [colonnes, setColonnes] = useState('3');
  const p: ParamsTableau = { lignes: lireEntier(lignes), colonnes: lireEntier(colonnes) };
  const erreur = parametresValides(p);
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/30 p-4" role="dialog" aria-modal="true" aria-labelledby="titre-tab">
      <div className="plai-card max-h-[90vh] w-full max-w-md overflow-auto bg-[var(--surface)] p-5 text-base">
        <h2 id="titre-tab" className="mb-3 text-2xl font-extrabold">Poser un tableau</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="tab-lignes" className="block font-semibold">Lignes</label>
            <input id="tab-lignes" type="text" inputMode="numeric" autoComplete="off" className="plai-input min-h-[44px] w-full !text-base" placeholder="ex. 4"
              value={lignes} onChange={e => setLignes(e.target.value)} />
            <p className="text-[var(--text2)]">Nombre de lignes, titres compris (1 à {LIGNES_MAX}). Exemple : 4 pour un titre et 3 réponses.</p>
          </div>
          <div>
            <label htmlFor="tab-colonnes" className="block font-semibold">Colonnes</label>
            <input id="tab-colonnes" type="text" inputMode="numeric" autoComplete="off" className="plai-input min-h-[44px] w-full !text-base" placeholder="ex. 3"
              value={colonnes} onChange={e => setColonnes(e.target.value)} />
            <p className="text-[var(--text2)]">Nombre de colonnes (1 à {COLONNES_MAX}). Exemple : 3 pour nom, date, remarque.</p>
          </div>
        </div>
        <p className="my-3 text-[var(--text2)]">Vous pourrez ajouter ou retirer des lignes et des colonnes ensuite.</p>
        {erreur && <div className="plai-error mb-3 !text-base" role="alert">{erreur}</div>}
        <div className="flex gap-2">
          <button type="button" className="plai-btn min-h-[44px] !text-base" disabled={!!erreur} onClick={() => onValider(p)}>Poser le tableau</button>
          <button type="button" className="plai-btn min-h-[44px] !text-base" onClick={onAnnuler}>Annuler</button>
        </div>
      </div>
    </div>
  );
}
