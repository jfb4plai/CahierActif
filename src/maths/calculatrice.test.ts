import { describe, expect, it } from 'vitest';
import { affichage, appuyer, ETAT_INITIAL, toucheClavier, type ToucheCalc } from './calculatrice';

const taper = (s: string) => {
  let e = ETAT_INITIAL;
  for (const t of s.split(' ')) e = appuyer(e, t as ToucheCalc);
  return affichage(e);
};

describe('calculatrice', () => {
  it('quatre opérations', () => {
    expect(taper('1 2 + 8 =')).toBe('20');
    expect(taper('1 2 - 8 =')).toBe('4');
    expect(taper('6 × 7 =')).toBe('42');
    expect(taper('8 4 ÷ 4 =')).toBe('21');
  });
  it('virgule décimale à l’affichage', () => {
    expect(taper('1 , 5')).toBe('1,5');
    expect(taper(', 5')).toBe('0,5');
    expect(taper('1 , 5 , 2')).toBe('1,52');
    expect(taper('1 , 5 + 2 , 2 5 =')).toBe('3,75');
  });
  it('évite le bruit flottant', () => {
    expect(taper('0 , 1 + 0 , 2 =')).toBe('0,3');
  });
  it('chaînage : calcule au fur et à mesure', () => {
    expect(taper('2 + 3 × 4 =')).toBe('20');
    expect(taper('2 + 3 +')).toBe('5');
  });
  it('changer d’opérateur remplace le précédent', () => {
    expect(taper('5 + × 3 =')).toBe('15');
  });
  it('pourcentage', () => {
    expect(taper('5 0 %')).toBe('0,5');
    expect(taper('2 0 0 + 1 0 %')).toBe('220');
    expect(taper('2 0 0 - 1 0 %')).toBe('180');
    expect(taper('2 0 0 × 1 0 %')).toBe('20');
    expect(taper('2 0 0 ÷ 1 0 %')).toBe('2000');
  });
  it('division par zéro : Erreur, puis on repart', () => {
    expect(taper('5 ÷ 0 =')).toBe('Erreur');
    expect(taper('5 ÷ 0 = 7')).toBe('7');
  });
  it('C remet à zéro, effacer retire un chiffre', () => {
    expect(taper('1 2 C')).toBe('0');
    expect(taper('1 2 3 eff')).toBe('12');
    expect(taper('5 eff')).toBe('0');
  });
  it('un nouveau chiffre après = repart de zéro', () => {
    expect(taper('2 + 3 = 7')).toBe('7');
  });
  it('limite de 10 chiffres', () => {
    expect(taper('1 2 3 4 5 6 7 8 9 0 1 2')).toBe('1234567890');
  });
  it('clavier', () => {
    expect(toucheClavier('*')).toBe('×');
    expect(toucheClavier('.')).toBe(',');
    expect(toucheClavier('a')).toBeNull();
  });
});
