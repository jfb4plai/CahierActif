import type { ReglageTrigo } from './OptionsTrigo';
import type { ReglageAngles } from './OptionsAngles';
import type { ReglageTransformer } from './OptionsTransformer';
import type { ReglageConstruire } from './OptionsConstruire';
import { useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ETAT_INITIAL, type EtatStylet } from '../input/pointerPolicy';
import { nomFichier, partagerOuTelecharger } from '../lib/partage';
import { pxParMm, zoomAjuste, zoomPourOperation } from '../lib/units';
import type { Reglages } from '../lib/reglages';
import { appliquerProfil, libelleProfil, lierProfil, lireProfils, propagerProfil, trierProfils } from '../lib/profils';
import { versCahier } from '../fichier/cahier';
import { annuler, creer, definitif, peutAnnuler, peutRetablir, pousser, retablir, type Historique } from '../model/history';
import { COULEURS_SURLIGNEUR, SURLIGNEUR_EPAISSEUR_MM } from '../lib/couleurs';
import { ALIGNEMENT_DEFAUT, alignementDe, INTERLIGNE_DEFAUT, interligneDe, TAILLE_TEXTE_DEFAUT_PT } from '../model/texte';
import { PhotoIllisibleError, preparerPhotos } from '../lib/photo';
import type { PhotoPrete } from '../lib/fileRecadrage';
import { RecadrerPhotos } from './RecadrerPhotos';
import { ajouterPageVierge, ajouterPagesPhotos, changerFond, deplacerPage, remplacerPhoto, degrouperObjets, epaissirObjets, formaterTextes, grouperObjets, marquerDroites, renommerPoint, modifierAngles, modifierDroites, numeroterGraduees, recolorerObjets, redimensionnerTextes, supprimerObjets } from '../model/ops';
import type { OutilId } from '../model/outils';
import { genreDe, longueurDroite, marqueDe, REGLAGE_DROITE } from '../model/droites';
import type { ReglageDroite } from '../model/droites';
import type { AlignementTexte, CahierDoc, Fond, MarqueDroite, TypeForme, Entete } from '../model/types';
import { aDesPagesTournees } from '../pdf/info';
import { exporterPdf } from '../pdf/export';
import { completerEntete, enteteParDefaut, figerEntete, nettoyerEntete, retenirEntete, texteEntete } from '../lib/entete';
import { estModifiable } from '../model/modifiable';
import { DialogueEntete } from './DialogueEntete';
import urlPoliceSymboles from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url';
import { ouvrirPdf, type PDFDocumentProxy } from '../pdf/pdfjs';
import type { StorageAdapter } from '../storage/adapter';
import { BarreOutils, COULEURS, EPAISSEURS, type PropsOutils } from './BarreOutils';
import { creerMiniature } from '../lib/miniature';
import { creerInstrument, rayonValide, type IdInstrument, type Instrument } from '../model/instruments';
import { RAYON_LISSAGE } from '../model/lissage';
import { borneY, HAUTEUR_LIGNE_CACHE_MM, LIGNES_CACHE_DEFAUT, yInitial, type CacheLigne } from '../model/cacheligne';
import { centrerLoupe, FACTEUR_LOUPE_DEFAUT, type Loupe } from '../model/loupe';
import { BandeauReglages, BarreBas } from './BandeauReglages';
import { VerrouContexte } from './DialogueCode';
import { DialogueFlou } from './DialogueFlou';
import { flouterDoc } from '../lib/flouSource';
import { messageFlouImpossible, objetsTouchesParZone } from '../model/flou';
import type { Boite } from '../model/boites';
import { LARGEUR_COLONNE_PX } from './ColonneOutils';
import { ColonneRepliable, LARGEUR_BANDE_PX } from './ColonneRepliable';
import { usePeek } from './usePeek';
import { IconeUi } from './iconesOutils';
import { ecrireInterface, lireInterface } from '../lib/interface';
import { GestionPages } from './GestionPages';
import { extraireDocument } from '../pdf/extraire';
import { FONDS } from '../model/fonds';
import { PageVue } from './PageVue';
import { Calculatrice } from './Calculatrice';
import { appliquerSurSelection } from '../lib/selectionTexte';
import { CALCULATRICE, estActif, outilsActifs } from '../model/reglageOutils';

type Action = { type: 'commit'; doc: CahierDoc } | { type: 'definitif'; doc: CahierDoc } | { type: 'profil'; doc: CahierDoc } | { type: 'entete'; entete: Entete } | { type: 'annuler' } | { type: 'retablir' };

function reducteur(h: Historique<CahierDoc>, a: Action): Historique<CahierDoc> {
  if (a.type === 'commit') return pousser(h, a.doc);
  // Floutage : l'ancienne version est détruite, Annuler ne doit pas la ramener.
  if (a.type === 'definitif') return definitif(h, a.doc);
  // Changer de profil n'est pas un geste d'écriture : il n'entre pas dans Annuler / Rétablir.
  if (a.type === 'profil') return propagerProfil(h, a.doc);
  if (a.type === 'entete') return figerEntete(h, a.entete);
  return a.type === 'annuler' ? annuler(h) : retablir(h);
}

type Props = { initial: CahierDoc; reglages: Reglages; stockage: StorageAdapter; onFermer: () => void; onReglages: () => void };

