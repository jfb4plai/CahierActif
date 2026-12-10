// COPIE de predicteur-mots/predicteur-core/src/g2p.ts : ne pas modifier ici.
// Modifier la source puis relancer : node scripts/synchroniser-cahieractif.mjs
/**
 * Clé sonore du français : transforme l'écriture en suite de sons simplifiés.
 *
 * Ce n'est PAS une transcription phonétique exacte. C'est une clé de comparaison :
 * deux écritures qui se prononcent pareil ("fotograf", "photograf") donnent la même clé.
 * Appliquée aux deux côtés (saisie de l'élève et mots du lexique), les irrégularités
 * du français s'annulent tant qu'elles sont traitées de la même façon des deux côtés.
 *
 * Alphabet de sortie (proche de ManuLex) :
 *   voyelles : a E(e/é/è) i o y(u) u(ou) ø(eu) @(an,en) §(on) 5(in,un) w 8(ui) j
 *   consonnes : p b t d k g f v s z S(ch) Z(j,ge) m n N(gn) l R
 *
 * `partiel` = true : la saisie est un mot en cours, sa fin est inconnue, donc
 * aucune règle de lettre finale muette n'est appliquée.
 * `nasaleFinale` = false : un n ou m final après voyelle est prononcé ("scène") au lieu de nasaliser ("sien").
 */

const VOYELLES = 'aeiouyE'; // E = é, è, ê, ë tapé avec son accent : toujours prononcé

function estVoyelle(c: string | undefined): boolean {
  return c !== undefined && c !== '' && VOYELLES.includes(c);
}

function nettoyerPourCle(brut: string): string {
  return brut
    .toLowerCase()
    .replace(/ç/g, 's')
    .replace(/[éèêë]/g, 'E')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zE]/g, '');
}

