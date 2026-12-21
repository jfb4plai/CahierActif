import { OptionsTrigo } from './OptionsTrigo';
import { OptionsAngles } from './OptionsAngles';
import { OptionsTransformer } from './OptionsTransformer';
import { OptionsConstruire } from './OptionsConstruire';
import { ChampNomPoint } from './ChampNomPoint';
import { ChampLongueur } from './ChampLongueur';
import { useEffect, useState } from 'react';
import { COULEURS_SURLIGNEUR, SURLIGNEUR_EPAISSEUR_MAX_MM, SURLIGNEUR_EPAISSEUR_MIN_MM, SURLIGNEUR_EPAISSEUR_PAS_MM, SURLIGNEUR_OPACITE } from '../lib/couleurs';
import { FORMES } from '../model/formes';
import { OUTILS } from '../model/outils';
import { ALIGNEMENTS, INTERLIGNES, TAILLES_TEXTE_PT } from '../model/texte';
import { COULEURS, EPAISSEURS, type PropsOutils } from './BarreOutils';
import { CONTENEUR_SEGMENTS, OPTION_CHOISIE, OUTIL_GRIS, SEGMENT, SEGMENT_ACTIF } from './ColonneOutils';
import { IconeUi } from './iconesOutils';
import { longueurCm } from '../model/instruments';
import { LIGNES_CACHE } from '../model/cacheligne';
import { FACTEURS_LOUPE } from '../model/loupe';
import { PaletteCouleurs } from './PaletteCouleurs';

const PUCE = '!w-auto';

/** Le bandeau n'a que deux contenus possibles (couleur, épaisseur) : on réserve la hauteur du plus haut. */
function variantePleine(p: PropsOutils): PropsOutils {
  return { ...p, outil: 'stylo', palette: 'encre', montrerEpaisseur: true };
}

/**
 * Bandeau fixe au-dessus de la page : couleur et épaisseur du trait, ou l'aide de l'outil quand il n'a ni l'une ni l'autre.
 * Sa hauteur ne change jamais (ni au choix d'un outil, ni au choix d'un objet) : sinon la page glisse sous la main.
 * La variante pleine est dessinée invisible dans la même case de grille et fixe la hauteur, quelle que soit la largeur.
 * Les options propres à un outil (forme, objet choisi, taille du texte…) sont dans la fenêtre d'options, hors de la page.
 */
export function BandeauReglages(p: PropsOutils) {
  return (
    <div className="carte-flottante sticky top-[64px] z-40 mx-3 mt-3 flex items-center gap-4 px-3" role="group" aria-label="Réglages de l’outil">
      <div className="grid min-w-0 flex-1">
        <div className="col-start-1 row-start-1 min-w-0"><Coeur {...p} /></div>
        <div aria-hidden className="pointer-events-none invisible col-start-1 row-start-1 min-w-0"><Coeur {...variantePleine(p)} /></div>
      </div>
      {/* Annuler et Rétablir : toujours visibles ici, à la place des deux boutons de la colonne d'outils. */}
      <div role="group" aria-label="Annuler ou rétablir" className="flex shrink-0 items-center gap-1.5">
        {/* Sous 1100 px, icône seule (le texte reste pour les lecteurs d'écran) : sinon l'épaisseur passe sur une 2e ligne. */}
        <button type="button" className={`${OUTIL_GRIS} ${PUCE} gap-2 !px-3 !min-h-[44px]`} title="Annuler : défaire le dernier geste" disabled={!p.peutAnnuler} onClick={p.onAnnuler}>
          <IconeUi nom="annuler" taille={22} /><span className="sr-only min-[1100px]:not-sr-only">Annuler</span>
        </button>
        <button type="button" className={`${OUTIL_GRIS} ${PUCE} gap-2 !px-3 !min-h-[44px]`} title="Rétablir : refaire le geste annulé" disabled={!p.peutRetablir} onClick={p.onRetablir}>
          <IconeUi nom="retablir" taille={22} /><span className="sr-only min-[1100px]:not-sr-only">Rétablir</span>
        </button>
        {p.onReglages && (
          <button type="button" className={`${OUTIL_GRIS} ${PUCE} gap-2 !px-3 !min-h-[44px]`} title="Réglages : niveau, outils affichés, appareil. Le travail est enregistré." onClick={p.onReglages}>
            <IconeUi nom="reglages" taille={22} /><span className="sr-only min-[1100px]:not-sr-only">Réglages</span>
          </button>
        )}
      </div>
    </div>
  );
}

