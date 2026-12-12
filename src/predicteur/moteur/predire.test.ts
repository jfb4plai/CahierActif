// COPIE de predicteur-mots/predicteur-core/test/predire.test.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { construireLexique } from './lexique.ts';
import { creerPredicteur } from './predire.ts';
import { decouper } from './normaliser.ts';
import { lexiqueTest } from './fixtures.ts';

const p = creerPredicteur({ lexique: lexiqueTest });
const mots = (r: { mot: string }[]) => r.map((x) => x.mot);

test('complétion par préfixe, classée par fréquence', () => {
  const r = p.predire({ motEnCours: 'cha' });
  assert.deepEqual(mots(r).slice(0, 3), ['chat', 'chapeau', 'château']);
  assert.equal(r[0].source, 'prefixe');
});

test('les accents ne sont pas exigés', () => {
  assert.equal(mots(p.predire({ motEnCours: 'ecol' }))[0], 'école');
  assert.equal(mots(p.predire({ motEnCours: 'garc' }))[0], 'garçon');
});

test('phonétique : écrire comme ça se prononce', () => {
  const r = p.predire({ motEnCours: 'fotograf' });
  assert.equal(r[0].mot, 'photographie');
  assert.equal(r[0].source, 'phonetique');
  assert.equal(mots(p.predire({ motEnCours: 'wazo' }))[0], 'oiseau');
  assert.equal(mots(p.predire({ motEnCours: 'chato' }))[0], 'château');
});

test('MODE EXAMEN : plus aucune proposition phonétique', () => {
  for (const saisie of ['fotograf', 'wazo', 'chato', 'mezon', 'anfan']) {
    const r = p.predire({ motEnCours: saisie }, { examen: true });
    assert.equal(r.some((x) => x.source === 'phonetique'), false, saisie);
  }
  assert.equal(mots(p.predire({ motEnCours: 'wazo' }, { examen: true })).includes('oiseau'), false);
  assert.equal(mots(p.predire({ motEnCours: 'fotograf' }, { examen: true })).includes('photographie'), false);
});

test('MODE EXAMEN : verrou, phonetique:true ne le contourne pas', () => {
  const r = p.predire({ motEnCours: 'wazo' }, { examen: true, phonetique: true });
  assert.equal(r.some((x) => x.source === 'phonetique'), false);
});

test('MODE EXAMEN : la complétion par les lettres tapées reste active', () => {
  const r = p.predire({ motEnCours: 'cha' }, { examen: true });
  assert.equal(r[0].mot, 'chat');
  assert.equal(r[0].source, 'prefixe');
});

test('EXAMEN réglable : couper la floue seule laisse la phonétique', () => {
  const o = { examen: true, reglagesExamen: { phonetique: false, floue: true } };
  assert.equal(mots(p.predire({ motEnCours: 'mnager' }, o)).includes('manger'), false);
  assert.equal(mots(p.predire({ motEnCours: 'wazo' }, o))[0], 'oiseau');
});

test('EXAMEN réglable : couper les deux ne laisse que la complétion', () => {
  const o = { examen: true, reglagesExamen: { phonetique: true, floue: true } };
  for (const saisie of ['mnager', 'wazo', 'fotograf', 'chato']) {
    const r = p.predire({ motEnCours: saisie }, { ...o, phonetique: true, floue: true });
    assert.equal(r.every((x) => x.source === 'prefixe'), true, saisie);
  }
  assert.equal(p.predire({ motEnCours: 'cha' }, o)[0].mot, 'chat');
});

test('EXAMEN réglable : couper la floue ne se contourne pas avec floue:true', () => {
  const r = p.predire({ motEnCours: 'mnager' }, { examen: true, reglagesExamen: { floue: true }, floue: true, phonetique: false });
  assert.equal(mots(r).includes('manger'), false);
});

test('examen par défaut : phonétique coupée, floue conservée', () => {
  assert.equal(mots(p.predire({ motEnCours: 'mnager' }, { examen: true })).includes('manger'), true);
});

test('sans examen, les réglages d\'examen sont sans effet', () => {
  const r = p.predire({ motEnCours: 'wazo' }, { reglagesExamen: { phonetique: true, floue: true } });
  assert.equal(r[0].mot, 'oiseau');
});

test('faute de frappe : prédiction floue, désactivable', () => {
  assert.equal(mots(p.predire({ motEnCours: 'mnager' })).includes('manger'), true);
  const sans = p.predire({ motEnCours: 'mnager' }, { floue: false, phonetique: false });
  assert.equal(mots(sans).includes('manger'), false);
});

test('vocabulaire de l\'enseignant prioritaire', () => {
  const avec = creerPredicteur({ lexique: lexiqueTest, motsEnseignant: ['hypoténuse', 'photosynthèse'] });
  const r = avec.predire({ motEnCours: 'photo' });
  assert.equal(r[0].mot, 'photosynthèse');
  assert.equal(r[0].origine, 'enseignant');
  assert.equal(mots(r).includes('photo'), true, 'le mot déjà écrit en entier reste proposé');
  assert.notEqual(r[0].mot, 'photo', 'mais jamais en première place');
  assert.equal(mots(avec.predire({ motEnCours: 'ipotenuz' }))[0], 'hypoténuse');
});

