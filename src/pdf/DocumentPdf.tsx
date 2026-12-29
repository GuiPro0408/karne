import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { createContext, useContext, type ComponentProps, type ReactNode } from 'react';
import type { ModeleFeuille } from '../documents/modele';
import { TEXTES_DOCUMENT } from '../textes/document';
import type { Polices } from './composer';
import type { Police } from './police';

export const FAMILLE = 'Work Sans';
/** Caractère privé, jamais imprimé : ici, et seulement ici, le moteur peut couper un mot. */
export const COUPE = '\ue000';
const [ENCRE, APLAT, NUMERO, TRAIT] = ['#231c1d', '#651b2b', '#8c1d33', '#bdb5b3'];
/** L'écran compte 794 unités pour la largeur d'une feuille A4, le PDF 595 points. Tout s'écrit ici en unités d'écran. */
const p = (n: number) => n * 0.75;
const FIN = `${p(1)}pt solid ${ENCRE}`;
const FORT = `${p(1.5)}pt solid ${ENCRE}`;
const LEGER = `${p(1)}pt solid ${TRAIT}`;
const RANG = 46;

// Largeurs disponibles pour le texte
const [PAGE, SOUCHE, GAUCHE, DROITE] = [794, 158, 34, 44];
const CORPS = PAGE - SOUCHE - GAUCHE - DROITE;
const COLONNES = [88, 100, 112] as const;
const LARGEUR = { souche: 118, client: (CORPS * 1.5) / 3.5 - 25, date: CORPS / 3.5 - 25, designation: CORPS - 300 - 25, mots: CORPS - 330 - 22 };

const s = StyleSheet.create({
  page: { fontFamily: FAMILLE, fontSize: p(14), lineHeight: 1.4, color: ENCRE, paddingTop: p(44), paddingBottom: p(48), paddingLeft: p(SOUCHE + GAUCHE), paddingRight: p(DROITE), fontFeatureSettings: ['tnum', 'lnum'] },
  perforation: { position: 'absolute', top: 0, bottom: 0, left: p(SOUCHE - 2), borderLeft: `${p(2)}pt dotted ${ENCRE}` },
  souche: { position: 'absolute', top: p(44), left: p(22), width: p(SOUCHE - 38) },
  colonnes: { flexDirection: 'row' },
  designation: { flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingHorizontal: p(10), paddingVertical: p(8) },
  cellule: { borderLeft: FIN, paddingHorizontal: p(10), paddingVertical: p(8), textAlign: 'right' },
  rang: { flexDirection: 'row', minHeight: p(RANG), borderLeft: FORT, borderRight: FORT, borderBottom: LEGER },
  entete: { flexDirection: 'row', border: FORT, fontWeight: 700, fontSize: p(12.5) },
  somme: { flexDirection: 'row', justifyContent: 'space-between', borderBottom: LEGER, paddingHorizontal: p(10), paddingVertical: p(5) },
  // Placé depuis le haut : depuis le bas, le moteur oublie de le dessiner.
  pied: { position: 'absolute', top: p(1122.5 - 38), left: p(SOUCHE + GAUCHE), right: p(DROITE), fontSize: p(12), textAlign: 'right' },
});

const ContextePolices = createContext<Polices<Police> | null>(null);

/** Permet la coupe dans les seuls mots plus larges que leur colonne : un lien, une adresse. Les autres passent à la ligne entiers. */
function fendre(texte: string, police: Police, taille: number, largeur: number): string {
  return texte.replace(/\S+/g, mot => (police.largeur(mot, taille) <= largeur ? mot : Array.from(mot).join(COUPE)));
}

type Style = Exclude<ComponentProps<typeof Text>['style'], undefined | unknown[]>;
/** Tout texte libre passe par ici. `entier` : ne se coupe pas, il s'écrit plus petit s'il le faut (montants, dates). */
function T({ children, largeur, taille = 14, gras = false, entier = false, style }: { children: string; largeur: number; taille?: number; gras?: boolean; entier?: boolean; style?: Style }) {
  const polices = useContext(ContextePolices)!;
  const police = gras ? polices.gras : polices.normal;
  const large = entier ? Math.max(...children.split('\n').map(l => police.largeur(l, taille))) : 0;
  const corps = large > largeur ? (taille * largeur) / large : taille;
  return <Text style={{ fontSize: p(corps), ...(gras ? { fontWeight: 700 } : {}), ...style }}>{entier ? children : fendre(children, police, taille, largeur)}</Text>;
}

function Info({ nom, valeur, largeur, couleur, entier = false }: { nom: string; valeur: string; largeur: number; couleur?: string; entier?: boolean }) {
  return <View><T largeur={largeur} taille={12}>{nom}</T><T largeur={largeur} gras entier={entier} style={couleur ? { color: couleur } : {}}>{valeur}</T></View>;
}

