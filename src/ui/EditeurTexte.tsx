import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReglagePrediction } from '../lib/reglages';
import { BarrePropositions } from '../predicteur/BarrePropositions';
import { chargerPredicteur } from '../predicteur/chargement';
import { appliquerProposition, motAuCurseur } from '../predicteur/insertion';
import type { Moteur } from '../predicteur/chargement';
import type { MotAVerifier } from '../predicteur/moteur/relire.ts';
import { listeBloquee, optionsMoteur } from '../predicteur/options';
import { ptVersMm } from '../lib/units';
import { alignementDe, interligneDe, RETRAIT_MM } from '../model/texte';
import { appliquerStyle } from '../model/styleTexte';
import { ecrireChamp, inserer, lireChamp, poserSelection, selectionDans, type Contenu } from '../lib/champTexte';
import { enregistrerSelectionTexte } from '../lib/selectionTexte';
import type { Niveau, Texte } from '../model/types';
import { BarreSymboles } from './BarreSymboles';

type Props = {
  texte: Texte;
  pxMm: number;
  onChange: (contenu: Contenu) => void;
  onFin: (contenu: Contenu) => void;
  onDeplacer: (dxMm: number, dyMm: number) => void;
  /** Poignées de largeur : le bord gauche ou droit de la zone bouge de dxMm. */
  onRedimensionner: (cote: 'gauche' | 'droite', dxMm: number) => void;
  /** Prédiction de mots (undefined = désactivée). */
  prediction?: ReglagePrediction;
  niveau: Niveau;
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

/**
 * Zone de saisie HTML posée exactement sur la zone de texte Konva. Éditable (contentEditable) plutôt qu'un simple champ :
 * des mots peuvent avoir leur couleur, leur gras ou leur soulignement (voir lib/champTexte.ts).
 */
export function EditeurTexte({ texte, pxMm, onChange, onFin, onDeplacer, onRedimensionner, prediction, niveau }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const contenuRef = useRef<Contenu>({ texte: texte.texte, styles: texte.styles });
  const blocRef = useRef(texte);
  blocRef.current = texte;
  const onFinRef = useRef(onFin);
  onFinRef.current = onFin;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const monte = useRef(false);

  const changer = (c: Contenu) => { contenuRef.current = c; setValeur(c.texte); onChangeRef.current(c); };
  /** Réécrit la zone à partir du contenu et remet le curseur (ou la sélection) où il était. */
  const reecrire = (c: Contenu, debut: number | null, fin: number | null = debut) => {
    const el = ref.current;
    if (!el) return;
    ecrireChamp(el, c, blocRef.current);
    if (debut !== null && fin !== null) poserSelection(el, debut, fin);
  };

  useEffect(() => {
    monte.current = true;
    // Focus différé : le mousedown qui a ouvert la zone redonnerait sinon le focus au body (blur → fermeture).
    const t = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      el.focus();
      const n = contenuRef.current.texte.length;
      poserSelection(el, n);
    }, 0);
    return () => {
      clearTimeout(t);
      monte.current = false;
      // iOS ne déclenche pas toujours blur : on valide au démontage. Différé pour ignorer le démontage simulé de StrictMode.
      queueMicrotask(() => { if (!monte.current) onFinRef.current(contenuRef.current); });
    };
  }, []);

  // Écriture initiale, puis à chaque changement de mise en forme du bloc entier (gras, souligné) : les mots sans mise en forme propre la suivent.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sel = document.activeElement === el ? selectionDans(el) : null;
    reecrire(contenuRef.current, sel?.debut ?? null, sel?.fin ?? null);
  }, [texte.couleur, texte.gras, texte.souligne]);

  const inserer_ = (ajout: string) => {
    const el = ref.current;
    if (!el) return;
    const cur = lireChamp(el, blocRef.current);
    const sel = selectionDans(el) ?? { debut: cur.texte.length, fin: cur.texte.length };
    const r = inserer(cur, blocRef.current, sel.debut, sel.fin, ajout);
    changer(r.contenu);
    reecrire(r.contenu, r.curseur);
  };

  // Retour à la ligne : inséré par nous (un simple \n), pas par le navigateur qui créerait des blocs. Le dépôt de texte est refusé.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const avant = (e: InputEvent) => {
      if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') { e.preventDefault(); inserer_('\n'); }
      else if (e.inputType === 'insertFromDrop') e.preventDefault();
    };
    el.addEventListener('beforeinput', avant);
    return () => el.removeEventListener('beforeinput', avant);
  }, []);

  // Couleur, gras et souligné de la barre d'outils : seulement pour les mots sélectionnés, s'il y en a.
  useEffect(() => enregistrerSelectionTexte(c => {
    const el = ref.current;
    if (!el) return false;
    const sel = selectionDans(el);
    if (!sel || sel.debut === sel.fin) return false;
    const cur = lireChamp(el, blocRef.current);
    const styles = appliquerStyle({ ...blocRef.current, texte: cur.texte, styles: cur.styles }, sel.debut, sel.fin, c);
    const suivant: Contenu = { texte: cur.texte, styles };
    changer(suivant);
    reecrire(suivant, sel.debut, sel.fin);
    return true;
  }), []);

  const taillePx = ptVersMm(texte.taillePt) * pxMm;
  const interligne = interligneDe(texte);
  // La zone grandit avec le texte, retours à la ligne automatiques compris.
  const [hauteurPx, setHauteurPx] = useState(taillePx * interligne);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mesurer = () => setHauteurPx(Math.max(el.offsetHeight, taillePx * interligne));
    mesurer();
    const o = new ResizeObserver(mesurer);
    o.observe(el);
    return () => o.disconnect();
  }, [taillePx, interligne]);

  // Les poignées ne doivent jamais couvrir le texte : déplacement au-dessus s'il y a la place, sinon sous le bloc ;
  // largeur de chaque côté, au milieu de la hauteur.
  const gauchePx = texte.x * pxMm;
  const droitePx = (texte.x + texte.largeur) * pxMm;
  const hautTexte = texte.y * pxMm;
  const topPoignee = hautTexte >= POIGNEE + 2 ? hautTexte - POIGNEE - 2 : hautTexte + hauteurPx + 2;
  const milieu = hautTexte + hauteurPx / 2 - POIGNEE / 2;

  const garderFocus = () => ref.current?.focus();

  // --- Prédiction de mots : le moteur propose, l'élève choisit (rien n'est écrit sans son geste) ---
  const [valeur, setValeur] = useState(texte.texte);
  const [caret, setCaret] = useState(texte.texte.length);
  const [moteur, setMoteur] = useState<Moteur | null>(null);
  const actif = prediction !== undefined;
  useEffect(() => {
    if (!actif) return;
    let ok = true;
    void chargerPredicteur().then(m => { if (ok) setMoteur(m); });
    return () => { ok = false; };
  }, [actif]);
  // Le calcul (quelques dizaines de ms) passe en différé : la frappe ne doit jamais attendre les propositions.
  const motTape = motAuCurseur(valeur, caret)?.mot ?? '';
  const motDiffere = useDeferredValue(motTape);
  const propositions = useMemo(() => {
    if (!prediction || !moteur || !motDiffere) return [];
    return moteur.predire({ motEnCours: motDiffere }, optionsMoteur(prediction)).map(p => p.mot);
  }, [moteur, prediction, motDiffere]);
  const majCaret = () => {
    const el = ref.current;
    const s = el ? selectionDans(el) : null;
    if (s) setCaret(s.debut);
  };
  useEffect(() => {
    if (!actif) return;
    document.addEventListener('selectionchange', majCaret);
    return () => document.removeEventListener('selectionchange', majCaret);
  }, [actif]);
  // --- Relecture : l'élève parcourt les mots qui se prononcent comme un autre, et décide mot par mot ---
  const [relecture, setRelecture] = useState<{ texte: string; liste: MotAVerifier[]; i: number } | null>(null);
  const [infoRelecture, setInfoRelecture] = useState<string | null>(null);
  // Pas de relecture en examen si la prononciation est coupée : ce serait l'aide que l'examen retire.
  const relecturePermise = !!moteur && !!prediction && !(prediction.examen && prediction.coupePhonetique);
  // Orthographe évaluée : ces mots ne sont montrés ni par la relecture ni par le correcteur du navigateur.
  const motsBloques = prediction ? listeBloquee(prediction) : undefined;
  const montrerMot = (m: MotAVerifier) => {
    const el = ref.current;
    if (el) { el.focus(); poserSelection(el, m.debut, m.fin); }
  };
  const lancerRelecture = () => {
    const el = ref.current;
    if (!el || !moteur) return;
    const t = lireChamp(el, blocRef.current).texte;
    const liste = moteur.relecteur.relire(t, { motsBloques });
    if (liste.length === 0) { setInfoRelecture('Aucun mot à vérifier.'); setTimeout(() => setInfoRelecture(null), 4000); return; }
    setRelecture({ texte: t, liste, i: 0 });
    montrerMot(liste[0]);
  };
  const allerA = (i: number) => {
    if (!relecture) return;
    if (i >= relecture.liste.length) { setRelecture(null); ref.current?.focus(); return; }
    setRelecture({ ...relecture, i });
    montrerMot(relecture.liste[i]);
  };
  const remplacerEnRelecture = (alt: string) => {
    const el = ref.current;
    if (!el || !relecture) return;
    const m = relecture.liste[relecture.i];
    const cur = lireChamp(el, blocRef.current);
    const res = inserer(cur, blocRef.current, m.debut, m.fin, alt);
    changer(res.contenu);
    reecrire(res.contenu, res.curseur);
    // Les positions changent : on relit le nouveau texte et on reprend après le mot remplacé.
    const liste = moteur?.relecteur.relire(res.contenu.texte, { motsBloques }) ?? [];
    const suite = liste.findIndex(x => x.debut >= m.debut + alt.length);
    if (suite < 0) { setRelecture(null); el.focus(); return; }
    setRelecture({ texte: res.contenu.texte, liste, i: suite });
    montrerMot(liste[suite]);
  };
  // Si l'élève tape pendant la relecture, les positions ne sont plus valables : la relecture se ferme.
  useEffect(() => {
    if (relecture && valeur !== relecture.texte) setRelecture(null);
  }, [valeur, relecture]);

  const choisir = (mot: string) => {
    const el = ref.current;
    if (!el) return;
    const cur = lireChamp(el, blocRef.current);
    const pos = selectionDans(el)?.debut ?? cur.texte.length;
    const r = appliquerProposition(cur.texte, pos, mot);
    if (!r) return;
    // Seule la partie qui change est remplacée : la mise en forme des autres mots est conservée.
    const a = cur.texte;
    let p = 0;
    while (p < a.length && p < r.valeur.length && a[p] === r.valeur[p]) p++;
    let q = 0;
    while (q < a.length - p && q < r.valeur.length - p && a[a.length - 1 - q] === r.valeur[r.valeur.length - 1 - q]) q++;
    const res = inserer(cur, blocRef.current, p, a.length - q, r.valeur.slice(p, r.valeur.length - q));
    changer(res.contenu);
    reecrire(res.contenu, r.caret);
    setCaret(r.caret);
    el.focus();
  };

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
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label="Zone de texte"
      spellCheck={!motsBloques}
      autoCorrect={motsBloques ? 'off' : undefined}
      onInput={() => { const el = ref.current; if (el) { changer(lireChamp(el, blocRef.current)); majCaret(); } }}
      onPaste={e => { e.preventDefault(); inserer_(e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n')); }}
      onDrop={e => e.preventDefault()}
      onBlur={() => onFin(contenuRef.current)}
      onKeyDown={e => {
        if (e.key === 'Escape') { ref.current?.blur(); return; }
        // Alt + 1 à 5 : choisir la proposition correspondante au clavier physique.
        if (e.altKey && /^Digit[1-5]$/.test(e.code)) {
          const mot = propositions[Number(e.code.slice(5)) - 1];
          if (mot) { e.preventDefault(); choisir(mot); }
        }
      }}
      style={{
        position: 'absolute',
        left: gauchePx,
        top: hautTexte,
        width: texte.largeur * pxMm,
        minHeight: taillePx * interligne,
        boxSizing: 'border-box',
        fontFamily: 'Arial, sans-serif',
        fontSize: taillePx,
        lineHeight: interligne,
        textAlign: CSS_ALIGNEMENT[alignementDe(texte)],
        fontWeight: texte.gras ? 'bold' : 'normal',
        // Aperçu du retrait : le navigateur ne décale que la toute première ligne (l'écran définitif le fait pour chaque paragraphe).
        textIndent: texte.retrait ? RETRAIT_MM * pxMm : 0,
        color: texte.couleur,
        background: 'transparent', // on voit la fiche dessous pour bien se placer
        outline: '1px dashed #0f6e56',
        padding: 0,
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere',
        userSelect: 'text',
        WebkitUserSelect: 'text',
        zIndex: 10,
      }}
    />
    <BarrePropositions
      avant={<BarreSymboles niveau={niveau} onSymbole={inserer_} />}
      propositions={propositions}
      examen={prediction?.examen === true}
      onChoisir={choisir}
      onRelire={relecturePermise && valeur.trim() ? lancerRelecture : undefined}
      info={infoRelecture}
      relecture={relecture ? { indice: relecture.i, total: relecture.liste.length, mot: relecture.liste[relecture.i].mot, alternatives: relecture.liste[relecture.i].alternatives } : null}
      onRelectureChoisir={remplacerEnRelecture}
      onRelectureSuivant={() => allerA((relecture?.i ?? 0) + 1)}
      onRelecturePrecedent={() => allerA(Math.max(0, (relecture?.i ?? 0) - 1))}
      onRelectureFermer={() => { setRelecture(null); ref.current?.focus(); }}
    />
    </>
  );
}
