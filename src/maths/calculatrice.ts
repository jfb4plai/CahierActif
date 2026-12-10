/** Calculatrice de poche : quatre opérations, pourcentage, virgule. Logique pure, sans interface. */
export type OperateurCalc = '+' | '-' | '×' | '÷';
export type ToucheCalc = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | OperateurCalc | '%' | '=' | 'C' | 'eff';

export type EtatCalc = {
  /** Nombre en cours de frappe ou résultat, au format interne (point décimal). */
  saisie: string;
  /** Premier nombre et opérateur en attente (« 12 + ») ; null = aucun calcul en cours. */
  acc: number | null;
  op: OperateurCalc | null;
  /** Le prochain chiffre commence un nouveau nombre (après un opérateur, un « = » ou un « % »). */
  repart: boolean;
  erreur: boolean;
};

export const ETAT_INITIAL: EtatCalc = { saisie: '0', acc: null, op: null, repart: false, erreur: false };
const MAX_CHIFFRES = 10;

/** Arrondit au bruit flottant près (0,1 + 0,2 = 0,3) ; null si le résultat n'est pas un nombre fini ou est trop grand. */
function nettoyer(n: number): number | null {
  if (!Number.isFinite(n) || Math.abs(n) >= 1e12) return null;
  return Number(n.toPrecision(12));
}

function calculer(a: number, op: OperateurCalc, b: number): number | null {
  switch (op) {
    case '+': return nettoyer(a + b);
    case '-': return nettoyer(a - b);
    case '×': return nettoyer(a * b);
    case '÷': return b === 0 ? null : nettoyer(a / b);
  }
}

/** Texte interne d'un résultat : 10 chiffres au plus, sans zéros inutiles. */
function enTexte(n: number): string {
  let s = String(n);
  if (s.includes('e')) s = n.toFixed(10);
  if (s.replace(/[-.]/g, '').length > MAX_CHIFFRES + 2 && s.includes('.')) {
    const entier = s.split('.')[0].replace('-', '').length;
    s = n.toFixed(Math.max(0, MAX_CHIFFRES - entier));
    if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  }
  return s === '-0' ? '0' : s;
}

const erreur = (): EtatCalc => ({ ...ETAT_INITIAL, saisie: 'Erreur', erreur: true });
const valeur = (e: EtatCalc) => Number(e.saisie);

/** Affichage à la française : virgule décimale. */
export const affichage = (e: EtatCalc): string => (e.erreur ? e.saisie : e.saisie.replace('.', ','));

/** Ligne du dessus : le calcul en attente (« 12 + »), pour que l'élève voie où il en est. */
export function calculEnAttente(e: EtatCalc): string {
  return e.acc === null || e.op === null ? '' : `${enTexte(e.acc).replace('.', ',')} ${e.op}`;
}

export function appuyer(e: EtatCalc, t: ToucheCalc): EtatCalc {
  if (t === 'C') return ETAT_INITIAL;
  if (e.erreur) return t >= '0' && t <= '9' || t === ',' ? appuyer(ETAT_INITIAL, t) : e;

  if (t === 'eff') {
    if (e.repart) return e;
    const s = e.saisie.slice(0, -1);
    return { ...e, saisie: s === '' || s === '-' ? '0' : s };
  }

  if (t >= '0' && t <= '9') {
    const base = e.repart || e.saisie === '0' ? '' : e.saisie;
    if (base.replace(/[-.]/g, '').length >= MAX_CHIFFRES) return e;
    return { ...e, saisie: base + t, repart: false };
  }

  if (t === ',') {
    if (e.repart) return { ...e, saisie: '0.', repart: false };
    return e.saisie.includes('.') ? e : { ...e, saisie: e.saisie + '.' };
  }

  if (t === '+' || t === '-' || t === '×' || t === '÷') {
    // Opérateur après opérateur : on remplace, on ne calcule pas.
    if (e.repart && e.op) return { ...e, op: t };
    if (e.acc !== null && e.op) {
      const r = calculer(e.acc, e.op, valeur(e));
      if (r === null) return erreur();
      return { saisie: enTexte(r), acc: r, op: t, repart: true, erreur: false };
    }
    return { ...e, acc: valeur(e), op: t, repart: true };
  }

  if (t === '=') {
    if (e.acc === null || e.op === null || e.repart) return e.repart ? { ...e, acc: null, op: null } : e;
    const r = calculer(e.acc, e.op, valeur(e));
    return r === null ? erreur() : { saisie: enTexte(r), acc: null, op: null, repart: true, erreur: false };
  }

  // Pourcentage. Seul : 50 % = 0,5. Après un opérateur : 200 + 10 % = 220 ; 200 − 10 % = 180 ; 200 × 10 % = 20 ; 200 ÷ 10 % = 2000.
  if (e.acc !== null && e.op && !e.repart) {
    const b = valeur(e);
    const r = e.op === '+' || e.op === '-'
      ? calculer(e.acc, e.op, nettoyer((e.acc * b) / 100) ?? NaN)
      : calculer(e.acc, e.op, nettoyer(b / 100) ?? NaN);
    return r === null ? erreur() : { saisie: enTexte(r), acc: null, op: null, repart: true, erreur: false };
  }
  const r = nettoyer(valeur(e) / 100);
  return r === null ? erreur() : { ...e, saisie: enTexte(r), repart: true };
}

/** Touche du clavier physique → touche de la calculatrice (null = ignorée). */
export function toucheClavier(key: string): ToucheCalc | null {
  if (/^[0-9]$/.test(key)) return key as ToucheCalc;
  switch (key) {
    case ',': case '.': return ',';
    case '+': return '+';
    case '-': return '-';
    case '*': case 'x': case 'X': return '×';
    case '/': return '÷';
    case '%': return '%';
    case 'Enter': case '=': return '=';
    case 'Backspace': return 'eff';
    case 'Delete': case 'c': case 'C': return 'C';
    default: return null;
  }
}
