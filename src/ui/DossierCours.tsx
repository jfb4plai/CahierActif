import type { CouleurCours } from '../lib/couleursCours';

type Props = { nom: string; nombre: number; couleur?: CouleurCours; actif: boolean; onClick: () => void };

/** Cours dessiné comme un dossier à onglet ; choisi, le dossier s'ouvre (forme et contour, pas seulement la couleur). */
export function DossierCours({ nom, nombre, couleur, actif, onClick }: Props) {
  const fond = couleur?.fond ?? '#ffffff';
  const bord = actif ? 'var(--teal)' : couleur?.bord ?? '#9ca3af';
  const trait = actif ? 3.5 : 1.8;
  return (
    <button type="button" className="dossier-cours" aria-pressed={actif} title={nom} onClick={onClick}>
      <svg aria-hidden viewBox="0 0 128 100" preserveAspectRatio="none">
        {/* Dos du dossier avec son onglet */}
        <path d="M4 14 Q4 6 12 6 H46 Q51 6 54 11 L58 17 H116 Q124 17 124 25 V88 Q124 96 116 96 H12 Q4 96 4 88 Z"
          fill={actif ? bord : fond} stroke={bord} strokeWidth={trait} strokeLinejoin="round" />
        {/* Rabat avant : droit quand le dossier est fermé, penché quand il est ouvert (une feuille dépasse) */}
        {actif && <path d="M16 22 H112 V60 H16 Z" fill="#ffffff" stroke={bord} strokeWidth={1.5} />}
        <path d={actif ? 'M2 36 H126 L119 92 Q118 96 113 96 H15 Q10 96 9 92 Z' : 'M4 28 H124 V88 Q124 96 116 96 H12 Q4 96 4 88 Z'}
          fill={fond} stroke={bord} strokeWidth={trait} strokeLinejoin="round" />
      </svg>
      <span className="texte">
        <span className="nom">{nom}</span>
        <span>({nombre})</span>
      </span>
    </button>
  );
}
