import { Circle, Group, Text } from 'react-konva';
import type { PointGeo } from '../model/types';

/** Point nommé : un rond plein et sa lettre, en haut à droite. */
export function PointVue({ o }: { o: PointGeo }) {
  return (
    <Group>
      <Circle x={o.x} y={o.y} radius={0.9} fill={o.couleur} hitStrokeWidth={4} />
      <Text x={o.x + 1.4} y={o.y - 5.2} text={o.nom} fontFamily="Arial" fontSize={4.2} fill={o.couleur} listening={false} />
    </Group>
  );
}
