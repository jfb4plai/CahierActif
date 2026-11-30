import { Line, Text } from 'react-konva';
import { positionMesure, pointsMarque, texteMesure } from '../model/angles';
import type { Angle, Point } from '../model/types';

const TAILLE_MESURE_MM = 3.6;

/** Les deux côtés de l'angle et la marque à l'intérieur (arc de cercle, ou coin pour un angle droit), avec la mesure si elle est demandée. */
export function AngleVue({ o }: { o: Pick<Angle, 's' | 'a' | 'b' | 'couleur' | 'epaisseur' | 'mesure' | 'rentrant'> }) {
  const marque: Point[] = pointsMarque(o);
  const m = o.mesure ? positionMesure(o) : null;
  return (
    <>
      <Line points={[o.a.x, o.a.y, o.s.x, o.s.y, o.b.x, o.b.y]} stroke={o.couleur} strokeWidth={o.epaisseur} lineCap="round" lineJoin="round" hitStrokeWidth={4} />
      <Line points={marque.flatMap(q => [q.x, q.y])} stroke={o.couleur} strokeWidth={o.epaisseur} lineCap="round" lineJoin="round" hitStrokeWidth={4} />
      {m && (
        <Text x={m.x - 10} y={m.y - TAILLE_MESURE_MM * 0.6} width={20} align="center" text={texteMesure(o)} fontFamily="Arial" fontSize={TAILLE_MESURE_MM} fill={o.couleur} listening={false} />
      )}
    </>
  );
}
