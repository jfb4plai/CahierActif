import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type Props = { propositions: string[]; examen: boolean; onChoisir: (mot: string) => void };

/** Distance entre le bas de l'écran et le bas de la zone visible : sur tablette, le clavier réduit la zone visible. */
function useDecalageClavier(): number {
  const [bas, setBas] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const maj = () => setBas(Math.max(0, window.innerHeight - (vv.height + vv.offsetTop)));
    maj();
    vv.addEventListener('resize', maj);
    vv.addEventListener('scroll', maj);
    return () => { vv.removeEventListener('resize', maj); vv.removeEventListener('scroll', maj); };
  }, []);
  return bas;
}

/** Barre de propositions, posée au-dessus du clavier. Les boutons ne prennent jamais le focus : la zone de texte reste ouverte. */
export function BarrePropositions({ propositions, examen, onChoisir }: Props) {
  const bas = useDecalageClavier();
  if (propositions.length === 0) return null;
  const garderFocus = (e: React.SyntheticEvent) => e.preventDefault();
  return createPortal(
    <div
      role="toolbar"
      aria-label="Propositions de mots"
      style={{
        position: 'fixed', left: 0, right: 0, bottom: bas, zIndex: 60,
        display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: 8,
        background: '#faf9f7', borderTop: '2px solid #0f6e56',
      }}
    >
      {examen && <span style={{ fontSize: 16, color: '#475569', padding: '0 4px' }}>Examen</span>}
      {propositions.map((mot, i) => (
        <button
          key={mot}
          type="button"
          aria-label={`Proposition ${i + 1} : ${mot}`}
          onMouseDown={garderFocus}
          onPointerDown={garderFocus}
          onClick={() => onChoisir(mot)}
          style={{
            minHeight: 48, minWidth: 48, padding: '6px 16px', fontSize: 20, fontFamily: 'Arial, sans-serif',
            background: '#fff', color: '#0b1f1a', border: '2px solid #0f6e56', borderRadius: 8, cursor: 'pointer',
          }}
        >
          <span aria-hidden="true" style={{ fontSize: 14, color: '#0f6e56', marginRight: 8 }}>{i + 1}</span>
          {mot}
        </button>
      ))}
    </div>,
    document.body,
  );
}