function Coeur(p: PropsOutils) {
  const aide = OUTILS.find(o => o.id === p.outil)?.aide;
  const aDesOptions = aOptions(p);
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2 py-2">
      {p.palette && <PaletteCouleurs couleurs={p.palette === 'surligneur' ? COULEURS_SURLIGNEUR : COULEURS} choisie={p.couleur} onChoisir={p.setCouleur} taille={48} gardeSaisie={p.gardeSaisie} />}
      {p.montrerEpaisseur && (
        <div role="group" aria-label="Épaisseur du trait" className={CONTENEUR_SEGMENTS}>
          {EPAISSEURS.map(e => (
            <button key={e.mm} type="button" className={p.epaisseur === e.mm ? SEGMENT_ACTIF : SEGMENT}
              aria-pressed={p.epaisseur === e.mm} onClick={() => p.setEpaisseur(e.mm)}>
              {e.libelle}
            </button>
          ))}
        </div>
      )}
      {p.niveau !== 'p1p2' && (p.outil === 'gomme-objet' || p.outil === 'gomme-partielle') && (
        <div role="group" aria-label="Façon d’effacer" className={CONTENEUR_SEGMENTS}>
          <button type="button" className={p.outil === 'gomme-objet' ? SEGMENT_ACTIF : SEGMENT} aria-pressed={p.outil === 'gomme-objet'}
            title="Toucher un trait ou un texte pour l’effacer en entier" onClick={() => p.setOutil('gomme-objet')}>Trait entier</button>
          <button type="button" className={p.outil === 'gomme-partielle' ? SEGMENT_ACTIF : SEGMENT} aria-pressed={p.outil === 'gomme-partielle'}
            title="Effacer seulement une partie d’un trait" onClick={() => p.setOutil('gomme-partielle')}>Partie du trait</button>
        </div>
      )}
      {!p.palette && !p.montrerEpaisseur && !aDesOptions && aide && <p className="text-base text-[var(--text2)]">{aide}</p>}
    </div>
  );
}

/** Vrai quand l'outil a des options à montrer dans la fenêtre. */
export function aOptions(p: PropsOutils): boolean {
  return p.outil === 'figure' || p.outil === 'formes' || p.outil === 'droite' || p.outil === 'angle' || !!p.selection || !!p.surligneur || !!p.tailleTexte || !!p.miseEnForme || !!p.marqueDroite || !!p.reglageDroite || !!p.nomPoint || !!p.construire || !!p.transformer || !!p.figuresAngles || !!p.trigo || !!p.mesureAngle || !!p.nombresGraduee || p.geometrie?.rayonCompas != null || p.geometrie?.facteurLoupe != null || p.geometrie?.lignesCache != null;
}

/**
 * Barre du bas, collée au bord de l'écran : fenêtre d'options de l'outil (si besoin) et zoom.
 * Elle flotte au-dessus de la page sans rien déplacer. Ne pas la mettre dans le bandeau : ce serait de la hauteur réservée en plus.
 */
export function BarreBas(p: PropsOutils) {
  // Repliée à la main pour dégager la page ; rouverte d'office quand on change d'outil (ses options sont alors nouvelles).
  const [repliee, setRepliee] = useState(false);
  useEffect(() => setRepliee(false), [p.outil]);
  return (
    <div className="pointer-events-none sticky bottom-3 z-40 mx-3 mb-3 flex items-end justify-between gap-3">
      <div className="min-w-0 flex-1">
        {aOptions(p) && (repliee
          ? (
            <button type="button" className={`${OUTIL_GRIS} pointer-events-auto gap-2 shadow-lg`} aria-expanded={false} onClick={() => setRepliee(false)}>
              <IconeUi nom="haut" />Options de l’outil
            </button>
          )
          : <FenetreOptions {...p} onReplier={() => setRepliee(true)} />)}
      </div>
      <Zoom zoom={p.zoom} setZoom={p.setZoom} />
    </div>
  );
}

const GENRES_DROITE = [
  { id: 'droite', libelle: 'Droite', aide: 'Passe par les deux points et continue de chaque côté' },
  { id: 'demi', libelle: 'Demi-droite', aide: 'Commence au premier point et passe par le deuxième' },
  { id: 'segment', libelle: 'Segment', aide: 'Va d’un point à l’autre' },
] as const;

