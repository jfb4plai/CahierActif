import { useMemo } from 'react';
import { Group, Line, Text } from 'react-konva';
import { ptVersMm } from '../lib/units';
import { epaisseurSouligne, interligneDe, mettreEnPage, type Mesure } from '../model/texte';
import type { Texte } from '../model/types';

let contexte: CanvasRenderingContext2D | null = null;

/** Mesure d'Arial (normal ou gras) au canvas : largeur à 100 px ramenée à la taille du texte (mm). */
export function mesureArial(taillePt: number, gras = false): Mesure {
  if (!contexte) contexte = document.createElement('canvas').getContext('2d');
  const ctx = contexte;
  const taille = ptVersMm(taillePt);
  return (s, g = gras) => {
    if (!ctx) return s.length * (g ? 0.56 : 0.52) * taille;
    ctx.font = g ? 'bold 100px Arial' : '100px Arial';
    return (ctx.measureText(s).width / 100) * taille;
  };
}

/**
 * Texte posé sur la page : mêmes lignes que dans le PDF (voir mettreEnPage), chaque ligne ou chaque mot (texte justifié)
 * posé à sa place. Konva ne sait ni justifier ni mettre un retrait : la mise en page est faite ici.
 */
export function TexteVue({ o }: { o: Texte }) {
  const mep = useMemo(
    () => mettreEnPage(o, mesureArial(o.taillePt, o.gras)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [o.texte, o.largeur, o.taillePt, o.alignement, o.interligne, o.retrait, o.gras, o.souligne, o.styles],
  );
  const taille = ptVersMm(o.taillePt);
  return (
    <Group x={o.x} y={o.y}>
      {mep.lignes.flatMap((l, i) =>
        l.segments.map((s, j) => (
          <Text key={`${i}-${j}`} x={s.x} y={l.y} text={s.texte} fontFamily="Arial" fontStyle={(s.gras ?? o.gras) ? 'bold' : 'normal'}
            fontSize={taille} lineHeight={interligneDe(o)} fill={s.couleur ?? o.couleur} />
        )),
      )}
      {mep.lignes.map((l, i) => l.souligne && (
        <Line key={`s${i}`} points={[l.souligne.x1, l.souligne.y, l.souligne.x2, l.souligne.y]} stroke={o.couleur} strokeWidth={epaisseurSouligne(o.taillePt)} />
      ))}
      {mep.lignes.flatMap((l, i) => (l.soulignes ?? []).map((u, j) => (
        <Line key={`m${i}-${j}`} points={[u.x1, u.y, u.x2, u.y]} stroke={u.couleur ?? o.couleur} strokeWidth={epaisseurSouligne(o.taillePt)} />
      )))}
    </Group>
  );
}