test('mots appris par l\'élève', () => {
  const q = creerPredicteur({ lexique: lexiqueTest });
  assert.deepEqual(q.predire({ motEnCours: 'zaz' }), []);
  q.apprendre('Zazie');
  const r = q.predire({ motEnCours: 'zaz' });
  assert.equal(r[0].mot, 'zazie');
  assert.equal(r[0].origine, 'perso');
});

test('majuscule conservée', () => {
  assert.equal(mots(p.predire({ motEnCours: 'Ecol' }))[0], 'École');
});

test('trop court : rien', () => {
  assert.deepEqual(p.predire({ motEnCours: 'c' }), []);
});

test('découpage du texte', () => {
  assert.deepEqual(decouper('Le chat mang'), { motEnCours: 'mang', motsPrecedents: ['Le', 'chat'] });
  assert.deepEqual(decouper('Le chat '), { motEnCours: '', motsPrecedents: ['Le', 'chat'] });
});

// Cas signalés à l'usage (ManuLemme + VOB : voir scripts/cas-signales.test.ts pour la version sur le vrai lexique)
test('mot complet tapé : homophone court et mot lui-même proposés', () => {
  const lex = construireLexique([
    { mot: 'scie', freq: 11, phono: 'si', niveauVob: 6 },
    { mot: 'sien', freq: 14, phono: 'sj5', niveauVob: 4 },
    { mot: 'science', freq: 11, phono: 'sj@s', niveauVob: 6 },
    { mot: 'scène', freq: 120, phono: 'sEn', niveauVob: 6 },
    { mot: 'chrétien', freq: 0.2, phono: 'kRetj5' },
    { mot: 'ciel', freq: 90, phono: 'sjEl' },
  ]);
  const p = creerPredicteur({ lexique: lex });
  assert.equal(mots(p.predire({ motEnCours: 'sie' }, { max: 5 })).includes('scie'), true, 'sie -> scie');
  const sien = mots(p.predire({ motEnCours: 'sien' }, { max: 5 }));
  assert.equal(sien.includes('science') && sien.includes('sien'), true, 'sien -> science, sien');
  assert.equal(mots(p.predire({ motEnCours: 'sèn' }, { max: 5 })).includes('scène'), true, 'sèn -> scène');
  assert.equal(mots(p.predire({ motEnCours: 'crétien' }, { max: 5 })).includes('chrétien'), true, 'crétien -> chrétien');
});

test('un mot qui se prononce exactement comme la saisie passe devant les débuts de mots fréquents', () => {
  const lex = construireLexique([
    { mot: 'mauve', freq: 5, phono: 'mOv' },
    { mot: 'mouvement', freq: 200, phono: 'muvm@' },
    { mot: 'modèle', freq: 300, phono: 'mOdEl' },
    { mot: 'moment', freq: 900, phono: 'mom@' },
    { mot: 'monnaie', freq: 400, phono: 'mOnE' },
    { mot: 'moquer', freq: 100, phono: 'mOke' },
  ]);
  const r = mots(creerPredicteur({ lexique: lex }).predire({ motEnCours: 'move' }, { max: 3 }));
  assert.equal(r.includes('mauve'), true);
});

const lexVoc = construireLexique(['colère', 'côte', 'cote', 'artère', 'artères', 'contestera', 'collecteur'].map((mot) => ({ mot, freq: 10 })));
const pv = creerPredicteur({ lexique: lexVoc });
const voc = (s: string, o = {}) => mots(pv.predire({ motEnCours: s }, o));

test('mots enseignant passés à l’appel : proposés, sans rester ensuite', () => {
  const o = { motsEnseignant: ['cholestérol'] };
  assert.ok(voc('cholest', o).includes('cholestérol'));
  assert.ok(voc('colestér', o).includes('cholestérol'));
  assert.equal(pv.predire({ motEnCours: 'cholest' }, o).find((x) => x.mot === 'cholestérol')?.origine, 'enseignant');
  assert.ok(!voc('cholest').includes('cholestérol'));
});

test('mots bloqués : ni le mot ni son pluriel, avec majuscule ou sans accent', () => {
  const o = { motsBloques: ['artère'] };
  for (const s of ['arte', 'Arte', 'artere', 'artères']) {
    const r = voc(s, o).map((m) => m.toLowerCase());
    assert.ok(!r.includes('artère') && !r.includes('artères'), s);
  }
});

test('mots bloqués : l’accent distingue les mots', () => {
  assert.ok(voc('cot', { motsBloques: ['côte'] }).includes('cote'));
});

test('un mot à la fois enseignant et bloqué est bloqué', () => {
  assert.ok(!voc('cholest', { motsEnseignant: ['cholestérol'], motsBloques: ['cholestérol'] }).includes('cholestérol'));
});
