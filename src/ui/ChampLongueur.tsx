import { useEffect, useState } from 'react';

type Props = {
  valeurMm: number | null;
  /** Vrai : chaque frappe compte (nouveaux segments). Faux : à la validation (segment déjà tracé). */
  direct: boolean;
  onChoisir: (mm: number | null) => void;
};

const enTexte = (mm: number | null) => (mm == null ? '' : String(Math.round(mm) / 10).replace('.', ','));
/** « 4,5 » → 45 mm ; null si vide ou hors de 0,5 à 40 cm. */
const enMm = (t: string): number | null => {
  const cm = Number(t.trim().replace(',', '.'));
  return t.trim() && cm >= 0.5 && cm <= 40 ? Math.round(cm * 10) : null;
};

export function ChampLongueur({ valeurMm, direct, onChoisir }: Props) {
  const [texte, setTexte] = useState(() => enTexte(valeurMm));
  useEffect(() => { setTexte(t => (enMm(t) === valeurMm ? t : enTexte(valeurMm))); }, [valeurMm]);
  const valider = () => {
    const mm = enMm(texte);
    if (!direct && mm != null && mm !== Math.round(valeurMm ?? -1)) onChoisir(mm);
  };
  return (
    <label className="flex flex-wrap items-center gap-2 text-base">
      Longueur (cm)
      <input type="text" inputMode="decimal" value={texte} placeholder="ex. 4,5" aria-describedby="aide-longueur"
        className="plai-input !w-24 !text-base"
        onChange={e => { setTexte(e.target.value); if (direct) onChoisir(enMm(e.target.value)); }}
        onBlur={valider} onKeyDown={e => { if (e.key === 'Enter') valider(); }} />
      <span id="aide-longueur" className="text-base text-[var(--text2)]">
        {direct ? 'De 0,5 à 40 cm : le 2e point donne alors seulement la direction. Case vide : longueur libre.' : 'Taper puis valider : le premier point reste, le second se déplace.'}
      </span>
    </label>
  );
}
