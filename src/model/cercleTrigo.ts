import { formeDepuisGlisse } from './formes';
import { nouvelId } from './types';
import type { Angle, Droite, Objet, Point, PointGeo, Texte } from './types';

export const RAYON_TRIGO = 40; // mm
const PREFIXE = 'trigo-';
export const REMARQUABLES = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330, 360];

const normer = (deg: number) => (Number.isFinite(deg) ? Math.min(360, Math.max(0, deg)) : 30);
const virgule = (v: number) => (Math.round(v * 100) / 100 || 0).toFixed(2).replace('.', ',').replace('-', '−');

/** Valeurs de cos, sin et tg : exactes aux angles remarquables, sinon arrondies au centième. */
export function valeursTrigo(deg: number): { cos: string; sin: string; tg: string } {
  const a = ((deg % 360) + 360) % 360;
  const ref = a % 180 <= 90 ? a % 180 : 180 - (a % 180);
  const exactes: Record<number, [string, string, string]> = {
    0: ['1', '0', '0'], 30: ['√3/2', '1/2', '√3/3'], 45: ['√2/2', '√2/2', '1'], 60: ['1/2', '√3/2', '√3'], 90: ['0', '1', 'non définie'],
  };
  const r = (a * Math.PI) / 180;
  const e = exactes[ref];
  if (!e) return { cos: `≈ ${virgule(Math.cos(r))}`, sin: `≈ ${virgule(Math.sin(r))}`, tg: `≈ ${virgule(Math.tan(r))}` };
  const signe = (v: string, negatif: boolean) => (negatif && v !== '0' && v !== 'non définie' ? `−${v}` : v);
  const cosNeg = a > 90 && a < 270, sinNeg = a > 180;
  return { cos: signe(e[0], cosNeg), sin: signe(e[1], sinNeg), tg: signe(e[2], cosNeg !== sinNeg) };
}

/** Mesure en radians écrite en fraction de π ; arrondie si la fraction n'est pas simple. */
export function enRadians(deg: number): string {
  if (deg === 0) return '0';
  const pgcd = (x: number, y: number): number => (y ? pgcd(y, x % y) : x);
  if (!Number.isInteger(deg)) return `≈ ${virgule((deg * Math.PI) / 180)}`;
  const g = pgcd(deg, 180), n = deg / g, d = 180 / g;
  if (d > 12) return `≈ ${virgule((deg * Math.PI) / 180)}`;
  return `${n === 1 ? '' : n}π${d === 1 ? '' : `/${d}`}`;
}

/** Angle visé par un toucher : un angle remarquable à 5° près, sinon le degré entier. */
export function angleTouche(centre: Point, q: Point): number {
  const a = ((Math.atan2(centre.y - q.y, q.x - centre.x) * 180) / Math.PI + 360) % 360;
  const proche = REMARQUABLES.find(v => Math.abs(v - a) <= 5);
  return proche === undefined ? Math.round(a) : proche % 360;
}

/** Le cercle trigonométrique de la page que ce toucher vise, s'il y en a un. */
export function cercleVise(objets: Objet[], q: Point): { groupe: string; centre: Point } | null {
  for (let k = objets.length - 1; k >= 0; k--) {
    const g = objets[k].groupe;
    if (!g?.startsWith(PREFIXE)) continue;
    const o = objets.find((x): x is PointGeo & { groupe?: string } => x.groupe === g && x.type === 'point'); // le premier : le centre
    if (o && Math.hypot(q.x - o.x, q.y - o.y) <= RAYON_TRIGO * 1.2) return { groupe: g, centre: { x: o.x, y: o.y } };
  }
  return null;
}

export type OptionsTrigo = { angle: number; valeurs: boolean; radians: boolean };

