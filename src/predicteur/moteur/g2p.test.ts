// COPIE de predicteur-mots/predicteur-core/test/g2p.test.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { cleSonore } from './g2p.ts';

const memeCle = (a: string, b: string) => assert.equal(cleSonore(a), cleSonore(b), `${a} vs ${b}`);

test('ph = f, accents ignorés', () => {
  memeCle('photographie', 'fotografi');
  memeCle('école', 'ecole');
});
test('eau/au/o', () => {
  memeCle('château', 'chato');
  memeCle('oiseau', 'wazo');
});
test('c et g doux ou durs', () => {
  assert.equal(cleSonore('cirque').startsWith('s'), true);
  assert.equal(cleSonore('carte').startsWith('k'), true);
  memeCle('girafe', 'jiraf');
});
test('nasales', () => {
  memeCle('enfant', 'anfan');
  memeCle('maison', 'mezon');
});
test('lettres finales muettes sauf en mode partiel', () => {
  assert.equal(cleSonore('chat'), 'Sa');
  assert.equal(cleSonore('chat', true), 'Sat');
});
test('consonne doublée = un son', () => {
  memeCle('pomme', 'pome');
});