function Zoom({ zoom, setZoom }: { zoom: number; setZoom: (z: number) => void }) {
  return (
    <div className="carte-flottante pointer-events-auto flex shrink-0 items-center gap-2 p-2" role="group" aria-label="Zoom">
      <button type="button" className={`${OUTIL_GRIS} shrink-0 !h-[48px] !w-[48px] !rounded-full justify-center !px-0`} aria-label="Dézoomer"
        onClick={() => setZoom(Math.max(0.5, +(zoom - 0.25).toFixed(2)))}><IconeUi nom="moins" taille={22} /></button>
      <span className="min-w-[3.5rem] text-center text-lg" aria-live="polite">{Math.round(zoom * 100)} %</span>
      <button type="button" className={`${OUTIL_GRIS} shrink-0 !h-[48px] !w-[48px] !rounded-full justify-center !px-0`} aria-label="Zoomer"
        onClick={() => setZoom(Math.min(3, +(zoom + 0.25).toFixed(2)))}><IconeUi nom="plus" taille={22} /></button>
    </div>
  );
}

function FenetreOptions(p: PropsOutils & { onReplier: () => void }) {
  return (
    <div className="carte-flottante pointer-events-auto flex flex-wrap items-center gap-x-6 gap-y-2 p-3 shadow-2xl ring-1 ring-[var(--border2)]" role="group" aria-label="Options de l’outil">
      {p.outil === 'figure' && (
        <p className="text-base text-[var(--text2)]">Tracer d’un geste une ligne, un cercle ou un arc : le trait est redressé. Toucher la page pose un point nommé. Annuler revient en arrière.</p>
      )}
      {p.outil === 'droite' && (
        <p className="text-base text-[var(--text2)]">Toucher le premier point, puis le deuxième. Demi-droite : elle commence au premier. Les points se déplacent ensuite avec Sélectionner.</p>
      )}
      {p.outil === 'angle' && (
        <p className="text-base text-[var(--text2)]">Toucher le sommet, puis un point sur chaque côté : un arc de cercle est tracé dans l’angle, un coin s’il est droit (90°). Pour le déplacer : le glisser par un côté ou par son sommet. Le bout d’un côté change l’ouverture.</p>
      )}
      {p.outil === 'formes' && (
        <div role="group" aria-label="Forme à tracer" className={CONTENEUR_SEGMENTS}>
          {FORMES.map(f => (
            <button key={f.id} type="button" className={p.formeChoisie === f.id ? SEGMENT_ACTIF : SEGMENT}
              aria-pressed={p.formeChoisie === f.id} title={`${f.libelle} : glisser sur la page`} onClick={() => p.setFormeChoisie(f.id)}>
              {f.libelle}
            </button>
          ))}
        </div>
      )}
      {p.selection && (
        <div role="group" aria-label="Objets choisis" className="flex flex-wrap items-center gap-2">
          <button type="button" className={`${p.selection.multiple ? OPTION_CHOISIE : OUTIL_GRIS} ${PUCE}`} aria-pressed={p.selection.multiple}
            title="Quand c’est activé, toucher un objet l’ajoute à la sélection ou l’en retire" onClick={p.selection.onMultiple}>
            Choisir plusieurs
          </button>
          {p.selection.nombre === 0 ? (
            <p className="text-base text-[var(--text2)]" aria-live="polite">
              {p.selection.multiple ? 'Toucher les objets à choisir, l’un après l’autre.' : 'Toucher un objet de la page pour le choisir.'}
            </p>
          ) : (
            <>
              <span className="text-base text-[var(--text2)]" aria-live="polite">{p.selection.nombre === 1 ? '1 objet choisi' : `${p.selection.nombre} objets choisis`}</span>
              {p.selection.modifiable && <button type="button" className={`${OUTIL_GRIS} ${PUCE}`} onClick={p.selection.onModifier}>Modifier</button>}
              {p.selection.peutGrouper && <button type="button" className={`${OUTIL_GRIS} ${PUCE}`} onClick={p.selection.onGrouper}>Grouper</button>}
              {p.selection.peutDegrouper && <button type="button" className={`${OUTIL_GRIS} ${PUCE}`} onClick={p.selection.onDegrouper}>Dégrouper</button>}
              <button type="button" className={`${OUTIL_GRIS} ${PUCE}`} onClick={p.selection.onSupprimer}>Supprimer</button>
            </>
          )}
        </div>
      )}
      {p.surligneur && (
        <div role="group" aria-label="Surligneur" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {p.surligneur.afficherMode && (
            <div role="group" aria-label="Mode de tracé" className={CONTENEUR_SEGMENTS}>
              <button type="button" className={p.surligneur.mode === 'libre' ? SEGMENT_ACTIF : SEGMENT} aria-pressed={p.surligneur.mode === 'libre'}
                title="Le trait suit le doigt" onClick={() => p.surligneur?.setMode('libre')}>Libre</button>
              <button type="button" className={p.surligneur.mode === 'lineaire' ? SEGMENT_ACTIF : SEGMENT} aria-pressed={p.surligneur.mode === 'lineaire'}
                title="Glisser du début à la fin : le trait reste droit" onClick={() => p.surligneur?.setMode('lineaire')}>Linéaire</button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <label htmlFor="epaisseur-surligneur" className="text-base">Épaisseur</label>
            <input id="epaisseur-surligneur" type="range" className="h-11 w-36 cursor-pointer accent-[#1d4ed8]"
              min={SURLIGNEUR_EPAISSEUR_MIN_MM} max={SURLIGNEUR_EPAISSEUR_MAX_MM} step={SURLIGNEUR_EPAISSEUR_PAS_MM}
              value={p.surligneur.epaisseur} onChange={e => p.surligneur?.setEpaisseur(Number(e.target.value))}
              aria-valuetext={`${String(p.surligneur.epaisseur).replace('.', ',')} millimètres`} />
            <span className="min-w-[4.5rem] text-base" aria-live="polite">{String(p.surligneur.epaisseur).replace('.', ',')} mm</span>
            {/* Aperçu : un trait de la vraie épaisseur (1 mm ≈ 3,78 px à 100 %) */}
            <span aria-hidden className="inline-block w-14 shrink-0 rounded-sm"
              style={{ height: `${Math.max(2, p.surligneur.epaisseur * 3.78)}px`, background: p.surligneur.couleur, opacity: SURLIGNEUR_OPACITE }} />
          </div>
        </div>
      )}
      {p.miseEnForme && (
        <div role="group" aria-label="Mise en forme du texte" onMouseDown={e => { if (p.gardeSaisie) e.preventDefault(); }} className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {p.gardeSaisie && (
            <p className="basis-full text-base text-[var(--text2)]">
              Pour changer seulement quelques mots : les sélectionner dans le texte, puis choisir une couleur{p.niveau === 'secondaire' ? ', Gras ou Souligné' : ''}. Sans sélection, le changement vaut pour tout le bloc.
            </p>
          )}
          <div role="group" aria-label="Alignement" className="flex flex-wrap items-center gap-2">
            <span className="text-base">Alignement</span>
            <div className={CONTENEUR_SEGMENTS}>
              {ALIGNEMENTS.map(a => (
                <button key={a.id} type="button" className={p.miseEnForme?.alignement === a.id ? SEGMENT_ACTIF : SEGMENT}
                  aria-pressed={p.miseEnForme?.alignement === a.id} title={a.aide} onClick={() => p.miseEnForme?.onAlignement(a.id)}>
                  {a.libelle}
                </button>
              ))}
            </div>
          </div>
          <div role="group" aria-label="Paragraphe" className="flex flex-wrap items-center gap-2">
            <span className="text-base">Interligne</span>
            <div className={CONTENEUR_SEGMENTS}>
              {INTERLIGNES.map(i => (
                <button key={i.valeur} type="button" className={p.miseEnForme?.interligne === i.valeur ? SEGMENT_ACTIF : SEGMENT}
                  aria-pressed={p.miseEnForme?.interligne === i.valeur} title={i.aide} onClick={() => p.miseEnForme?.onInterligne(i.valeur)}>
                  {i.libelle}
                </button>
              ))}
            </div>
            <button type="button" className={`${p.miseEnForme.retrait ? OPTION_CHOISIE : OUTIL_GRIS} ${PUCE}`} aria-pressed={!!p.miseEnForme.retrait}
              title="Décale d’environ 1 cm la première ligne de chaque paragraphe (un paragraphe commence après chaque saut de ligne)"
              onClick={() => p.miseEnForme?.onRetrait(!p.miseEnForme.retrait)}>
              Retrait
            </button>
          </div>
          {p.niveau === 'secondaire' && (
            <div role="group" aria-label="Style des caractères" className="flex flex-wrap items-center gap-2">
              <span className="text-base">Style</span>
              <button type="button" className={`${p.miseEnForme.gras ? OPTION_CHOISIE : OUTIL_GRIS} ${PUCE} !font-bold`} aria-pressed={!!p.miseEnForme.gras}
                title="Texte en gras" onClick={() => p.miseEnForme?.onGras(!p.miseEnForme.gras)}>
                Gras
              </button>
              <button type="button" className={`${p.miseEnForme.souligne ? OPTION_CHOISIE : OUTIL_GRIS} ${PUCE} !underline`} aria-pressed={!!p.miseEnForme.souligne}
                title="Texte souligné" onClick={() => p.miseEnForme?.onSouligne(!p.miseEnForme.souligne)}>
                Souligné
              </button>
            </div>
          )}
        </div>
      )}
      {p.nombresGraduee && (
        <div role="group" aria-label="Droite graduée" className="flex flex-wrap items-center gap-2">
          <button type="button" className={`${p.nombresGraduee.valeur ? OPTION_CHOISIE : OUTIL_GRIS} ${PUCE}`} aria-pressed={p.nombresGraduee.valeur}
            title="Écrit toutes les graduations. Éteint : seuls les deux bouts sont numérotés."
            onClick={() => p.nombresGraduee?.onChoisir(!p.nombresGraduee.valeur)}>
            Afficher les nombres
          </button>
        </div>
      )}
      {p.mesureAngle && (
        <div role="group" aria-label="Mesure de l'angle" className="flex flex-wrap items-center gap-2">
          <button type="button" className={`${p.mesureAngle.valeur ? OPTION_CHOISIE : OUTIL_GRIS} ${PUCE}`} aria-pressed={!!p.mesureAngle.valeur}
            title="Écrit la mesure de l’angle en degrés. À activer après avoir mesuré soi-même, pour vérifier."
            onClick={() => p.mesureAngle?.onChoisir(!p.mesureAngle.valeur)}>
            Afficher la mesure
          </button>
          <button type="button" className={`${p.mesureAngle.rentrant ? OPTION_CHOISIE : OUTIL_GRIS} ${PUCE}`} aria-pressed={!!p.mesureAngle.rentrant}
            title="Marque l’angle de l’autre côté des deux côtés : un angle de plus de 180°."
            onClick={() => p.mesureAngle?.onRentrant(!p.mesureAngle.rentrant)}>
            Plus de 180°
          </button>
        </div>
      )}
      {p.reglageDroite && (
        <div role="group" aria-label="Type de tracé" className="flex flex-wrap items-center gap-2">
          <div className={CONTENEUR_SEGMENTS}>
            {GENRES_DROITE.map(g => (
              <button key={g.id} type="button" className={p.reglageDroite?.genre === g.id ? SEGMENT_ACTIF : SEGMENT} aria-pressed={p.reglageDroite?.genre === g.id}
                title={g.aide} onClick={() => p.reglageDroite?.onChoisir({ genre: g.id })}>{g.libelle}</button>
            ))}
          </div>
          {p.reglageDroite.segment && (
            <>
              <button type="button" className={`${p.reglageDroite.mesure ? OPTION_CHOISIE : OUTIL_GRIS} ${PUCE}`} aria-pressed={!!p.reglageDroite.mesure}
                title="Écrit la longueur en cm à côté du segment." onClick={() => p.reglageDroite?.onChoisir({ mesure: !p.reglageDroite.mesure })}>
                Afficher la longueur
              </button>
              <ChampLongueur valeurMm={p.reglageDroite.longueurMm} direct={p.reglageDroite.nouveau} onChoisir={mm => p.reglageDroite?.onChoisir({ longueurMm: mm })} />
            </>
          )}
        </div>
      )}
      {p.trigo && <OptionsTrigo {...p.trigo} />}
      {p.figuresAngles && <OptionsAngles {...p.figuresAngles} />}
      {p.transformer && <OptionsTransformer {...p.transformer} />}
      {p.construire && <OptionsConstruire {...p.construire} />}
      {p.nomPoint && <ChampNomPoint key={p.nomPoint.id} valeur={p.nomPoint.valeur} onChoisir={p.nomPoint.onChoisir} />}
      {p.marqueDroite && (
        <div role="group" aria-label="Marque des points de la droite" className="flex flex-wrap items-center gap-2">
          <span className="text-base">Marque des points</span>
          <div className={CONTENEUR_SEGMENTS}>
            <button type="button" className={p.marqueDroite.valeur === 'point' ? SEGMENT_ACTIF : SEGMENT} aria-pressed={p.marqueDroite.valeur === 'point'}
              title="Un rond plein, deux fois plus gros que le trait" onClick={() => p.marqueDroite?.onChoisir('point')}>Point</button>
            <button type="button" className={p.marqueDroite.valeur === 'croix' ? SEGMENT_ACTIF : SEGMENT} aria-pressed={p.marqueDroite.valeur === 'croix'}
              title="Une petite croix" onClick={() => p.marqueDroite?.onChoisir('croix')}>Croix</button>
          </div>
        </div>
      )}
      {p.tailleTexte && (
        <div role="group" aria-label="Taille du texte" onMouseDown={e => { if (p.gardeSaisie) e.preventDefault(); }} className="flex items-center gap-2">
          <span className="text-base font-medium">Taille</span>
          <div className={CONTENEUR_SEGMENTS}>
            {TAILLES_TEXTE_PT.map(t => (
              <button key={t} type="button" className={(p.tailleTexte?.valeur === t ? SEGMENT_ACTIF : SEGMENT) + ' !min-w-[52px]'}
                aria-pressed={p.tailleTexte?.valeur === t} title={`Taille ${t}`} onClick={() => p.tailleTexte?.onChoisir(t)}>
                {t}
              </button>
            ))}
          </div>
        </div>
      )}
      {p.geometrie?.rayonCompas != null && (
        <div role="group" aria-label="Écartement du compas" className="flex flex-col gap-1.5">
          <div className="flex items-baseline gap-3">
            <span className="text-base font-medium">Écartement du compas</span>
            <span className="text-lg font-bold" aria-live="polite">{longueurCm(p.geometrie.rayonCompas)}</span>
          </div>
          <div className="flex gap-1.5">
            {([['−1 cm', -10], ['−1 mm', -1], ['+1 mm', 1], ['+1 cm', 10]] as const).map(([libelle, delta]) => (
              <button key={libelle} type="button" className={`${OUTIL_GRIS} ${PUCE} justify-center !min-w-[56px] !px-2`} onClick={() => p.geometrie!.ajusterRayon(delta)}>{libelle}</button>
            ))}
          </div>
        </div>
      )}
      {p.geometrie?.lignesCache != null && (
        <div role="group" aria-label="Cache-ligne" className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-medium">Lignes visibles</span>
            <div className={CONTENEUR_SEGMENTS}>
              {LIGNES_CACHE.map(n => (
                <button key={n} type="button" className={(p.geometrie?.lignesCache === n ? SEGMENT_ACTIF : SEGMENT) + ' !min-w-[48px]'}
                  aria-pressed={p.geometrie?.lignesCache === n} onClick={() => p.geometrie?.changerLignesCache(n)}>{n}</button>
              ))}
            </div>
          </div>
          <div className="flex gap-1.5">
            <button type="button" className={`${OUTIL_GRIS} ${PUCE} gap-2`} onClick={() => p.geometrie?.deplacerCache(-1)}><IconeUi nom="haut" />Monter</button>
            <button type="button" className={`${OUTIL_GRIS} ${PUCE} gap-2`} onClick={() => p.geometrie?.deplacerCache(1)}><IconeUi nom="bas" />Descendre</button>
          </div>
        </div>
      )}
      {p.geometrie?.facteurLoupe != null && (
        <div role="group" aria-label="Agrandissement de la loupe" className="flex items-center gap-2">
          <span className="text-base font-medium">Loupe</span>
          <div className={CONTENEUR_SEGMENTS}>
            {FACTEURS_LOUPE.map(f => (
              <button key={f} type="button" className={(p.geometrie?.facteurLoupe === f ? SEGMENT_ACTIF : SEGMENT) + ' !min-w-[56px]'}
                aria-pressed={p.geometrie?.facteurLoupe === f} onClick={() => p.geometrie?.changerFacteurLoupe(f)}>×{f}</button>
            ))}
          </div>
        </div>
      )}
      <button type="button" className={`${OUTIL_GRIS} ml-auto gap-2 ${PUCE}`} aria-expanded onClick={p.onReplier} title="Replier cette fenêtre pour voir toute la page">
        <IconeUi nom="bas" />Replier
      </button>
    </div>
  );
}