/** Cercle trigonométrique de centre `c` avec le point M à l'angle demandé, en objets ordinaires groupés. */
export function figureTrigo(c: Point, o: OptionsTrigo, couleur: string, epaisseur: number, groupe = PREFIXE + nouvelId()): Objet[] {
  const R = RAYON_TRIGO;
  const deg = normer(o.angle);
  const rad = (deg * Math.PI) / 180;
  const au = (x: number, y: number): Point => ({ x: c.x + x * R, y: c.y - y * R });
  const cos = Math.cos(rad), sin = Math.sin(rad), tg = Math.tan(rad);
  const objets: Objet[] = [];
  const point = (p: Point, nom: string) => objets.push({ id: nouvelId(), type: 'point', x: p.x, y: p.y, nom, couleur } as PointGeo);
  const ligne = (a: Point, b: Point, teinte = couleur, ep = epaisseur) => {
    if (Math.hypot(a.x - b.x, a.y - b.y) > 0.5) objets.push({ id: nouvelId(), type: 'droite', a, b, genre: 'segment', marque: 'aucune', couleur: teinte, epaisseur: ep } as Droite);
  };
  const ecrire = (p: Point, texte: string, teinte = couleur, largeur = 12) =>
    objets.push({ id: nouvelId(), type: 'texte', x: p.x, y: p.y, largeur, texte, taillePt: 14, couleur: teinte } as Texte);

  point(c, ''); // en premier : sert à retrouver le centre
  const rond = formeDepuisGlisse('rond', au(-1, 1), au(1, -1), couleur, epaisseur);
  if (rond) objets.push(rond);
  ligne(au(-1.2, 0), au(1.2, 0), couleur, 0.35);
  ligne(au(0, -1.2), au(0, 1.2), couleur, 0.35);
  ecrire({ x: c.x - 7, y: c.y }, 'O', couleur, 6);
  ecrire({ x: au(1.2, 0).x - 4, y: c.y + 1 }, 'cos', '#1d4ed8');
  ecrire({ x: c.x - 9, y: au(0, 1.2).y - 2 }, 'sin', '#dc2626');
  const M = au(cos, sin);
  // Tangente au point (1 ; 0), tracée tant qu'elle reste à portée de la figure.
  if (Math.abs(cos) > 1e-9 && Math.abs(tg) <= 1.75) {
    const T = au(1, tg);
    ligne(au(1, 0), T, '#15803d', 1.4);
    ligne(cos > 0 ? M : c, T, couleur, 0.35);
  }
  ligne(c, au(cos, 0), '#1d4ed8', 1.4);
  ligne(au(cos, 0), M, '#dc2626', 1.4);
  ligne(c, M);
  if (deg > 0 && deg < 360) {
    objets.push({ id: nouvelId(), type: 'angle', s: c, a: au(0.28, 0), b: au(0.28 * Math.cos(rad - (deg === 180 ? 1e-4 : 0)), 0.28 * Math.sin(rad - (deg === 180 ? 1e-4 : 0))),
      couleur, epaisseur: 0.35, ...(deg > 180 ? { rentrant: true } : {}) } as Angle);
  }
  point(M, '');
  ecrire({ x: c.x + (R + 4) * cos - 2, y: c.y - (R + 4) * sin - 3 }, 'M', couleur, 7);

  const v = valeursTrigo(deg);
  const mesure = o.radians ? `${enRadians(deg)} rad` : `${String(deg).replace('.', ',')}°`;
  const lignes: [string, string][] = [
    [`α = ${o.valeurs ? `${String(deg).replace('.', ',')}° = ${enRadians(deg)} rad` : mesure}`, couleur],
    [`cos α = ${o.valeurs ? v.cos : '……'}`, '#1d4ed8'],
    [`sin α = ${o.valeurs ? v.sin : '……'}`, '#dc2626'],
    [`tg α = ${o.valeurs ? v.tg : '……'}`, '#15803d'],
  ];
  lignes.forEach(([texte, teinte], k) => ecrire({ x: c.x - R, y: c.y + R * 1.2 + 3 + k * 7 }, texte, teinte, 66));
  return objets.map(x => ({ ...x, groupe }));
}
