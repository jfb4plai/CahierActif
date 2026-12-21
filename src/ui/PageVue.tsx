import { angleTouche, cercleVise, figureTrigo } from '../model/cercleTrigo';
import type { ReglageTrigo } from './OptionsTrigo';
import { supprimerObjets } from '../model/ops';
import { figureAngle } from '../model/figuresAngles';
import type { ReglageAngles } from './OptionsAngles';
import { axiale, centrale, figureDe, homothetie, image, rotation, sortDeLaPage, translation, TRANSFORMATIONS, type Application } from '../model/transformations';
import type { ReglageTransformer } from './OptionsTransformer';
import { cibleDe, construireParPoint, construireSur } from '../model/constructions';
import type { ReglageConstruire } from './OptionsConstruire';
import { choixPour, proposerAlignement, type Suggestion } from '../model/suggestions';
import { nomSuivant } from '../maths/repere';
import { BarreSuggestion } from './BarreSuggestion';
import { PointVue } from './PointVue';
import { pointTouche, recomposerCercle, reconnaitre, type Figure } from '../model/reconnaissance';
import { changerFond } from '../model/ops';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Circle, Group, Layer, Line, Rect, Stage, Text, Transformer } from 'react-konva';
import type Konva from 'konva';
import { decider, type EtatStylet } from '../input/pointerPolicy';
import { SURLIGNEUR_OPACITE } from '../lib/couleurs';
import { ptVersMm, ratioPixelsMax } from '../lib/units';
import { motifFond, type Motif } from '../model/fonds';
import { COTE_MIN_ANGLE_MM, creerAngle, deplacerParSommet } from '../model/angles';
import { creerDroite, poigneesBout, rognerBout, secondPoint } from '../model/droites';
import type { ReglageDroite } from '../model/droites';
import { formeContient, formeDepuisGlisse } from '../model/formes';
import { aimanter, SEUIL_AIMANT_PX } from '../model/aimantation';
import { angleVersPoignee, arc, areteProche, ecartAngle, longueurCm, projeter, type IdInstrument, type Instrument } from '../model/instruments';
import { lisserTrait } from '../model/lissage';
import { effacerPartiel, objetTouche } from '../model/gomme';
import { ajouterObjet, deplacerObjets, membresDuGroupe, modifierObjet, remplacerObjet, supprimerObjet } from '../model/ops';
import { boiteDe, objetSous } from '../model/selection';
import { hauteurTexte, type Boite, type ObjetBoite } from '../model/boites';
import { zoneDepuisPoints } from '../model/flou';
import { bordGaucheTexte, interligneDe, largeurTexteBornee } from '../model/texte';
import { OUTIL_TYPE, type OutilId } from '../model/outils';
import { nouvelId } from '../model/types';
import type { AlignementTexte, CahierDoc, Droite, MarqueDroite, Forme, ModeEntree, Niveau, Objet, ObjetMaths, Point, Texte, TypeForme } from '../model/types';
import { creerFraction } from '../maths/fraction';
import { creerOperation, geometrieOperation, type ParamsOperation } from '../maths/operation';
import { ajouterPoint, caler, creerRepere, type ParamsRepere } from '../maths/repere';
import { estVide } from '../maths/vide';
import type { PDFDocumentProxy } from '../pdf/pdfjs';
import { EditeurTexte } from './EditeurTexte';
import { GradueeVue } from './GradueeVue';
import { estModifiable } from '../model/modifiable';
import { ENTETE_DROITE_MM, ENTETE_HAUT_MM, ENTETE_PT } from '../lib/entete';
import { DialogueGraduee } from './maths/DialogueGraduee';
import { caler as calerGraduee, creerGraduee, fondDeLaDroite } from '../maths/graduee';
import type { ReglagePrediction } from '../lib/reglages';
import { DialogueOperation } from './maths/DialogueOperation';
import type { Contenu } from '../lib/champTexte';
import { GRILLE_FOND } from '../maths/repere';
import { DialogueRepere } from './maths/DialogueRepere';
import { DialogueTableau } from './maths/DialogueTableau';
import { creerTableau } from '../maths/tableau';
import { EditionMaths } from './maths/EditionMaths';
import { FormeMaths } from './maths/Formes';
import { AngleVue } from './AngleVue';
import { TexteVue } from './TexteVue';
import { DroiteVue } from './DroiteVue';
import { FormeVue } from './FormeVue';
import { InstrumentVue } from './InstrumentVue';
import { CacheLigneVue } from './CacheLigneVue';
import { LoupeVue } from './LoupeVue';
import { PdfCanvas } from './PdfCanvas';

type Props = {
  doc: CahierDoc;
  pageIndex: number;
  pxMm: number;
  outil: OutilId;
  couleur: string;
  epaisseur: number;
  mode: ModeEntree;
  etatStylet: EtatStylet;
  setEtatStylet: (e: EtatStylet) => void;
  pdf: PDFDocumentProxy | null;
  niveau: Niveau;
  formeChoisie: TypeForme;
  /** Marque des points des nouvelles droites. */
  marqueDroite: MarqueDroite;
  /** Outil Cercle trigo : angle et affichage ; le toucher sur un cercle posé change l'angle. */
  trigo: ReglageTrigo;
  onAngleTrigo: (angle: number) => void;
  /** Outil Les angles : notion à poser. */
  figuresAngles: ReglageAngles;
  /** Outil Transformer : transformation, angle et rapport. */
  transformer: ReglageTransformer;
  /** Outil Construire : construction choisie et codage. */
  construire: ReglageConstruire;
  /** L'outil Redressé propose des figures (réglage). */
  suggestions: boolean;
  /** Ligne « Code, Classe, Date » en haut à droite (absente : rien). */
  entete?: string;
  /** Prédiction de mots dans les zones de texte (undefined = désactivée). */
  prediction?: ReglagePrediction;
  /** Droite, demi-droite ou segment ; mesure et longueur imposée du segment. */
  reglageDroite: ReglageDroite;
  /** Affiche la mesure des nouveaux angles. */
  mesureAngle: boolean;
  /** Les nouveaux angles sont ceux de plus de 180°. */
  rentrantAngle: boolean;
  /** Mise en forme des nouveaux textes (et du texte en cours de saisie). */
  miseEnFormeTexte: { alignement: AlignementTexte; interligne: number; retrait: boolean; gras: boolean; souligne: boolean };
  /** Document de photos : la photo de cette page, affichée sous les annotations. */
  photoUrl?: string;
  /** Surligneur : « libre » suit le doigt, « lineaire » trace une droite du début à la fin du glissé. */
  modeSurligneur: 'libre' | 'lineaire';
  /** Largeur (mm) de l'opération en cours de saisie, ou null à la fin : l'éditeur agrandit alors la page (voir Editeur). */
  onOperationOuverte?: (largeurMm: number | null) => void;
  /** Cache-ligne posé sur cette page (undefined = aucun) et sa nouvelle position après un déplacement. */
  cacheLigne?: { y: number; lignes: number };
  onCacheLigne: (y: number) => void;
  /** Loupe posée sur cette page (undefined = aucune) et sa nouvelle position après un déplacement. */
  loupe?: { x: number; y: number; facteur: number };
  onLoupe: (centre: { x: number; y: number }) => void;
  /** Instruments posés sur cette page (règle, équerre) et leur mise à jour (déplacement, rotation). */
  instruments: Instrument[];
  onInstrument: (id: IdInstrument, patch: Partial<Instrument>) => void;
  /** Accroche les droites, formes, textes et opérations aux lignes du fond de page (réglage). */
  aimantation: boolean;
  /** Rayon du lissage du trait à main levée (0 = aucun), voir model/lissage.ts. */
  lissage: number;
  /** Taille (points) des nouveaux textes. */
  taillePtTexte: number;
  /** Un bloc existant s'ouvre : le panneau reprend ses réglages. */
  onTexteOuvert: (t: Texte) => void;
  /** Objet sélectionné sur cette page (outils Sélectionner et Formes) : cadre, ou poignées pour une forme. */
  selectionId: string | null;
  /** Change à chaque clic sur « Modifier » : ouvre l'édition de l'objet sélectionné (texte, maths). */
  ordreModifier: number;
  /** Tous les objets choisis sur cette page (un groupe entier compte pour plusieurs). */
  selectionIds: string[];
  /** Mode « Choisir plusieurs » : toucher un objet l'ajoute à la sélection ou l'en retire. */
  choixMultiple: boolean;
  onSelection: (ids: string[]) => void;
  onCommit: (maj: CahierDoc | ((d: CahierDoc) => CahierDoc)) => void;
  /** Outil Flouter : rectangle tracé sur cette page (mm), en attente de confirmation ; `zoneFlou` le garde affiché pendant la confirmation. */
  onFlou: (pageIndex: number, zone: Boite) => void;
  zoneFlou?: Boite | null;
  onActive: () => void;
  inscrireValidation: (page: number, valider: () => void) => () => void;
};

type Edition = { texte: Texte; nouveau: boolean };
// Outil de création posé sur un objet de son type : glisser = déplacer, toucher sans bouger = modifier.
// `selection` : saisi avec l'outil Sélectionner (un premier toucher choisit seulement ; un second ouvre l'édition).
type ObjetSaisi = { objet: Objet; ids: string[]; depart: Point; bouge: boolean; selection: boolean; dejaSelectionne: boolean };
// Droite en cours : premier point `a` posé ; `b` suit le doigt ; `seconde` = le premier point est posé, on attend le second.
type DroiteEnCours = { a: Point; b: Point | null; seconde: boolean };
// Angle en cours : points déjà posés (sommet, puis un point par côté) ; `suiveur` = le point suivant, qui suit le doigt jusqu'au relâchement.
type AngleEnCours = { pts: Point[]; suiveur: Point | null };
// Forme en cours de tracé : le glissé va de `debut` à `fin`.
type TraceForme = { debut: Point; fin: Point };
type EnEditionMaths = { objet: ObjetMaths; nouveau: boolean };
type TypeCree = NonNullable<(typeof OUTIL_TYPE)[OutilId]>;

const RAYON_GOMME = 3; // mm
const RAYON_GOMME_FINE = 2;
const SEUIL_GLISSER = 1.5; // mm : en dessous, c'est un toucher

