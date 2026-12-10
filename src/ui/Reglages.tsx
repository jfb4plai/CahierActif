import { useState } from 'react';
import { codeValide, creerVerrou, type Verrou } from '../lib/verrou';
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

type Props = { initial: R | null; onValider: (r: R) => void; verrouActif: boolean; onVerrou: (v: Verrou | null) => void };

export function Reglages({ initial, onValider, verrouActif, onVerrou }: Props) {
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
  const [predictionActive, setPredictionActive] = useState(initial?.prediction !== undefined);
  const [examen, setExamen] = useState(initial?.prediction?.examen ?? false);
  const [coupePhonetique, setCoupePhonetique] = useState(initial?.prediction?.coupePhonetique ?? true);
  const [coupeFloue, setCoupeFloue] = useState(initial?.prediction?.coupeFloue ?? false);
  // Choix d'outils : seulement ce qui s'écarte du défaut du niveau.
  const [choixOutils, setChoixOutils] = useState<ChoixOutils>(initial?.outils ?? {});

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
                {!coupePhonetique && !coupeFloue && <p role="status" className="font-semibold text-[#9a3412]">Aucune aide n’est coupée : le mode examen n’a pas d’effet.</p>}
                {!verrouActif && <p role="status" className="font-semibold text-[#9a3412]">Le mode verrouillé (plus bas) n’est pas activé : l’élève peut décocher ce réglage. Activer un code d’adulte pour le protéger.</p>}
              </div>
            )}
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
        <legend className="font-semibold">Mode verrouillé (pour un adulte)</legend>
        <p className="mb-2 text-[var(--text2)]">Avec un code à 4 chiffres, l’élève ne peut plus ouvrir ces réglages ni supprimer un document ou un dossier, et une confirmation est demandée avant de quitter un document. Ce code évite les erreurs et les jeux ; il ne protège pas contre quelqu’un qui efface les données du site.</p>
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
        <button type="button" className="plai-btn min-h-[48px]" onClick={() => onValider({ niveau, modeEntree: mode, colonne, lissage, aimantation, suggestions, ...(predictionActive ? { prediction: { examen, coupePhonetique, coupeFloue } } : {}), ...(elaguer(choixOutils, niveau) ? { outils: elaguer(choixOutils, niveau) } : {}) })}>Valider</button>
      </div>
    </section>
  );
}