export function Editeur({ initial, reglages: reglagesAppareil, stockage, onFermer, onReglages }: Props) {
  const [h, dispatch] = useReducer(reducteur, initial, creer);
  const doc = h.present;
  // Profil lié au document : ses options remplacent celles de l'appareil (colonne et mode d'entrée exceptés). Le profil de l'appareil,
  // s'il existe encore, est plus à jour que la copie gardée dans le document.
  const [profils] = useState(() => trierProfils(lireProfils()));
  const lie = doc.profil;
  const reglagesLie = lie ? (profils.find(p => p.id === lie.id)?.reglages ?? lie.reglages) : null;
  const reglages = useMemo(() => (reglagesLie ? appliquerProfil(reglagesAppareil, reglagesLie) : reglagesAppareil), [reglagesAppareil, reglagesLie]);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [aRecadrer, setARecadrer] = useState<PhotoPrete[] | null>(null);
  // Document de photos : une URL locale par photo pour l'afficher sous les annotations.
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const imagesPhotos = doc.source.type === 'photos' ? doc.source.images : null;
  useEffect(() => {
    if (!imagesPhotos) { setPhotoUrls([]); return; }
    const urls = imagesPhotos.map(i => URL.createObjectURL(new Blob([i.data], { type: i.mime })));
    setPhotoUrls(urls);
    return () => urls.forEach(u => URL.revokeObjectURL(u));
  }, [imagesPhotos]);
  const [pagesOuvert, setPagesOuvert] = useState(false);
  const photosInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  // À l'ouverture d'un document : la main (faire défiler, rien n'est écrit par erreur). Le stylo se choisit ensuite.
  const [outil, setOutil] = useState<OutilId>('main');
  const [couleurEncre, setCouleurEncre] = useState(COULEURS[0].hex);
  const [couleurSurligneur, setCouleurSurligneur] = useState(COULEURS_SURLIGNEUR[0].hex);
  const [epaisseurEncre, setEpaisseurEncre] = useState(EPAISSEURS[1].mm);
  const [formeChoisie, setFormeChoisie] = useState<TypeForme>('rectangle');
  // Marque des points des nouvelles droites : le point par défaut, la croix au choix.
  const [marqueDroite, setMarqueDroite] = useState<MarqueDroite>('point');
  const [reglageDroite, setReglageDroite] = useState<ReglageDroite>(REGLAGE_DROITE);
  const [reglageConstruire, setReglageConstruire] = useState<ReglageConstruire>({ choix: 'milieu', marques: 1 });
  const [reglageTransformer, setReglageTransformer] = useState<ReglageTransformer>({ genre: 'axiale', angle: 90, rapport: 2 });
  const [reglageAngles, setReglageAngles] = useState<ReglageAngles>({ notion: 'adjacents', amplitude: 45, mesures: false, paralleles: true });
  const [reglageTrigo, setReglageTrigo] = useState<ReglageTrigo>({ angle: 30, valeurs: false, radians: false });
  const [selection, setSelection] = useState<{ page: number; ids: string[] } | null>(null);
  const [choixMultiple, setChoixMultiple] = useState(false);
  const [ordreModifier, setOrdreModifier] = useState(0);
  const [modeSurligneur, setModeSurligneur] = useState<'libre' | 'lineaire'>('libre');
  const [epaisseurSurligneur, setEpaisseurSurligneur] = useState(SURLIGNEUR_EPAISSEUR_MM);
  const [taillePtTexte, setTaillePtTexte] = useState(TAILLE_TEXTE_DEFAUT_PT);
  // Mise en forme des nouveaux textes (outil Texte) ; elle vaut aussi pour le texte en cours de saisie.
  const [alignementTexte, setAlignementTexte] = useState<AlignementTexte>(ALIGNEMENT_DEFAUT);
  const [interligneTexte, setInterligneTexte] = useState(INTERLIGNE_DEFAUT);
  const [retraitTexte, setRetraitTexte] = useState(false);
  const [grasTexte, setGrasTexte] = useState(false);
  const [soulignTexte, setSoulignTexte] = useState(false);
  // Mesure des nouveaux angles : cachée par défaut, pour que l'élève mesure d'abord lui-même.
  const [calcOuverte, setCalcOuverte] = useState(false);
  const [mesureAngle, setMesureAngle] = useState(false);
  const [rentrantAngle, setRentrantAngle] = useState(false);
  const surligneur = outil === 'surligneur';
  // Le surligneur a sa palette et son épaisseur fixes ; les autres outils partagent l'encre.
  const couleur = surligneur ? couleurSurligneur : couleurEncre;
  const epaisseur = surligneur ? epaisseurSurligneur : epaisseurEncre;
  // P3 et plus : colonne d'outils à côté de la page ; le zoom de départ fait tenir la page dans la largeur restante.
  // Choix mémorisés : en-tête déplié ou non, colonne repliée ou non.
  const [ui, setUi] = useState(() => lireInterface());
  useEffect(() => { ecrireInterface(ui); }, [ui]);
  const peekEntete = usePeek();
  const avecColonne = reglages.niveau !== 'p1p2';
  const [enteteOuvert, setEnteteOuvert] = useState(false);
  // Code et classe : ceux du profil, sinon ceux retenus sur l'appareil. Un champ déjà écrit dans le document reste tel quel.
  const enteteDefaut = useMemo(() => enteteParDefaut(doc.cree, undefined, { code: reglages.enteteCode, classe: reglages.enteteClasse }), [doc.cree, reglages.enteteCode, reglages.enteteClasse]);
  const enteteVoulu = doc.entete ? completerEntete(doc.entete, enteteDefaut) : enteteDefaut;
  const entete = reglages.entete ? enteteVoulu : undefined;
  // En-tête activé : ce qui est affiché est enregistré dans le document, pour suivre le fichier.
  useEffect(() => {
    if (reglages.entete && (!doc.entete || JSON.stringify(doc.entete) !== JSON.stringify(enteteVoulu))) dispatch({ type: 'entete', entete: enteteDefaut });
  }, [reglages.entete, doc.entete, enteteVoulu, enteteDefaut]);
  const [zoom, setZoom] = useState(() => (avecColonne ? zoomAjuste(window.innerWidth - (ui.colonneRepliee ? LARGEUR_BANDE_PX : LARGEUR_COLONNE_PX) - 48, initial.pages[0]?.largeurMm ?? 210) : 1));
  // Saisie d'une opération : on agrandit la page pour des cases confortables, puis on revient au zoom d'avant.
  // Si l'élève a touché au zoom entre-temps, on respecte son choix et on ne revient pas en arrière.
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const zoomSaisie = useRef<{ avant: number; cible: number } | null>(null);
  const operationOuverte = useCallback((largeurMm: number | null) => {
    if (largeurMm !== null) {
      if (zoomSaisie.current) return;
      const dispo = window.innerWidth - (avecColonne ? LARGEUR_COLONNE_PX : 0) - 48;
      const cible = zoomPourOperation(largeurMm, dispo, zoomRef.current);
      zoomSaisie.current = { avant: zoomRef.current, cible };
      setZoom(cible);
    } else if (zoomSaisie.current) {
      const { avant, cible } = zoomSaisie.current;
      zoomSaisie.current = null;
      if (zoomRef.current === cible) setZoom(avant);
    }
  }, [avecColonne]);
  const [pageActive, setPageActive] = useState(0);
  // Règle et équerre : posées sur la page active, retirées d'un second appui. Elles ne sont pas enregistrées dans le document.
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const basculerInstrument = useCallback((id: IdInstrument) => {
    setInstruments(l => (l.some(i => i.id === id) ? l.filter(i => i.id !== id) : [...l, creerInstrument(id, pageActive, dernier.current.pages[pageActive]?.largeurMm ?? 210)]));
  }, [pageActive]);
  // Loupe : une seule, sur la page active, posée au milieu de ce qu'on voit de la page.
  const [loupe, setLoupe] = useState<Loupe | null>(null);
  const basculerLoupe = useCallback(() => {
    setLoupe(l => {
      if (l) return null;
      const page = dernier.current.pages[pageActive];
      const el = document.querySelector<HTMLElement>(`[data-page-index="${pageActive}"]`);
      if (!page || !el) return null;
      const r = el.getBoundingClientRect();
      const haut = (document.querySelector('[aria-label="Réglages de l’outil"]')?.getBoundingClientRect().bottom ?? 64) + 8;
      const c = centrerLoupe({ left: r.left, top: r.top, width: r.width, height: r.height },
        { gauche: 0, droite: window.innerWidth, haut, bas: window.innerHeight - 100 }, page.largeurMm, page.hauteurMm);
      return { page: pageActive, ...c, facteur: FACTEUR_LOUPE_DEFAUT };
    });
  }, [pageActive]);
  const changerFacteurLoupe = useCallback((facteur: number) => setLoupe(l => (l ? { ...l, facteur } : l)), []);
  const deplacerLoupe = useCallback((c: { x: number; y: number }) => setLoupe(l => (l ? { ...l, ...c } : l)), []);
  // Cache-ligne : un seul, sur la page active, fenêtre posée au milieu de ce qu'on voit de la page.
  const [cache, setCache] = useState<CacheLigne | null>(null);
  const basculerCache = useCallback(() => {
    setCache(c => {
      if (c) return null;
      const page = dernier.current.pages[pageActive];
      const el = document.querySelector<HTMLElement>(`[data-page-index="${pageActive}"]`);
      if (!page || !el) return null;
      const r = el.getBoundingClientRect();
      const haut = (document.querySelector('[aria-label="Réglages de l’outil"]')?.getBoundingClientRect().bottom ?? 64) + 8;
      const y = yInitial({ left: r.left, top: r.top, width: r.width, height: r.height },
        { gauche: 0, droite: window.innerWidth, haut, bas: window.innerHeight - 100 }, page.largeurMm, page.hauteurMm, LIGNES_CACHE_DEFAUT);
      return { page: pageActive, y, lignes: LIGNES_CACHE_DEFAUT };
    });
  }, [pageActive]);
  const changerLignesCache = useCallback((lignes: number) => {
    setCache(c => (c ? { ...c, lignes, y: borneY(c.y, lignes, dernier.current.pages[c.page]?.hauteurMm ?? 297) } : c));
  }, []);
  const deplacerCache = useCallback((sens: 1 | -1) => {
    setCache(c => (c ? { ...c, y: borneY(c.y + sens * HAUTEUR_LIGNE_CACHE_MM, c.lignes, dernier.current.pages[c.page]?.hauteurMm ?? 297) } : c));
  }, []);
  const positionCache = useCallback((y: number) => setCache(c => (c ? { ...c, y } : c)), []);
  const ajusterRayonCompas = useCallback((deltaMm: number) => {
    setInstruments(l => l.map(i => (i.id === 'compas' ? { ...i, rayon: rayonValide((i.rayon ?? 40) + deltaMm) } : i)));
  }, []);
  const majInstrument = useCallback((id: IdInstrument, patch: Partial<Instrument>) => {
    setInstruments(l => l.map(i => (i.id === id ? { ...i, ...patch } : i)));
  }, []);
  const [etatStylet, setEtatStylet] = useState<EtatStylet>(ETAT_INITIAL);
  const [message, setMessage] = useState<{ type: 'erreur' | 'info'; texte: string } | null>(null);

  useEffect(() => {
    if (initial.source.type !== 'pdf') return;
    let vivant = true;
    ouvrirPdf(initial.source.data)
      .then(d => vivant && setPdf(d))
      .catch(() => setMessage({ type: 'erreur', texte: 'Impossible d’afficher ce PDF.' }));
    return () => { vivant = false; };
  }, [initial]);

  const dernier = useRef(doc);
  dernier.current = doc;
  const validations = useRef(new Map<number, () => void>());
  const dernierEnregistre = useRef<CahierDoc | null>(initial);
  // Miniature de la première page pour la liste des documents : calculée à l'ouverture (une fois le rendu fait), puis après chaque
  // sauvegarde. Elle ne touche que la fiche légère du document, jamais le PDF.
  const miniature = useCallback(() => {
    const url = creerMiniature(document.querySelector<HTMLElement>('[data-page-index="0"]'));
    if (url) stockage.enregistrerMiniature(dernier.current.id, url).catch(() => undefined);
  }, [stockage]);
  useEffect(() => {
    const t = setTimeout(miniature, 2000);
    return () => clearTimeout(t);
  }, [miniature]);

  const enregistrer = useCallback(() => {
    const d = dernier.current;
    if (d === dernierEnregistre.current) return;
    dernierEnregistre.current = d;
    stockage.enregistrer(d).then(() => setTimeout(miniature, 100)).catch(() => {
      if (dernierEnregistre.current === d) dernierEnregistre.current = null; // réessayer au prochain déclencheur
      setMessage({ type: 'erreur', texte: 'Sauvegarde impossible (stockage plein ?). Exportez votre travail en fichier .cahier.' });
    });
  }, [stockage, miniature]);

  // Sauvegarde automatique, 800 ms après la dernière modification.
  useEffect(() => {
    if (doc === dernierEnregistre.current) return;
    // Une page vierge est légère : on enregistre plus vite, ce qui réduit la fenêtre de perte à la fermeture. PDF et photos : 800 ms.
    const t = setTimeout(enregistrer, initial.source.type === 'vierge' ? 250 : 800);
    return () => clearTimeout(t);
  }, [doc, enregistrer]);

  // Tout de suite si l'app passe en arrière-plan (iPad : l'onglet peut être tué sans autre avertissement), et à la fermeture.
  // La saisie ouverte (texte, opération…) est d'abord validée : sinon un objet en cours serait perdu.
  useEffect(() => {
    const toutEnregistrer = () => {
      for (const valider of validations.current.values()) valider();
      enregistrer();
    };
    const siCache = () => { if (document.visibilityState === 'hidden') toutEnregistrer(); };
    document.addEventListener('visibilitychange', siCache);
    window.addEventListener('pagehide', toutEnregistrer);
    return () => {
      document.removeEventListener('visibilitychange', siCache);
      window.removeEventListener('pagehide', toutEnregistrer);
      enregistrer();
    };
  }, [enregistrer]);

  // dernier.current tout de suite : une validation de texte suivie d'une fermeture/export dans le même événement doit être vue.
  // Une fonction est appliquée au dernier document : plusieurs validations dans le même événement (deux pages) se cumulent.
  const commit = (maj: CahierDoc | ((d: CahierDoc) => CahierDoc)) => {
    const d = typeof maj === 'function' ? maj(dernier.current) : maj;
    dernier.current = d;
    dispatch({ type: 'commit', doc: d });
  };

  // Outil Flouter : le rectangle tracé attend une confirmation ; rien ne change avant « Flouter ».
  const [flouEnAttente, setFlouEnAttente] = useState<{ page: number; zone: Boite } | null>(null);
  const [flouEtat, setFlouEtat] = useState<{ enCours: boolean; erreur: string | null }>({ enCours: false, erreur: null });
  const monte = useRef(true);
  useEffect(() => { monte.current = true; return () => { monte.current = false; }; }, []);
  const confirmerFlou = async () => {
    if (!flouEnAttente || flouEtat.enCours) return;
    setFlouEtat({ enCours: true, erreur: null });
    for (const valider of validations.current.values()) valider(); // une saisie ouverte entre dans le document avant le flou
    const base = dernier.current;
    try {
      const nouveau = await flouterDoc(base, flouEnAttente.page, flouEnAttente.zone);
      const pdfNeuf = nouveau.source.type === 'pdf' ? await ouvrirPdf(nouveau.source.data) : null;
      if (!monte.current) return; // éditeur fermé pendant le traitement : on n'écrit rien par-dessus
      dernier.current = nouveau;
      dispatch({ type: 'definitif', doc: nouveau });
      if (pdfNeuf) setPdf(pdfNeuf);
      enregistrer(); // tout de suite : l'ancienne version ne doit pas rester dans la sauvegarde automatique
      setFlouEnAttente(null);
      setFlouEtat({ enCours: false, erreur: null });
      setMessage({ type: 'info', texte: 'Zone floutée. Annuler ne revient plus avant ce moment.' });
    } catch {
      if (monte.current) setFlouEtat({ enCours: false, erreur: 'Floutage impossible. Le document n’a pas changé.' });
    }
  };

  // Outils Sélectionner, Formes et Droite : les objets choisis se modifient par la barre (couleur, épaisseur, grouper, supprimer…).
  const outilSelection = outil === 'formes' || outil === 'selectionner' || outil === 'droite' || outil === 'angle';
  const idsChoisis = outilSelection && selection ? selection.ids : [];
  const objetsChoisis = selection ? (doc.pages[selection.page]?.objets ?? []).filter(o => idsChoisis.includes(o.id)) : [];
  const unSeul = objetsChoisis.length === 1 ? objetsChoisis[0] : undefined;
  const estSurligneur = (o: (typeof objetsChoisis)[number]) => o.type === 'trait' && !!o.surligneur;
  const tousSurligneur = objetsChoisis.length > 0 && objetsChoisis.every(estSurligneur);
  const aEpaisseur = objetsChoisis.some(o => o.type === 'forme' || o.type === 'droite' || o.type === 'angle' || (o.type === 'trait' && !o.surligneur));
  const groupesChoisis = new Set(objetsChoisis.map(o => o.groupe));
  const dejaUnGroupe = groupesChoisis.size === 1 && !groupesChoisis.has(undefined); // la sélection est exactement un groupe
  const choisirCouleur = (c: string) => {
    // Des mots sélectionnés dans la zone de texte ouverte : eux seuls changent de couleur.
    if (appliquerSurSelection({ couleur: c })) { setCouleurEncre(c); return; }
    if (surligneur || tousSurligneur) setCouleurSurligneur(c);
    else setCouleurEncre(c);
    if (selection && objetsChoisis.length > 0) commit(recolorerObjets(dernier.current, selection.page, idsChoisis, c, tousSurligneur));
  };
  const choisirEpaisseur = (e: number) => {
    setEpaisseurEncre(e);
    if (selection && aEpaisseur) commit(epaissirObjets(dernier.current, selection.page, idsChoisis, e));
  };
  // Surligneurs choisis : le curseur montre leur épaisseur (si elle est commune), pas celle de l'outil.
  const epaisseursChoisies = new Set(objetsChoisis.filter(estSurligneur).map(o => (o.type === 'trait' ? o.epaisseur : 0)));
  const epaisseurSurligneurAffichee = outil === 'selectionner' && tousSurligneur && epaisseursChoisies.size === 1 ? [...epaisseursChoisies][0] : epaisseurSurligneur;
  const choisirEpaisseurSurligneur = (mm: number) => {
    setEpaisseurSurligneur(mm);
    if (selection && tousSurligneur) commit(epaissirObjets(dernier.current, selection.page, idsChoisis, mm, true));
  };
  // Textes choisis (outil Sélectionner) : leur taille se change ; avec l'outil Texte, elle vaut pour les nouveaux textes.
  const textesChoisis = outil === 'selectionner' ? objetsChoisis.filter(o => o.type === 'texte') : [];
  const taillesChoisies = new Set(textesChoisis.map(o => (o.type === 'texte' ? o.taillePt : 0)));
  const choisirTaille = (pt: number) => {
    if (outil === 'texte') { setTaillePtTexte(pt); return; }
    if (selection && textesChoisis.length > 0) commit(redimensionnerTextes(dernier.current, selection.page, idsChoisis, pt));
  };
  // Mise en forme : textes choisis (outil Sélectionner) ou, avec l'outil Texte, réglage des nouveaux textes et du texte en cours.
  const unTexte = (o: (typeof textesChoisis)[number]) => (o.type === 'texte' ? o : null);
  const alignementsChoisis = new Set(textesChoisis.map(o => { const t = unTexte(o); return t ? alignementDe(t) : 'gauche'; }));
  const interlignesChoisis = new Set(textesChoisis.map(o => { const t = unTexte(o); return t ? interligneDe(t) : INTERLIGNE_DEFAUT; }));
  const retraitsChoisis = new Set(textesChoisis.map(o => { const t = unTexte(o); return !!t?.retrait; }));
  const grasChoisis = new Set(textesChoisis.map(o => !!(o.type === 'texte' && o.gras)));
  const soulignesChoisis = new Set(textesChoisis.map(o => !!(o.type === 'texte' && o.souligne)));
  const appliquerMiseEnForme = (patch: { alignement?: AlignementTexte; interligne?: number; retrait?: boolean; gras?: boolean; souligne?: boolean }) => {
    if (selection && textesChoisis.length > 0) commit(formaterTextes(dernier.current, selection.page, idsChoisis, patch));
  };
  const choisirAlignement = (a: AlignementTexte) => { if (outil === 'texte') setAlignementTexte(a); else appliquerMiseEnForme({ alignement: a }); };
  const choisirInterligne = (n: number) => { if (outil === 'texte') setInterligneTexte(n); else appliquerMiseEnForme({ interligne: n }); };
  const choisirRetrait = (r: boolean) => { if (outil === 'texte') setRetraitTexte(r); else appliquerMiseEnForme({ retrait: r }); };
  const choisirGras = (g: boolean) => { if (appliquerSurSelection({ gras: 'basculer' })) return; if (outil === 'texte') setGrasTexte(g); else appliquerMiseEnForme({ gras: g }); };
  const choisirSouligne = (s: boolean) => { if (appliquerSurSelection({ souligne: 'basculer' })) return; if (outil === 'texte') setSoulignTexte(s); else appliquerMiseEnForme({ souligne: s }); };
  // Angles choisis (outil Sélectionner ou Angle) : leur mesure s'affiche ou non ; avec l'outil Angle, réglage des nouveaux angles.
  const anglesChoisis = objetsChoisis.filter(o => o.type === 'angle');
  const mesuresChoisies = new Set(anglesChoisis.map(o => !!(o.type === 'angle' && o.mesure)));
  const rentrantsChoisis = new Set(anglesChoisis.map(o => !!(o.type === 'angle' && o.rentrant)));
  const choisirMesure = (afficher: boolean) => {
    setMesureAngle(afficher);
    if (selection && anglesChoisis.length > 0) commit(modifierAngles(dernier.current, selection.page, idsChoisis, { mesure: afficher }));
  };
  const choisirRentrant = (r: boolean) => {
    setRentrantAngle(r);
    if (selection && anglesChoisis.length > 0) commit(modifierAngles(dernier.current, selection.page, idsChoisis, { rentrant: r }));
  };
  const gradueesChoisies = objetsChoisis.filter(o => o.type === 'graduee');
  const toutNumerote = gradueesChoisies.length > 0 && gradueesChoisies.every(o => o.type === 'graduee' && !!o.nombres);
  const choisirNombres = (nombres: boolean) => {
    if (selection && gradueesChoisies.length > 0) commit(numeroterGraduees(dernier.current, selection.page, idsChoisis, nombres));
  };
  // Droites choisies (outil Sélectionner ou Droite) : leur marque se change ; avec l'outil Droite, elle vaut pour les nouvelles droites.
  const droitesChoisies = objetsChoisis.filter(o => o.type === 'droite');
  const marquesChoisies = new Set(droitesChoisies.map(o => (o.type === 'droite' ? marqueDe(o) : 'point')));
  const choisirMarque = (m: MarqueDroite) => {
    setMarqueDroite(m);
    if (selection && droitesChoisies.length > 0) commit(marquerDroites(dernier.current, selection.page, idsChoisis, m));
  };
  // Avec l'outil Droite, le type et la longueur préparent le tracé suivant (le précédent est désélectionné, pas transformé).
  const segmentsChoisis = droitesChoisies.filter(o => o.type === 'droite' && genreDe(o) === 'segment');
  const choisirDroite = (r: Partial<ReglageDroite>) => {
    const nouveauTrace = outil === 'droite' && r.mesure === undefined;
    if (outil === 'droite') setReglageDroite(v => ({ ...v, ...r }));
    if (nouveauTrace) setSelection(null);
    else if (selection && droitesChoisies.length > 0) commit(modifierDroites(dernier.current, selection.page, idsChoisis, r));
  };
  const commun = <T,>(valeurs: T[]): T | null => (new Set(valeurs).size === 1 ? valeurs[0] : null);
  const barreDroite = outil === 'droite'
    ? { ...reglageDroite, segment: reglageDroite.genre === 'segment', nouveau: true, onChoisir: choisirDroite }
    : droitesChoisies.length > 0
      ? {
        genre: commun(droitesChoisies.map(o => (o.type === 'droite' ? genreDe(o) : 'droite'))),
        segment: segmentsChoisis.length === droitesChoisies.length,
        mesure: commun(segmentsChoisis.map(o => o.type === 'droite' && !!o.mesure)),
        longueurMm: commun(segmentsChoisis.map(o => (o.type === 'droite' ? Math.round(longueurDroite(o)) : 0))),
        nouveau: false, onChoisir: choisirDroite,
      }
      : undefined;
  const choisirOutil = (o: OutilId) => {
    setOutil(o);
    const refus = o === 'flouter' ? messageFlouImpossible(dernier.current.source) : null;
    if (refus) setMessage({ type: 'info', texte: refus });
    if (o !== 'formes' && o !== 'selectionner' && o !== 'droite' && o !== 'angle' && o !== 'construire') setSelection(null);
    if (o !== 'selectionner') setChoixMultiple(false);
  };
  const supprimerChoisis = () => {
    if (!selection || objetsChoisis.length === 0) return;
    commit(supprimerObjets(dernier.current, selection.page, idsChoisis));
    setSelection(null);
  };
  const grouperChoisis = () => {
    if (selection) commit(grouperObjets(dernier.current, selection.page, idsChoisis));
  };
  const degrouperChoisis = () => {
    if (selection) commit(degrouperObjets(dernier.current, selection.page, idsChoisis));
  };

  // Chaque page inscrit de quoi valider sa saisie ouverte (texte ou objet maths) : appelé de façon synchrone avant
  // export, .cahier et retour, et quand on touche une autre page (une seule saisie ouverte à la fois).
  const inscrireValidation = useCallback((page: number, valider: () => void) => {
    validations.current.set(page, valider);
    return () => {
      if (validations.current.get(page) === valider) validations.current.delete(page);
    };
  }, []);
  const validerAutres = (page: number | null) => {
    for (const [i, valider] of validations.current) if (i !== page) valider();
  };

  // iOS ne déclenche pas toujours blur : on valide explicitement toute saisie ouverte.
  const validerSaisie = () => {
    (document.activeElement as HTMLElement | null)?.blur();
    validerAutres(null);
  };

  // Copie les pages choisies dans un nouveau document de la bibliothèque (même dossier) ; l'original ne bouge pas.
  const extrairePages = async (indices: number[]) => {
    validerSaisie();
    const d = dernier.current;
    const numeros = indices.map(i => i + 1);
    const titre = `${d.titre} (${numeros.length === 1 ? 'page' : 'pages'} ${numeros.join(', ')})`;
    try {
      const nouveau = await extraireDocument(d, indices, titre);
      await stockage.enregistrer(nouveau);
      const dossierId = (await stockage.lister()).find(m => m.id === d.id)?.dossierId;
      if (dossierId) await stockage.deplacer(nouveau.id, dossierId);
      setPagesOuvert(false);
      setMessage({ type: 'info', texte: `Nouveau document « ${titre} » créé : le retrouver dans « Mes documents ».` });
    } catch {
      setMessage({ type: 'erreur', texte: 'L’extraction a échoué. Votre document est intact : réessayez.' });
    }
  };

  const ajouterPhotos = async (fichiers: File[]) => {
    if (fichiers.length === 0) return;
    validerSaisie();
    try {
      const { images, tailles } = await preparerPhotos(fichiers);
      setARecadrer(images.map((image, i) => ({ image, taille: tailles[i] })));
    } catch (e) {
      setMessage({ type: 'erreur', texte: e instanceof PhotoIllisibleError ? e.message : 'Les photos n’ont pas pu être ajoutées. Réessayer.' });
    }
  };

  const finirAjoutPhotos = (photos: PhotoPrete[]) => {
    setARecadrer(null);
    try {
      commit(ajouterPagesPhotos(dernier.current, photos.map(p => p.image), photos.map(p => p.taille)));
    } catch {
      setMessage({ type: 'erreur', texte: 'Les photos n’ont pas pu être ajoutées. Réessayer.' });
    }
  };

  const verrou = useContext(VerrouContexte);
  const fermer = () => {
    validerSaisie();
    // Mode verrouillé : une confirmation évite de quitter le document d'un geste maladroit. Le travail est déjà enregistré.
    if (verrou.actif && !window.confirm('Quitter ce document ? Votre travail est enregistré.')) return;
    onFermer();
  };
  // Réglages : le travail est enregistré en continu ; le code d'adulte (mode verrouillé) est demandé par l'application.
  const ouvrirReglages = () => {
    validerSaisie();
    onReglages();
  };
  // Mode verrouillé : le navigateur demande aussi confirmation si on ferme l'onglet. Une app web ne peut pas l'empêcher
  // vraiment ; la sauvegarde continue évite toute perte.
  useEffect(() => {
    if (!verrou.actif) return;
    const avertir = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', avertir);
    return () => window.removeEventListener('beforeunload', avertir);
  }, [verrou.actif]);

  const exporter = async () => {
    validerSaisie();
    const doc = dernier.current;
    try {
      if (doc.source.type === 'pdf' && (await aDesPagesTournees(doc.source.data))) {
        setMessage({ type: 'info', texte: 'Attention : ce PDF contient des pages tournées, les annotations peuvent être décalées dans l’export.' });
      }
      const enteteExport = reglages.entete ? enteteVoulu : undefined;
      const octets = await exporterPdf({ ...doc, entete: enteteExport }, {
        entete: !!enteteExport,
        policeSymboles: () => fetch(urlPoliceSymboles).then(r => { if (!r.ok) throw new Error('police'); return r.arrayBuffer(); }).then(b => new Uint8Array(b)),
        rendreExpression: o => import('../maths/rasteriser').then(m => m.rasteriserExpression(o)),
      });
      await partagerOuTelecharger(new Blob([new Uint8Array(octets)], { type: 'application/pdf' }), `${nomFichier(doc.titre)}.pdf`);
    } catch {
      setMessage({ type: 'erreur', texte: 'L’export PDF a échoué. Votre travail est conservé : réessayez.' });
    }
  };

  const choisirProfil = async (id: string) => {
    // Mode verrouillé : sans le code, l'élève délierait le profil et retrouverait l'aide retirée.
    if (!(await verrou.demander())) return;
    const p = profils.find(x => x.id === id);
    const { profil: _ancien, ...sans } = dernier.current;
    const d: CahierDoc = p ? { ...sans, profil: lierProfil(p) } : sans;
    dernier.current = d;
    dispatch({ type: 'profil', doc: d });
  };

  const exporterCahier = async () => {
    validerSaisie();
    const doc = dernier.current;
    try {
      await partagerOuTelecharger(await versCahier(doc), `${nomFichier(doc.titre)}.cahier`);
    } catch {
      setMessage({ type: 'erreur', texte: 'L’enregistrement du fichier .cahier a échoué. Réessayez.' });
    }
  };

  const dessine = outil !== 'main' && outil !== 'gomme-objet' && outil !== 'gomme-partielle';
  const proprietes: PropsOutils = {
    niveau: reglages.niveau,
    outil, setOutil: choisirOutil,
    couleur, setCouleur: choisirCouleur,
    epaisseur: epaisseurEncre, setEpaisseur: choisirEpaisseur,
    formeChoisie, setFormeChoisie,
    // Réglages affichés seulement pour les outils qui s'en servent (pas pour Main ni les gommes).
    surligneur: surligneur || (outil === 'selectionner' && tousSurligneur)
      ? { mode: modeSurligneur, setMode: setModeSurligneur, afficherMode: surligneur, epaisseur: epaisseurSurligneurAffichee, setEpaisseur: choisirEpaisseurSurligneur, couleur: couleurSurligneur }
      : undefined,
    mesureAngle: outil === 'angle'
      ? {
        valeur: anglesChoisis.length > 0 && mesuresChoisies.size === 1 ? [...mesuresChoisies][0] : mesureAngle, onChoisir: choisirMesure,
        rentrant: anglesChoisis.length > 0 && rentrantsChoisis.size === 1 ? [...rentrantsChoisis][0] : rentrantAngle, onRentrant: choisirRentrant,
      }
      : anglesChoisis.length > 0
        ? { valeur: mesuresChoisies.size === 1 ? [...mesuresChoisies][0] : null, onChoisir: choisirMesure, rentrant: rentrantsChoisis.size === 1 ? [...rentrantsChoisis][0] : null, onRentrant: choisirRentrant }
        : undefined,
    nombresGraduee: gradueesChoisies.length > 0 ? { valeur: toutNumerote, onChoisir: choisirNombres } : undefined,
    marqueDroite: outil === 'droite'
      ? { valeur: droitesChoisies.length > 0 && marquesChoisies.size === 1 ? [...marquesChoisies][0] : marqueDroite, onChoisir: choisirMarque }
      : droitesChoisies.length > 0 ? { valeur: marquesChoisies.size === 1 ? [...marquesChoisies][0] : null, onChoisir: choisirMarque } : undefined,
    reglageDroite: barreDroite,
    actifs: outilsActifs(reglages.niveau, reglages.outils),
    calculatrice: estActif(CALCULATRICE, reglages.niveau, reglages.outils) ? { ouverte: calcOuverte, basculer: () => setCalcOuverte(o => !o) } : undefined,
    trigo: outil === 'trigo' ? { ...reglageTrigo, onChoisir: r => setReglageTrigo(v => ({ ...v, ...r })) } : undefined,
    figuresAngles: outil === 'figures-angles' ? { ...reglageAngles, onChoisir: r => setReglageAngles(v => ({ ...v, ...r })) } : undefined,
    transformer: outil === 'transformer' ? { ...reglageTransformer, onChoisir: r => setReglageTransformer(v => ({ ...v, ...r })) } : undefined,
    construire: outil === 'construire' ? { ...reglageConstruire, onChoisir: r => setReglageConstruire(v => ({ ...v, ...r })) } : undefined,
    nomPoint: outil === 'selectionner' && unSeul?.type === 'point' && selection
      ? { id: unSeul.id, valeur: unSeul.nom, onChoisir: nom => commit(renommerPoint(dernier.current, selection.page, unSeul.id, nom)) }
      : undefined,
    miseEnForme: outil === 'texte'
      ? { alignement: alignementTexte, interligne: interligneTexte, retrait: retraitTexte, gras: grasTexte, souligne: soulignTexte, onAlignement: choisirAlignement, onInterligne: choisirInterligne, onRetrait: choisirRetrait, onGras: choisirGras, onSouligne: choisirSouligne }
      : textesChoisis.length > 0
        ? {
          alignement: alignementsChoisis.size === 1 ? [...alignementsChoisis][0] : null,
          interligne: interlignesChoisis.size === 1 ? [...interlignesChoisis][0] : null,
          retrait: retraitsChoisis.size === 1 ? [...retraitsChoisis][0] : null,
          gras: grasChoisis.size === 1 ? [...grasChoisis][0] : null,
          souligne: soulignesChoisis.size === 1 ? [...soulignesChoisis][0] : null,
          onAlignement: choisirAlignement, onInterligne: choisirInterligne, onRetrait: choisirRetrait, onGras: choisirGras, onSouligne: choisirSouligne,
        }
        : undefined,
    gardeSaisie: outil === 'texte',
    tailleTexte: outil === 'texte'
      ? { valeur: taillePtTexte, onChoisir: choisirTaille }
      : textesChoisis.length > 0 ? { valeur: taillesChoisies.size === 1 ? [...taillesChoisies][0] : null, onChoisir: choisirTaille } : undefined,
    palette: outil === 'selectionner' ? (objetsChoisis.length > 0 ? (tousSurligneur ? 'surligneur' : 'encre') : null) : !dessine ? null : surligneur ? 'surligneur' : 'encre',
    montrerEpaisseur: outil === 'selectionner' ? aEpaisseur : outil === 'stylo' || outil === 'figure' || outil === 'construire' || outil === 'transformer' || outil === 'figures-angles' || outil === 'trigo' || outil === 'formes' || outil === 'droite' || outil === 'angle',
    selection: outil === 'selectionner' ? {
      nombre: objetsChoisis.length,
      multiple: choixMultiple,
      onMultiple: () => setChoixMultiple(m => !m),
      modifiable: !!unSeul && estModifiable(unSeul),
      peutGrouper: objetsChoisis.length >= 2 && !dejaUnGroupe,
      peutDegrouper: objetsChoisis.some(o => o.groupe !== undefined),
      onModifier: () => setOrdreModifier(n => n + 1),
      onGrouper: grouperChoisis,
      onDegrouper: degrouperChoisis,
      onSupprimer: supprimerChoisis,
    } : undefined,
    fond: doc.pages[pageActive]?.fond ?? 'aucun',
    setFond: f => commit(changerFond(doc, pageActive, f)),
    peutAnnuler: peutAnnuler(h), peutRetablir: peutRetablir(h),
    onAnnuler: () => dispatch({ type: 'annuler' }), onRetablir: () => dispatch({ type: 'retablir' }),
    onReglages: ouvrirReglages,
    zoom, setZoom,
    geometrie: avecColonne ? {
      regle: instruments.some(i => i.id === 'regle'), equerre: instruments.some(i => i.id === 'equerre'),
      rapporteur: instruments.some(i => i.id === 'rapporteur'), compas: instruments.some(i => i.id === 'compas'),
      basculer: basculerInstrument,
      rayonCompas: instruments.find(i => i.id === 'compas')?.rayon ?? null,
      ajusterRayon: ajusterRayonCompas,
      loupe: loupe !== null, facteurLoupe: loupe?.facteur ?? null, changerFacteurLoupe, basculerLoupe,
      cacheLigne: cache !== null, lignesCache: cache?.lignes ?? null, changerLignesCache, deplacerCache, basculerCache,
    } : undefined,
  };
  const pages = (
      <div className={`mx-3 mb-6 mt-3 overflow-auto rounded-2xl bg-[var(--surface2)] py-2 ${avecColonne ? 'min-w-0 flex-1' : ''}`}>
        {doc.pages.map((pg, i) => (
          <div key={i}>
          {/* Fond propre à chaque page, à droite au-dessus d'elle : plus besoin de remonter en haut quand on est sur la page 2 ou 3. */}
          <div className="mx-auto flex items-center justify-end gap-2 px-1 pt-1 text-base" style={{ width: pg.largeurMm * pxParMm(zoom), maxWidth: '100%' }}>
            <label className="flex items-center gap-2">
              <span className="whitespace-nowrap">Page {i + 1} · Fond</span>
              <select className="plai-input min-h-[44px]" aria-label={`Fond de la page ${i + 1}`} value={pg.fond}
                onChange={e => commit(changerFond(doc, i, e.target.value as Fond))}>
                {FONDS.map(f => <option key={f.id} value={f.id}>{f.libelle}</option>)}
              </select>
            </label>
          </div>
          <PageVue
            key={i}
            doc={doc}
            pageIndex={i}
            pxMm={pxParMm(zoom)}
            outil={outil}
            couleur={couleur}
            epaisseur={epaisseur}
            mode={reglages.modeEntree}
            entete={entete ? texteEntete(entete) : undefined}
            etatStylet={etatStylet}
            setEtatStylet={setEtatStylet}
            pdf={pdf}
            niveau={reglages.niveau}
            formeChoisie={formeChoisie}
            marqueDroite={marqueDroite}
            construire={reglageConstruire}
            transformer={reglageTransformer}
            figuresAngles={reglageAngles}
            trigo={reglageTrigo}
            onAngleTrigo={angle => setReglageTrigo(v => ({ ...v, angle }))}
            suggestions={reglages.suggestions !== false}
            prediction={reglages.prediction}
            reglageDroite={reglageDroite}
            mesureAngle={mesureAngle}
            rentrantAngle={rentrantAngle}
            miseEnFormeTexte={{ alignement: alignementTexte, interligne: interligneTexte, retrait: retraitTexte, gras: grasTexte, souligne: soulignTexte }}
            photoUrl={photoUrls[doc.pages[i].origine ?? i]}
            modeSurligneur={modeSurligneur}
            lissage={RAYON_LISSAGE[reglages.lissage]}
            onOperationOuverte={operationOuverte}
            instruments={instruments}
            loupe={loupe && loupe.page === i ? loupe : undefined}
            onLoupe={deplacerLoupe}
            cacheLigne={cache && cache.page === i ? { y: cache.y, lignes: cache.lignes } : undefined}
            onCacheLigne={positionCache}
            onInstrument={majInstrument}
            aimantation={reglages.aimantation}
            taillePtTexte={taillePtTexte}
            onTexteOuvert={t => {
              if (outil !== 'texte') return;
              setTaillePtTexte(t.taillePt);
              setAlignementTexte(alignementDe(t));
              setInterligneTexte(interligneDe(t));
              setRetraitTexte(!!t.retrait);
              setGrasTexte(!!t.gras);
              setSoulignTexte(!!t.souligne);
            }}
            selectionId={(outilSelection || outil === 'construire') && selection?.page === i && selection.ids.length === 1 ? selection.ids[0] : null}
            selectionIds={outilSelection && selection?.page === i ? selection.ids : []}
            choixMultiple={choixMultiple}
            ordreModifier={ordreModifier}
            onSelection={ids => setSelection(ids.length > 0 ? { page: i, ids } : null)}
            onFlou={(pageIndex, zone) => {
              const refus = messageFlouImpossible(dernier.current.source);
              if (refus) { setMessage({ type: 'info', texte: refus }); return; }
              setFlouEtat({ enCours: false, erreur: null });
              setFlouEnAttente({ page: pageIndex, zone });
            }}
            zoneFlou={flouEnAttente?.page === i ? flouEnAttente.zone : null}
            onCommit={commit}
            onActive={() => {
              validerAutres(i);
              setPageActive(i);
            }}
            inscrireValidation={inscrireValidation}
          />
          </div>
        ))}
      </div>
  );

  return (
    <div>
      <div className="carte-flottante relative mx-3 mt-3 p-3">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={fermer}><IconeUi nom="retour" />Retour à mes documents</button>
          <h1 className="min-w-0 flex-1 truncate text-xl font-bold" title={doc.titre}>{doc.titre}</h1>
          {lie && <span className="max-w-[16rem] truncate rounded-full bg-[#e6f2ee] px-3 py-1 text-base font-medium text-[#0f6e56]" title={`Profil de réglages appliqué à ce document : ${lie.libelle}`}>Profil : {lie.libelle}</span>}
          <button type="button" className="plai-btn min-h-[44px]" onClick={exporter} aria-describedby="aide-export-pdf"
            title="Pour rendre le travail ou l’imprimer. Les annotations ne se modifient plus ensuite."><IconeUi nom="telecharger" />Exporter en PDF</button>
          <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={exporterCahier} aria-describedby="aide-export-cahier"
            title="Pour continuer plus tard ou sur un autre appareil. Seul CahierActif le rouvre."><IconeUi nom="fichier" />Enregistrer un fichier .cahier</button>
          <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={ouvrirReglages}
            title="Niveau, mode d’entrée, côté de la colonne d’outils. Le travail est enregistré."><IconeUi nom="reglages" />Réglages</button>
          <button
            type="button"
            className="plai-btn-secondaire min-h-[44px]"
            aria-expanded={ui.enteteDeplie}
            aria-controls="entete-details"
            title={ui.enteteDeplie ? 'Replier les options et les explications' : 'Plus d’options : pages, photos, fond de page'}
            {...peekEntete.liens}
            onClick={() => { peekEntete.fermer(); setUi(u => ({ ...u, enteteDeplie: !u.enteteDeplie })); }}
          >
            <IconeUi nom={ui.enteteDeplie ? 'haut' : 'bas'} />{ui.enteteDeplie ? 'Replier' : 'Plus d’options'}
          </button>
        </div>
        {/* Sélecteurs de fichiers hors du volet : un aperçu qui se ferme ne doit pas les démonter pendant le choix. */}
        {doc.source.type === 'photos' && (
          <>
            {aRecadrer && <RecadrerPhotos photos={aRecadrer} onTermine={finirAjoutPhotos} onAnnuler={() => setARecadrer(null)} />}
            <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={e => { const f = Array.from(e.target.files ?? []); e.target.value = ''; void ajouterPhotos(f); }} />
            <input ref={photosInput} type="file" accept="image/*" multiple hidden onChange={e => { const f = Array.from(e.target.files ?? []); e.target.value = ''; void ajouterPhotos(f); }} />
          </>
        )}
        {(ui.enteteDeplie || peekEntete.peek) && (
          <div
            id="entete-details"
            className={ui.enteteDeplie ? 'mt-3 border-t border-[var(--border)] pt-3' : 'carte-flottante absolute left-0 right-0 top-full z-[60] mt-1 p-3 shadow-2xl ring-1 ring-[var(--border2)]'}
            {...(ui.enteteDeplie ? {} : peekEntete.liens)}
          >
            <div className="flex flex-wrap items-start gap-x-6 gap-y-2">
              <p id="aide-export-pdf" className="max-w-[18rem] text-base text-[var(--text2)]"><strong>Exporter en PDF :</strong> pour rendre le travail ou l’imprimer. Les annotations ne se modifient plus ensuite.</p>
              <p id="aide-export-cahier" className="max-w-[18rem] text-base text-[var(--text2)]"><strong>Fichier .cahier :</strong> pour continuer plus tard ou sur un autre appareil. Seul CahierActif le rouvre.</p>
            </div>
            <div className="mt-3 flex flex-wrap items-start gap-2 border-t border-[var(--border)] pt-3">
              <div className="max-w-[24rem]">
                <label className="flex items-center gap-2 text-base">
                  Profil de réglages
                  <select className="plai-input min-h-[44px] min-w-0 flex-1" value={lie?.id ?? ''} onChange={e => void choisirProfil(e.target.value)} aria-describedby="aide-profil">
                    <option value="">Aucun : réglages de l’appareil</option>
                    {lie && !profils.some(p => p.id === lie.id) && <option value={lie.id}>{lie.libelle} (copie du document)</option>}
                    {profils.map(p => <option key={p.id} value={p.id}>{libelleProfil(p.nom)}</option>)}
                  </select>
                </label>
                <p id="aide-profil" className="mt-1 text-base text-[var(--text2)]">Applique à ce document les options d’un profil (niveau, outils, lissage, prédiction…) à chaque ouverture. Les profils se créent dans Réglages.</p>
              </div>
              <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={() => { validerSaisie(); setPagesOuvert(true); }}><IconeUi nom="pages" />Gérer les pages</button>
              {entete && (
                <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={() => { validerSaisie(); setEnteteOuvert(true); }}>En-tête</button>
              )}
              {doc.source.type === 'photos' && (
                <>
                  <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={() => cameraInput.current?.click()}>Photographier une page</button>
                  <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={() => photosInput.current?.click()}>Ajouter des photos</button>
                </>
              )}
              {doc.source.type === 'vierge' && (
                <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={() => commit(ajouterPageVierge(doc))}>Ajouter une page</button>
              )}
              {avecColonne && (
                <label className="flex items-center gap-2 text-base">
                  Fond de la page
                  <select className="plai-input min-h-[44px]" value={proprietes.fond} onChange={e => proprietes.setFond(e.target.value as Fond)}>
                    {FONDS.map(f => <option key={f.id} value={f.id}>{f.libelle}</option>)}
                  </select>
                </label>
              )}
              {!ui.enteteDeplie && (
                <button type="button" className="plai-btn-secondaire ml-auto min-h-[44px]" onClick={() => { peekEntete.fermer(); setUi(u => ({ ...u, enteteDeplie: true })); }}>
                  Garder déplié
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      {flouEnAttente && (
        <DialogueFlou nbAnnotations={objetsTouchesParZone(doc.pages[flouEnAttente.page].objets, flouEnAttente.zone).length}
          enCours={flouEtat.enCours} erreur={flouEtat.erreur} onConfirmer={() => void confirmerFlou()} onAnnuler={() => setFlouEnAttente(null)} />
      )}
      {message && (
        <div className={message.type === 'erreur' ? 'plai-error' : 'plai-banner'} role="alert">
          {message.texte} <button type="button" className="min-h-[44px] min-w-[44px] underline" onClick={() => setMessage(null)}>Fermer</button>
        </div>
      )}
      {pagesOuvert && (
        <GestionPages doc={doc} pdf={pdf} photoUrls={photoUrls} onDeplacer={(i, delta) => commit(deplacerPage(dernier.current, i, delta))}
          onExtraire={extrairePages} onRedresser={(i, image, taille) => commit(remplacerPhoto(dernier.current, i, image, taille))} onFermer={() => setPagesOuvert(false)} />
      )}
      {enteteOuvert && entete && (
        <DialogueEntete initial={entete} onAnnuler={() => setEnteteOuvert(false)}
          onValider={e => {
            const net = nettoyerEntete(e);
            retenirEntete(net);
            commit(d => ({ ...d, entete: net, modifie: Date.now() }));
            setEnteteOuvert(false);
          }} />
      )}
      {calcOuverte && proprietes.calculatrice && <Calculatrice grand={reglages.niveau === 'p1p2'} onFermer={() => setCalcOuverte(false)} />}
      {avecColonne ? (
        <div className={`flex ${reglages.colonne === 'droite' ? 'flex-row-reverse' : ''}`}>
          <ColonneRepliable {...proprietes} position={reglages.colonne} replie={ui.colonneRepliee} onBasculer={() => setUi(u => ({ ...u, colonneRepliee: !u.colonneRepliee }))} />
          <div className="flex min-w-0 flex-1 flex-col">
            <BandeauReglages {...proprietes} />
            {pages}
            <BarreBas {...proprietes} />
          </div>
        </div>
      ) : (
        <>
          <BarreOutils {...proprietes} />
          {pages}
        </>
      )}
    </div>
  );
}
