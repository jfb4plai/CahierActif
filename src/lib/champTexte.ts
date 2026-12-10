import { memeStyle, plagesDepuis, styleBloc, stylesParCaractere, type StyleBloc, type StyleCar } from '../model/styleTexte';
import type { PlageStyle } from '../model/types';

/** Contenu d'une zone de texte : les caractères et la mise en forme des mots (écarts au style du bloc). */
export type Contenu = { texte: string; styles?: PlageStyle[] };

const NB_ESPACE = / /g;

/** Nombre de caractères d'un nœud : texte et sauts de ligne (<br>), sans le repère de fin. */
function longueur(n: Node): number {
  if (n.nodeType === Node.TEXT_NODE) return (n as Text).data.length;
  if (n.nodeName === 'BR') return (n as HTMLElement).dataset.fin ? 0 : 1;
  let l = 0;
  n.childNodes.forEach(c => { l += longueur(c); });
  return l;
}

/** Position d'un point du curseur (nœud, décalage) en nombre de caractères depuis le début de la zone. */
export function positionDe(racine: HTMLElement, noeud: Node, decalage: number): number | null {
  if (!racine.contains(noeud)) return null;
  let total = 0;
  let trouve = false;
  const parcourir = (n: Node) => {
    if (trouve) return;
    if (n === noeud) {
      if (n.nodeType === Node.TEXT_NODE) total += decalage;
      else for (let i = 0; i < decalage; i++) total += longueur(n.childNodes[i]);
      trouve = true;
      return;
    }
    if (n.nodeType === Node.TEXT_NODE) total += (n as Text).data.length;
    else if (n.nodeName === 'BR') total += longueur(n);
    else n.childNodes.forEach(parcourir);
  };
  racine.childNodes.forEach(parcourir);
  return trouve ? total : null;
}

/** Sélection en cours dans la zone : [debut, fin] en caractères ; null si le curseur est ailleurs. */
export function selectionDans(racine: HTMLElement): { debut: number; fin: number } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const r = sel.getRangeAt(0);
  const a = positionDe(racine, r.startContainer, r.startOffset);
  const b = positionDe(racine, r.endContainer, r.endOffset);
  return a === null || b === null ? null : { debut: Math.min(a, b), fin: Math.max(a, b) };
}

/** Place le curseur (ou la sélection) aux positions données. */
export function poserSelection(racine: HTMLElement, debut: number, fin: number = debut) {
  const trouver = (k: number): [Node, number] => {
    let reste = k;
    let res: [Node, number] | null = null;
    const parcourir = (n: Node) => {
      if (res) return;
      if (n.nodeType === Node.TEXT_NODE) {
        const l = (n as Text).data.length;
        if (reste <= l) res = [n, reste]; else reste -= l;
      } else if (n.nodeName === 'BR') {
        const idx = Array.prototype.indexOf.call(n.parentNode!.childNodes, n);
        if (reste === 0 || (n as HTMLElement).dataset.fin) res = [n.parentNode!, idx]; else reste -= 1;
      } else n.childNodes.forEach(parcourir);
    };
    racine.childNodes.forEach(parcourir);
    return res ?? [racine, racine.childNodes.length];
  };
  const sel = window.getSelection();
  if (!sel) return;
  const r = document.createRange();
  const [n1, o1] = trouver(debut);
  const [n2, o2] = trouver(fin);
  r.setStart(n1, o1);
  r.setEnd(n2, o2);
  sel.removeAllRanges();
  sel.addRange(r);
}

function hex(rgb: string, defaut: string): string {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgb);
  return m ? '#' + [m[1], m[2], m[3]].map(v => Number(v).toString(16).padStart(2, '0')).join('') : defaut;
}

