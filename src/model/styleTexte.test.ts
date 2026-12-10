import { describe, expect, it } from 'vitest';
import { appliquerStyle, plagesDepuis, retirerDesPlages, stylesParCaractere, styleBloc } from './styleTexte';
import { mettreEnPage, type Mesure } from './texte';
import type { Texte } from './types';

const mesure: Mesure = (s, g) => s.length * (g ? 3 : 2);
const t = (texte: string, plus: Partial<Texte> = {}): Texte => ({ id: 't', type: 'texte', x: 0, y: 0, largeur: 100, texte, taillePt: 12, couleur: '#000000', ...plus });

describe('styleTexte', () => {
  it('applique une couleur à des mots et la lit caractère par caractère', () => {
    const o = t('un deux trois');
    const styles = appliquerStyle(o, 3, 7, { couleur: '#ff0000' });
    expect(styles).toEqual([{ debut: 3, fin: 7, couleur: '#ff0000' }]);
    const eff = stylesParCaractere({ ...o, styles });
    expect(eff[3].couleur).toBe('#ff0000');
    expect(eff[2].couleur).toBe('#000000');
  });
  it('basculer : met le gras, puis le retire si toute la sélection l’a', () => {
    const o = t('abcdef');
    const gras = appliquerStyle(o, 1, 4, { gras: 'basculer' });
    expect(gras).toEqual([{ debut: 1, fin: 4, gras: true }]);
    expect(appliquerStyle({ ...o, styles: gras }, 1, 4, { gras: 'basculer' })).toBeUndefined();
    // sélection mixte : tout passe en gras
    expect(appliquerStyle({ ...o, styles: gras }, 0, 6, { gras: 'basculer' })).toEqual([{ debut: 0, fin: 6, gras: true }]);
  });
  it('une plage égale au style du bloc disparaît', () => {
    expect(appliquerStyle(t('abc', { couleur: '#ff0000' }), 0, 3, { couleur: '#FF0000' })).toBeUndefined();
  });
  it('plagesDepuis fusionne les caractères voisins identiques', () => {
    const base = styleBloc(t(''));
    const rouge = { ...base, couleur: '#ff0000' };
    expect(plagesDepuis([base, rouge, rouge, base, rouge], base)).toEqual([
      { debut: 1, fin: 3, couleur: '#ff0000' }, { debut: 4, fin: 5, couleur: '#ff0000' },
    ]);
  });
  it('retirerDesPlages : le bloc entier reprend la main', () => {
    expect(retirerDesPlages([{ debut: 0, fin: 2, couleur: '#f00', gras: true }], ['couleur'])).toEqual([{ debut: 0, fin: 2, gras: true }]);
    expect(retirerDesPlages([{ debut: 0, fin: 2, couleur: '#f00' }], ['couleur'])).toBeUndefined();
  });
});

describe('mise en page avec mots mis en forme', () => {
  it('un segment par morceau, couleur et gras portés par le segment', () => {
    const o = t('un deux trois', { styles: [{ debut: 3, fin: 7, couleur: '#ff0000', gras: true }] });
    const [l] = mettreEnPage(o, mesure).lignes;
    expect(l.segments.map(s => s.texte)).toEqual(['un', 'deux', 'trois']);
    expect(l.segments[1]).toMatchObject({ couleur: '#ff0000', gras: true });
    // « deux » en gras : 4 × 3 = 12 mm au lieu de 8
    expect(l.segments[2].x).toBeCloseTo(2 * 2 + 2 + 12 + 2, 6);
  });
  it('un mot coupé en deux morceaux de style : le mot reste d’un seul tenant à la ligne', () => {
    const o = t('aa bbcc', { largeur: 12, styles: [{ debut: 5, fin: 7, couleur: '#ff0000' }] });
    expect(mettreEnPage(o, mesure).lignes.map(l => l.segments.map(s => s.texte).join('|'))).toEqual(['aa', 'bb|cc']);
  });
  it('soulignement : seulement sous les mots soulignés, une espace entre deux mots soulignés l’est aussi', () => {
    const o = t('un deux trois', { styles: [{ debut: 0, fin: 7, souligne: true }] });
    const [l] = mettreEnPage(o, mesure).lignes;
    expect(l.soulignes).toHaveLength(1);
    expect(l.soulignes![0].x1).toBe(0);
    expect(l.soulignes![0].x2).toBeCloseTo(4 + 2 + 8, 6); // « un deux » d'un seul trait
    expect(l.souligne).toBeUndefined();
  });
  it('sans plages : mise en page inchangée', () => {
    const [l] = mettreEnPage(t('un deux'), mesure).lignes;
    expect(l.segments).toEqual([{ texte: 'un deux', x: 0 }]);
  });
});
