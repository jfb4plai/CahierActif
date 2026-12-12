import { useState } from 'react';
import { libelleProfil, type Profil } from '../lib/profils';
import { chargerPredicteur } from '../predicteur/chargement';
import { MAX_MOTS, decouperMots, motsInconnus, nettoyerMots } from '../predicteur/vocabulaire';

type Props = { mots: string[]; onChange: (mots: string[]) => void; profils: Profil[] };

/** Liste « Vocabulaire du chapitre » : l'application relève, l'enseignant choisit. */
export function VocabulaireChapitre({ mots, onChange, profils }: Props) {
  const [texte, setTexte] = useState('');
  const [releves, setReleves] = useState<string[]>([]);
  const [coches, setCoches] = useState<string[]>([]);
  const [saisie, setSaisie] = useState('');
  const [info, setInfo] = useState<string | null>(null);
  const avecMots = profils.filter(p => p.reglages.prediction?.mots?.length);

  const ajouter = (nouveaux: string[]) => {
    const toutes = new Set([...mots, ...nouveaux]);
    const liste = nettoyerMots([...toutes]);
    onChange(liste);
    setInfo(toutes.size > liste.length ? `La liste est limitée à ${MAX_MOTS} mots : ${toutes.size - liste.length} mot(s) non ajouté(s).` : null);
  };
  const relever = async () => {
    const moteur = await chargerPredicteur();
    if (!moteur) { setInfo('Les listes de mots n’ont pas pu être chargées. Vérifier la connexion, puis réessayer.'); return; }
    const trouves = motsInconnus(texte, moteur.connait).filter(m => !mots.includes(m));
    setReleves(trouves);
    setCoches([]);
    setInfo(trouves.length === 0 ? 'Aucun mot inconnu dans ce texte.' : `${trouves.length} mot(s) inconnu(s). Cocher ceux à garder.`);
  };
  const ajouterCoches = () => {
    ajouter(coches);
    setReleves(r => r.filter(m => !coches.includes(m)));
    setCoches([]);
  };
  const ajouterSaisie = () => {
    const nouveaux = decouperMots(saisie);
    if (nouveaux.length === 0) { setInfo('Écrire au moins un mot de 3 lettres.'); return; }
    ajouter(nouveaux);
    setSaisie('');
  };

  return (
    <div className="mt-4 border-t border-[var(--border)] pt-3">
      <h3 className="mb-2 font-semibold">Vocabulaire du chapitre</h3>

      <label className="flex flex-col text-base font-medium">Texte du chapitre
        <textarea className="plai-input mt-1 min-h-[96px]" value={texte} placeholder="Exemple : Le cholestérol est un lipide transporté par le sang." onChange={e => setTexte(e.target.value)} aria-describedby="aide-texte-chapitre" />
      </label>
      <p id="aide-texte-chapitre" className="mt-1 text-base text-[var(--text2)]">Collez le texte du cours. Seuls les mots absents des listes de l’application sont relevés. Rien ne quitte l’appareil.</p>
      <button type="button" className="plai-btn-secondaire mt-2 min-h-[44px]" onClick={() => void relever()} disabled={!texte.trim()}>Relever les mots inconnus</button>

      {releves.length > 0 && (
        <div role="group" aria-label="Mots relevés" className="mt-3">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {releves.map(m => (
              <label key={m} className="flex min-h-[44px] items-center gap-2 text-base">
                <input type="checkbox" className="h-5 w-5" checked={coches.includes(m)} onChange={e => setCoches(c => (e.target.checked ? [...c, m] : c.filter(x => x !== m)))} />
                {m}
              </label>
            ))}
          </div>
          <button type="button" className="plai-btn-secondaire mt-2 min-h-[44px]" onClick={ajouterCoches} disabled={coches.length === 0}>Ajouter les mots cochés</button>
        </div>
      )}

      <label className="mt-4 flex flex-col text-base font-medium">Ajouter des mots à la main
        <input className="plai-input mt-1 min-h-[48px]" value={saisie} placeholder="Exemple : cholestérol, artère, glucide" onChange={e => setSaisie(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); ajouterSaisie(); } }} aria-describedby="aide-mots-chapitre" />
      </label>
      <p id="aide-mots-chapitre" className="mt-1 text-base text-[var(--text2)]">Ces mots seront proposés en priorité à l’élève. Vérifiez leur orthographe : ils seront proposés comme vous les écrivez, mais en minuscules (« adn » pour « ADN »).</p>
      <button type="button" className="plai-btn-secondaire mt-2 min-h-[44px]" onClick={ajouterSaisie}>Ajouter</button>

      {info && <p role="status" className="mt-2 font-semibold">{info}</p>}

      <p className="mt-3 font-medium">Liste : {mots.length} / {MAX_MOTS} mots</p>
      {mots.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-2">
          {mots.map(m => (
            <li key={m} className="flex items-center gap-2 rounded border border-[var(--border)] py-1 pl-3 pr-1 text-base">
              {m}
              <button type="button" className="plai-btn-secondaire min-h-[44px]" onClick={() => onChange(mots.filter(x => x !== m))} aria-label={`Retirer ${m}`}>Retirer</button>
            </li>
          ))}
        </ul>
      )}

      {avecMots.length > 0 && (
        <label className="mt-3 flex flex-col text-base font-medium">Reprendre les mots d’un autre profil
          <select className="plai-input mt-1 min-h-[48px]" value="" onChange={e => ajouter(avecMots.find(p => p.id === e.target.value)?.reglages.prediction?.mots ?? [])}>
            <option value="">Choisir un profil (ses mots s’ajoutent à la liste)</option>
            {avecMots.map(p => <option key={p.id} value={p.id}>{libelleProfil(p.nom)}</option>)}
          </select>
        </label>
      )}
      <p className="mt-2 text-base text-[var(--text2)]">La liste fait partie d’un profil : elle agit sur les documents liés à ce profil. Le bouton Valider seul ne la garde pas. Après une modification, enregistrez de nouveau le profil.</p>
    </div>
  );
}