function Cellules({ premiere, autres, entete, taille = 14 }: { premiere: ReactNode; autres: readonly string[]; entete?: boolean; taille?: number }) {
  const v = entete ? { paddingVertical: p(6) } : {};
  return (
    <>
      <View style={{ ...s.designation, ...v }}>{premiere}</View>
      {autres.map((t, i) => <View key={i} style={{ ...s.cellule, ...v, width: p(COLONNES[i]!) }}><T largeur={COLONNES[i]! - 21} taille={taille} gras={entete ?? false} entier={i > 0}>{t}</T></View>)}
    </>
  );
}

type LigneModele = ModeleFeuille['lignes'][number];
const LONGUE = 600;

/** Une désignation de plusieurs pages laisse sa fin aux totaux, pour qu'ils ne partent jamais seuls. */
function separer(l: LigneModele): [debut: LigneModele, fin: string] | null {
  if (l.designation.length <= LONGUE) return null;
  const vise = l.designation.length - 160;
  const coupe = Math.max(l.designation.lastIndexOf('\n', vise), l.designation.lastIndexOf(' ', vise));
  const ici = coupe > LONGUE / 2 ? coupe : vise;
  return [{ ...l, designation: l.designation.slice(0, ici).trimEnd(), mention: null }, l.designation.slice(ici).trimStart()];
}

function Ligne({ ligne: l, serre, ouverte = false }: { ligne: LigneModele; serre: boolean; ouverte?: boolean }) {
  const taille = serre ? 11.5 : 14;
  return (
    <View style={{ ...s.rang, ...(ouverte ? { borderBottom: 0, minHeight: 0 } : {}) }} wrap={l.designation.length > LONGUE / 2}>
      <Cellules taille={taille} autres={[l.quantite, l.prix, l.montant]} premiere={<><T largeur={LARGEUR.designation} taille={taille}>{l.designation}</T>{l.mention && <T largeur={LARGEUR.designation} taille={12}>{l.mention}</T>}</>} />
    </View>
  );
}

/** Le papier réglé d'un carnet : des rangs vides jusqu'aux totaux. */
function RangsVides() {
  return (
    <View style={{ flexGrow: 1, borderLeft: FORT, borderRight: FORT, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 0 }}>{Array.from({ length: 22 }, (_, i) => <View key={i} style={{ position: 'absolute', left: 0, right: 0, top: p(RANG * (i + 1) - 1), borderBottom: LEGER }} />)}</View>
      {[112, 212, 300].map(x => <View key={x} style={{ position: 'absolute', top: 0, bottom: 0, right: p(x - 1), borderLeft: FIN }} />)}
    </View>
  );
}

function Mots({ m, largeur }: { m: ModeleFeuille; largeur: number }) {
  const taille = 13;
  return (
    <>
      {m.acompte.length > 0 && (
        <View style={{ marginBottom: p(8) }}>
          {/* Nom et montant sont deux blocs : le montant passe à la ligne entier, jamais en morceaux. */}
          {m.acompte.map(([nom, valeur]) => <View key={nom} style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: p(4) }}><T largeur={largeur} taille={taille}>{nom}</T><T largeur={largeur} taille={taille} gras entier>{valeur}</T></View>)}
        </View>
      )}
      {m.note !== '' && <T largeur={largeur} taille={taille} style={{ marginBottom: p(8) }}>{m.note}</T>}
      {m.paiement && <View><T largeur={largeur} taille={taille} gras>{m.paiement.titre}</T><T largeur={largeur} taille={taille}>{m.paiement.texte}</T></View>}
    </>
  );
}

/** Une note plus longue que la hauteur des totaux passe dessous, sur toute la largeur. */
function passeDessous(m: ModeleFeuille): boolean {
  const mots = m.note + (m.paiement?.texte ?? '');
  return mots.length > 260 || mots.split('\n').length > 6;
}

