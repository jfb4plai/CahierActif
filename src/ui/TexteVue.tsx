import { useMemo } from 'react';
import { Group, Text } from 'react-konva';
import { ptVersMm } from '../lib/units';
import { interligneDe, mettreEnPage, type Mesure } from '../model/texte';
import type { Texte } from '../model/types';

let contexte: CanvasRenderingContext2D | null = null;

/** Mesure d'Arial au canvas : largeur à 100 px ramenée à la taille du texte (mm). */
export function mesureArial(taillePt: number): Mesure {
  if (!contexte) {
    contexte = document.createElement('canvas').getContext('2d');
    if (contexte) contexte.font = '100px Arial';
  }
  const ctx = contexte;
  const taille = ptVersMm(taillePt);
  return s => (ctx ? (ctx.measureText(s).width / 100) * taille : s.length * 0.52 * taille);
}

/**
 * Texte posé sur la page : mêmes lignes que dans le PDF (voir mettreEnPage), chaque ligne ou chaque mot (texte justifié)
 * posé à sa place. Konva ne sait ni justifier ni mettre un retrait : la mise en page est faite ici.
 */
export function TexteVue({ o }: { o: Texte }) {
  const mep = useMemo(
    () => mettreEnPage(o, mesureArial(o.taillePt)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [o.texte, o.largeur, o.taillePt, o.alignement, o.interligne, o.retrait],
  );
  const taille = ptVersMm(o.taillePt);
  return (
    <Group x={o.x} y={o.y}>
      {mep.lignes.flatMap((l, i) =>
        l.segments.map((s, j) => (
          <Text key={`${i}-${j}`} x={s.x} y={l.y} text={s.texte} fontFamily="Arial" fontSize={taille} lineHeight={interligneDe(o)} fill={o.couleur} />
        )),
      )}
    </Group>
  );
}
