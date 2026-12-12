// COPIE de predicteur-mots/predicteur-core/test/relire.test.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { construireLexique } from './lexique.ts';
import { creerRelecteur } from './relire.ts';

const lex = construireLexique([
  { mot: 'son', freq: 400, phono: 's§', freqLex: 4000 },
  { mot: 'sont', freq: 2, phono: 's§', flechie: true, freqLex: 3000 },
  { mot: 'sons', freq: 28, phono: 's§', flechie: true, freqLex: 30 },
  { mot: 'est', freq: 50, phono: 'Est' },
  { mot: 'et', freq: 1700, phono: 'e', freqLex: 17000 },
  { mot: 'maison', freq: 100, phono: 'mEz§' },
  { mot: 'chat', freq: 300, phono: 'Sa' },
  { mot: 'chas', freq: 0.01, phono: 'Sa' },
  { mot: 'est', freq: 0, phono: 'E', complement: true, freqLex: 9000 },
  { mot: 'est', freq: 0, complement: true, freqLex: 9000 },
]);
const r = creerRelecteur(lex);

test('homophones : son et sont se répondent malgré des fréquences de lexiques différents', () => {
  assert.deepEqual(r.homophones('son').slice(0, 1), ['sont']);
  assert.equal(r.homophones('sont').includes('son'), true);
});

test('une prononciation supplémentaire (est = et) est prise en compte', () => {
  assert.equal(r.homophones('est').includes('et'), true);
});

test('mot sans homophone, mot inconnu : rien', () => {
  assert.deepEqual(r.homophones('maison'), []);
  assert.deepEqual(r.homophones('zzz'), []);
});

test('un homophone trop rare est ignoré', () => {
  assert.equal(r.homophones('chat').includes('chas'), false);
});

test('relire : positions, majuscule conservée, mots sans alternative absents', () => {
  const t = 'Son chat est dans la maison.';
  const res = r.relire(t);
  assert.deepEqual(res.map((x) => x.mot), ['Son', 'est']);
  assert.equal(res[0].alternatives[0], 'Sont');
  assert.equal(t.slice(res[0].debut, res[0].fin), 'Son');
  assert.equal(t.slice(res[1].debut, res[1].fin), 'est');
});

test('relecture : une alternative bloquée disparaît, et le mot sans autre choix n’est plus signalé', () => {
  const r = creerRelecteur(lex);
  assert.deepEqual(r.relire('son', { motsBloques: ['sont'], partMinimale: 0.001 })[0].alternatives, ['sons']);
  assert.deepEqual(r.relire('son', { motsBloques: ['sont', 'sons'], partMinimale: 0.001 }), []);
});
