import { useState } from 'react';
import { stockageLocal } from '../../lib/reglages';

const CLE = 'cahieractif.bulleOperationFermee';

function lireFermee(): boolean {
  try { return stockageLocal()?.getItem(CLE) === '1'; } catch { return false; }
}

type Props = { texte: string; gauche: number; haut: number };

/** Bulle d'explication sous la grille ; une fois fermée, un bouton « ? » permet de la rouvrir. */
export function BulleOperation({ texte, gauche, haut }: Props) {
  const [fermee, setFermee] = useState(lireFermee);
  const basculer = (v: boolean) => {
    setFermee(v);
    try { stockageLocal()?.setItem(CLE, v ? '1' : '0'); } catch { /* le choix vaut pour cette saisie seulement */ }
  };
  const bouton = { minHeight: 44, minWidth: 44, borderRadius: 8, border: '2px solid #0f6e56', background: '#fff', color: '#0f6e56', fontSize: 16, fontWeight: 600 } as const;

  return (
    <div style={{ position: 'absolute', left: gauche, top: haut + 10, zIndex: 11 }}>
      {fermee ? (
        <button type="button" style={bouton} aria-label="Afficher l’explication" title="Comment poser les chiffres ?"
          onMouseDown={e => e.preventDefault()} onClick={() => basculer(false)}>?</button>
      ) : (
        <div role="note" style={{ position: 'relative', width: 280, padding: 12, borderRadius: 12, border: '2px solid #0f6e56', background: '#fff', color: '#1a1814', fontSize: 16, lineHeight: 1.5 }}>
          <span aria-hidden style={{ position: 'absolute', top: -8, left: 20, width: 12, height: 12, background: '#fff', borderLeft: '2px solid #0f6e56', borderTop: '2px solid #0f6e56', transform: 'rotate(45deg)' }} />
          <p aria-live="polite" style={{ margin: '0 0 8px' }}>{texte}</p>
          <button type="button" style={{ ...bouton, padding: '0 12px' }} onMouseDown={e => e.preventDefault()} onClick={() => basculer(true)}>J’ai compris</button>
        </div>
      )}
    </div>
  );
}
