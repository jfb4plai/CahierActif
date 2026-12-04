import { useState } from 'react';
import { defNotion, NOTIONS, type NotionAngle } from '../model/figuresAngles';
import { OPTION_CHOISIE, OUTIL_GRIS } from './ColonneOutils';

export type ReglageAngles = { notion: NotionAngle; amplitude: number; mesures: boolean; paralleles: boolean };
type Props = ReglageAngles & { onChoisir: (r: Partial<ReglageAngles>) => void };

const FAMILLES = [...new Set(NOTIONS.map(n => n.famille))];

export function OptionsAngles(p: Props) {
  const def = defNotion(p.notion);
  const [texte, setTexte] = useState<{ notion: NotionAngle; valeur: string } | null>(null);
  const saisi = texte?.notion === p.notion ? texte.valeur : String(p.amplitude);
  const bascule = (actif: boolean) => `${actif ? OPTION_CHOISIE : OUTIL_GRIS} !min-h-[44px] !text-base`;
  return (
    <div className="flex max-h-[40vh] flex-col gap-2 overflow-auto">
      <label className="flex flex-wrap items-center gap-2 text-base">
        Notion
        <select className="plai-input min-h-[44px] !text-base" value={p.notion}
          onChange={e => { const n = e.target.value as NotionAngle; p.onChoisir({ notion: n, amplitude: defNotion(n).amplitude?.[2] ?? 0 }); }}>
          {FAMILLES.map(f => (
            <optgroup key={f} label={f}>
              {NOTIONS.filter(n => n.famille === f).map(n => <option key={n.id} value={n.id}>{n.libelle}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <p className="text-base" role="status">{def.definition}</p>
      {def.amplitude && (
        <label className="flex flex-wrap items-center gap-2 text-base">
          Amplitude (degrés)
          <input type="text" inputMode="numeric" className="plai-input !w-24 !text-base" value={saisi} placeholder={`ex. ${def.amplitude[2]}`}
            onChange={e => { setTexte({ notion: p.notion, valeur: e.target.value }); const v = Number(e.target.value); if (v >= def.amplitude![0] && v <= def.amplitude![1]) p.onChoisir({ amplitude: v }); }} />
          <span className="text-[var(--text2)]">De {def.amplitude[0]} à {def.amplitude[1]} : l’angle 1 de la figure.</span>
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={bascule(p.mesures)} aria-pressed={p.mesures} onClick={() => p.onChoisir({ mesures: !p.mesures })}>Afficher les amplitudes</button>
        {def.parallelisme && <button type="button" className={bascule(p.paralleles)} aria-pressed={p.paralleles} onClick={() => p.onChoisir({ paralleles: !p.paralleles })}>Droites parallèles</button>}
      </div>
      <p className="text-base text-[var(--text2)]">Toucher la page pour poser la figure. Amplitudes cachées : les angles sont numérotés, à l’élève de les mesurer ou de les calculer.</p>
    </div>
  );
}
