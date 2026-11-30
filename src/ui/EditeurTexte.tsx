import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ptVersMm } from '../lib/units';
import { alignementDe, interligneDe, RETRAIT_MM } from '../model/texte';
import type { Texte } from '../model/types';

type Props = {
  texte: Texte;
  pxMm: number;
  onChange: (valeur: string) => void;
  onFin: (valeur: string) => void;
  onDeplacer: (dxMm: number, dyMm: number) => void;
  /** Poignées de largeur : le bord gauche ou droit de la zone bouge de dxMm. */
  onRedimensionner: (cote: 'gauche' | 'droite', dxMm: number) => void;
};

const POIGNEE = 44; // px, cible tactile minimale
const CSS_ALIGNEMENT = { gauche: 'left', centre: 'center', droite: 'right', justifie: 'justify' } as const;

/** Glisse une poignée (capture du pointeur) en rendant les écarts successifs, puis redonne le focus à la zone de texte. */
function glisser(e: React.PointerEvent<HTMLDivElement>, suite: (dxPx: number, dyPx: number) => void, fin: () => void) {
  e.preventDefault();
  e.currentTarget.setPointerCapture(e.pointerId);
  let x = e.clientX;
  let y = e.clientY;
  const el = e.currentTarget;
  const bouger = (m: PointerEvent) => {
    suite(m.clientX - x, m.clientY - y);
    x = m.clientX;
    y = m.clientY;
  };
  const arreter = () => {
    el.removeEventListener('pointermove', bouger);
    el.removeEventListener('pointerup', arreter);
    el.removeEventListener('pointercancel', arreter);
    fin();
  };
  el.addEventListener('pointermove', bouger);
  el.addEventListener('pointerup', arreter);
  el.addEventListener('pointercancel', arreter);
}

const styleBouton = (left: number, top: number): React.CSSProperties => ({
  position: 'absolute',
  left,
  top,
  width: POIGNEE,
  height: POIGNEE,
  borderRadius: 8,
  background: '#0f6e56',
  color: '#fff',
  fontSize: 26,
  lineHeight: `${POIGNEE}px`,
  textAlign: 'center',
  touchAction: 'none',
  userSelect: 'none',
  zIndex: 11,
});

/** Zone de saisie HTML posée exactement sur la zone de texte Konva. */
export function EditeurTexte({ texte, pxMm, onChange, onFin, onDeplacer, onRedimensionner }: Props) {
  const [valeur, setValeur] = useState(texte.texte);
  const ref = useRef<HTMLTextAreaElement>(null);
  const valeurRef = useRef(valeur);
  const onFinRef = useRef(onFin);
  onFinRef.current = onFin;
  const monte = useRef(false);
  useEffect(() => {
    monte.current = true;
    // Focus différé : le mousedown qui a ouvert la zone redonnerait sinon le focus au body (blur → fermeture).
    const t = setTimeout(() => ref.current?.focus(), 0);
    return () => {
      clearTimeout(t);
      monte.current = false;
      // iOS ne déclenche pas toujours blur : on valide au démontage. Différé pour ignorer le démontage simulé de StrictMode.
      queueMicrotask(() => { if (!monte.current) onFinRef.current(valeurRef.current); });
    };
  }, []);
  const taillePx = ptVersMm(texte.taillePt) * pxMm;
  const interligne = interligneDe(texte);
  // La zone grandit avec le texte, retours à la ligne automatiques compris (sinon les lignes en trop seraient cachées).
  const [hauteurPx, setHauteurPx] = useState(taillePx * interligne);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    const h = Math.max(el.scrollHeight, taillePx * interligne);
    el.style.height = `${h}px`;
    setHauteurPx(h);
  }, [valeur, texte.largeur, texte.taillePt, texte.interligne, texte.alignement, texte.retrait, texte.gras, pxMm, taillePx, interligne]);

  // Les poignées ne doivent jamais couvrir le texte : déplacement au-dessus s'il y a la place, sinon sous le bloc ;
  // largeur de chaque côté, au milieu de la hauteur.
  const gauchePx = texte.x * pxMm;
  const droitePx = (texte.x + texte.largeur) * pxMm;
  const hautTexte = texte.y * pxMm;
  const topPoignee = hautTexte >= POIGNEE + 2 ? hautTexte - POIGNEE - 2 : hautTexte + hauteurPx + 2;
  const milieu = hautTexte + hauteurPx / 2 - POIGNEE / 2;

  const garderFocus = () => ref.current?.focus();

  return (
    <>
    <div
      role="button"
      aria-label="Déplacer la zone de texte"
      title="Glisser pour déplacer"
      onPointerDown={e => glisser(e, (dx, dy) => onDeplacer(dx / pxMm, dy / pxMm), garderFocus)}
      onMouseDown={e => e.preventDefault()} // garde le focus dans la zone de texte
      // Alignée sur le bord gauche, hors du texte : le début de la frappe reste toujours visible.
      style={{ ...styleBouton(gauchePx, topPoignee), cursor: 'move' }}
    >
      ✥
    </div>
    {gauchePx >= POIGNEE + 2 && (
      <div
        role="button"
        aria-label="Élargir ou rétrécir la zone de texte par la gauche"
        title="Glisser pour changer la largeur"
        onPointerDown={e => glisser(e, dx => onRedimensionner('gauche', dx / pxMm), garderFocus)}
        onMouseDown={e => e.preventDefault()}
        style={{ ...styleBouton(gauchePx - POIGNEE - 2, milieu), cursor: 'ew-resize' }}
      >
        ↔
      </div>
    )}
    <div
      role="button"
      aria-label="Élargir ou rétrécir la zone de texte par la droite"
      title="Glisser pour changer la largeur"
      onPointerDown={e => glisser(e, dx => onRedimensionner('droite', dx / pxMm), garderFocus)}
      onMouseDown={e => e.preventDefault()}
      style={{ ...styleBouton(droitePx + 2, milieu), cursor: 'ew-resize' }}
    >
      ↔
    </div>
    <textarea
      ref={ref}
      value={valeur}
      aria-label="Zone de texte"
      onChange={e => {
        valeurRef.current = e.target.value;
        setValeur(e.target.value);
        onChange(e.target.value);
      }}
      onBlur={() => onFin(valeurRef.current)}
      onKeyDown={e => { if (e.key === 'Escape') ref.current?.blur(); }}
      rows={1}
      style={{
        position: 'absolute',
        left: gauchePx,
        top: hautTexte,
        width: texte.largeur * pxMm,
        boxSizing: 'border-box',
        fontFamily: 'Arial, sans-serif',
        fontSize: taillePx,
        lineHeight: interligne,
        textAlign: CSS_ALIGNEMENT[alignementDe(texte)],
        fontWeight: texte.gras ? 'bold' : 'normal',
        textDecoration: texte.souligne ? 'underline' : 'none',
        // Aperçu du retrait : le navigateur ne décale que la toute première ligne (l'écran définitif le fait pour chaque paragraphe).
        textIndent: texte.retrait ? RETRAIT_MM * pxMm : 0,
        color: texte.couleur,
        background: 'transparent', // on voit la fiche dessous pour bien se placer
        border: 'none',
        outline: '1px dashed #0f6e56',
        padding: 0,
        resize: 'none',
        overflow: 'hidden',
        zIndex: 10,
      }}
    />
    </>
  );
}