const CoucheFond = memo(function CoucheFond({ motif }: { motif: Motif }) {
  return (
    <Layer listening={false}>
      {motif.lignes.map((l, i) => (
        <Line key={`l${i}`} points={[l.x1, l.y1, l.x2, l.y2]} stroke={l.couleur} strokeWidth={l.epaisseur} />
      ))}
      {motif.ronds.map((r, i) => (
        <Circle key={`r${i}`} x={r.x} y={r.y} radius={r.r} fill={r.couleur} />
      ))}
    </Layer>
  );
});

type PropsObjets = {
  opacite?: number; // image d'une transformation montrée sans être enregistrée
  objets: Objet[];
  idMasque: string | null;
  idEdition: string | null;
  formesEditables: boolean; // outil Formes : les formes se déplacent d'un glissé
  largeurPage: number; // mm : les droites se prolongent jusqu'aux bords
  hauteurPage: number;
  onDeplace: (o: Objet, node: Konva.Node) => void;
  onTransforme: (o: Forme, node: Konva.Node) => void;
};

const CoucheObjets = memo(function CoucheObjets({ opacite, objets, idMasque, idEdition, formesEditables, largeurPage, hauteurPage, onDeplace, onTransforme }: PropsObjets) {
  return (
    <Layer opacity={opacite} listening={opacite === undefined}>
      {objets.map(o =>
        o.type === 'trait' ? (
          o.points.length === 1 ? (
            <Circle key={o.id} x={o.points[0].x} y={o.points[0].y} radius={o.epaisseur / 2} fill={o.couleur}
              opacity={o.surligneur ? SURLIGNEUR_OPACITE : 1} />
          ) : (
            <Line key={o.id} points={o.points.flatMap(q => [q.x, q.y])} stroke={o.couleur} strokeWidth={o.epaisseur}
              lineCap={o.surligneur ? 'butt' : 'round'} lineJoin="round" hitStrokeWidth={4}
              opacity={o.surligneur ? SURLIGNEUR_OPACITE : 1} />
          )
        ) : o.type === 'droite' ? (
          <DroiteVue key={o.id} o={o} largeur={largeurPage} hauteur={hauteurPage} />
        ) : o.type === 'point' ? (
          <PointVue key={o.id} o={o} />
        ) : o.type === 'angle' ? (
          <Group key={o.id}><AngleVue o={o} /></Group>
        ) : o.type === 'graduee' ? (
          <GradueeVue key={o.id} o={o} />
        ) : o.type === 'forme' ? (
          <FormeVue key={o.id} o={o} draggable={formesEditables} onDragEnd={node => onDeplace(o, node)}
            onTransformEnd={node => onTransforme(o, node)} />
        ) : o.type === 'texte' ? (
          idMasque === o.id ? null : (
            <TexteVue key={o.id} o={o} />
          )
        ) : (
          <FormeMaths key={o.id} o={o} enEdition={idEdition === o.id} draggable={false} onDragEnd={() => undefined} />
        ),
      )}
    </Layer>
  );
});

