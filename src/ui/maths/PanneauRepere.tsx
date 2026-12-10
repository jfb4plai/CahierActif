import { useState } from 'react';
import { ajouterDroite, etiquettePoint, nomDroite, supprimerDroite, supprimerPoint } from '../../maths/repere';
import type { Repere } from '../../model/types';

type Props = { o: Repere; onChange: (o: Repere) => void; onFin: (o: Repere) => void };

export function PanneauRepere({ o, onChange, onFin }: Props) {
  const noms = o.points.map(p => p.nom);
  // Par défaut : les deux derniers points placés. Un choix devenu invalide (point supprimé) est remplacé.
  const [choixA, setChoixA] = useState('');
  const [choixB, setChoixB] = useState('');
  const a = noms.includes(choixA) ? choixA : (noms[noms.length - 2] ?? '');
  const b = noms.includes(choixB) && choixB !== a ? choixB : (noms.filter(n => n !== a).pop() ?? '');
  const suivant = ajouterDroite(o, a, b);
  const droiteDejaTracee = suivant === o && !!a && !!b && a !== b;
  const droites = o.droites ?? [];
  // Panneau réduit à une barre : il ne doit pas cacher le repère. Le détail (liste des points, droite) s'ouvre à la demande,
  // et la barre peut passer en haut de l'écran si le repère est en bas.
  const [detail, setDetail] = useState(false);
  const [enHaut, setEnHaut] = useState(false);

  return (
    <div role="region" aria-label="Points du repère" className={`fixed ${enHaut ? 'top-16' : 'bottom-4'} left-1/2 z-[60] max-h-[60vh] w-[min(92vw,28rem)] -translate-x-1/2 overflow-y-auto rounded-xl bg-[var(--surface)] p-3 text-base shadow-lg`}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto">Touchez le repère pour placer un point ({o.points.length} placé{o.points.length > 1 ? 's' : ''}).</p>
        <button type="button" className="plai-btn-secondaire min-h-[44px] !text-base" aria-expanded={detail} onClick={() => setDetail(!detail)}>{detail ? 'Masquer' : 'Points et droites'}</button>
        <button type="button" className="plai-btn-secondaire min-h-[44px] !text-base" onClick={() => setEnHaut(!enHaut)} title="Déplacer ce panneau pour dégager le bas ou le haut du repère">{enHaut ? 'Placer en bas' : 'Placer en haut'}</button>
        <button type="button" className="plai-btn min-h-[44px] !text-base" onClick={() => onFin(o)}>Terminé</button>
      </div>
      {detail && <div className="mt-2">
      {o.points.length === 0 ? (
        <p className="mb-2 text-[var(--text2)]">Aucun point pour l’instant.</p>
      ) : (
        <ul className="mb-2 flex flex-wrap gap-2">
          {o.points.map(p => (
            <li key={p.nom} className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-2">
              {etiquettePoint(p)}
              <button type="button" className="plai-btn min-h-[44px] !text-base" aria-label={`Supprimer le point ${p.nom}`} onClick={() => onChange(supprimerPoint(o, p.nom))}>Supprimer</button>
            </li>
          ))}
        </ul>
      )}

      {o.points.length >= 2 && (
        // Replié par défaut : ouvert, ce bloc recouvrait le bas du repère et gênait la pose des points suivants.
        <details className="mb-2 rounded-lg border border-[var(--border)] p-2">
          <summary className="min-h-[44px] cursor-pointer px-1 font-semibold leading-[44px]">Relier deux points par une droite (facultatif)</summary>
          <div className="flex flex-wrap items-end gap-2">
            <label className="block">
              Premier point
              <select className="plai-input mt-1 block min-h-[44px]" value={a} onChange={e => setChoixA(e.target.value)} aria-describedby="aide-droite">
                {noms.map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label className="block">
              Deuxième point
              <select className="plai-input mt-1 block min-h-[44px]" value={b} onChange={e => setChoixB(e.target.value)} aria-describedby="aide-droite">
                {noms.filter(n => n !== a).map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <button type="button" className="plai-btn min-h-[44px] !text-base" disabled={suivant === o} onClick={() => onChange(suivant)}>
              Tracer la droite
            </button>
          </div>
          <p id="aide-droite" className="mt-1 text-[var(--text2)]">
            La droite passe par les deux points choisis et se prolonge jusqu’aux bords du quadrillage.
            {droiteDejaTracee && ' Cette droite est déjà tracée.'}
          </p>
        </details>
      )}
      {droites.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2">
          {droites.map(d => (
            <li key={`${d.a}${d.b}`} className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-2">
              Droite {nomDroite(d)}
              <button type="button" className="plai-btn min-h-[44px] !text-base" aria-label={`Supprimer la droite ${nomDroite(d)}`} onClick={() => onChange(supprimerDroite(o, d.a, d.b))}>Supprimer</button>
            </li>
          ))}
        </ul>
      )}
      </div>}
    </div>
  );
}
