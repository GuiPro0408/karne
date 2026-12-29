export interface Police {
  couvre(codePoint: number): boolean;
  /** Largeur d'un texte à une taille donnée, chiffres de largeur égale compris. */
  largeur(texte: string, taille: number): number;
}

/** Lit dans le fichier TTF les caractères dessinés (« cmap ») et leur largeur (« hmtx »). */
export function lirePolice(fichier: ArrayBuffer): Police {
  const v = new DataView(fichier);
  const table = (nom: string): number => {
    for (let i = 0; i < v.getUint16(4); i++) {
      const p = 12 + i * 16;
      if (String.fromCharCode(v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2), v.getUint8(p + 3)) === nom) return v.getUint32(p + 8);
    }
    throw new Error(`Table ${nom} absente`);
  };
  const glyphes = new Map<number, number>();
  const cmap = table('cmap');
  for (let i = 0; i < v.getUint16(cmap + 2); i++) {
    const s = cmap + v.getUint32(cmap + 8 + i * 8);
    const format = v.getUint16(s);
    if (format === 12) {
      for (let g = 0; g < v.getUint32(s + 12); g++) {
        const [debut, fin, premier] = [v.getUint32(s + 16 + g * 12), v.getUint32(s + 20 + g * 12), v.getUint32(s + 24 + g * 12)];
        for (let c = debut; c <= fin; c++) glyphes.set(c, premier + c - debut);
      }
    }
    if (format === 4) {
      const n = v.getUint16(s + 6) / 2;
      for (let g = 0; g < n; g++) {
        const [fin, debut] = [v.getUint16(s + 14 + g * 2), v.getUint16(s + 16 + (n + g) * 2)];
        const [ecart, decalage] = [v.getUint16(s + 16 + (2 * n + g) * 2), v.getUint16(s + 16 + (3 * n + g) * 2)];
        for (let c = debut; c <= fin && c !== 0xffff; c++) {
          const glyphe = decalage === 0 ? (c + ecart) & 0xffff : v.getUint16(s + 16 + (3 * n + g) * 2 + decalage + (c - debut) * 2);
          if (glyphe !== 0) glyphes.set(c, glyphe);
        }
      }
    }
  }
  const [unite, mesures, hmtx] = [v.getUint16(table('head') + 18), v.getUint16(table('hhea') + 34), table('hmtx')];
  const avance = (c: number) => { const g = glyphes.get(c); return g === undefined ? unite : v.getUint16(hmtx + Math.min(g, mesures - 1) * 4) / unite; };
  // Les variantes alignées n'ont pas de code à elles. Dans Work Sans, un chiffre mesure 0,604 de la taille, un point la moitié.
  const [CHIFFRE, POINT] = [0.604, 0.302];
  const mesurer = (c: string) => (c >= '0' && c <= '9' ? CHIFFRE : c === '.' || c === ',' ? POINT : avance(c.codePointAt(0)!));
  return {
    couvre: c => glyphes.has(c),
    largeur: (texte, taille) => Array.from(texte).reduce((somme, c) => somme + mesurer(c), 0) * taille,
  };
}

/** Accompagnent un emoji sans se voir : inutile d'en parler à l'utilisateur. */
const INVISIBLES = /[\p{Mn}\p{Cf}\p{Cc}]/u;
/** Retours à la ligne venus d'un autre logiciel. */
const RETOURS = /\r\n?|[\v\f\u0085\u2028\u2029]/g;

/** Retire partout les caractères que la police ne sait pas dessiner, et les note. Un texte entièrement retiré laisse « … ». */
export function nettoyer<T>(x: T, police: Police, absents: Set<string>): T {
  if (typeof x === 'string') {
    let retire = false;
    // Work Sans n'a pas l'espace fine insécable des milliers : l'espace fine a la même largeur.
    const texte = x.normalize('NFC').replace(/\u202f/g, police.couvre(0x202f) ? '\u202f' : '\u2009').replace(/\t/g, ' ').replace(RETOURS, '\n');
    const propre = Array.from(texte, c => {
      if (c === '\n' || police.couvre(c.codePointAt(0)!)) return c;
      if (!INVISIBLES.test(c)) absents.add(c);
      retire = true;
      return '';
    }).join('');
    if (!retire) return propre as T;
    return (propre.replace(/ {2,}/g, ' ').replace(/ +$/gm, '').trim() || '…') as T;
  }
  if (Array.isArray(x)) return x.map(v => nettoyer(v, police, absents)) as T;
  if (typeof x !== 'object' || x === null) return x;
  return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === 'logo' ? v : nettoyer(v, police, absents)])) as T;
}
