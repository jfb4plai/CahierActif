import { useRef, useState } from 'react';
import { codeValide, creerVerrou, type Verrou } from '../lib/verrou';
import { depuisFichierProfils, ecrireProfils, effaceraitListe, listeNonEnregistree, enregistrerProfil, fusionnerProfils, libelleProfil, lireProfils, nomValide, supprimerProfil, trierProfils, versFichierProfils, type Profil, type ReglagesProfil } from '../lib/profils';
import { VocabulaireChapitre } from './VocabulaireChapitre';
import { nomFichier, partagerOuTelecharger } from '../lib/partage';
import type { PositionColonne, Reglages as R } from '../lib/reglages';
import { LISSAGES, type Lissage } from '../model/lissage';
import { GROUPES } from '../model/outils';
import { ELEMENTS_REGLABLES, defautActif, elaguer, estActif, type ChoixOutils } from '../model/reglageOutils';
import type { ModeEntree, Niveau } from '../model/types';

const NIVEAUX: { id: Niveau; libelle: string; aide: string }[] = [
  { id: 'p1p2', libelle: 'P1-P2', aide: 'Grands boutons, peu d’outils : stylo, gomme, texte.' },
  { id: 'p3p6', libelle: 'P3-P6', aide: 'Tous les outils du fondamental, dont la sélection, le surligneur, les formes et la gomme fine, dans une colonne d’outils.' },
  { id: 'secondaire', libelle: 'Secondaire (S1-S6)', aide: 'Tous les outils, y compris ceux réservés au secondaire dans les prochaines versions.' },
];

const MODES: { id: ModeEntree; libelle: string; aide: string }[] = [
  { id: 'stylet', libelle: 'Tablette avec stylet', aide: 'Dès que le stylet touche l’écran, le doigt ne trace plus : il sert à faire défiler. La paume posée n’écrit pas.' },
  { id: 'souris', libelle: 'Ordinateur ou tablette au doigt', aide: 'La souris, le pavé tactile et le doigt tracent tous. Utilisez l’outil Main pour faire défiler.' },
];

const COLONNES: { id: PositionColonne; libelle: string; aide: string }[] = [
  { id: 'gauche', libelle: 'À gauche', aide: 'Pour écrire de la main droite : la main qui écrit ne cache pas les outils.' },
  { id: 'droite', libelle: 'À droite', aide: 'Pour écrire de la main gauche : la main qui écrit ne cache pas les outils.' },
];

const LISSAGES_TEXTES: Record<Lissage, { libelle: string; aide: string }> = {
  aucun: { libelle: 'Aucun', aide: 'Le trait suit exactement la main, tremblements compris.' },
  leger: { libelle: 'Léger', aide: 'Adoucit les petits tremblements. Les lettres gardent leur forme.' },
  fort: { libelle: 'Fort', aide: 'Adoucit beaucoup : les traits deviennent plus réguliers, mais les petits détails des lettres s’arrondissent.' },
};

type Props = { initial: R | null; onValider: (r: R) => void; onAnnuler?: () => void; verrouActif: boolean; onVerrou: (v: Verrou | null) => void };

