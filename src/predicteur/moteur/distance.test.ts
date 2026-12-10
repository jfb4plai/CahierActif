// COPIE de predicteur-mots/predicteur-core/test/distance.test.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { distancePrefixe } from './distance.ts';

test('préfixe exact : distance 0', () => {
  assert.equal(distancePrefixe('abc', 'abcdef', 2), 0);
});
test('mot complet identique', () => {
  assert.equal(distancePrefixe('chat', 'chat', 2), 0);
});
test('transposition = 1', () => {
  assert.equal(distancePrefixe('acb', 'abcdef', 2), 1);
});
test('lettre manquante dans la saisie = 1', () => {
  assert.equal(distancePrefixe('mason', 'maison', 2), 1);
  assert.equal(distancePrefixe('mson', 'maison', 2), 2);
});
test('dépasse le maximum : Infinity', () => {
  assert.equal(distancePrefixe('xyz', 'abcdef', 1), Infinity);
});
test('saisie vide : 0', () => {
  assert.equal(distancePrefixe('', 'abc', 0), 0);
});
