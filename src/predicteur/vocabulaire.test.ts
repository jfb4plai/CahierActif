import { describe, expect, it } from 'vitest';
import { decouperMots, motsInconnus, nettoyerMots } from './vocabulaire';

describe('vocabulaire du chapitre', () => {
  it('découpe sur les apostrophes, garde les mots d’au moins 3 lettres', () => {
    expect(decouperMots("L'artère et la veine.")).toEqual(['artère', 'veine']);
  });
  it('recolle une césure de fin de ligne et retire les traits d’union conditionnels', () => {
    expect(decouperMots('choles-\ntérol')).toEqual(['cholestérol']);
    expect(decouperMots('choles-\r\ntérol')).toEqual(['cholestérol']);
    expect(decouperMots('glu\u00adcide')).toEqual(['glucide']);
  });
  it('normalise les ligatures et les accents décomposés d’un PDF', () => {
    expect(decouperMots('proﬁl')).toEqual(['profil']);
    expect(decouperMots('artère'.normalize('NFD'))).toEqual(['artère']);
  });
  it('minuscules et sans doublons', () => {
    expect(decouperMots('Glucide, glucide ; GLUCIDE')).toEqual(['glucide']);
  });
  it('nettoie une liste lue, même abîmée, et la limite à 200 mots', () => {
    expect(nettoyerMots('abc')).toEqual([]);
    expect(nettoyerMots([1, ' Lipide ', null])).toEqual(['lipide']);
    const lettres = 'abcdefghij';
    const distincts = Array.from({ length: 250 }, (_, i) => 'mot' + String(i).padStart(3, '0').split('').map(c => lettres[Number(c)]).join(''));
    expect(nettoyerMots(distincts)).toHaveLength(200);
  });
  it('relève les mots que le lexique ne connaît pas', () => {
    expect(motsInconnus('le sang et le glucide', m => m === 'sang')).toEqual(['glucide']);
  });
});

describe('césures d’un PDF', () => {
  it.each([['trait d’union conditionnel', '\u00ad'], ['trait d’union typographique', '\u2010'], ['trait d’union insécable', '\u2011']])('recolle un mot coupé par un %s', (_nom, t) => {
    expect(decouperMots(`photo${t}\nsynthèse`)).toEqual(['photosynthèse']);
  });
});