export function PageVue(p: Props) {
  const page = p.doc.pages[p.pageIndex];
  // Les refs portent la vérité du geste (plusieurs pointermove peuvent arriver entre deux rendus) ; l'état ne sert qu'à redessiner.
  const traitRef = useRef<Point[] | null>(null);
  // Outil Redressé : la proposition en cours, et ce qui peut la nourrir (points, morceaux de cercle, dernier segment).
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const pointsRef = useRef<string[]>([]);
  const morceauxRef = useRef<{ id: string; brut: Point[] }[]>([]);
  const segmentRef = useRef<string | null>(null);
  const oublierSuggestion = () => { setSuggestion(null); pointsRef.current = []; morceauxRef.current = []; segmentRef.current = null; };
  useEffect(() => { if (p.outil !== 'figure') oublierSuggestion(); }, [p.outil]);
  // Outil Construire : droite déjà choisie (parallèle, perpendiculaire) et message d'aide.
  const [enConstruction, setEnConstruction] = useState<{ ref?: string; message: string } | null>(null);
  useEffect(() => setEnConstruction(null), [p.outil, p.construire.choix]);
  // Outil Transformer : figure choisie, points déjà touchés, puis image montrée en transparence (non enregistrée).
  const [enTransfo, setEnTransfo] = useState<{ figure: string; points: Point[]; apercu?: Objet[]; erreur?: string } | null>(null);
  useEffect(() => setEnTransfo(null), [p.outil, p.transformer.genre, p.transformer.angle, p.transformer.rapport]);
  const brouillonRef = useRef<CahierDoc | null>(null); // gommage en cours (un seul « annuler »)
  const [enCours, setEnCours] = useState<Point[] | null>(null);
  const droiteRef = useRef<DroiteEnCours | null>(null);
  const [droiteEnCours, setDroiteEnCours] = useState<DroiteEnCours | null>(null);
  const angleRef = useRef<AngleEnCours | null>(null);
  const [angleEnCours, setAngleEnCours] = useState<AngleEnCours | null>(null);
  const traceFormeRef = useRef<TraceForme | null>(null);
  const [traceForme, setTraceForme] = useState<TraceForme | null>(null);
  const transformeur = useRef<Konva.Transformer>(null);
  const [brouillon, setBrouillon] = useState<CahierDoc | null>(null);
  const [edition, setEdition] = useState<Edition | null>(null);
  // editionRef garantit une seule validation (blur, toucher suivant et démontage peuvent se suivre).
  const editionRef = useRef<Edition | null>(null);
  const valeurTexte = useRef<Contenu>({ texte: '' });
  const pointeurActif = useRef<number | null>(null);
  const objetSaisiRef = useRef<ObjetSaisi | null>(null);
  const [maths, setMaths] = useState<EnEditionMaths | null>(null);
  const mathsRef = useRef<EnEditionMaths | null>(null); // même rôle que editionRef
  const [dialogue, setDialogue] = useState<{ type: 'operation' | 'repere' | 'tableau' | 'graduee'; x: number; y: number } | null>(null);
  // Instruments : déplacement et rotation suivent le pointeur sans repasser par l'éditeur à chaque mouvement ; validés au relâchement.
  type PriseInstrument = {
    mode: 'deplacer' | 'pivoter' | 'tracer' | 'arc';
    id: IdInstrument;
    decalage: Point;
    arete?: { a: Point; b: Point };
    /** Compas : angle de départ de la mine (rad), dernier angle vu et balayage cumulé (signé, plafonné à un tour). */
    arcEnCours?: { centre: Point; rayon: number; depart: number; dernier: number; cumul: number };
  };
  const priseRef = useRef<PriseInstrument | null>(null);
  const [instrumentEnCours, setInstrumentEnCours] = useState<Instrument | null>(null);
  // Deux doigts sur un instrument : le premier le déplace, le second le fait pivoter (selon l'angle entre les deux doigts).
  const doigtsRef = useRef(new Map<number, Point>());
  const rotationRef = useRef<{ second: number; angleDoigts: number; angleInstrument: number; id: IdInstrument } | null>(null);
  const versMm = (ev: PointerEvent): Point => {
    const r = scene.current?.container().getBoundingClientRect();
    return r ? { x: (ev.clientX - r.left) / p.pxMm, y: (ev.clientY - r.top) / p.pxMm } : { x: 0, y: 0 };
  };
  const angleEntreDoigts = (): number | null => {
    const r = rotationRef.current;
    const premier = pointeurActif.current;
    if (!r || premier === null) return null;
    const a = doigtsRef.current.get(premier), b = doigtsRef.current.get(r.second);
    return a && b ? Math.atan2(b.y - a.y, b.x - a.x) : null;
  };
  // Trait fait avec un instrument (bord, compas) : exact, jamais lissé (le lissage rétrécirait un arc).
  const [traitExact, setTraitExact] = useState(false);
  const [longueur, setLongueur] = useState<{ x: number; y: number; texte: string } | null>(null);
  const instrumentsAffiches = p.instruments.filter(i => i.page === p.pageIndex).map(i => (instrumentEnCours && instrumentEnCours.id === i.id ? instrumentEnCours : i));
  const racine = useRef<HTMLDivElement>(null);
  // Un instrument qui vient d'être posé doit se voir : si son pivot est hors de l'écran, on amène la page jusqu'à lui.
  const idsInstruments = instrumentsAffiches.map(i => i.id).join();
  useEffect(() => {
    if (!idsInstruments) return;
    const t = window.setTimeout(() => {
      const cadre = scene.current?.container().getBoundingClientRect();
      const dernier = p.instruments.filter(i => i.page === p.pageIndex).at(-1);
      if (!cadre || !dernier) return;
      const ecranY = cadre.top + dernier.y * p.pxMm;
      const haut = (document.querySelector('[aria-label="Réglages de l’outil"]')?.getBoundingClientRect().bottom ?? 64) + 16;
      if (ecranY < haut || ecranY > window.innerHeight - 120) window.scrollBy({ top: ecranY - (haut + (window.innerHeight - haut) / 3), behavior: 'auto' });
    }, 60);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsInstruments]);
  // Saisie d'une opération : l'éditeur agrandit la page, puis cet effet amène l'opération dans la zone libre de l'écran
  // (sous le bandeau collant, au-dessus du pavé numérique) : une opération posée en bas de page serait sinon cachée par le pavé.
  const operationEnSaisie = maths?.objet.type === 'operation' ? maths.objet.id : null;
  useEffect(() => {
    p.onOperationOuverte?.(operationEnSaisie && mathsRef.current?.objet.type === 'operation' ? geometrieOperation(mathsRef.current.objet).largeur : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [operationEnSaisie]);
  useEffect(() => {
    if (!operationEnSaisie) return;
    const t = window.setTimeout(() => {
      const ed = mathsRef.current;
      const cadre = scene.current?.container().getBoundingClientRect();
      if (!ed || ed.objet.type !== 'operation' || !cadre) return;
      const g = geometrieOperation(ed.objet);
      const haut = cadre.top + ed.objet.y * p.pxMm, bas = haut + g.hauteur * p.pxMm;
      const gauche = cadre.left + ed.objet.x * p.pxMm, droite = gauche + g.largeur * p.pxMm;
      const libreHaut = (document.querySelector('[aria-label="Réglages de l’outil"]')?.getBoundingClientRect().bottom ?? 64) + 12;
      const pave = document.querySelector('[aria-label="Pavé numérique"]')?.getBoundingClientRect().height ?? 320;
      const libreBas = window.innerHeight - pave - 24;
      if (haut < libreHaut || bas > libreBas) {
        // Juste assez pour entrer dans la zone libre, sans cacher le haut de l'opération.
        const dy = haut < libreHaut ? haut - libreHaut : Math.min(bas - libreBas, haut - libreHaut);
        window.scrollBy({ top: dy, behavior: 'auto' });
      }
      const conteneur = racine.current?.closest<HTMLElement>('.overflow-auto');
      if (conteneur) {
        const c = conteneur.getBoundingClientRect();
        if (droite > c.right - 8) conteneur.scrollLeft += droite - c.right + 16;
        else if (gauche < c.left + 8) conteneur.scrollLeft -= c.left - gauche + 16;
      }
    }, 80); // après le rendu du nouveau zoom et l'apparition du pavé
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [operationEnSaisie, p.pxMm]);
  const scene = useRef<Konva.Stage>(null);
  // Les deux premières pages sont montées d'emblée (pas de page blanche au premier affichage).
  const [visible, setVisible] = useState(typeof IntersectionObserver === 'undefined' || p.pageIndex < 2);
  const derniersProps = useRef(p);
  derniersProps.current = p;

  const docAffiche = brouillon ?? p.doc;
  const objets = docAffiche.pages[p.pageIndex].objets;
  // L'objet maths en cours d'édition remplace (ou complète) celui du document : grille et points visibles pendant la saisie.
  const objetsAffiches = !maths ? objets
    : maths.nouveau ? [...objets, maths.objet]
    : objets.map(o => (o.id === maths.objet.id ? maths.objet : o));
  const apercuFlou: Boite | null = p.outil === 'flouter' && traceForme ? zoneDepuisPoints(traceForme.debut, traceForme.fin, page) : p.zoneFlou ?? null;
  const apercuForme = traceForme ? formeDepuisGlisse(p.formeChoisie, traceForme.debut, traceForme.fin, p.couleur, p.epaisseur) : null;
  const fond = useMemo(() => motifFond(page.fond, page.largeurMm, page.hauteurMm), [page.fond, page.largeurMm, page.hauteurMm]);

  const posMm = (e: Konva.KonvaEventObject<PointerEvent>): Point => {
    const q = e.target.getStage()!.getRelativePointerPosition()!;
    return { x: q.x, y: q.y, p: e.evt.pressure || undefined };
  };

  // Aimantation : seulement si le réglage est actif ; le seuil est d'environ 12 px à l'écran quel que soit le zoom.
  const aimante = (q: Point): Point =>
    p.aimantation ? aimanter(q, page.fond, page.largeurMm, page.hauteurMm, SEUIL_AIMANT_PX / p.pxMm) : q;

  const gommer = (d: CahierDoc, q: Point): CahierDoc => {
    const objs = d.pages[p.pageIndex].objets;
    if (p.outil === 'gomme-objet') {
      const cible = [...objs].reverse().find(o => objetTouche(o, q, RAYON_GOMME, d.pages[p.pageIndex]));
      return cible ? supprimerObjet(d, p.pageIndex, cible.id) : d;
    }
    let out = d;
    for (const o of objs) {
      if (o.type === 'trait' && objetTouche(o, q, RAYON_GOMME_FINE)) {
        out = remplacerObjet(out, p.pageIndex, o.id, effacerPartiel(o, q, RAYON_GOMME_FINE, nouvelId));
      }
    }
    return out;
  };

  // touch-action: none bloque le défilement natif : le doigt rejeté (paume, doigt après stylet) fait défiler à la main.
  const defiler = (ev: PointerEvent) => {
    const id = ev.pointerId;
    let x = ev.clientX;
    let y = ev.clientY;
    const boite = racine.current?.parentElement; // défilement horizontal ; le vertical est celui de la fenêtre
    const bouger = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      const dx = m.clientX - x;
      const dy = m.clientY - y;
      x = m.clientX;
      y = m.clientY;
      if (boite) boite.scrollLeft -= dx;
      window.scrollBy({ left: 0, top: -dy, behavior: 'instant' });
    };
    const fin = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      window.removeEventListener('pointermove', bouger);
      window.removeEventListener('pointerup', fin);
      window.removeEventListener('pointercancel', fin);
    };
    window.addEventListener('pointermove', bouger);
    window.addEventListener('pointerup', fin);
    window.addEventListener('pointercancel', fin);
  };

  // Instruments. La poignée pivote ; le corps se déplace (doigt, stylet ou souris) ; un trait de stylo ou de surligneur commencé
  // à moins d'~14 px d'un bord suit ce bord (droit, longueur affichée). Pas pendant une saisie ouverte : celle-ci se ferme d'abord.
  const priseInstrument = (e: Konva.KonvaEventObject<PointerEvent>, tracer: boolean): boolean => {
    if (instrumentsAffiches.length === 0 || editionRef.current || mathsRef.current) return false;
    const nom = e.target.name();
    const q = posMm(e);
    const idDe = () => e.target.getParent()?.getParent()?.getAttr('instrumentId') as IdInstrument | undefined;
    const cible = () => instrumentsAffiches.find(i => i.id === idDe()) ?? null;
    const bande = Math.max(2.5, 14 / p.pxMm);
    if (nom === 'instrument-poignee') {
      const i = cible();
      if (!i) return false;
      priseRef.current = { mode: 'pivoter', id: i.id, decalage: { x: 0, y: 0 } };
      pointeurActif.current = e.evt.pointerId;
      p.onActive();
      return true;
    }
    if (nom === 'instrument-crayon') {
      const i = cible();
      if (!i) return false;
      const rayon = i.rayon ?? 40;
      priseRef.current = {
        mode: 'arc', id: i.id, decalage: { x: 0, y: 0 },
        arcEnCours: { centre: { x: i.x, y: i.y }, rayon, depart: (i.angle * Math.PI) / 180, dernier: (i.angle * Math.PI) / 180, cumul: 0 },
      };
      pointeurActif.current = e.evt.pointerId;
      p.onActive();
      setTraitExact(true);
      return true;
    }
    if (tracer && (p.outil === 'stylo' || p.outil === 'surligneur')) {
      const arete = areteProche(instrumentsAffiches, q, bande);
      if (arete) {
        const origine = projeter(arete.a, arete.b, q).p;
        priseRef.current = { mode: 'tracer', id: arete.instrument.id, decalage: { x: 0, y: 0 }, arete: { a: arete.a, b: arete.b } };
        pointeurActif.current = e.evt.pointerId;
        p.onActive();
        traitRef.current = [origine];
        setTraitExact(true);
        setEnCours(traitRef.current);
        return true;
      }
    }
    if (nom === 'instrument-corps') {
      const i = cible();
      if (!i) return false;
      priseRef.current = { mode: 'deplacer', id: i.id, decalage: { x: q.x - i.x, y: q.y - i.y } };
      pointeurActif.current = e.evt.pointerId;
      doigtsRef.current.clear();
      if (e.evt.pointerType === 'touch') doigtsRef.current.set(e.evt.pointerId, q);
      p.onActive();
      return true;
    }
    return false;
  };

  const suivreInstrument = (q: Point) => {
    const prise = priseRef.current;
    if (!prise) return;
    if (prise.mode === 'tracer' && prise.arete) {
      const debut = traitRef.current?.[0];
      if (!debut) return;
      const fin = projeter(prise.arete.a, prise.arete.b, q).p;
      traitRef.current = [debut, fin];
      setEnCours(traitRef.current);
      setLongueur({ x: fin.x + 2, y: fin.y - 6, texte: longueurCm(Math.hypot(fin.x - debut.x, fin.y - debut.y)) });
      return;
    }
    const base = instrumentsAffiches.find(i => i.id === prise.id);
    if (!base) return;
    if (prise.mode === 'arc' && prise.arcEnCours) {
      const a = prise.arcEnCours;
      const ang = Math.atan2(q.y - a.centre.y, q.x - a.centre.x);
      a.cumul = Math.max(-2 * Math.PI, Math.min(2 * Math.PI, a.cumul + ecartAngle(a.dernier, ang)));
      a.dernier = ang;
      // La mine reste sur le cercle, à l'angle du geste ; l'arc tracé part de l'angle de départ et suit le balayage.
      setInstrumentEnCours({ ...base, angle: ((a.depart + a.cumul) * 180) / Math.PI });
      if (Math.abs(a.cumul) > 0.02) {
        traitRef.current = arc(a.centre, a.rayon, a.depart, a.cumul);
        setEnCours(traitRef.current);
      }
      return;
    }
    setInstrumentEnCours(prise.mode === 'deplacer'
      ? { ...base, x: q.x - prise.decalage.x, y: q.y - prise.decalage.y }
      : { ...base, angle: angleVersPoignee(base, q) });
  };

  const down = (e: Konva.KonvaEventObject<PointerEvent>) => {
    // Second doigt posé pendant qu'un doigt déplace une règle, une équerre ou un rapporteur : on pivote, on ne trace pas.
    const prise = priseRef.current;
    if (prise?.mode === 'deplacer' && prise.id !== 'compas' && e.evt.pointerType === 'touch' && !rotationRef.current
      && pointeurActif.current !== null && e.evt.pointerId !== pointeurActif.current && doigtsRef.current.has(pointeurActif.current)) {
      const base = instrumentsAffiches.find(i => i.id === prise.id);
      if (base) {
        doigtsRef.current.set(e.evt.pointerId, versMm(e.evt));
        rotationRef.current = { second: e.evt.pointerId, angleDoigts: 0, angleInstrument: base.angle, id: prise.id };
        rotationRef.current.angleDoigts = angleEntreDoigts() ?? 0;
        return;
      }
    }
    if (dialogue || pointeurActif.current !== null) return;
    // Politique stylet/doigt d'abord : un pointeur rejeté (paume, doigt après stylet) ne fait que défiler,
    // il ne ferme pas la saisie ouverte et ne place pas de point.
    const { tracer, etat } = decider(p.mode, p.etatStylet, e.evt.pointerType);
    if (etat !== p.etatStylet) p.setEtatStylet(etat);
    if (priseInstrument(e, tracer)) return;
    if (!tracer) {
      if (p.outil !== 'main') defiler(e.evt); // outil Main : le défilement natif s'en charge
      return;
    }
    p.onActive();
    if (editionRef.current) {
      finTexte(valeurTexte.current);
      return;
    }
    if (mathsRef.current) {
      const m = mathsRef.current.objet;
      if (m.type === 'repere') {
        const q = posMm(e);
        const r = ajouterPoint(m, q.x, q.y);
        if (r !== m) { majMaths(r); return; }
      }
      finMaths(m);
      return;
    }
    if (p.outil === 'main') return;
    // Une poignée de la forme sélectionnée : le Transformer de Konva s'en occupe seul.
    // Poignées (Transformer d'une forme, points d'une droite) : Konva s'en occupe seul.
    if (e.target.name() === 'poignee-droite' || ((p.outil === 'formes' || p.outil === 'selectionner') && e.target.getParent()?.className === 'Transformer')) return;
    const q = posMm(e);
    if (p.outil === 'flouter') {
      p.onSelection([]);
      pointeurActif.current = e.evt.pointerId;
      traceFormeRef.current = { debut: q, fin: q };
      return;
    }
    if (p.outil === 'formes') {
      const cible = [...objets].reverse().find(o => o.type === 'forme' && formeContient(o, q, 1));
      if (cible) { p.onSelection([cible.id]); return; } // le glissé qui suit la déplace (Konva)
      p.onSelection([]);
      pointeurActif.current = e.evt.pointerId;
      traceFormeRef.current = { debut: aimante(q), fin: aimante(q) };
      return;
    }
    if (p.outil === 'droite') {
      p.onSelection([]);
      pointeurActif.current = e.evt.pointerId;
      const dr = droiteRef.current;
      // Premier toucher : point A. Toucher suivant : point B, qui suit le doigt jusqu'au relâchement (ajustable).
      droiteRef.current = dr?.seconde ? { ...dr, b: aimante(q) } : { a: aimante(q), b: null, seconde: false };
      setDroiteEnCours(droiteRef.current);
      return;
    }
    if (p.outil === 'trigo') {
      const vise = cercleVise(page.objets, q);
      if (vise) {
        // Point mobile : le même cercle est redessiné avec M dans la direction touchée.
        const angle = angleTouche(vise.centre, q);
        const anciens = page.objets.filter(o => o.groupe === vise.groupe);
        const teinte = anciens.find(o => o.type === 'forme');
        const figure = figureTrigo(vise.centre, { ...p.trigo, angle }, teinte && 'couleur' in teinte ? teinte.couleur : p.couleur, p.epaisseur, vise.groupe);
        p.onCommit(figure.reduce((d, o) => ajouterObjet(d, p.pageIndex, o), supprimerObjets(p.doc, p.pageIndex, anciens.map(o => o.id))));
        p.onAngleTrigo(angle);
        return;
      }
      const borne = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
      const centre = aimante({ x: borne(q.x, 52, page.largeurMm - 52), y: borne(q.y, 72, page.hauteurMm - 80) });
      p.onCommit(figureTrigo(centre, p.trigo, p.couleur, p.epaisseur).reduce((d, o) => ajouterObjet(d, p.pageIndex, o), p.doc));
      return;
    }
    if (p.outil === 'figures-angles') {
      // La figure est centrée sur le toucher, ramenée assez loin des bords pour rester entière.
      const borne = (v: number, max: number) => Math.min(max - 45, Math.max(45, v));
      const f = p.figuresAngles;
      const figure = figureAngle(f.notion, aimante({ x: borne(q.x, page.largeurMm), y: borne(q.y, page.hauteurMm) }), f, p.couleur, p.epaisseur);
      p.onCommit(figure.reduce((d, o) => ajouterObjet(d, p.pageIndex, o), p.doc));
      return;
    }
    if (p.outil === 'transformer') {
      transformerAu(q);
      return;
    }
    if (p.outil === 'construire') {
      construire(q);
      return;
    }
    if (p.outil === 'angle') {
      // Presser l'angle qui vient d'être tracé (choisi) le déplace : pas besoin de changer d'outil.
      const choisi = !angleRef.current && p.selectionId ? objets.find(o => o.id === p.selectionId && o.type === 'angle') : undefined;
      if (choisi && objetTouche(choisi, q, 2.5)) {
        pointeurActif.current = e.evt.pointerId;
        objetSaisiRef.current = { objet: choisi, ids: [choisi.id], depart: q, bouge: false, selection: false, dejaSelectionne: false };
        return;
      }
      p.onSelection([]);
      pointeurActif.current = e.evt.pointerId;
      const an = angleRef.current;
      // Premier toucher : le sommet. Les deux suivants : un point sur chaque côté, qui suit le doigt jusqu'au relâchement (ajustable).
      angleRef.current = an ? { ...an, suiveur: aimante(q) } : { pts: [aimante(q)], suiveur: null };
      setAngleEnCours(angleRef.current);
      return;
    }
    if (p.outil === 'selectionner') {
      const cible = objetSous(objets, q, 2.5, page);
      const membres = cible ? membresDuGroupe(objets, cible.id) : [];
      if (p.choixMultiple) {
        // Mode « Choisir plusieurs » : un toucher ajoute ou retire l'objet (et son groupe) ; rien n'est déplacé.
        if (!cible) return;
        const dejaTous = membres.every(id => p.selectionIds.includes(id));
        p.onSelection(dejaTous ? p.selectionIds.filter(id => !membres.includes(id)) : [...new Set([...p.selectionIds, ...membres])]);
        return;
      }
      if (!cible) { p.onSelection([]); return; }
      // Presser un objet déjà choisi (avec d'autres) déplace toute la sélection ; sinon il devient la sélection (son groupe entier).
      const dansSelection = p.selectionIds.includes(cible.id);
      const ids = dansSelection ? p.selectionIds : membres;
      if (!dansSelection) p.onSelection(membres);
      pointeurActif.current = e.evt.pointerId;
      objetSaisiRef.current = { objet: cible, ids, depart: q, bouge: false, selection: true, dejaSelectionne: dansSelection && ids.length === 1 };
      return;
    }
    const typeOutil = OUTIL_TYPE[p.outil];
    if (typeOutil) {
      const existant = [...objets].reverse().find(o => o.type === typeOutil && objetTouche(o, q, 1)) as Exclude<ObjetBoite, Forme> | undefined;
      if (existant) {
        pointeurActif.current = e.evt.pointerId;
        objetSaisiRef.current = { objet: existant, ids: [existant.id], depart: q, bouge: false, selection: false, dejaSelectionne: false };
      } else {
        creer(typeOutil, aimante(q));
      }
      return;
    }
    if (p.outil === 'stylo' || p.outil === 'surligneur' || p.outil === 'figure') {
      pointeurActif.current = e.evt.pointerId;
      traitRef.current = [q];
      setEnCours(traitRef.current);
    } else if (p.outil === 'gomme-objet' || p.outil === 'gomme-partielle') {
      pointeurActif.current = e.evt.pointerId;
      brouillonRef.current = gommer(p.doc, q);
      setBrouillon(brouillonRef.current);
    }
  };

  const move = (e: Konva.KonvaEventObject<PointerEvent>) => {
    if (doigtsRef.current.has(e.evt.pointerId)) doigtsRef.current.set(e.evt.pointerId, versMm(e.evt));
    const rot = rotationRef.current;
    if (rot && (e.evt.pointerId === rot.second || e.evt.pointerId === pointeurActif.current)) {
      const maintenant = angleEntreDoigts();
      const base = instrumentsAffiches.find(i => i.id === rot.id);
      if (maintenant !== null && base) {
        setInstrumentEnCours({ ...base, angle: (((rot.angleInstrument + (ecartAngle(rot.angleDoigts, maintenant) * 180) / Math.PI) % 360) + 360) % 360 });
      }
      return;
    }
    if (pointeurActif.current === null || e.evt.pointerId !== pointeurActif.current) return;
    const q = posMm(e);
    if (priseRef.current) { suivreInstrument(q); return; }
    const saisi = objetSaisiRef.current;
    if (droiteRef.current) {
      const dr = droiteRef.current;
      // Glissé depuis le premier point : le second suit le doigt (même geste que les formes).
      if (dr.seconde || Math.hypot(q.x - dr.a.x, q.y - dr.a.y) >= SEUIL_GLISSER) droiteRef.current = { ...dr, b: aimante(q) };
      setDroiteEnCours(droiteRef.current);
    } else if (angleRef.current) {
      const an = angleRef.current;
      const dernier = an.pts[an.pts.length - 1];
      // Glissé depuis le sommet : le premier côté suit le doigt (même geste que la droite).
      if (an.suiveur || Math.hypot(q.x - dernier.x, q.y - dernier.y) >= SEUIL_GLISSER) angleRef.current = { ...an, suiveur: aimante(q) };
      setAngleEnCours(angleRef.current);
    } else if (traceFormeRef.current) {
      traceFormeRef.current = { ...traceFormeRef.current, fin: aimante(q) };
      setTraceForme(traceFormeRef.current);
    } else if (saisi) {
      const dx = q.x - saisi.depart.x;
      const dy = q.y - saisi.depart.y;
      if (!saisi.bouge && Math.hypot(dx, dy) < SEUIL_GLISSER) return;
      saisi.bouge = true;
      brouillonRef.current = deplacerObjets(p.doc, p.pageIndex, saisi.ids, dx, dy);
      setBrouillon(brouillonRef.current);
    } else if (traitRef.current) {
      const pts = traitRef.current;
      const der = pts[pts.length - 1];
      if (Math.hypot(q.x - der.x, q.y - der.y) < 0.3) return; // filtre le bruit < 0,3 mm
      // Surligneur linéaire : le trait reste droit, du point de départ au doigt.
      traitRef.current = p.outil === 'surligneur' && p.modeSurligneur === 'lineaire' ? [pts[0], q] : [...pts, q];
      setEnCours(traitRef.current);
    } else if (brouillonRef.current) {
      brouillonRef.current = gommer(brouillonRef.current, q);
      setBrouillon(brouillonRef.current);
    }
  };

  // Fin normale ou annulée (pointercancel) : le trait commencé est conservé.
  const terminer = (pointerId: number) => {
    const rot = rotationRef.current;
    if (rot && pointerId === rot.second) {
      // Second doigt levé : l'angle est validé ; le premier doigt continue de déplacer, depuis sa position actuelle.
      rotationRef.current = null;
      doigtsRef.current.delete(pointerId);
      const base = instrumentsAffiches.find(i => i.id === rot.id);
      const premier = pointeurActif.current !== null ? doigtsRef.current.get(pointeurActif.current) : undefined;
      if (base && instrumentEnCours) p.onInstrument(rot.id, { angle: instrumentEnCours.angle });
      if (base && premier && priseRef.current) priseRef.current = { ...priseRef.current, decalage: { x: premier.x - base.x, y: premier.y - base.y } };
      return;
    }
    if (pointeurActif.current === null || pointerId !== pointeurActif.current) return;
    if (rot) { rotationRef.current = null; doigtsRef.current.clear(); } // premier doigt levé en premier : fin du geste
    pointeurActif.current = null;
    const prise = priseRef.current;
    doigtsRef.current.clear();
    if (prise) {
      priseRef.current = null;
      setLongueur(null);
      if (prise.mode === 'arc') {
        // Un geste de moins d'un degré ne trace rien ; sinon l'arc est validé comme un trait, et la mine reste où le geste s'est arrêté.
        if (instrumentEnCours) p.onInstrument(prise.id, { angle: instrumentEnCours.angle });
        setInstrumentEnCours(null);
        if (!prise.arcEnCours || Math.abs(prise.arcEnCours.cumul) < 0.0175) { traitRef.current = null; setEnCours(null); setTraitExact(false); return; }
      } else if (prise.mode !== 'tracer') {
        if (instrumentEnCours) p.onInstrument(prise.id, { x: instrumentEnCours.x, y: instrumentEnCours.y, angle: instrumentEnCours.angle });
        setInstrumentEnCours(null);
        return;
      }
      // Trait le long d'un bord, ou arc de compas : suit le chemin habituel de validation d'un trait (juste dessous).
    }
    const an = angleRef.current;
    if (an) {
      const sv = an.suiveur;
      const dernier = an.pts[an.pts.length - 1];
      // Un point trop proche du précédent (simple toucher) n'est pas posé : on attend le suivant.
      if (sv && Math.hypot(sv.x - dernier.x, sv.y - dernier.y) >= COTE_MIN_ANGLE_MM) {
        const pts = [...an.pts, sv];
        if (pts.length === 3) {
          const ang = creerAngle(pts[0], pts[1], pts[2], p.couleur, p.epaisseur, p.mesureAngle, p.rentrantAngle);
          if (ang) {
            angleRef.current = null;
            setAngleEnCours(null);
            p.onCommit(ajouterObjet(p.doc, p.pageIndex, ang));
            p.onSelection([ang.id]); // les trois points sont tout de suite ajustables
            return;
          }
          // Côtés presque superposés : le troisième point est refusé, le deuxième reste posé.
          angleRef.current = { pts: pts.slice(0, 2), suiveur: null };
        } else {
          angleRef.current = { pts, suiveur: null };
        }
      } else {
        angleRef.current = { pts: an.pts, suiveur: null };
      }
      setAngleEnCours(angleRef.current);
      return;
    }
    const dr = droiteRef.current;
    if (dr) {
      const d = dr.b ? creerDroite(dr.a, dr.b, p.couleur, p.epaisseur, p.marqueDroite, p.reglageDroite) : null;
      if (d) {
        droiteRef.current = null;
        setDroiteEnCours(null);
        p.onCommit(ajouterObjet(p.doc, p.pageIndex, d));
        p.onSelection([d.id]); // les deux points sont tout de suite ajustables
      } else {
        // Simple toucher (ou second point trop proche du premier) : on attend le second point.
        droiteRef.current = { a: dr.a, b: null, seconde: true };
        setDroiteEnCours(droiteRef.current);
      }
      return;
    }
    const tracee = traceFormeRef.current;
    if (tracee) {
      traceFormeRef.current = null;
      setTraceForme(null);
      if (p.outil === 'flouter') {
        const zone = zoneDepuisPoints(tracee.debut, tracee.fin, page);
        if (zone) p.onFlou(p.pageIndex, zone);
        return;
      }
      const f = formeDepuisGlisse(p.formeChoisie, tracee.debut, tracee.fin, p.couleur, p.epaisseur);
      if (f) {
        p.onCommit(ajouterObjet(p.doc, p.pageIndex, f));
        p.onSelection([f.id]); // poignées tout de suite : ajuster la taille, tourner
      }
      return;
    }
    const saisi = objetSaisiRef.current;
    objetSaisiRef.current = null;
    if (saisi && !saisi.bouge) {
      if (saisi.selection && !saisi.dejaSelectionne) return; // premier toucher : choisir seulement
      if (saisi.objet.type === 'texte') ouvrirEdition({ texte: saisi.objet, nouveau: false });
      else if (estModifiable(saisi.objet)) ouvrirMaths({ objet: saisi.objet, nouveau: false });
      return;
    }
    const trait = traitRef.current;
    const gomme = brouillonRef.current;
    traitRef.current = null;
    setTraitExact(false);
    brouillonRef.current = null;
    setEnCours(null);
    setBrouillon(null);
    if (trait && p.outil === 'figure' && !traitExact) {
      redresser(trait);
    } else if (trait && trait.length > 0) {
      p.onCommit(ajouterObjet(p.doc, p.pageIndex, {
        id: nouvelId(), type: 'trait', points: traitExact ? trait : lisserTrait(trait, p.lissage), couleur: p.couleur, epaisseur: p.epaisseur,
        ...(p.outil === 'surligneur' ? { surligneur: true } : {}),
      }));
    } else if (gomme && gomme !== p.doc) {
      p.onCommit(gomme);
    }
  };
  // Construction validée : la droite qu'elle ajoute est choisie, ses poignées de longueur sont tout de suite à portée.
  const validerConstruction = (apres: CahierDoc) => {
    const avant = new Set(p.doc.pages[p.pageIndex].objets.map(o => o.id));
    const neuve = apres.pages[p.pageIndex].objets.find(o => o.type === 'droite' && !avant.has(o.id));
    p.onCommit(apres);
    if (neuve) p.onSelection([neuve.id]);
  };
  const construire = (q: Point) => {
    const c = p.construire.choix;
    const encre = { couleur: p.couleur, epaisseur: p.epaisseur, marques: p.construire.marques };
    const ref = objets.find(o => o.id === enConstruction?.ref);
    if ((c === 'parallele' || c === 'perpendiculaire') && ref?.type === 'droite') {
      // Un point nommé tout proche attire le toucher : la droite passe alors exactement par lui.
      const proche = objets.find(o => o.type === 'point' && Math.hypot(o.x - q.x, o.y - q.y) <= 3);
      const suite = construireParPoint(p.doc, p.pageIndex, c, ref, proche?.type === 'point' ? { x: proche.x, y: proche.y } : aimante(q), encre);
      if (!suite) { setEnConstruction({ ref: ref.id, message: 'Ce point est sur la droite : toucher un point à côté.' }); return; }
      validerConstruction(suite);
      setEnConstruction(null);
      return;
    }
    const cible = cibleDe(p.doc, p.pageIndex, c, q);
    if (!cible) {
      setEnConstruction({ message: c === 'bissectrice' ? 'Toucher un côté d’un angle tracé avec l’outil Angle.'
        : c === 'parallele' || c === 'perpendiculaire' ? 'Toucher d’abord une droite ou un segment.' : 'Toucher un segment (outil Droite, option Segment).' });
      return;
    }
    if ((c === 'parallele' || c === 'perpendiculaire') && cible.type === 'droite') {
      setEnConstruction({ ref: cible.id, message: 'Toucher maintenant le point de passage.' });
      return;
    }
    validerConstruction(construireSur(p.doc, p.pageIndex, c, cible, encre));
    setEnConstruction(null);
  };

  const transformerAu = (q: Point) => {
    const t = p.transformer;
    const enCoursT = enTransfo && !enTransfo.apercu && objets.some(o => o.id === enTransfo.figure) ? enTransfo : null;
    if (!enCoursT) {
      const cible = objetSous(objets, q, 2.5, page);
      setEnTransfo(cible && figureDe(objets, cible.id).length > 0 ? { figure: cible.id, points: [] } : null);
      return;
    }
    const figure = figureDe(objets, enCoursT.figure);
    // Un point nommé tout proche attire le toucher.
    const proche = objets.find(o => o.type === 'point' && Math.hypot(o.x - q.x, o.y - q.y) <= 3);
    const ici = proche?.type === 'point' ? { x: proche.x, y: proche.y } : aimante(q);
    const montrer = (f: Application, points: Point[]) => setEnTransfo({ figure: enCoursT.figure, points, apercu: image(figure, f, p.couleur) });
    if (t.genre === 'axiale') {
      const axe = [...objets].reverse().find(o => o.type === 'droite' && !figure.includes(o) && objetTouche(o, q, 3, page));
      if (axe?.type === 'droite') montrer(axiale(axe.a, axe.b), []);
      else setEnTransfo({ ...enCoursT, erreur: 'Toucher une droite ou un segment qui ne fait pas partie de la figure.' });
      return;
    }
    if (t.genre === 'translation') {
      if (enCoursT.points.length === 0) setEnTransfo({ ...enCoursT, points: [ici] });
      else montrer(translation(enCoursT.points[0], ici), [...enCoursT.points, ici]);
      return;
    }
    montrer(t.genre === 'centrale' ? centrale(ici) : t.genre === 'rotation' ? rotation(ici, t.angle) : homothetie(ici, t.rapport), [ici]);
  };

  const redresser = (trait: Point[]) => {
    const presents = new Set(p.doc.pages[p.pageIndex].objets.map(o => o.id));
    // Un toucher, même avec un petit dérapage, pose un point nommé.
    const touche = pointTouche(trait);
    if (touche) {
      const noms = p.doc.pages[p.pageIndex].objets.flatMap(o => (o.type === 'point' ? [{ nom: o.nom, x: 0, y: 0 }] : []));
      const q = aimante(touche);
      const point: Objet = { id: nouvelId(), type: 'point', x: q.x, y: q.y, nom: nomSuivant(noms), couleur: p.couleur };
      p.onCommit(ajouterObjet(p.doc, p.pageIndex, point));
      const avant = pointsRef.current.filter(id => presents.has(id));
      pointsRef.current = [...(avant.length >= 4 ? [] : avant), point.id];
      setSuggestion(p.suggestions && pointsRef.current.length >= 2 ? { type: 'points', ids: pointsRef.current } : null);
      return;
    }
    pointsRef.current = [];
    setSuggestion(null);
    const figure = reconnaitre(trait);
    const brut: Objet = { id: nouvelId(), type: 'trait', points: trait, couleur: p.couleur, epaisseur: p.epaisseur };
    // Deux étapes dans l'historique : le trait d'origine, puis la figure. « Annuler » rend donc le geste de l'élève.
    const avecBrut = ajouterObjet(p.doc, p.pageIndex, brut);
    p.onCommit(avecBrut);
    const net = figure && objetDepuisFigure(figure, brut.id);
    const apres = net ? remplacerObjet(avecBrut, p.pageIndex, brut.id, [net]) : avecBrut;
    if (net) p.onCommit(apres);

    if (figure?.type === 'segment' && net?.type === 'droite') {
      const precedent = apres.pages[p.pageIndex].objets.find(o => o.id === segmentRef.current);
      segmentRef.current = net.id;
      morceauxRef.current = [];
      if (p.suggestions && precedent?.type === 'droite') setSuggestion(proposerAlignement(precedent, net));
      return;
    }
    if (figure?.type === 'cercle') { morceauxRef.current = []; return; }
    morceauxRef.current = [...morceauxRef.current.filter(m => presents.has(m.id)), { id: brut.id, brut: trait }].slice(-6);
    if (!p.suggestions) return;
    // Les plus longues suites d'abord : le cercle reprend alors tous les morceaux qui lui appartiennent.
    for (let k = 0; k < morceauxRef.current.length - 1; k++) {
      const suite = morceauxRef.current.slice(k);
      const c = recomposerCercle(suite.map(m => m.brut));
      if (c) { setSuggestion({ type: 'cercle', ids: suite.map(m => m.id), ...c }); return; }
    }
  };

  const objetDepuisFigure = (f: Figure, id: string): Objet | null => {
    if (f.type === 'segment') {
      const d = creerDroite(aimante(f.a), aimante(f.b), p.couleur, p.epaisseur, p.marqueDroite, { genre: 'segment', mesure: false, longueurMm: null });
      return d && { ...d, id };
    }
    if (f.type === 'cercle') {
      const { centre: c, rayon: r } = f;
      const rond = formeDepuisGlisse('rond', { x: c.x - r, y: c.y - r }, { x: c.x + r, y: c.y + r }, p.couleur, p.epaisseur);
      return rond && { ...rond, id };
    }
    return { id, type: 'trait', points: arc(f.centre, f.rayon, f.depart, f.balayage), couleur: p.couleur, epaisseur: p.epaisseur };
  };

  const up = (e: Konva.KonvaEventObject<PointerEvent>) => terminer(e.evt.pointerId);

  const ouvrirEdition = (e: Edition) => {
    editionRef.current = e;
    valeurTexte.current = { texte: e.texte.texte, styles: e.texte.styles };
    setEdition(e);
    if (!e.nouveau) derniersProps.current.onTexteOuvert(e.texte);
  };

  // Peut être appelée après le démontage de la zone : lit les derniers props.
  const finTexte = (contenu: Contenu) => {
    const ed = editionRef.current;
    if (!ed) return;
    editionRef.current = null;
    setEdition(null);
    const { pageIndex, onCommit } = derniersProps.current;
    const { texte, nouveau } = ed;
    const valeur = contenu.texte;
    const avecStyles = contenu.styles ? { styles: contenu.styles } : { styles: undefined };
    if (!valeur.trim()) {
      if (!nouveau) onCommit(doc => supprimerObjet(doc, pageIndex, texte.id));
      return;
    }
    onCommit(doc => (nouveau ? ajouterObjet(doc, pageIndex, { ...texte, texte: valeur, ...avecStyles }) : modifierObjet(doc, pageIndex, texte.id, { ...texte, texte: valeur, ...avecStyles })));
  };

  const ouvrirMaths = (e: EnEditionMaths) => {
    mathsRef.current = e;
    setMaths(e);
  };

  // Ignore une mise à jour tardive (rendu d'expression) arrivant après la fermeture ou pour un autre objet.
  const majMaths = (objet: ObjetMaths) => {
    const ed = mathsRef.current;
    if (!ed || ed.objet.id !== objet.id) return;
    mathsRef.current = { ...ed, objet };
    setMaths(mathsRef.current);
  };

  // Comme finTexte : une seule validation, lit les derniers props. Opération et repère vides sont conservés (estVide).
  const finMaths = (objet: ObjetMaths) => {
    const ed = mathsRef.current;
    if (!ed || ed.objet.id !== objet.id) return;
    mathsRef.current = null;
    setMaths(null);
    const { pageIndex, onCommit } = derniersProps.current;
    if (estVide(objet)) {
      if (!ed.nouveau) onCommit(doc => supprimerObjet(doc, pageIndex, objet.id));
      return;
    }
    onCommit(doc => (ed.nouveau ? ajouterObjet(doc, pageIndex, objet) : remplacerObjet(doc, pageIndex, objet.id, [objet])));
  };

  // Valide la saisie ouverte (texte ou maths) : appelé par l'éditeur avant export / .cahier / retour,
  // quand on touche une autre page, et au démontage. Les refs garantissent une seule validation.
  const validerEdition = () => {
    if (editionRef.current) finTexte(valeurTexte.current);
    if (mathsRef.current) finMaths(mathsRef.current.objet);
  };
  const validerRef = useRef(validerEdition);
  validerRef.current = validerEdition;
  const { inscrireValidation, pageIndex } = p;
  useEffect(() => {
    const desinscrire = inscrireValidation(pageIndex, () => validerRef.current());
    return () => {
      desinscrire();
      // StrictMode : le démontage simulé du premier rendu n'a rien d'ouvert, l'appel est sans effet.
      validerRef.current();
    };
  }, [inscrireValidation, pageIndex]);

  const creer = (type: TypeCree, q: Point) => {
    if (type === 'texte') {
      const largeur = Math.max(20, Math.min(80, page.largeurMm - q.x - 2));
      const x = q.x + largeur > page.largeurMm - 2 ? Math.max(0, page.largeurMm - 2 - largeur) : q.x;
      // Le point touché est le bas de la première ligne : le texte s'écrit juste au-dessus des pointillés.
      const y = Math.max(0, q.y - ptVersMm(p.taillePtTexte) * 1.5);
      ouvrirEdition({ texte: { id: nouvelId(), type: 'texte', x, y, largeur, texte: '', taillePt: p.taillePtTexte, couleur: p.couleur, ...p.miseEnFormeTexte }, nouveau: true });
    } else if (type === 'operation' || type === 'repere' || type === 'tableau' || type === 'graduee') {
      setDialogue({ type, x: q.x, y: q.y });
    } else if (type === 'fraction') {
      ouvrirMaths({ objet: creerFraction(q.x, q.y, p.couleur), nouveau: true });
    } else {
      ouvrirMaths({ objet: { id: nouvelId(), type: 'expression', x: q.x, y: q.y, latex: '', taillePt: 16, couleur: p.couleur, largeurMm: 10, hauteurMm: 8 }, nouveau: true });
    }
  };

  // Page sans PDF ni photo dessous : on peut y ajouter un quadrillage sans rien recouvrir.
  const estVierge = () => {
    const source = p.doc.source;
    const pagesSource = source.type === 'pdf' ? p.pdf?.numPages ?? Infinity : source.type === 'photos' ? source.images.length : 0;
    return (page.origine ?? p.pageIndex) >= pagesSource;
  };

  // Poignées de largeur pendant la saisie : le bord gauche ou droit bouge, la zone reste dans la page et garde une largeur minimale.
  const redimensionnerEdition = (cote: 'gauche' | 'droite', dx: number) => {
    const ed = editionRef.current;
    if (!ed) return;
    const { x, largeur } = ed.texte;
    const nouveau = cote === 'droite' ? { x, largeur: largeurTexteBornee(largeur + dx, x, page.largeurMm) } : bordGaucheTexte(x, largeur, x + dx);
    const suivant = { ...ed, texte: { ...ed.texte, ...nouveau } };
    editionRef.current = suivant;
    setEdition(suivant);
  };

  // Les options de mise en forme changent pendant la saisie : elles valent tout de suite pour le texte en cours.
  const { alignement: alignChoisi, interligne: interChoisi, retrait: retraitChoisi, gras: grasChoisi, souligne: soulignChoisi } = p.miseEnFormeTexte;
  useEffect(() => {
    const ed = editionRef.current;
    if (!ed) return;
    const t = ed.texte;
    if (t.alignement === alignChoisi && t.interligne === interChoisi && !!t.retrait === retraitChoisi && !!t.gras === grasChoisi && !!t.souligne === soulignChoisi) return;
    const suivant = { ...ed, texte: { ...t, alignement: alignChoisi, interligne: interChoisi, retrait: retraitChoisi, gras: grasChoisi, souligne: soulignChoisi } };
    editionRef.current = suivant;
    setEdition(suivant);
  }, [alignChoisi, interChoisi, retraitChoisi, grasChoisi, soulignChoisi]);

  // Idem pour la taille, pour ce bloc seulement ; le bas de la première ligne reste sur les pointillés.
  useEffect(() => {
    const ed = editionRef.current;
    if (!ed || ed.texte.taillePt === p.taillePtTexte) return;
    const t = ed.texte;
    const y = Math.max(0, t.y + ptVersMm(t.taillePt - p.taillePtTexte) * interligneDe(t));
    const suivant = { ...ed, texte: { ...t, taillePt: p.taillePtTexte, y } };
    editionRef.current = suivant;
    setEdition(suivant);
  }, [p.taillePtTexte]);

  const deplacerEdition = (dx: number, dy: number) => {
    const ed = editionRef.current;
    if (!ed) return;
    const suivant = { ...ed, texte: { ...ed.texte, x: ed.texte.x + dx, y: ed.texte.y + dy } };
    editionRef.current = suivant;
    setEdition(suivant);
  };

  // Line : node.x/y = décalage depuis (0,0). Circle et Text : node.x/y = nouvelle position absolue.
  const finDeplacement = useCallback((o: Objet, node: Konva.Node) => {
    const { doc, pageIndex, onCommit } = derniersProps.current;
    if (o.type === 'trait' && o.points.length === 1) {
      onCommit(modifierObjet(doc, pageIndex, o.id, { points: [{ ...o.points[0], x: node.x(), y: node.y() }] }));
      return;
    }
    if (o.type === 'trait') {
      const dx = node.x();
      const dy = node.y();
      node.position({ x: 0, y: 0 });
      onCommit(modifierObjet(doc, pageIndex, o.id, { points: o.points.map(q => ({ ...q, x: q.x + dx, y: q.y + dy })) }));
      return;
    }
    onCommit(modifierObjet(doc, pageIndex, o.id, { x: node.x(), y: node.y() }));
  }, []);

  // Fin d'un redimensionnement ou d'une rotation : la mise à l'échelle de Konva est reportée dans la taille, puis remise à 1.
  const finTransformation = useCallback((o: Forme, node: Konva.Node) => {
    const { doc, pageIndex, onCommit } = derniersProps.current;
    const sx = Math.abs(node.scaleX());
    const sy = Math.abs(node.scaleY());
    node.scale({ x: 1, y: 1 });
    onCommit(modifierObjet(doc, pageIndex, o.id, {
      x: node.x(),
      y: node.y(),
      rotation: node.rotation(),
      largeur: o.largeur > 0 ? Math.max(1, o.largeur * sx) : 0,
      hauteur: o.hauteur > 0 ? Math.max(1, o.hauteur * sy) : 0,
    }));
  }, []);

  // Poignées d'une droite choisie : déplacer un des deux points (la droite suit pendant le glissé).
  const majPoignee = (cle: 'a' | 'b' | 's', node: Konva.Node, id: string) => {
    const orig = p.doc.pages[p.pageIndex].objets.find(o => o.id === id);
    // Angle : glisser le sommet déplace tout l'angle ; glisser le bout d'un côté change l'ouverture.
    if (orig?.type === 'angle' && cle === 's') {
      brouillonRef.current = modifierObjet(p.doc, p.pageIndex, id, deplacerParSommet(orig, { x: node.x(), y: node.y() }));
      setBrouillon(brouillonRef.current);
      return;
    }
    // Déplacer un point d'une droite change sa direction : le raccourcissement (mesuré le long de [AB]) est remis à zéro.
    brouillonRef.current = modifierObjet(p.doc, p.pageIndex, id, { [cle]: { x: node.x(), y: node.y() }, ...(orig?.type === 'droite' ? { tmin: undefined, tmax: undefined } : {}) } as Partial<Droite>);
    setBrouillon(brouillonRef.current);
  };
  const majPoigneeTexte = (cote: 'gauche' | 'droite', node: Konva.Node, id: string) => {
    const orig = p.doc.pages[p.pageIndex].objets.find(o => o.id === id);
    if (!orig || orig.type !== 'texte') return;
    const nouveau = cote === 'droite'
      ? { x: orig.x, largeur: largeurTexteBornee(node.x() - orig.x, orig.x, page.largeurMm) }
      : bordGaucheTexte(orig.x, orig.largeur, node.x());
    node.y(orig.y + hauteurTexte(orig) / 2); // la poignée glisse seulement à l'horizontale
    brouillonRef.current = modifierObjet(p.doc, p.pageIndex, id, nouveau);
    setBrouillon(brouillonRef.current);
  };
  const finPoigneeTexte = (cote: 'gauche' | 'droite', node: Konva.Node, id: string) => {
    majPoigneeTexte(cote, node, id);
    const final = brouillonRef.current;
    brouillonRef.current = null;
    setBrouillon(null);
    if (final) p.onCommit(final);
  };
  // Poignée de bout d'une droite ou d'une demi-droite : raccourcit le trait, la poignée reste sur la droite.
  const majBout = (cote: 'min' | 'max', node: Konva.Node, id: string) => {
    const orig = p.doc.pages[p.pageIndex].objets.find(o => o.id === id);
    if (!orig || orig.type !== 'droite') return;
    const patch = rognerBout(orig, cote, { x: node.x(), y: node.y() }, page.largeurMm, page.hauteurMm);
    const pos = poigneesBout({ ...orig, ...patch }, page.largeurMm, page.hauteurMm).find(q => q.cote === cote);
    if (pos) node.position({ x: pos.x, y: pos.y });
    brouillonRef.current = modifierObjet(p.doc, p.pageIndex, id, patch);
    setBrouillon(brouillonRef.current);
  };
  const finBout = (cote: 'min' | 'max', node: Konva.Node, id: string) => {
    majBout(cote, node, id);
    const final = brouillonRef.current;
    brouillonRef.current = null;
    setBrouillon(null);
    if (final) p.onCommit(final);
  };
  const finPoignee = (cle: 'a' | 'b' | 's', node: Konva.Node, id: string) => {
    majPoignee(cle, node, id);
    const final = brouillonRef.current;
    brouillonRef.current = null;
    setBrouillon(null);
    if (final) p.onCommit(final);
  };

  const w = page.largeurMm * p.pxMm;
  const h = page.hauteurMm * p.pxMm;
  const ratio = ratioPixelsMax(w, h, window.devicePixelRatio || 1);

  // Mémoire iPad : seules les pages proches de l'écran (± une hauteur d'écran) ont leurs canvas.
  useEffect(() => {
    const el = racine.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '100% 0px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!visible && pointeurActif.current !== null) terminer(pointeurActif.current);
    if (!visible && mathsRef.current) finMaths(mathsRef.current.objet);
  }, [visible]);

  // Stage n'a pas de prop pixelRatio : on l'impose au canvas de chaque couche.
  useEffect(() => {
    if (!visible || !scene.current) return;
    for (const l of scene.current.getLayers()) {
      l.getCanvas().setPixelRatio(ratio);
      l.batchDraw();
    }
  }, [visible, ratio]);

  // Un changement d'outil abandonne la droite ou l'angle commencé.
  useEffect(() => {
    if (p.outil !== 'droite') { droiteRef.current = null; setDroiteEnCours(null); }
    if (p.outil !== 'angle') { angleRef.current = null; setAngleEnCours(null); }
  }, [p.outil]);

  // Poignées sur la forme sélectionnée (retrouvée par son id dans la scène).
  const surFormes = p.outil === 'formes';
  const surSelection = surFormes || p.outil === 'selectionner' || p.outil === 'droite' || p.outil === 'angle' || p.outil === 'construire';
  const selectionnee = surSelection && p.selectionId ? objetsAffiches.find(o => o.id === p.selectionId) : undefined;
  const formeSelectionnee = selectionnee?.type === 'forme' ? selectionnee : undefined;
  const droiteSelectionnee = selectionnee?.type === 'droite' ? selectionnee : undefined;
  const angleSelectionne = selectionnee?.type === 'angle' ? selectionnee : undefined;
  // Texte choisi (outil Sélectionner) : deux poignées de largeur au milieu de ses bords gauche et droit.
  const texteSelectionne = p.outil === 'selectionner' && selectionnee?.type === 'texte' && !edition ? selectionnee : undefined;
  // Cadres pointillés : un par objet choisi ; une forme ou une droite seule a ses poignées à la place.
  const objetsChoisis = surSelection ? objetsAffiches.filter(o => p.selectionIds.includes(o.id)) : [];
  const boitesSelection = objetsChoisis
    .filter(o => objetsChoisis.length > 1 || (o.type !== 'forme' && o.type !== 'droite' && o.type !== 'angle'))
    .map(o => ({ id: o.id, ...boiteDe(o) }));
  useEffect(() => {
    const tr = transformeur.current;
    if (!tr) return;
    const noeud = visible && formeSelectionnee ? scene.current?.findOne('#' + formeSelectionnee.id) : undefined;
    tr.nodes(noeud ? [noeud] : []);
    tr.getLayer()?.batchDraw();
  }, [visible, formeSelectionnee]);

  // Bouton « Modifier » de la barre : ouvre l'édition de l'objet sélectionné sur cette page.
  const ordreVu = useRef(p.ordreModifier);
  useEffect(() => {
    if (p.ordreModifier === ordreVu.current) return;
    ordreVu.current = p.ordreModifier;
    const o = selectionnee;
    if (!o) return;
    if (o.type === 'texte') ouvrirEdition({ texte: o, nouveau: false });
    else if (estModifiable(o)) ouvrirMaths({ objet: o, nouveau: false });
  }, [p.ordreModifier]);

  return (
    <div
      ref={racine}
      className="relative mx-auto my-4 bg-white shadow"
      style={{ width: w, height: h, touchAction: p.outil === 'main' ? 'pan-x pan-y' : 'none' }}
      aria-label={`Page ${p.pageIndex + 1}`}
      data-page-index={p.pageIndex}
      onPointerCancel={e => terminer(e.pointerId)}
    >
      {visible && p.pdf && <PdfCanvas pdf={p.pdf} pageIndex={page.origine ?? p.pageIndex} pxMm={p.pxMm} />}
      {visible && p.photoUrl && (
        <img src={p.photoUrl} alt={`Photo de la page ${p.pageIndex + 1}`} draggable={false}
          style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, userSelect: 'none', pointerEvents: 'none' }} />
      )}
      {visible && (
        <Stage
          ref={scene}
          width={w}
          height={h}
          scaleX={p.pxMm}
          scaleY={p.pxMm}
          style={{ position: 'absolute', inset: 0 }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerLeave={up}
        >
          <CoucheFond motif={fond} />
          <CoucheObjets objets={objetsAffiches} idMasque={edition?.texte.id ?? null}
            idEdition={maths?.objet.id ?? null} formesEditables={surFormes} largeurPage={page.largeurMm} hauteurPage={page.hauteurMm} onDeplace={finDeplacement} onTransforme={finTransformation} />
          {p.outil === 'transformer' && enTransfo && (
            <CoucheObjets opacite={0.45} objets={enTransfo.apercu ?? figureDe(objets, enTransfo.figure).map(o => ({ ...o, couleur: '#0f6e56' }))}
              idMasque={null} idEdition={null} formesEditables={false} largeurPage={page.largeurMm} hauteurPage={page.hauteurMm} onDeplace={() => undefined} onTransforme={() => undefined} />
          )}
          <Layer>
            {instrumentsAffiches.map(i => (
              <Group key={i.id} instrumentId={i.id}><InstrumentVue i={i} pxMm={p.pxMm} /></Group>
            ))}
          </Layer>
          <Layer listening={false}>
            {p.entete && <Text x={page.largeurMm - ENTETE_DROITE_MM - 180} y={ENTETE_HAUT_MM} width={180} align="right" text={p.entete} fontFamily="Arial" fontSize={ptVersMm(ENTETE_PT)} fill="#111111" />}
            {longueur && <Text x={longueur.x} y={longueur.y} text={longueur.texte} fontSize={5} fontStyle="bold" fill="#1e3a8a" />}
            {enCours && (
              <Line points={(traitExact ? enCours : lisserTrait(enCours, p.lissage)).flatMap(q => [q.x, q.y])} stroke={p.couleur} strokeWidth={p.epaisseur}
                lineCap={p.outil === 'surligneur' ? 'butt' : 'round'} lineJoin="round" opacity={p.outil === 'surligneur' ? SURLIGNEUR_OPACITE : 1} />
            )}
            {apercuForme && p.outil !== 'flouter' && <FormeVue o={apercuForme} draggable={false} listening={false} />}
            {apercuFlou && <Rect x={apercuFlou.x} y={apercuFlou.y} width={apercuFlou.largeur} height={apercuFlou.hauteur} fill="#1d4ed8" opacity={0.25} stroke="#1d4ed8" strokeWidth={0.6} dash={[3, 2]} listening={false} />}
            {angleEnCours && angleEnCours.pts.length + (angleEnCours.suiveur ? 1 : 0) >= 2 && (() => {
              const [s, a, b] = [...angleEnCours.pts, ...(angleEnCours.suiveur ? [angleEnCours.suiveur] : [])];
              // Un seul côté posé : on montre ce côté ; avec le second, l'angle complet et son arc.
              return b
                ? <Group listening={false}><AngleVue o={{ s, a, b, couleur: p.couleur, epaisseur: p.epaisseur, mesure: p.mesureAngle, rentrant: p.rentrantAngle }} /></Group>
                : <Line points={[s.x, s.y, a.x, a.y]} stroke={p.couleur} strokeWidth={p.epaisseur} lineCap="round" listening={false} />;
            })()}
            {droiteEnCours && (
              <DroiteVue o={{ id: 'apercu', type: 'droite', a: droiteEnCours.a, b: droiteEnCours.b ? secondPoint(droiteEnCours.a, droiteEnCours.b, p.reglageDroite) : droiteEnCours.a, couleur: p.couleur, epaisseur: p.epaisseur, marque: p.marqueDroite,
                genre: p.reglageDroite.genre === 'droite' ? undefined : p.reglageDroite.genre, mesure: p.reglageDroite.mesure && !!droiteEnCours.b }}
                largeur={page.largeurMm} hauteur={page.hauteurMm} />
            )}
          </Layer>
          <Layer listening={false}>
            {boitesSelection.map(b => (
              <Rect key={b.id} x={b.x - 1} y={b.y - 1} width={b.largeur + 2} height={b.hauteur + 2}
                stroke="#0f6e56" strokeWidth={0.6} dash={[2, 1.5]} />
            ))}
          </Layer>
          {texteSelectionne && (
            <Layer>
              {(['gauche', 'droite'] as const).map(cote => (
                <Circle key={cote} name="poignee-droite" x={cote === 'gauche' ? texteSelectionne.x : texteSelectionne.x + texteSelectionne.largeur}
                  y={texteSelectionne.y + hauteurTexte(texteSelectionne) / 2} radius={4}
                  fill="#ffffff" stroke="#0f6e56" strokeWidth={0.6} draggable
                  onDragMove={e => majPoigneeTexte(cote, e.target, texteSelectionne.id)}
                  onDragEnd={e => finPoigneeTexte(cote, e.target, texteSelectionne.id)} />
              ))}
            </Layer>
          )}
          {angleSelectionne && (
            <Layer>
              {(['s', 'a', 'b'] as const).map(cle => (
                <Circle key={cle} name="poignee-droite" x={angleSelectionne[cle].x} y={angleSelectionne[cle].y} radius={3.5}
                  fill="#ffffff" stroke="#0f6e56" strokeWidth={0.6} draggable
                  onDragMove={e => majPoignee(cle, e.target, angleSelectionne.id)}
                  onDragEnd={e => finPoignee(cle, e.target, angleSelectionne.id)} />
              ))}
            </Layer>
          )}
          {droiteSelectionnee && (
            <Layer>
              {/* Outil Construire : seulement la longueur ; les points définissent la construction et ne se déplacent pas ici. */}
              {p.outil !== 'construire' && (['a', 'b'] as const).map(cle => (
                <Circle key={cle} name="poignee-droite" x={droiteSelectionnee[cle].x} y={droiteSelectionnee[cle].y} radius={3.5}
                  fill="#ffffff" stroke="#0f6e56" strokeWidth={0.6} draggable
                  onDragMove={e => majPoignee(cle, e.target, droiteSelectionnee.id)}
                  onDragEnd={e => finPoignee(cle, e.target, droiteSelectionnee.id)} />
              ))}
              {/* Raccourcir le trait : losange orange au bout (par-dessus les ronds des points). */}
              {poigneesBout(droiteSelectionnee, page.largeurMm, page.hauteurMm).map(q => (
                <Rect key={q.cote} name="poignee-droite" x={q.x} y={q.y} width={6} height={6} offsetX={3} offsetY={3} rotation={45}
                  fill="#f97316" stroke="#ffffff" strokeWidth={0.6} draggable
                  onDragMove={e => majBout(q.cote, e.target, droiteSelectionnee.id)}
                  onDragEnd={e => finBout(q.cote, e.target, droiteSelectionnee.id)} />
              ))}
            </Layer>
          )}
          <Layer>
            <Transformer ref={transformeur} rotateEnabled flipEnabled={false} keepRatio={false}
              anchorSize={22} anchorCornerRadius={11} rotateAnchorOffset={30} borderStroke="#0f6e56" anchorStroke="#0f6e56" anchorFill="#ffffff" />
          </Layer>
        </Stage>
      )}
      {p.cacheLigne && <CacheLigneVue pxMm={p.pxMm} y={p.cacheLigne.y} lignes={p.cacheLigne.lignes} hauteurPageMm={page.hauteurMm} onFin={p.onCacheLigne} />}
      {p.loupe && <LoupeVue racine={racine} pxMm={p.pxMm} x={p.loupe.x} y={p.loupe.y} facteur={p.loupe.facteur} pdf={p.pdf} pdfPage={page.origine ?? p.pageIndex} contenu={objetsAffiches} onFin={p.onLoupe} />}
      {edition && <EditeurTexte texte={edition.texte} pxMm={p.pxMm} onChange={v => { valeurTexte.current = v; }} onFin={finTexte} onDeplacer={deplacerEdition} onRedimensionner={redimensionnerEdition} prediction={p.prediction} niveau={p.niveau} />}
      {maths && <EditionMaths o={maths.objet} pxMm={p.pxMm} largeurPage={page.largeurMm} onChange={majMaths} onFin={finMaths} />}
      {(() => {
        const prop = suggestion && p.outil === 'figure' ? choixPour(p.doc, p.pageIndex, suggestion, { couleur: p.couleur, epaisseur: p.epaisseur, marque: p.marqueDroite }) : null;
        return prop && (
          <BarreSuggestion titre={prop.titre} choix={prop.choix} refus={suggestion?.type === 'points' ? 'Non, garder les points' : 'Non, garder mon tracé'}
            onChoisir={c => { p.onCommit(c.appliquer(p.doc)); oublierSuggestion(); }} onRefuser={oublierSuggestion} />
        );
      })()}
      {p.outil === 'transformer' && (() => {
        const def = TRANSFORMATIONS.find(t => t.id === p.transformer.genre)!;
        const apercu = enTransfo?.apercu;
        const titre = apercu
          ? sortDeLaPage(apercu, page.largeurMm, page.hauteurMm) ? 'Image montrée : une partie sort de la page.' : 'Image montrée en transparence : comparer.'
          : enTransfo?.erreur ?? def.consignes[enTransfo ? Math.min(1 + enTransfo.points.length, def.consignes.length - 1) : 0];
        return (
          <BarreSuggestion titre={titre} choix={apercu ? [{ libelle: 'Garder sur la page', appliquer: d => apercu.reduce((acc, o) => ajouterObjet(acc, p.pageIndex, o), d) }] : []}
            refus={apercu ? 'Effacer l’image' : 'Recommencer'} onChoisir={c => { p.onCommit(c.appliquer(p.doc)); setEnTransfo(null); }} onRefuser={() => setEnTransfo(null)} />
        );
      })()}
      {p.outil === 'construire' && enConstruction && (
        <BarreSuggestion titre={enConstruction.message} choix={[]} refus="Fermer" onChoisir={() => {}} onRefuser={() => setEnConstruction(null)} />
      )}
      {dialogue?.type === 'operation' && (
        <DialogueOperation
          niveau={p.niveau}
          onAnnuler={() => setDialogue(null)}
          onValider={(params: ParamsOperation) => {
            setDialogue(null);
            ouvrirMaths({ objet: creerOperation(dialogue.x, dialogue.y, params, p.couleur), nouveau: true });
          }}
        />
      )}
      {dialogue?.type === 'graduee' && (
        <DialogueGraduee
          fond={fondDeLaDroite(page.fond, estVierge())}
          largeurPage={page.largeurMm}
          onAnnuler={() => setDialogue(null)}
          onValider={params => {
            setDialogue(null);
            // Comme le repère : le 0 tombe sur un coin du quadrillage ; une page vierge sans fond devient quadrillée.
            const fond = fondDeLaDroite(page.fond, estVierge());
            const px = GRILLE_FOND[fond]?.px;
            const droite = creerGraduee(dialogue.x, dialogue.y, params, p.couleur, page.largeurMm, params.carreaux && px ? params.carreaux * px : undefined);
            const doc = fond !== page.fond ? changerFond(p.doc, p.pageIndex, fond) : p.doc;
            p.onCommit(ajouterObjet(doc, p.pageIndex, calerGraduee(droite, fond, page.largeurMm, page.hauteurMm)));
          }}
        />
      )}
      {dialogue?.type === 'tableau' && (
        <DialogueTableau
          onAnnuler={() => setDialogue(null)}
          onValider={params => {
            setDialogue(null);
            // Posé dans la page : décalé vers la gauche et vers le haut si le tableau dépasserait.
            const x = Math.max(0, Math.min(dialogue.x, page.largeurMm - 5 - 12 * params.colonnes));
            ouvrirMaths({ objet: creerTableau(x, dialogue.y, params, p.couleur, page.largeurMm), nouveau: true });
          }}
        />
      )}
      {dialogue?.type === 'repere' && (
        <DialogueRepere
          onAnnuler={() => setDialogue(null)}
          onValider={(params: ParamsRepere) => {
            setDialogue(null);
            // L'origine (0 ; 0) tombe sur un coin du quadrillage ; une page vierge sans fond devient quadrillée.
            const fondRepere = page.fond === 'aucun' && estVierge() ? (params.uniteMm === 5 ? 'quadrille5' : 'quadrille10') : page.fond;
            if (fondRepere !== page.fond) p.onCommit(changerFond(p.doc, p.pageIndex, fondRepere));
            const repere = creerRepere(dialogue.x, dialogue.y, params, p.couleur);
            ouvrirMaths({ objet: caler(repere, fondRepere, page.largeurMm, page.hauteurMm), nouveau: true });
          }}
        />
      )}
    </div>
  );
}