/** Lit le contenu de la zone : texte et mise en forme de chaque caractère, d'après ce que le navigateur affiche. */
export function lireChamp(racine: HTMLElement, bloc: StyleBloc): Contenu {
  const base = styleBloc(bloc);
  let texte = '';
  const effectifs: StyleCar[] = [];
  const pousser = (s: string, st: StyleCar) => { texte += s; for (let i = 0; i < s.length; i++) effectifs.push(st); };
  const styleDe = (el: HTMLElement): StyleCar => {
    const cs = getComputedStyle(el);
    // Le soulignement ne se transmet pas par héritage CSS : on le cherche dans les parents (jamais dans la zone elle-même).
    let souligne = false;
    for (let e: HTMLElement | null = el; e && e !== racine; e = e.parentElement) {
      if (getComputedStyle(e).textDecorationLine.includes('underline')) { souligne = true; break; }
    }
    return { couleur: hex(cs.color, base.couleur), gras: parseInt(cs.fontWeight, 10) >= 600 || cs.fontWeight === 'bold', souligne };
  };
  const parcourir = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) {
      const el = n.parentElement;
      if (el) pousser((n as Text).data.replace(NB_ESPACE, ' '), el === racine ? base : styleDe(el));
    } else if (n.nodeName === 'BR') {
      if (!(n as HTMLElement).dataset.fin) pousser('\n', base);
    } else if (n.nodeType === Node.ELEMENT_NODE) {
      const el = n as HTMLElement;
      // Bloc créé par le navigateur (collage, glisser) : une ligne de plus, sauf au tout début.
      if ((el.nodeName === 'DIV' || el.nodeName === 'P') && texte !== '' && !texte.endsWith('\n')) pousser('\n', base);
      el.childNodes.forEach(parcourir);
    }
  };
  racine.childNodes.forEach(parcourir);
  return { texte, styles: plagesDepuis(effectifs, base) };
}

/** Écrit le contenu dans la zone : un <span> par morceau de même mise en forme, un <br> par saut de ligne, un <br> de fin. */
export function ecrireChamp(racine: HTMLElement, contenu: Contenu, bloc: StyleBloc) {
  const base = styleBloc(bloc);
  const eff = stylesParCaractere({ ...bloc, texte: contenu.texte, styles: contenu.styles });
  racine.textContent = '';
  let i = 0;
  while (i < contenu.texte.length) {
    if (contenu.texte[i] === '\n') { racine.appendChild(document.createElement('br')); i++; continue; }
    let j = i;
    while (j < contenu.texte.length && contenu.texte[j] !== '\n' && memeStyle(eff[j], eff[i])) j++;
    const st = eff[i];
    const span = document.createElement('span');
    span.textContent = contenu.texte.slice(i, j);
    if (st.couleur !== base.couleur) span.style.color = st.couleur;
    if (st.gras !== base.gras) span.style.fontWeight = st.gras ? 'bold' : 'normal';
    if (st.souligne) span.style.textDecoration = 'underline';
    racine.appendChild(span);
    i = j;
  }
  const fin = document.createElement('br');
  fin.dataset.fin = '1'; // repère : sans lui, une dernière ligne vide ne s'affiche pas
  racine.appendChild(fin);
}

/** Insère du texte à la sélection (remplace les mots sélectionnés) ; il prend la mise en forme du caractère qui précède. */
export function inserer(contenu: Contenu, bloc: StyleBloc, debut: number, fin: number, ajout: string): { contenu: Contenu; curseur: number } {
  const eff = stylesParCaractere({ ...bloc, texte: contenu.texte, styles: contenu.styles });
  const modele = eff[Math.max(0, debut - 1)] ?? eff[debut] ?? styleBloc(bloc);
  const texte = contenu.texte.slice(0, debut) + ajout + contenu.texte.slice(fin);
  const styles = [...eff.slice(0, debut), ...Array.from({ length: ajout.length }, () => modele), ...eff.slice(fin)];
  return { contenu: { texte, styles: plagesDepuis(styles, styleBloc(bloc)) }, curseur: debut + ajout.length };
}