export function DocumentPdf({ m, polices }: { m: ModeleFeuille; polices: Polices<Police> }) {
  const t = TEXTES_DOCUMENT[m.langue];
  const [titreSouche, ...souche] = m.souche;
  const derniere = m.lignes.at(-1);
  const separee = derniere ? separer(derniere) : null;
  const dessous = passeDessous(m);
  const droite = Math.max(polices.gras.largeur(m.titre, 46), polices.gras.largeur(m.numero ?? '', 20), polices.gras.largeur(m.mention ?? '', 16), polices.gras.largeur(m.demo ?? '', 13));
  const identite = CORPS - droite - 26;
  return (
    <ContextePolices value={polices}>
      <Document title={m.nom} author={m.entreprise.nom} language={m.langue} creator="Karne" producer="Karne">
        <Page size="A4" style={s.page}>
          <View fixed style={s.perforation} />
          <View style={s.souche}>
            <View style={{ gap: p(16) }}>
              {titreSouche && <Info nom={titreSouche[0]} valeur={titreSouche[1]} couleur={NUMERO} largeur={LARGEUR.souche} entier />}
              {souche.map(([nom, valeur]) => <Info key={nom} nom={nom} valeur={valeur} largeur={LARGEUR.souche} entier={valeur.startsWith('Rs\u00a0')} />)}
              {m.tampon && (
                <View style={{ marginTop: p(20), width: p(120), border: `${p(3)}pt solid ${NUMERO}`, color: NUMERO, paddingVertical: p(5), alignItems: 'center', transform: 'rotate(-6deg)' }}>
                  <T largeur={108} taille={20} gras entier style={{ lineHeight: 1.2 }}>{m.tampon[0]}</T><T largeur={108} taille={12} entier style={{ lineHeight: 1.2 }}>{m.tampon[1]}</T>
                </View>
              )}
            </View>
          </View>
          <Text fixed style={{ ...s.souche, fontWeight: 700, color: NUMERO }} render={({ pageNumber }) => (pageNumber > 1 ? m.reference : '')} />

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: p(24) }}>
            <View style={{ flexShrink: 1, flexGrow: 1, flexBasis: 0 }}>
              {m.logo && <Image src={`data:${m.logo.type};base64,${m.logo.base64}`} style={{ maxHeight: p(80), maxWidth: p(224), objectFit: 'contain', objectPosition: '0 0', alignSelf: 'flex-start', marginBottom: p(12) }} />}
              <T largeur={identite} taille={23} gras style={{ lineHeight: 1.15, letterSpacing: p(-0.6), marginBottom: p(2) }}>{m.entreprise.nom}</T>
              {m.entreprise.lignes.map((l, i) => <T key={i} largeur={identite}>{l}</T>)}
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontWeight: 700, fontSize: p(46), lineHeight: 1, letterSpacing: p(-2.3), marginTop: p(-8), marginRight: p(2.3) }}>{m.titre}</Text>
              {m.mention && <Text style={{ fontWeight: 700, fontSize: p(16), marginTop: p(9) }}>{m.mention}</Text>}
              {m.numero && <Text style={{ fontWeight: 700, fontSize: p(20), color: NUMERO, marginTop: m.mention ? p(2) : p(13) }}>{m.numero}</Text>}
              {m.demo && <Text style={{ fontWeight: 700, fontSize: p(13), marginTop: p(4) }}>{m.demo}</Text>}
            </View>
          </View>

          <View style={{ ...s.colonnes, border: FORT, marginTop: p(24), marginBottom: p(20) }}>
            <View style={{ flexGrow: 1.5, flexShrink: 1, flexBasis: 0, padding: p(11) }}><T largeur={LARGEUR.client} taille={12}>{m.client.titre}</T><T largeur={LARGEUR.client} gras>{m.client.nom}</T>{m.client.lignes.map((l, i) => <T key={i} largeur={LARGEUR.client}>{l}</T>)}</View>
            {m.dates.map(([nom, valeur]) => <View key={nom} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, padding: p(11), borderLeft: FIN }}><Info nom={nom} valeur={valeur} largeur={LARGEUR.date} /></View>)}
          </View>

          <View fixed style={s.entete}><Cellules entete taille={12.5} premiere={<Text>{m.colonnes[0]}</Text>} autres={m.colonnes.slice(1)} /></View>
          {m.lignes.slice(0, -1).map((l, i) => <Ligne key={i} ligne={l} serre={m.serre} />)}
          {separee && <Ligne ligne={separee[0]} serre={m.serre} ouverte />}
          {/* D'un seul bloc : les totaux emmènent toujours la dernière ligne, ou sa fin, avec eux. */}
          <View wrap={false} style={{ flexGrow: 1 }}>
            {derniere && <Ligne ligne={separee ? { ...derniere, designation: separee[1], quantite: '', prix: '', montant: '' } : derniere} serre={m.serre} />}
            <RangsVides />
            <View style={{ ...s.colonnes, justifyContent: 'space-between', borderTop: FORT }}>
              <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingRight: p(20), paddingTop: p(12) }}>{!dessous && <Mots m={m} largeur={LARGEUR.mots} />}</View>
              <View style={{ alignSelf: 'flex-start', width: p(330), borderLeft: FORT, borderRight: FORT, borderBottom: FORT }}>
                {m.sommes.map(([nom, valeur]) => <View key={nom} style={s.somme}><Text>{nom}</Text><Text>{valeur}</Text></View>)}
                <View style={{ ...s.somme, borderBottom: 0, backgroundColor: APLAT, color: '#ffffff', fontWeight: 700, fontSize: p(21), paddingVertical: p(9) }}><Text>{m.total[0]}</Text><Text>{m.total[1]}</Text></View>
              </View>
            </View>
          </View>
          {dessous && <View style={{ marginTop: p(14) }}><Mots m={m} largeur={CORPS} /></View>}
          {m.conditions !== '' && <T largeur={CORPS} taille={12} style={{ marginTop: p(14) }}>{m.conditions}</T>}

          <Text fixed style={s.pied} render={({ pageNumber, totalPages }) => (totalPages === 1 ? '' : `${t.page} ${pageNumber} ${t.sur} ${totalPages}`)} />
        </Page>
      </Document>
    </ContextePolices>
  );
}
