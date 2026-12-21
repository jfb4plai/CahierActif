import { Group, Line, Rect, Text } from 'react-konva';
import { AXE_MM, DEMI_TRAIT_MM, HAUTEUR_MM, graduations } from '../maths/graduee';
import type { Graduee } from '../model/types';

export function GradueeVue({ o }: { o: Graduee }) {
  return (
    <Group x={o.x} y={o.y}>
      <Rect width={o.longueurMm} height={HAUTEUR_MM} fill="rgba(0,0,0,0)" />
      <Line points={[0, AXE_MM, o.longueurMm, AXE_MM]} stroke={o.couleur} strokeWidth={0.5} />
      {graduations(o).map((g, i) => (
        <Group key={i} x={g.x}>
          <Line points={[0, AXE_MM - DEMI_TRAIT_MM, 0, AXE_MM + DEMI_TRAIT_MM]} stroke={o.couleur} strokeWidth={0.4} />
          {g.affichee && <Text x={-8} y={AXE_MM + 4} width={16} text={g.valeur} align="center" fontFamily="Arial" fontSize={4.2} fill={o.couleur} />}
        </Group>
      ))}
    </Group>
  );
}
