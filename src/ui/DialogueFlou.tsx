import { useEffect, useRef } from 'react';

type Props = { nbAnnotations: number; enCours: boolean; erreur: string | null; onConfirmer: () => void; onAnnuler: () => void };

/** Confirmation du floutage définitif. Le focus part sur Annuler : l'action irréversible demande un geste volontaire. */
export function DialogueFlou({ nbAnnotations, enCours, erreur, onConfirmer, onAnnuler }: Props) {
  const annuler = useRef<HTMLButtonElement>(null);
  useEffect(() => annuler.current?.focus(), []);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="presentation"
      onKeyDown={e => { if (e.key === 'Escape' && !enCours) onAnnuler(); }}>
      <div className="carte-flottante w-full max-w-sm p-5" role="alertdialog" aria-modal="true" aria-labelledby="titre-flou" aria-describedby="texte-flou">
        <h2 id="titre-flou" className="mb-2 text-xl font-bold">Flouter définitivement ?</h2>
        <div id="texte-flou" className="mb-3 text-base">
          <p className="font-medium">Ce floutage ne pourra pas être annulé.</p>
          <p className="mt-1 text-[var(--text2)]">Le contenu de la zone bleue est remplacé dans le document, dans le PDF exporté et dans le fichier .cahier.</p>
          {nbAnnotations > 0 && (
            <p className="mt-1 text-[var(--text2)]">{nbAnnotations === 1 ? '1 annotation touche' : `${nbAnnotations} annotations touchent`} cette zone et sera supprimée.</p>
          )}
        </div>
        {enCours && <p role="status" aria-live="polite" className="mb-2 text-base">Floutage en cours…</p>}
        {erreur && <p role="alert" className="mb-2 text-base text-[#b91c1c]">{erreur}</p>}
        <div className="flex gap-2">
          <button type="button" className="plai-btn min-h-[48px]" disabled={enCours} onClick={onConfirmer}>Flouter</button>
          <button type="button" ref={annuler} className="plai-btn-secondaire min-h-[48px]" disabled={enCours} onClick={onAnnuler}>Annuler</button>
        </div>
      </div>
    </div>
  );
}
