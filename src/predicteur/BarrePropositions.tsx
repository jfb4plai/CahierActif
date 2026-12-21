import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/** Étape de la relecture : un mot à vérifier, ses homophones, et la navigation. */
export type EtatRelecture = { indice: number; total: number; mot: string; alternatives: string[] };

type Props = {
  /** Contenu placé en tête de la barre (symboles) : la barre s'affiche alors même sans proposition. */
  avant?: React.ReactNode;
  propositions: string[];
  examen: boolean;
  onChoisir: (mot: string) => void;
  /** Bouton « Relire » (absent si la relecture n'est pas permise, par exemple en examen). */
  onRelire?: () => void;
  /** Texte d'information éphémère (« Aucun mot à vérifier »). */
  info?: string | null;
  relecture?: EtatRelecture | null;
  onRelectureChoisir?: (mot: string) => void;
  onRelectureSuivant?: () => void;
  onRelecturePrecedent?: () => void;
  onRelectureFermer?: () => void;
};

const styleBouton = {
  minHeight: 48, minWidth: 48, padding: '6px 16px', fontSize: 20, fontFamily: 'Arial, sans-serif',
  background: '#fff', color: '#0b1f1a', border: '2px solid #0f6e56', borderRadius: 8, cursor: 'pointer',
} as const;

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
export function BarrePropositions({ avant, propositions, examen, onChoisir, onRelire, info, relecture, onRelectureChoisir, onRelectureSuivant, onRelecturePrecedent, onRelectureFermer }: Props) {
  const bas = useDecalageClavier();
  if (!avant && propositions.length === 0 && !relecture && !onRelire && !info) return null;
  const garderFocus = (e: React.SyntheticEvent) => e.preventDefault();
  const bouton = (libelle: string, action: (() => void) | undefined, aria?: string) => (
    <button type="button" aria-label={aria ?? libelle} onMouseDown={garderFocus} onPointerDown={garderFocus} onClick={action} style={styleBouton}>
      {libelle}
    </button>
  );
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
      {avant}
      {relecture ? (
        <>
          <span style={{ fontSize: 18, color: '#0b1f1a', padding: '0 4px' }} aria-live="polite">
            Relecture {relecture.indice + 1}/{relecture.total} : « {relecture.mot} » se prononce comme
          </span>
          {relecture.alternatives.map(mot => (
            <button key={mot} type="button" aria-label={`Remplacer par ${mot}`} onMouseDown={garderFocus} onPointerDown={garderFocus} onClick={() => onRelectureChoisir?.(mot)} style={styleBouton}>
              {mot}
            </button>
          ))}
          {bouton('Garder « ' + relecture.mot + ' »', onRelectureSuivant, 'Garder ce mot et passer au suivant')}
          {relecture.indice > 0 && bouton('Précédent', onRelecturePrecedent)}
          {bouton('Fermer', onRelectureFermer, 'Fermer la relecture')}
        </>
      ) : (
        <>
          {examen && <span style={{ fontSize: 16, color: '#475569', padding: '0 4px' }}>Examen</span>}
          {propositions.map((mot, i) => (
            <button
              key={mot}
              type="button"
              aria-label={`Proposition ${i + 1} : ${mot}`}
              onMouseDown={garderFocus}
              onPointerDown={garderFocus}
              onClick={() => onChoisir(mot)}
              style={styleBouton}
            >
              <span aria-hidden="true" style={{ fontSize: 14, color: '#0f6e56', marginRight: 8 }}>{i + 1}</span>
              {mot}
            </button>
          ))}
          {info && <span style={{ fontSize: 18, color: '#0b1f1a', padding: '0 4px' }} role="status">{info}</span>}
          {onRelire && bouton('Relire', onRelire, 'Relire le texte : repérer les mots qui se prononcent comme un autre')}
        </>
      )}
    </div>,
    document.body,
  );
}
