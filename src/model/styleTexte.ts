import type { PlageStyle, Texte } from './types';

/** Mise en forme complète d'un caractère : celle du bloc, corrigée par la plage qui le couvre. */
export type StyleCar = { couleur: string; gras: boolean; souligne: boolean };
export type StyleBloc = Pick<Texte, 'couleur' | 'gras' | 'souligne'>;

export const styleBloc = (t: StyleBloc): StyleCar => ({ couleur: t.couleur.toLowerCase(), gras: !!t.gras, souligne: !!t.souligne });
export const memeStyle = (a: StyleCar, b: StyleCar) => a.couleur === b.couleur && a.gras === b.gras && a.souligne === b.souligne;

/** Un style par caractère (unité UTF-16) du texte. */
export function stylesParCaractere(t: Pick<Texte, 'texte' | 'styles' | 'couleur' | 'gras' | 'souligne'>): StyleCar[] {
  const base = styleBloc(t);
  const out: StyleCar[] = Array.from({ length: t.texte.length }, () => base);
  for (const p of t.styles ?? []) {
    const s: StyleCar = { couleur: p.couleur?.toLowerCase() ?? base.couleur, gras: p.gras ?? base.gras, souligne: p.souligne ?? base.souligne };
    for (let i = Math.max(0, p.debut); i < Math.min(p.fin, out.length); i++) out[i] = s;
  }
  return out;
}

/** Plages (écarts au style du bloc) à partir d'un style par caractère ; undefined si rien ne s'écarte. */
export function plagesDepuis(styles: StyleCar[], base: StyleCar): PlageStyle[] | undefined {
  const out: PlageStyle[] = [];
  let debut = -1;
  const ecart = (s: StyleCar): Omit<PlageStyle, 'debut' | 'fin'> => ({
    ...(s.couleur !== base.couleur ? { couleur: s.couleur } : {}),
    ...(s.gras !== base.gras ? { gras: s.gras } : {}),
    ...(s.souligne !== base.souligne ? { souligne: s.souligne } : {}),
  });
  const cle = (s: StyleCar) => JSON.stringify(ecart(s));
  for (let i = 0; i <= styles.length; i++) {
    const fin = i === styles.length || (debut >= 0 && cle(styles[i]) !== cle(styles[debut]));
    if (debut >= 0 && fin) {
      const e = ecart(styles[debut]);
      if (Object.keys(e).length > 0) out.push({ debut, fin: i, ...e });
      debut = -1;
    }
    if (i < styles.length && debut < 0) debut = i;
  }
  return out.length > 0 ? out : undefined;
}

export type CorrectionStyle = { couleur?: string; gras?: boolean | 'basculer'; souligne?: boolean | 'basculer' };

/** Applique une mise en forme aux caractères [debut, fin) ; « basculer » : retire si toute la sélection l'a déjà, sinon met. */
export function appliquerStyle(t: Pick<Texte, 'texte' | 'styles' | 'couleur' | 'gras' | 'souligne'>, debut: number, fin: number, c: CorrectionStyle): PlageStyle[] | undefined {
  const eff = stylesParCaractere(t);
  const a = Math.max(0, Math.min(debut, fin));
  const b = Math.min(eff.length, Math.max(debut, fin));
  const val = (cle: 'gras' | 'souligne', v: boolean | 'basculer' | undefined): boolean | undefined =>
    v === 'basculer' ? !eff.slice(a, b).every(s => s[cle]) : v;
  const gras = val('gras', c.gras);
  const souligne = val('souligne', c.souligne);
  for (let i = a; i < b; i++) {
    eff[i] = {
      couleur: c.couleur?.toLowerCase() ?? eff[i].couleur,
      gras: gras ?? eff[i].gras,
      souligne: souligne ?? eff[i].souligne,
    };
  }
  return plagesDepuis(eff, styleBloc(t));
}

/** Le bloc entier prend cette mise en forme : les plages qui la contredisaient disparaissent. */
export function retirerDesPlages(styles: PlageStyle[] | undefined, cles: ('couleur' | 'gras' | 'souligne')[]): PlageStyle[] | undefined {
  if (!styles) return undefined;
  const out: PlageStyle[] = [];
  for (const p of styles) {
    const q: PlageStyle = { ...p };
    for (const c of cles) delete q[c];
    if (q.couleur !== undefined || q.gras !== undefined || q.souligne !== undefined) out.push(q);
  }
  return out.length > 0 ? out : undefined;
}
