import { Circle, Group, Line, Text } from 'react-konva';
import { DEMI_CROIX_MM, chevron, droiteSurPage, marqueDe, positionLongueur, rayonPoint, texteLongueur } from '../model/droites';
import type { Droite } from '../model/types';

/** Droite, demi-droite ou segment, avec une marque (point plein ou croix) sur chacun des deux points. */
export function DroiteVue({ o, largeur, hauteur }: { o: Droite; largeur: number; hauteur: number }) {
  const s = droiteSurPage(o, largeur, hauteur);
  const point = marqueDe(o) === 'point';
  const m = o.genre === 'segment' && o.mesure ? positionLongueur(o) : null;
  const epCroix = Math.max(0.35, o.epaisseur);
  return (
    <Group>
      {s && <Line points={[s.x1, s.y1, s.x2, s.y2]} stroke={o.couleur} strokeWidth={o.epaisseur} lineCap="round" hitStrokeWidth={4} />}
      {marqueDe(o) !== 'aucune' && [o.a, o.b].map((q, i) => (
        point ? (
          <Circle key={i} x={q.x} y={q.y} radius={rayonPoint(o.epaisseur)} fill={o.couleur} />
        ) : (
          <Group key={i}>
            <Line points={[q.x - DEMI_CROIX_MM, q.y - DEMI_CROIX_MM, q.x + DEMI_CROIX_MM, q.y + DEMI_CROIX_MM]} stroke={o.couleur} strokeWidth={epCroix} lineCap="round" />
            <Line points={[q.x - DEMI_CROIX_MM, q.y + DEMI_CROIX_MM, q.x + DEMI_CROIX_MM, q.y - DEMI_CROIX_MM]} stroke={o.couleur} strokeWidth={epCroix} lineCap="round" />
          </Group>
        )
      ))}
      {o.paralleles && <Line points={chevron(o).flatMap(q => [q.x, q.y])} stroke={o.couleur} strokeWidth={o.epaisseur} lineCap="round" lineJoin="round" />}
      {m && <Text x={m.x - 10} y={m.y - 2.2} width={20} align="center" text={texteLongueur(o)} fontFamily="Arial" fontSize={3.6} fill={o.couleur} listening={false} />}
    </Group>
  );
}
