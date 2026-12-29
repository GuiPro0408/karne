import { useEffect, useRef, useState, type ReactNode } from 'react';
import { formaterMontant, formaterPourcentage, formaterQuantite, type Langue } from '../domaine/argent';
import { calculerAcompte, type Ligne, type Part, type Totaux } from '../domaine/calculs';
import { formaterJour, type Jour } from '../domaine/dates';
import type { Client, Entreprise, Image } from '../domaine/modele';
import { TEXTES_DOCUMENT } from '../textes/document';

export interface ContenuFeuille {
  langue: Langue;
  numero: string | null;
  jour: Jour;
  validite: Jour;
  entreprise: Entreprise;
  client: Client | null;
  lignes: Ligne[];
  remise: Part;
  acompte: Part;
  note: string;
  totaux: Totaux;
  logo: Image | null;
  demo: boolean;
}

const Info = ({ nom, children }: { nom: string; children: ReactNode }) => <div className="min-w-0"><span className="block text-[12px]">{nom}</span><b className="block leading-snug break-words">{children}</b></div>;
const COLONNES = 'grid-cols-[minmax(0,1fr)_88px_100px_112px]';

/** Le document A4, à sa taille réelle (794 points de large). Il servira de modèle au PDF. */
export function Feuille({ langue, numero, jour, validite, entreprise: e, client: c, lignes, remise, acompte, note, totaux: x, logo, demo }: ContenuFeuille) {
  const t = TEXTES_DOCUMENT[langue];
  const rs = (n: number) => formaterMontant(n, langue);
  const date = (j: Jour) => formaterJour(j, langue);
  // « 15 % : » en français, « 15%: » en anglais.
  const espace = langue === 'fr' ? '\u00a0' : '';
  const pourcent = (n: number) => ` ${formaterPourcentage(n)}${espace}%`;
  const taux = (p: Part) => (p.type === 'pourcentage' ? pourcent(p.valeur) : '');
  const a = calculerAcompte(x.total, acompte);
  const sommes: [string, number][] = [
    [t.sousTotal, x.sousTotal],
    ...(x.remise > 0 ? [[t.remise + taux(remise), -x.remise]] satisfies [string, number][] : []),
    ...(x.tva ? [[t.soumis, x.tva.base], ...(x.tva.nonSoumis > 0 ? [[t.nonSoumis, x.tva.nonSoumis]] : []), [t.tva + pourcent(x.tva.taux), x.tva.montant]] as [string, number][] : []),
  ];
  return (
    <article lang={langue} aria-label={`${t.devis} ${numero ?? t.brouillon}`} className="grid min-h-[1123px] w-[794px] grid-cols-[158px_minmax(0,1fr)] bg-white text-[14px] leading-[1.4]">
      <div className="flex flex-col gap-4 border-r-2 border-dotted border-encre pt-11 pr-3.5 pb-10 pl-[22px] text-[14px]">
        <div><span className="block text-[12px]">{t.devis}</span><b className="text-numero">{numero ?? t.brouillon}</b></div>
        <Info nom={t.date}>{date(jour)}</Info>
        <Info nom={t.client}>{c?.nom || '…'}</Info>
        <Info nom={t.total}>{'Rs\u00a0' + rs(x.total)}</Info>
        <Info nom={t.valable}>{date(validite)}</Info>
      </div>
      <div className="flex min-w-0 flex-col pt-11 pr-11 pb-8 pl-[34px]">
        <header className="flex justify-between gap-6">
          <div className="min-w-0 break-words whitespace-pre-line">
            {logo && <img src={`data:${logo.type};base64,${logo.base64}`} alt="" className="mb-3 max-h-20 max-w-56 object-contain object-left" />}
            <b className="block text-[23px] leading-[1.1] tracking-tight">{e.nom}</b>
            {[e.adresse, e.telephone && `${t.tel} ${e.telephone}`, e.email, e.brn && `${t.brn} ${e.brn}`, e.tva?.numero && `${t.numeroTva} ${e.tva.numero}`].filter(Boolean).join('\n')}
          </div>
          <div className="shrink-0 text-right">
            <b className="block text-[46px] leading-[0.85] tracking-[-0.05em]">{t.devis}</b>
            {numero && <b className="mt-3 block text-xl text-numero">{t.numero} {numero}</b>}
            {demo && <b className="mt-2 block text-[13px]">{t.demo}</b>}
          </div>
        </header>
        <div className="mt-6 mb-5 grid grid-cols-[1.5fr_1fr_1fr] border-[1.5px] border-encre [&>*]:px-3 [&>*]:py-2.5 [&>*+*]:border-l [&>*+*]:border-encre">
          <div className="min-w-0 break-words whitespace-pre-line">
            <span className="block text-[12px]">{t.client}</span><b>{c?.nom || t.aChoisir}</b>
            {c && [c.adresse, c.brn && `${t.brn} ${c.brn}`, x.tva && c.numeroTva && `${t.numeroTva} ${c.numeroTva}`].filter(Boolean).map(s => `\n${s}`).join('')}
          </div>
          <Info nom={t.date}>{date(jour)}</Info>
          <Info nom={t.valable}>{date(validite)}</Info>
        </div>
        <div role="table" className="flex flex-1 flex-col border-[1.5px] border-encre">
          <div role="row" className={`grid ${COLONNES} border-b-[1.5px] border-encre text-[12.5px] font-bold [&>*]:px-2.5 [&>*]:py-1.5 [&>*+*]:border-l [&>*+*]:border-encre [&>*+*]:text-right`}>
            {[t.designation, t.quantite, t.prix, t.montant].map(n => <span key={n} role="columnheader">{n}</span>)}
          </div>
          {lignes.map((l, i) => (
            <div key={i} role="row" className={`grid ${COLONNES} min-h-[46px] border-b border-trait [&>*]:px-2.5 [&>*]:py-2 [&>*+*]:border-l [&>*+*]:border-encre [&>*+*]:text-right`}>
              <span role="cell" className="min-w-0 break-words">{l.designation || '…'}{x.tva && !l.soumiseTva && <span className="block text-[12px]">{t.ligneNonSoumise}</span>}</span>
              <span role="cell">{formaterQuantite(l.quantite, langue)} {l.unite}</span>
              <span role="cell">{rs(l.prixUnitaire)}</span>
              <span role="cell">{rs(x.montants[i] ?? 0)}</span>
            </div>
          ))}
          <div aria-hidden="true" className={`grid flex-1 ${COLONNES} [&>*+*]:border-l [&>*+*]:border-encre`} style={{ background: 'repeating-linear-gradient(#fff 0 45px, var(--color-trait) 45px 46px)' }}><i /><i /><i /><i /></div>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_330px] gap-5">
          <div className="min-w-0 space-y-2 pt-3 text-[13px] break-words whitespace-pre-line">
            {a.acompte > 0 && <p>{t.acompte + taux(acompte) + espace}: <b>{'Rs\u00a0' + rs(a.acompte)}</b>{'\n'}{t.solde + espace}: <b>{'Rs\u00a0' + rs(a.solde)}</b></p>}
            {note && <p>{note}</p>}
            {e.paiement && <p><b>{t.paiement}</b>{'\n'}{e.paiement}</p>}
          </div>
          <dl className="self-start border-[1.5px] border-t-0 border-encre">
            {sommes.map(([nom, n]) => <div key={nom} className="flex justify-between gap-3 border-b border-trait px-2.5 py-1.5"><dt>{nom}</dt><dd className="whitespace-nowrap">{rs(n)}</dd></div>)}
            <div className="flex justify-between gap-3 bg-aplat px-2.5 py-2.5 text-[21px] font-bold text-white"><dt>{t.totalRs}</dt><dd className="whitespace-nowrap">{rs(x.total)}</dd></div>
          </dl>
        </div>
        {e.conditions && <p className="mt-4 text-[12px] break-words whitespace-pre-line">{e.conditions}</p>}
      </div>
    </article>
  );
}

/** Réduit la feuille à la largeur disponible, sans jamais l'agrandir. */
export function Apercu({ children }: { children: ReactNode }) {
  const cadre = useRef<HTMLDivElement>(null); const feuille = useRef<HTMLDivElement>(null);
  const [{ echelle, hauteur }, setTaille] = useState({ echelle: 1, hauteur: 1123 });
  useEffect(() => {
    const mesurer = () => { if (cadre.current && feuille.current) setTaille({ echelle: Math.min(1, cadre.current.clientWidth / 794), hauteur: feuille.current.offsetHeight }); };
    const o = new ResizeObserver(mesurer);
    if (cadre.current) o.observe(cadre.current);
    if (feuille.current) o.observe(feuille.current);
    mesurer();
    return () => o.disconnect();
  }, []);
  return <div ref={cadre} className="mx-auto w-full max-w-[794px] overflow-hidden" style={{ height: hauteur * echelle }}><div ref={feuille} className="w-[794px] origin-top-left" style={{ transform: `scale(${echelle})` }}>{children}</div></div>;
}
