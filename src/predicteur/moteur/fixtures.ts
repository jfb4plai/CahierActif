// COPIE de predicteur-mots/predicteur-core/test/fixtures.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
import { construireLexique } from './lexique.ts';

export const lexiqueTest = construireLexique([
  { mot: 'le', freq: 30000 },
  { mot: 'chat', freq: 500 },
  { mot: 'château', freq: 80 },
  { mot: 'chapeau', freq: 120 },
  { mot: 'école', freq: 900 },
  { mot: 'photo', freq: 300 },
  { mot: 'photographie', freq: 20 },
  { mot: 'enfant', freq: 700 },
  { mot: 'oiseau', freq: 150 },
  { mot: 'manger', freq: 400 },
  { mot: 'maison', freq: 1200 },
  { mot: 'garçon', freq: 600 },
  { mot: 'peut-être', freq: 100 },
]);
