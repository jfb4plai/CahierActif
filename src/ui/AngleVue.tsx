import { Line } from 'react-konva';
import { pointsArc } from '../model/angles';
import type { Angle, Point } from '../model/types';

/** Les deux côtés de l'angle et l'arc de cercle tracé à l'intérieur (la marque d'un angle). */
export function AngleVue({ o }: { o: Pick<Angle, 's' | 'a' | 'b' | 'couleur' | 'epaisseur'> }) {
  const arc: Point[] = pointsArc(o);
  return (
    <>
      <Line points={[o.a.x, o.a.y, o.s.x, o.s.y, o.b.x, o.b.y]} stroke={o.couleur} strokeWidth={o.epaisseur} lineCap="round" lineJoin="round" hitStrokeWidth={4} />
      <Line points={arc.flatMap(q => [q.x, q.y])} stroke={o.couleur} strokeWidth={o.epaisseur} lineCap="round" lineJoin="round" hitStrokeWidth={4} />
    </>
  );
}