export function cleSonore(brut: string, partiel = false, nasaleFinale = true): string {
  const w = nettoyerPourCle(brut);
  const n = w.length;
  let sortie = '';
  let i = 0;

  // Une voyelle (déjà transcrite en `son`, `longueur` lettres) suivie de n/m devient nasale
  // si ce n/m n'est pas suivi d'une voyelle ni doublé.
  const nasale = (debut: number, longueur: number): boolean => {
    const c = w[debut + longueur];
    if (c !== 'n' && c !== 'm') return false;
    const suivant = w[debut + longueur + 1];
    if (suivant === undefined) return nasaleFinale; // "sèn" : n final nasal ("sien") ou prononcé ("scène") ?
    if (suivant === c) return false;
    return !estVoyelle(suivant);
  };

  while (i < n) {
    const c = w[i];
    const s2 = w.substr(i, 2);
    const s3 = w.substr(i, 3);
    const precedent = i > 0 ? w[i - 1] : '';
    const fin = (longueur: number): boolean => !partiel && i + longueur === n;

    if (c === 'E') { sortie += 'E'; i += 1; continue; } // voyelle accentuée

    // --- groupes de voyelles ---
    if (s3 === 'eau') { sortie += 'o'; i += 3; continue; }
    if (s3 === 'oeu') { sortie += 'ø'; i += 3; continue; }
    if (s3 === 'ien' && nasale(i + 1, 1) && !estVoyelle(w[i + 3])) { sortie += 'j5'; i += 3; continue; }
    if (s3 === 'oin' && nasale(i + 1, 1)) { sortie += 'w5'; i += 3; continue; }
    if (s3 === 'ail' && fin(3)) { sortie += 'aj'; i += 3; continue; }
    if (s3 === 'eil' && fin(3)) { sortie += 'Ej'; i += 3; continue; }
    if (w.substr(i, 4) === 'euil' && fin(4)) { sortie += 'øj'; i += 4; continue; }
    if (w.substr(i, 4) === 'ouil' && fin(4)) { sortie += 'uj'; i += 4; continue; }
    if (s2 === 'au') { sortie += 'o'; i += 2; continue; }
    if (s2 === 'eu') { sortie += 'ø'; i += 2; continue; }
    if (s2 === 'ou') { sortie += 'u'; i += 2; continue; }
    if (s2 === 'oi') { sortie += 'wa'; i += 2; continue; }
    if (s2 === 'oy' && estVoyelle(w[i + 2])) { sortie += 'waj'; i += 2; continue; }
    if (s2 === 'ui' && !estVoyelle(w[i + 2])) { sortie += '8i'; i += 2; continue; }
    if (s2 === 'ai' || s2 === 'ei') {
      if (nasale(i, 2)) { sortie += '5'; i += 3; continue; }
      sortie += 'E'; i += 2; continue;
    }
    if (s2 === 'er' || s2 === 'ez') {
      if (c === 'e' && fin(2) && n > 3) { sortie += 'E'; i += 2; continue; }
    }
    if (s2 === 'es' && fin(2) && n > 3) { i += 2; continue; }

    // --- voyelles simples (avec nasalisation) ---
    if (c === 'a') { if (nasale(i, 1)) { sortie += '@'; i += 2; } else { sortie += 'a'; i += 1; } continue; }
    if (c === 'e') {
      if (fin(1) && n > 2 && precedent !== '') { i += 1; continue; } // e final muet
      if (nasale(i, 1)) { sortie += '@'; i += 2; } else { sortie += 'E'; i += 1; }
      continue;
    }
    if (c === 'i') { if (nasale(i, 1)) { sortie += '5'; i += 2; } else { sortie += 'i'; i += 1; } continue; }
    if (c === 'o') { if (nasale(i, 1)) { sortie += '§'; i += 2; } else { sortie += 'o'; i += 1; } continue; }
    if (c === 'u') { if (nasale(i, 1)) { sortie += '5'; i += 2; } else { sortie += 'y'; i += 1; } continue; }
    if (c === 'y') {
      if (estVoyelle(w[i + 1])) sortie += 'j';
      else if (nasale(i, 1)) { sortie += '5'; i += 2; continue; }
      else sortie += 'i';
      i += 1; continue;
    }

    // --- groupes de consonnes ---
    if (s2 === 'ph') { sortie += 'f'; i += 2; continue; }
    if (s2 === 'th') { sortie += 't'; i += 2; continue; }
    if (s2 === 'ch') { sortie += 'S'; i += 2; continue; }
    if (s2 === 'gn') { sortie += 'N'; i += 2; continue; }
    if (s2 === 'qu') { sortie += 'k'; i += 2; continue; }
    if (s2 === 'ck') { sortie += 'k'; i += 2; continue; }
    if (s2 === 'gu' && 'eiyE'.includes(w[i + 2] ?? '#')) { sortie += 'g'; i += 2; continue; }
    if (s3 === 'ill' && i > 0 && !'vm'.includes(precedent)) { sortie += 'j'; i += 3; continue; }
    if (s3 === 'tio' && w[i + 3] === 'n') { sortie += 's'; i += 1; continue; } // -tion
    if (s2 === 'cc') {
      if ('eiyE'.includes(w[i + 2] ?? '#')) { sortie += 'ks'; } else { sortie += 'k'; }
      i += 2; continue;
    }
    if (s2 === 'sc' && 'eiyE'.includes(w[i + 2] ?? '#')) { sortie += 's'; i += 2; continue; }
    if (s2 === 'ss') { sortie += 's'; i += 2; continue; }

    if (c === 'c') { sortie += 'eiyE'.includes(w[i + 1] ?? '#') ? 's' : 'k'; i += 1; continue; }
    if (c === 'g') {
      if ('eiyE'.includes(w[i + 1] ?? '#')) {
        sortie += 'Z';
        i += ('aou'.includes(w[i + 2] ?? '#') && w[i + 1] === 'e') ? 2 : 1; // "mangeons" : e muet
      } else { sortie += 'g'; i += 1; }
      continue;
    }
    if (c === 's') {
      if (fin(1)) { i += 1; continue; }
      sortie += (estVoyelle(precedent) && estVoyelle(w[i + 1])) ? 'z' : 's';
      i += 1; continue;
    }
    if (c === 'x') {
      if (fin(1)) { i += 1; continue; }
      if (i === 1 && w[0] === 'e' && estVoyelle(w[2])) { sortie += 'gz'; i += 1; continue; }
      sortie += 'ks'; i += 1; continue;
    }
    if ((c === 't' || c === 'd' || c === 'z' || c === 'p') && fin(1) && n > 2) { i += 1; continue; }
    if (c === 'h') { i += 1; continue; }
    if (c === 'j') { sortie += 'Z'; i += 1; continue; }
    if (c === 'q' || c === 'k') { sortie += 'k'; i += 1; continue; }
    if (c === 'r') { sortie += 'R'; i += 1; continue; }

    // consonne doublée : un seul son
    if (c === w[i + 1]) { sortie += c; i += 2; continue; }

    sortie += c; // b d f l m n p t v w z
    i += 1;
  }
  return glisser(sortie);
}

/** i, ou, u devant une autre voyelle se prononcent comme des glissantes (piano, jouer, tuer), comme dans ManuLemme. */
function glisser(cle: string): string {
  return cle.replace(/i(?=[aEeoøu@5§])/g, 'j').replace(/u(?=[aEeoø@5§i])/g, 'w').replace(/y(?=[aEeoø@5§u])/g, '8');
}

/** Codes de ManuLemme / Lexique (un caractère par phonème) ramenés à l'alphabet de la clé sonore. */
const CODES_PHONO: Record<string, string> = { e: 'E', E: 'E', O: 'o', '2': 'ø', '9': 'ø', '1': '5', G: 'N' };

/** Convertit une transcription ManuLemme/Lexique en clé sonore (schwa et e/è fusionnés, e muet supprimé). */
export function reduirePhono(phono: string): string {
  let sortie = '';
  for (const c of phono) {
    if (c === '#' || c === '°' || c === '%' || c === '-' || c === ' ') continue;
    sortie += CODES_PHONO[c] ?? c;
  }
  return sortie;
}

/** Paires de sons que l'oreille (et une langue d'origine) confond facilement : une erreur dessus coûte moitié moins. */
const PAIRES_PROCHES = new Set(['pb', 'td', 'kg', 'fv', 'sz', 'SZ', '@5', '@§', '5§', 'ij', 'yu']);

/** Coût d'une substitution entre deux sons différents : 0,5 si proches, 1 sinon. */
export function coutSubstitutionPhonetique(x: string, y: string): number {
  return PAIRES_PROCHES.has(x + y) || PAIRES_PROCHES.has(y + x) ? 0.5 : 1;
}
