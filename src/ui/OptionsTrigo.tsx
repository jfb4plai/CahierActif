import { useState } from 'react';
import { enRadians, REMARQUABLES, type OptionsTrigo as Reglage } from '../model/cercleTrigo';
import { OPTION_CHOISIE, OUTIL_GRIS } from './ColonneOutils';

export type ReglageTrigo = Reglage;
type Props = ReglageTrigo & { onChoisir: (r: Partial<ReglageTrigo>) => void };

export function OptionsTrigo(p: Props) {
  const [texte, setTexte] = useState<string | null>(null);
  const bascule = (actif: boolean) => `${actif ? OPTION_CHOISIE : OUTIL_GRIS} !min-h-[44px] !text-base`;
  const nom = (d: number) => (p.radians ? enRadians(d) : `${d}°`);
  return (
    <div className="flex max-h-[40vh] flex-col gap-2 overflow-auto">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Angles remarquables">
        {REMARQUABLES.map(d => (
          <button key={d} type="button" className={bascule(p.angle === d)} aria-pressed={p.angle === d} onClick={() => { setTexte(null); p.onChoisir({ angle: d }); }}>{nom(d)}</button>
        ))}
      </div>
      <label className="flex flex-wrap items-center gap-2 text-base">
        Autre angle (degrés)
        <input type="text" inputMode="decimal" className="plai-input !w-24 !text-base" value={texte ?? String(p.angle)} placeholder="ex. 75"
          onChange={e => { setTexte(e.target.value); const v = Number(e.target.value.replace(',', '.')); if (e.target.value.trim() && v >= 0 && v <= 360) p.onChoisir({ angle: v }); }} />
        <span className="text-[var(--text2)]">De 0 à 360 : place du point M.</span>
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={bascule(p.radians)} aria-pressed={p.radians} onClick={() => p.onChoisir({ radians: !p.radians })}>En radians</button>
        <button type="button" className={bascule(p.valeurs)} aria-pressed={p.valeurs} onClick={() => p.onChoisir({ valeurs: !p.valeurs })}>Afficher les valeurs</button>
      </div>
      <p className="text-base text-[var(--text2)]">Toucher la page pour poser le cercle. Toucher ensuite le cercle pour y déplacer le point M. Valeurs cachées : à l’élève de les compléter.</p>
    </div>
  );
}
