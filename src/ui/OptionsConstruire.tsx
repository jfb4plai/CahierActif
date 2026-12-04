import { CONSTRUCTIONS, type Construction } from '../model/constructions';
import { CONTENEUR_SEGMENTS, SEGMENT, SEGMENT_ACTIF } from './ColonneOutils';

export type ReglageConstruire = { choix: Construction; marques: number };
type Props = ReglageConstruire & { onChoisir: (r: Partial<ReglageConstruire>) => void };

export function OptionsConstruire(p: Props) {
  const bouton = (actif: boolean) => (actif ? SEGMENT_ACTIF : SEGMENT);
  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Construction" className={CONTENEUR_SEGMENTS}>
        {CONSTRUCTIONS.map(c => (
          <button key={c.id} type="button" className={bouton(p.choix === c.id)} aria-pressed={p.choix === c.id} onClick={() => p.onChoisir({ choix: c.id })}>{c.libelle}</button>
        ))}
      </div>
      <p className="text-base text-[var(--text2)]" role="status">{CONSTRUCTIONS.find(c => c.id === p.choix)?.consigne}</p>
      {(p.choix === 'egaux' || p.choix === 'milieu' || p.choix === 'mediatrice') && (
        <div role="group" aria-label="Codage" className="flex flex-wrap items-center gap-2">
          <span className="text-base">Codage</span>
          <div className={CONTENEUR_SEGMENTS}>
            {[1, 2, 3].map(n => (
              <button key={n} type="button" className={bouton(p.marques === n)} aria-pressed={p.marques === n} aria-label={`${n} petit${n > 1 ? 's' : ''} trait${n > 1 ? 's' : ''}`}
                onClick={() => p.onChoisir({ marques: n })}>{'/'.repeat(n)}</button>
            ))}
          </div>
          <span className="text-base text-[var(--text2)]">Un codage différent pour chaque longueur différente.</span>
        </div>
      )}
    </div>
  );
}
