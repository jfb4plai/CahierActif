import { useState } from 'react';
import { symbolesPour } from '../lib/symboles';
import type { Niveau } from '../model/types';

const style: React.CSSProperties = {
  minWidth: 44, minHeight: 44, padding: '0 10px', borderRadius: 8, border: '2px solid #0f6e56',
  background: '#fff', color: '#0b1f1a', fontSize: 20, fontFamily: 'Arial, sans-serif',
};

/** Bouton « Symboles » qui déplie la rangée. Les boutons ne prennent jamais le focus : la zone de texte reste ouverte. */
export function BarreSymboles({ niveau, onSymbole }: { niveau: Niveau; onSymbole: (s: string) => void }) {
  const [ouverte, setOuverte] = useState(false);
  const garderFocus = (e: React.SyntheticEvent) => e.preventDefault();
  return (
    <div role="group" aria-label="Symboles mathématiques" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      <button type="button" aria-expanded={ouverte} onMouseDown={garderFocus} onPointerDown={garderFocus} onClick={() => setOuverte(o => !o)}
        style={{ ...style, fontSize: 16, ...(ouverte ? { background: '#0f6e56', color: '#fff' } : {}) }}>
        Symboles
      </button>
      {ouverte && symbolesPour(niveau).map(s => (
        <button key={s} type="button" aria-label={`Insérer ${s}`} onMouseDown={garderFocus} onPointerDown={garderFocus} onClick={() => onSymbole(s)} style={style}>
          {s}
        </button>
      ))}
    </div>
  );
}