export function Reglages({ initial, onValider, onAnnuler, verrouActif, onVerrou }: Props) {
  const [code, setCode] = useState('');
  const [codeBis, setCodeBis] = useState('');
  const [erreurCode, setErreurCode] = useState<string | null>(null);
  const activerVerrou = async () => {
    if (!codeValide(code)) { setErreurCode('Le code a 4 chiffres.'); return; }
    if (code !== codeBis) { setErreurCode('Les deux codes ne sont pas pareils.'); return; }
    onVerrou(await creerVerrou(code));
    setCode(''); setCodeBis(''); setErreurCode(null);
  };
  const [niveau, setNiveau] = useState<Niveau>(initial?.niveau ?? 'p3p6');
  const [mode, setMode] = useState<ModeEntree>(initial?.modeEntree ?? 'stylet');
  const [colonne, setColonne] = useState<PositionColonne>(initial?.colonne ?? 'gauche');
  const [lissage, setLissage] = useState<Lissage>(initial?.lissage ?? 'aucun');
  const [aimantation, setAimantation] = useState(initial?.aimantation ?? false);

  const [suggestions, setSuggestions] = useState(initial?.suggestions ?? true);
  const [entete, setEntete] = useState(initial?.entete ?? false);
  const [enteteCode, setEnteteCode] = useState(initial?.enteteCode ?? '');
  const [enteteClasse, setEnteteClasse] = useState(initial?.enteteClasse ?? '');
  const champsEntete = entete ? { ...(enteteCode.trim() ? { enteteCode: enteteCode.trim() } : {}), ...(enteteClasse.trim() ? { enteteClasse: enteteClasse.trim() } : {}) } : {};
  const [predictionActive, setPredictionActive] = useState(initial?.prediction !== undefined);
  const [examen, setExamen] = useState(initial?.prediction?.examen ?? false);
  const [coupePhonetique, setCoupePhonetique] = useState(initial?.prediction?.coupePhonetique ?? true);
  const [coupeFloue, setCoupeFloue] = useState(initial?.prediction?.coupeFloue ?? false);
  // Vocabulaire du chapitre : porté par les profils seulement (« Valider » ne le garde pas sur l'appareil).
  const [mots, setMots] = useState<string[]>([]);
  const [coupeListe, setCoupeListe] = useState(false);
  const [listeGardee, setListeGardee] = useState<{ mots: string[]; coupeListe: boolean }>({ mots: [], coupeListe: false });
  const peutQuitter = () => !listeNonEnregistree({ mots, coupeListe }, listeGardee)
    || window.confirm('La liste de mots ou sa case « orthographe évaluée » n’est pas enregistrée dans un profil et sera perdue. Quitter quand même ?');
  // Choix d'outils : seulement ce qui s'écarte du défaut du niveau.
  const [choixOutils, setChoixOutils] = useState<ChoixOutils>(initial?.outils ?? {});

  // Profils : les options ci-dessus, enregistrées sous un nom. Ils sont gardés tout de suite, sans attendre « Valider ».
  const [profils, setProfils] = useState<Profil[]>(() => trierProfils(lireProfils()));
  const [nomMatiere, setNomMatiere] = useState('');
  const [nomChapitre, setNomChapitre] = useState('');
  const [nomEvaluation, setNomEvaluation] = useState('');
  const [nomPrenom, setNomPrenom] = useState('');
  const [infoProfil, setInfoProfil] = useState<{ type: 'ok' | 'erreur'; texte: string } | null>(null);
  const importProfils = useRef<HTMLInputElement>(null);
  const nomSaisi = { prenom: nomPrenom, matiere: nomMatiere, chapitre: nomChapitre, evaluation: nomEvaluation };
  const reglagesCourants = (): ReglagesProfil => ({ niveau, lissage, aimantation, suggestions, ...(entete ? { entete } : {}), ...champsEntete, ...(predictionActive ? { prediction: { examen, coupePhonetique, coupeFloue, ...(mots.length > 0 ? { mots } : {}), ...(coupeListe && mots.length > 0 ? { coupeListe } : {}) } } : {}), ...(elaguer(choixOutils, niveau) ? { outils: elaguer(choixOutils, niveau) } : {}) });
  const garderProfils = (l: Profil[]) => { const t = trierProfils(l); ecrireProfils(t); setProfils(t); };
  const enregistrerCommeProfil = () => {
    if (!nomValide(nomSaisi)) { setInfoProfil({ type: 'erreur', texte: 'Indiquer au moins la matière et le chapitre : sans eux, le profil sera introuvable plus tard.' }); return; }
    if (effaceraitListe(profils, nomSaisi, reglagesCourants()) && !window.confirm('Ce profil a une liste de mots. La remplacer par une liste vide ?')) return;
    const r = enregistrerProfil(profils, nomSaisi, reglagesCourants());
    garderProfils(r.liste);
    if (predictionActive) setListeGardee({ mots, coupeListe });
    setInfoProfil({ type: 'ok', texte: `${r.remplace ? 'Profil mis à jour' : 'Profil enregistré'} : ${libelleProfil(r.profil.nom)}.` });
  };
  const appliquerCeProfil = (p: Profil) => {
    const r = p.reglages;
    setNiveau(r.niveau); setLissage(r.lissage); setAimantation(r.aimantation); setSuggestions(r.suggestions ?? true); setEntete(r.entete ?? false); setEnteteCode(r.enteteCode ?? ''); setEnteteClasse(r.enteteClasse ?? '');
    setPredictionActive(r.prediction !== undefined); setExamen(r.prediction?.examen ?? false);
    setCoupePhonetique(r.prediction?.coupePhonetique ?? true); setCoupeFloue(r.prediction?.coupeFloue ?? false);
    setMots(r.prediction?.mots ?? []); setCoupeListe(r.prediction?.coupeListe ?? false);
    setListeGardee({ mots: r.prediction?.mots ?? [], coupeListe: r.prediction?.coupeListe ?? false });
    setChoixOutils(r.outils ?? {});
    setNomMatiere(p.nom.matiere); setNomChapitre(p.nom.chapitre); setNomEvaluation(p.nom.evaluation ?? ''); setNomPrenom(p.nom.prenom ?? '');
    setInfoProfil({ type: 'ok', texte: `Options du profil « ${libelleProfil(p.nom)} » reprises ci-dessus. Appuyer sur Valider pour les garder sur cet appareil.` });
  };
  const retirerProfil = (p: Profil) => {
    if (!window.confirm(`Supprimer le profil « ${libelleProfil(p.nom)} » ? Les documents qui l’utilisent gardent leur copie.`)) return;
    garderProfils(supprimerProfil(profils, p.id));
    setInfoProfil(null);
  };
  const exporterProfils = async (l: Profil[], nom: string) => {
    try { await partagerOuTelecharger(versFichierProfils(l), `${nomFichier(nom)}.profils.json`); } catch { setInfoProfil({ type: 'erreur', texte: 'L’enregistrement du fichier a échoué. Réessayer.' }); }
  };
  const importerProfils = async (f: File) => {
    try {
      const r = fusionnerProfils(profils, depuisFichierProfils(await f.text()));
      garderProfils(r.liste);
      setInfoProfil({ type: 'ok', texte: `${r.ajoutes} profil(s) ajouté(s), ${r.remplaces} remplacé(s) (même nom).` });
    } catch (e) {
      setInfoProfil({ type: 'erreur', texte: e instanceof Error ? e.message : 'Fichier illisible.' });
    }
  };

  return (
    <section className="plai-section mx-auto max-w-2xl p-4">
      <h1 className="titre-accueil mb-4">Réglages</h1>
      <fieldset className="plai-card mb-4 p-4">
        <legend className="font-semibold">Niveau de l’élève</legend>
        <p className="mb-2 text-[var(--text2)]">Le niveau décide des outils affichés. Moins d’outils = moins de distraction pour les plus jeunes.</p>
        {NIVEAUX.map(n => (
          <label key={n.id} className="mb-2 flex items-start gap-3">
            <input type="radio" name="niveau" className="mt-2 h-5 w-5" checked={niveau === n.id} onChange={() => setNiveau(n.id)} />
            <span><strong>{n.libelle}</strong><span className="block text-[var(--text2)]">{n.aide}</span></span>
          </label>
        ))}
      </fieldset>
      <fieldset className="plai-card mb-4 p-4">
        <legend className="font-semibold">Appareil utilisé</legend>
        <p className="mb-2 text-[var(--text2)]">Ce réglage décide de ce que fait le doigt sur l’écran.</p>
        {MODES.map(m => (
          <label key={m.id} className="mb-2 flex items-start gap-3">
            <input type="radio" name="mode" className="mt-2 h-5 w-5" checked={mode === m.id} onChange={() => setMode(m.id)} />
            <span><strong>{m.libelle}</strong><span className="block text-[var(--text2)]">{m.aide}</span></span>
          </label>
        ))}
      </fieldset>
      {niveau !== 'p1p2' && (
        <fieldset className="plai-card mb-4 p-4">
          <legend className="font-semibold">Côté de la colonne d’outils</legend>
          <p className="mb-2 text-[var(--text2)]">À partir de P3, les outils sont rangés par groupes dans une colonne à côté de la page. Ce réglage choisit son côté.</p>
          {COLONNES.map(c => (
            <label key={c.id} className="mb-2 flex items-start gap-3">
              <input type="radio" name="colonne" className="mt-2 h-5 w-5" checked={colonne === c.id} onChange={() => setColonne(c.id)} />
              <span><strong>{c.libelle}</strong><span className="block text-[var(--text2)]">{c.aide}</span></span>
            </label>
          ))}
        </fieldset>
      )}
      <fieldset className="plai-card mb-4 p-4">
        <legend className="font-semibold">Lissage du trait à main levée</legend>
        <p className="mb-2 text-[var(--text2)]">Adoucit les tremblements du stylo et du surligneur libre. Le début et la fin du trait restent là où ils ont été posés. Les formes, les droites et les opérations ne sont pas concernées.</p>
        {LISSAGES.map(l => (
          <label key={l} className="mb-2 flex items-start gap-3">
            <input type="radio" name="lissage" className="mt-2 h-5 w-5" checked={lissage === l} onChange={() => setLissage(l)} />
            <span><strong>{LISSAGES_TEXTES[l].libelle}</strong><span className="block text-[var(--text2)]">{LISSAGES_TEXTES[l].aide}</span></span>
          </label>
        ))}
      </fieldset>
      <fieldset className="plai-card mb-4 p-4">
        <legend className="font-semibold">Aimantation à la grille de la page</legend>
        <p className="mb-2 text-[var(--text2)]">Quand la page a un fond (quadrillé, Seyes ou pointé), les droites, les formes, les textes et les opérations se posent sur la ligne ou le point le plus proche. Sans fond, rien ne change. Le trait à main levée n’est pas concerné.</p>
        {[{ v: false, libelle: 'Désactivée', aide: 'Les objets se posent exactement où le doigt ou le stylet touche.' }, { v: true, libelle: 'Activée', aide: 'Les objets s’accrochent aux lignes proches du doigt ou du stylet.' }].map(o => (
          <label key={String(o.v)} className="mb-2 flex items-start gap-3">
            <input type="radio" name="aimantation" className="mt-2 h-5 w-5" checked={aimantation === o.v} onChange={() => setAimantation(o.v)} />
            <span><strong>{o.libelle}</strong><span className="block text-[var(--text2)]">{o.aide}</span></span>
          </label>
        ))}
      </fieldset>

      <fieldset className="plai-card mb-4 p-4">
        <legend className="font-bold">Suggestions de géométrie</legend>
        <p className="mb-2 text-[var(--text2)]">Avec l’outil Redressé, l’application peut proposer un cercle, des parallèles ou une figure à partir de points. Couper les suggestions quand l’exercice consiste à construire soi-même.</p>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-2 h-5 w-5" checked={suggestions} onChange={e => setSuggestions(e.target.checked)} />
          <span><strong>Proposer des figures</strong><span className="block text-[var(--text2)]">Rien n’est tracé sans toucher un bouton.</span></span>
        </label>
      </fieldset>

      <fieldset className="plai-card mb-4 p-4">
        <legend className="font-bold">En-tête de la feuille</legend>
        <p className="mb-2 text-[var(--text2)]">Une ligne « Code, Classe, Date » en haut à droite de chaque page et du PDF exporté. Elle peut recouvrir une fiche sans marge : à activer selon la fiche.</p>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-2 h-5 w-5" checked={entete} onChange={e => setEntete(e.target.checked)} />
          <span><strong>Afficher l’en-tête</strong><span className="block text-[var(--text2)]">Les champs se remplissent dans le document, avec « Plus d’options » puis « En-tête ».</span></span>
        </label>
        {entete && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="entete-code" className="block font-semibold">Code de l’élève</label>
              <input id="entete-code" type="text" autoComplete="off" maxLength={20} className="plai-input min-h-[44px] w-full !text-base" placeholder="ex. E4"
                value={enteteCode} onChange={e => setEnteteCode(e.target.value)} />
              <p className="text-[var(--text2)]">Un code, jamais un nom. Écrit dans chaque nouveau document ouvert avec ce profil. Facultatif.</p>
            </div>
            <div>
              <label htmlFor="entete-classe" className="block font-semibold">Classe</label>
              <input id="entete-classe" type="text" autoComplete="off" maxLength={20} className="plai-input min-h-[44px] w-full !text-base" placeholder="ex. 5B"
                value={enteteClasse} onChange={e => setEnteteClasse(e.target.value)} />
              <p className="text-[var(--text2)]">Écrite à côté du code. Facultatif.</p>
            </div>
          </div>
        )}
      </fieldset>

      <fieldset className="plai-card mb-4 p-4">
        <legend className="font-bold">Prédiction de mots</legend>
        <p className="mb-2 text-[var(--text2)]">Pendant l’écriture d’un texte, l’application propose des mots au-dessus du clavier. L’élève touche le mot qu’il veut : rien ne s’écrit sans son geste. Fonctionne sans internet.</p>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-2 h-5 w-5" checked={predictionActive} onChange={e => setPredictionActive(e.target.checked)} />
          <span><strong>Proposer des mots</strong><span className="block text-[var(--text2)]">Les propositions arrivent dès 2 lettres. Elles tiennent compte de la prononciation : « fotograf » propose « photographie ». Vocabulaire : environ 16 000 mots du primaire (ManuLemme, VOB) et leurs formes conjuguées ou accordées. Crédits : voir le mode d'emploi (Manulex, Lexique 4.15).</span></span>
        </label>
        {predictionActive && (
          <div className="mt-3 border-t border-[var(--border)] pt-3">
            <label className="flex items-start gap-3">
              <input type="checkbox" className="mt-2 h-5 w-5" checked={examen} onChange={e => setExamen(e.target.checked)} />
              <span><strong>Mode examen</strong><span className="block text-[var(--text2)]">Pour une évaluation : retire une partie de l’aide. Les propositions à partir des premières lettres tapées restent disponibles.</span></span>
            </label>
            {examen && (
              <div className="ml-8 mt-2">
                <label className="mb-2 flex items-start gap-3">
                  <input type="checkbox" className="mt-2 h-5 w-5" checked={coupePhonetique} onChange={e => setCoupePhonetique(e.target.checked)} />
                  <span><strong>Couper les propositions par la prononciation</strong><span className="block text-[var(--text2)]">« fotograf » ne propose plus « photographie ».</span></span>
                </label>
                <label className="mb-2 flex items-start gap-3">
                  <input type="checkbox" className="mt-2 h-5 w-5" checked={coupeFloue} onChange={e => setCoupeFloue(e.target.checked)} />
                  <span><strong>Couper la correction des fautes de lettres</strong><span className="block text-[var(--text2)]">« mnager » ne propose plus « manger ». Pour retirer toute aide à l’orthographe, cocher les deux.</span></span>
                </label>
                {mots.length > 0 && (
                  <label className="mb-2 flex items-start gap-3">
                    <input type="checkbox" className="mt-2 h-5 w-5" checked={coupeListe} onChange={e => setCoupeListe(e.target.checked)} />
                    <span><strong>L’orthographe de ces mots est évaluée</strong><span className="block text-[var(--text2)]">Les mots du vocabulaire du chapitre ne seront pas proposés et le correcteur du navigateur est coupé. Les suggestions du clavier de la tablette ne dépendent pas de l’application : les couper dans les réglages de l’appareil. Pour couper toute aide, utilisez un profil sans prédiction. Si la prédiction est un aménagement raisonnable de l’élève, vérifiez que cette coupure respecte ce qui a été convenu.</span></span>
                  </label>
                )}
                {!coupePhonetique && !coupeFloue && !(coupeListe && mots.length > 0) && <p role="status" className="font-semibold text-[#9a3412]">Aucune aide n’est coupée : le mode examen n’a pas d’effet.</p>}
                {!verrouActif && <p role="status" className="font-semibold text-[#9a3412]">Le mode verrouillé (plus bas) n’est pas activé : l’élève peut décocher ce réglage. Activer un code d’adulte pour le protéger.</p>}
              </div>
            )}
            <VocabulaireChapitre mots={mots} onChange={setMots} profils={profils} />
          </div>
        )}
      </fieldset>

      <fieldset className="plai-card mb-4 p-4">
        <legend className="font-bold">Outils affichés</legend>
        <p className="mb-2 text-[var(--text2)]">Chaque niveau a ses outils par défaut. Cocher un outil pour l’ajouter, décocher pour le cacher, même s’il n’est pas prévu pour ce niveau. Moins d’outils = moins de distraction ; plus d’outils = plus de possibilités pour l’élève qui en a besoin.</p>
        {GROUPES.map(g => {
          const elements = ELEMENTS_REGLABLES.filter(e => e.groupe === g.id);
          if (elements.length === 0) return null;
          return (
            <div key={g.id} role="group" aria-label={g.titre} className="mb-3">
              <h3 className="mb-1 font-semibold">{g.titre}</h3>
              {elements.map(e => (
                <label key={e.id} className="mb-1 flex items-start gap-3">
                  <input type="checkbox" className="mt-2 h-5 w-5" checked={estActif(e.id, niveau, choixOutils)}
                    onChange={ev => setChoixOutils(c => ({ ...c, [e.id]: ev.target.checked }))} />
                  <span>
                    <strong>{e.libelle}</strong>
                    {!defautActif(e.id, niveau) && <span className="ml-2 rounded bg-[#e8e6de] px-2 text-base">décoché par défaut</span>}
                    <span className="block text-[var(--text2)]">{e.aide}</span>
                  </span>
                </label>
              ))}
            </div>
          );
        })}
        <button type="button" className="plai-btn-secondaire min-h-[48px]" onClick={() => setChoixOutils({})}>Remettre les outils par défaut du niveau</button>
      </fieldset>
      <fieldset className="plai-card mb-4 p-4">
        <legend className="font-bold">Profils de réglages</legend>
        <p className="mb-3 text-[var(--text2)]">Un profil garde les options choisies ci-dessus (niveau, outils affichés, lissage, aimantation, suggestions, en-tête activé, prédiction de mots) sous un nom. Un document peut ensuite être lié à un profil : ses options s’appliquent à chaque ouverture, sans tout resélectionner. Le côté de la colonne d’outils et l’appareil utilisé restent propres à cet appareil.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col text-base font-medium">Matière (obligatoire)
            <input className="plai-input mt-1 min-h-[48px]" value={nomMatiere} placeholder="Exemple : Math" onChange={e => setNomMatiere(e.target.value)} aria-describedby="aide-nom-profil" />
          </label>
          <label className="flex flex-col text-base font-medium">Chapitre (obligatoire)
            <input className="plai-input mt-1 min-h-[48px]" value={nomChapitre} placeholder="Exemple : Fractions" onChange={e => setNomChapitre(e.target.value)} aria-describedby="aide-nom-profil" />
          </label>
          <label className="flex flex-col text-base font-medium">Évaluation (facultatif)
            <input className="plai-input mt-1 min-h-[48px]" value={nomEvaluation} placeholder="Exemple : Interro 2, Examen de Noël" onChange={e => setNomEvaluation(e.target.value)} aria-describedby="aide-nom-profil" />
          </label>
          <label className="flex flex-col text-base font-medium">Prénom ou code de l’élève (facultatif)
            <input className="plai-input mt-1 min-h-[48px]" value={nomPrenom} placeholder="Exemple : Léa, ou E4" onChange={e => setNomPrenom(e.target.value)} aria-describedby="aide-nom-profil" />
          </label>
        </div>
        <p id="aide-nom-profil" className="mt-2 text-[var(--text2)]">Le nom sert à retrouver le profil dans la liste : matière et chapitre d’abord, l’évaluation si les options changent pour un contrôle (par exemple sans prédiction de mots). Sur un appareil d’élève, le prénom est inutile. Sur un appareil d’adulte qui prépare plusieurs élèves, un prénom d’usage ou un code suffit. Un profil du même nom est remplacé.</p>
        <p className="mt-2 font-medium" aria-live="polite">Nom du profil : {nomMatiere.trim() && nomChapitre.trim() ? libelleProfil(nomSaisi) : <span className="text-[var(--text2)]">à compléter</span>}</p>
        <button type="button" className="plai-btn mt-2 min-h-[48px]" onClick={enregistrerCommeProfil}>Enregistrer les options ci-dessus comme profil</button>
        {infoProfil && <p role={infoProfil.type === 'erreur' ? 'alert' : 'status'} className={`mt-2 font-semibold ${infoProfil.type === 'erreur' ? 'text-[#b91c1c]' : 'text-[#0f6e56]'}`}>{infoProfil.texte}</p>}
        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <h3 className="mb-1 font-semibold">Profils enregistrés ({profils.length})</h3>
          {profils.length === 0 && <p className="text-[var(--text2)]">Aucun profil pour l’instant.</p>}
          <ul className="flex flex-col gap-2">
            {profils.map(p => (
              <li key={p.id} className="flex flex-wrap items-center gap-2 rounded border border-[var(--border)] p-2">
                <span className="min-w-0 flex-1 font-medium">{libelleProfil(p.nom)}</span>
                <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={() => appliquerCeProfil(p)}>Reprendre ces options</button>
                <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={() => void exporterProfils([p], libelleProfil(p.nom))}>Exporter</button>
                <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={() => retirerProfil(p)}>Supprimer</button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={() => importProfils.current?.click()}>Reprendre un fichier de profils</button>
            {profils.length > 1 && <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={() => void exporterProfils(profils, 'profils-cahieractif')}>Exporter tous les profils</button>}
            <input ref={importProfils} type="file" accept=".json,application/json" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importerProfils(f); }} />
          </div>
          <p className="mt-2 text-[var(--text2)]">Pour préparer un appareil d’élève : exporter le profil ici, l’envoyer à l’élève, puis « Reprendre un fichier de profils » sur son appareil. Lier ensuite le document au profil depuis « Plus d’options » dans le document.</p>
        </div>
      </fieldset>
      <fieldset className="plai-card mb-4 p-4">
        <legend className="font-semibold">Mode verrouillé (pour un adulte)</legend>
        <p className="mb-2 text-[var(--text2)]">Avec un code à 4 chiffres, l’élève ne peut plus ouvrir ces réglages, changer le profil d’un document, ni supprimer un document ou un dossier, et une confirmation est demandée avant de quitter un document. Ce code évite les erreurs et les jeux ; il ne protège pas contre quelqu’un qui efface les données du site.</p>
        {verrouActif ? (
          <>
            <p className="mb-2 font-medium" role="status">Le mode verrouillé est actif.</p>
            <button type="button" className="plai-btn-secondaire min-h-[48px]" onClick={() => onVerrou(null)}>Désactiver le mode verrouillé</button>
          </>
        ) : (
          <div className="flex flex-col gap-2">
            <label className="flex flex-col text-base font-medium">Code à 4 chiffres
              <input className="plai-input mt-1 min-h-[48px] max-w-[12rem]" type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={code}
                placeholder="Exemple : 4821" onChange={e => { setCode(e.target.value.replace(/\D/g, '')); setErreurCode(null); }} />
            </label>
            <label className="flex flex-col text-base font-medium">Même code, une seconde fois
              <input className="plai-input mt-1 min-h-[48px] max-w-[12rem]" type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={codeBis}
                onChange={e => { setCodeBis(e.target.value.replace(/\D/g, '')); setErreurCode(null); }} />
            </label>
            {erreurCode && <p role="alert" className="text-base text-[#b91c1c]">{erreurCode}</p>}
            <button type="button" className="plai-btn-secondaire min-h-[48px] self-start" onClick={() => void activerVerrou()}>Activer le mode verrouillé</button>
          </div>
        )}
      </fieldset>
      {/* Collé en bas de l'écran : sinon « Valider » se trouve tout en bas d'une longue page, hors de vue. */}
      <div className="sticky bottom-0 z-20 -mx-4 border-t border-[var(--border)] bg-[var(--bg)] px-4 py-3">
        <button type="button" className="plai-btn min-h-[48px]" onClick={() => peutQuitter() && onValider({ niveau, modeEntree: mode, colonne, lissage, aimantation, suggestions, ...(entete ? { entete } : {}), ...champsEntete, ...(predictionActive ? { prediction: { examen, coupePhonetique, coupeFloue } } : {}), ...(elaguer(choixOutils, niveau) ? { outils: elaguer(choixOutils, niveau) } : {}) })}>Valider</button>
        {onAnnuler && <button type="button" className="plai-btn-secondaire ml-3 min-h-[48px]" onClick={() => peutQuitter() && onAnnuler()}>Annuler</button>}
      </div>
    </section>
  );
}
