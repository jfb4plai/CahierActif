import type { Choix } from '../model/suggestions';

type Props = { titre: string; choix: Choix[]; refus: string; onChoisir: (c: Choix) => void; onRefuser: () => void };

/** Proposition sous le bandeau du haut : ne bloque pas la page, rien n'est tracé sans toucher un bouton. */
export function BarreSuggestion({ titre, choix, refus, onChoisir, onRefuser }: Props) {
  return (
    <div className="carte-flottante fixed left-1/2 top-[150px] z-[55] flex w-max max-w-[92vw] -translate-x-1/2 flex-wrap items-center gap-2 p-3 shadow-2xl ring-2 ring-[var(--teal)]"
      role="group" aria-label="Suggestion">
      <span className="text-base font-semibold" role="status">{titre}</span>
      {choix.map(c => <button key={c.libelle} type="button" className="plai-btn min-h-[44px] !text-base" onClick={() => onChoisir(c)}>{c.libelle}</button>)}
      <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={onRefuser}>{refus}</button>
    </div>
  );
}
