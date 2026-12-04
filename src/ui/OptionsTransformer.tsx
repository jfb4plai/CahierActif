import { useState } from 'react';
import { TRANSFORMATIONS, type GenreTransformation } from '../model/transformations';
import { CONTENEUR_SEGMENTS, SEGMENT, SEGMENT_ACTIF } from './ColonneOutils';

export type ReglageTransformer = { genre: GenreTransformation; angle: number; rapport: number };
type Props = ReglageTransformer & { onChoisir: (r: Partial<ReglageTransformer>) => void };

/** Nombre saisi (virgule acceptée) gardé dans les bornes ; la saisie en cours reste telle quelle à l'écran. */
function Champ({ label, aide, exemple, valeur, min, max, onValeur }: { label: string; aide: string; exemple: string; valeur: number; min: number; max: number; onValeur: (n: number) => void }) {
  const [texte, setTexte] = useState(String(valeur).replace('.', ','));
  const n = Number(texte.trim().replace(',', '.').replace('−', '-'));
  const valide = texte.trim() !== '' && n >= min && n <= max && n !== 0;
  return (
    <label className="flex flex-wrap items-center gap-2 text-base">
      {label}
      <input type="text" value={texte} placeholder={exemple} aria-invalid={!valide} className="plai-input !w-24 !text-base"
        onChange={e => { setTexte(e.target.value); const v = Number(e.target.value.trim().replace(',', '.').replace('−', '-')); if (v !== 0 && v >= min && v <= max) onValeur(v); }} />
      <span className="text-[var(--text2)]">{valide ? aide : `Écrire un nombre de ${min} à ${max}, différent de 0.`}</span>
    </label>
  );
}

export function OptionsTransformer(p: Props) {
  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Transformation" className={CONTENEUR_SEGMENTS}>
        {TRANSFORMATIONS.map(t => (
          <button key={t.id} type="button" className={p.genre === t.id ? SEGMENT_ACTIF : SEGMENT} aria-pressed={p.genre === t.id} onClick={() => p.onChoisir({ genre: t.id })}>{t.libelle}</button>
        ))}
      </div>
      {p.genre === 'rotation' && <Champ key="a" label="Angle (degrés)" exemple="ex. 90" aide="Positif : sens inverse des aiguilles d’une montre. Négatif : sens des aiguilles." valeur={p.angle} min={-360} max={360} onValeur={angle => p.onChoisir({ angle })} />}
      {p.genre === 'homothetie' && <Champ key="r" label="Rapport" exemple="ex. 2 ou 0,5" aide="2 double les longueurs, 0,5 les divise par deux." valeur={p.rapport} min={0.1} max={5} onValeur={rapport => p.onChoisir({ rapport })} />}
      <p className="text-base text-[var(--text2)]">Tracer d’abord l’image soi-même, puis l’afficher en transparence pour vérifier. Elle n’est enregistrée que si on la garde.</p>
    </div>
  );
}
