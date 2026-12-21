import { useState } from 'react';
import { SECTIONS_MAX, carreauxParDefaut, lireNombre, libelleGraduation, parametresValides, type ParamsGraduee } from '../../maths/graduee';
import type { Fond } from '../../model/types';

/** `fond` : quadrillage sur lequel la droite se calera ('aucun' : pas de grille, la longueur est automatique). */
type Props = { fond: Fond; largeurPage: number; onValider: (p: ParamsGraduee) => void; onAnnuler: () => void };

const CHAMPS = [
  { id: 'depart', libelle: 'Départ', exemple: 'ex. 0', aide: 'Nombre écrit au bout gauche. Exemple : 0, 20 ou −5.' },
  { id: 'pas', libelle: 'Pas', exemple: 'ex. 0,5', aide: 'Écart entre deux traits. Le bout droit vaut le départ plus tous les pas.' },
  { id: 'sections', libelle: 'Nombre de sections', exemple: 'ex. 10', aide: `Parts égales entre les deux bouts (1 à ${SECTIONS_MAX}).` },
] as const;

export function DialogueGraduee({ fond, largeurPage, onValider, onAnnuler }: Props) {
  const grille = fond !== 'aucun';
  // Texte saisi tel quel : un champ vide en cours de frappe ne doit pas redevenir un nombre.
  const [v, setV] = useState({ depart: '0', pas: '1', sections: '10', carreaux: String(carreauxParDefaut(fond)) });
  const p: ParamsGraduee = { depart: lireNombre(v.depart), pas: lireNombre(v.pas), sections: lireNombre(v.sections), ...(grille ? { carreaux: lireNombre(v.carreaux) } : {}) };
  const erreur = parametresValides(p, grille ? { fond, largeurPage } : undefined);
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/30 p-4" role="dialog" aria-modal="true" aria-labelledby="titre-grad">
      <div className="plai-card max-h-[90vh] w-full max-w-md overflow-auto bg-[var(--surface)] p-5 text-base">
        <h2 id="titre-grad" className="mb-3 text-2xl font-extrabold">Poser une droite graduée</h2>
        {CHAMPS.map(c => (
          <div key={c.id} className="mb-3">
            <label htmlFor={`grad-${c.id}`} className="block font-semibold">{c.libelle}</label>
            <input id={`grad-${c.id}`} type="text" inputMode="decimal" autoComplete="off" className="plai-input min-h-[44px] w-full !text-base" placeholder={c.exemple}
              value={v[c.id]} onChange={e => setV({ ...v, [c.id]: e.target.value })} />
            <p className="text-[var(--text2)]">{c.aide}</p>
          </div>
        ))}
        {grille && (
          <div className="mb-3">
            <label htmlFor="grad-carreaux" className="block font-semibold">Carreaux par graduation</label>
            <input id="grad-carreaux" type="text" inputMode="numeric" autoComplete="off" className="plai-input min-h-[44px] w-full !text-base" placeholder="ex. 2"
              value={v.carreaux} onChange={e => setV({ ...v, carreaux: e.target.value })} />
            <p className="text-[var(--text2)]">
              Le 0 se pose sur un coin du quadrillage et chaque trait sur une ligne.
              {p.carreaux !== undefined && Number.isInteger(p.carreaux) && p.carreaux > 0 && <strong className="block">{libelleGraduation(fond, p.carreaux)}</strong>}
            </p>
          </div>
        )}
        <p className="my-3 text-[var(--text2)]">Seuls les deux bouts seront numérotés.</p>
        {erreur && <div className="plai-error mb-3 !text-base" role="alert">{erreur}</div>}
        <div className="flex gap-2">
          <button type="button" className="plai-btn min-h-[44px] !text-base" disabled={!!erreur} onClick={() => onValider(p)}>Poser la droite</button>
          <button type="button" className="plai-btn min-h-[44px] !text-base" onClick={onAnnuler}>Annuler</button>
        </div>
      </div>
    </div>
  );
}
