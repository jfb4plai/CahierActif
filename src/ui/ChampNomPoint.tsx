import { useEffect, useState } from 'react';

export function ChampNomPoint({ valeur, onChoisir }: { valeur: string; onChoisir: (nom: string) => void }) {
  const [texte, setTexte] = useState(valeur);
  useEffect(() => setTexte(valeur), [valeur]);
  const valider = () => { const t = texte.trim(); if (t && t !== valeur) onChoisir(t); };
  return (
    <label className="flex flex-wrap items-center gap-2 text-base">
      Nom du point
      <input type="text" value={texte} maxLength={4} placeholder="ex. M ou A'" aria-describedby="aide-nom-point" className="plai-input !w-24 !text-base"
        onChange={e => setTexte(e.target.value)} onBlur={valider} onKeyDown={e => { if (e.key === 'Enter') valider(); }} />
      <span id="aide-nom-point" className="text-[var(--text2)]">La lettre écrite à côté du point. Valider avec Entrée.</span>
    </label>
  );
}
