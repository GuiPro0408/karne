import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { decrireFeuille, type ContenuFeuille } from './modele';

const Info = ({ nom, valeur }: { nom: string; valeur: string }) => <div className="min-w-0"><span className="block text-[12px]">{nom}</span><b className="block leading-snug break-words">{valeur}</b></div>;
const COLONNES = 'grid-cols-[minmax(0,1fr)_88px_100px_112px]';

/** Le document A4 à l'écran, à sa taille réelle : 794 points de large. `pdf/DocumentPdf.tsx` dessine le même modèle. */
export function Feuille(contenu: ContenuFeuille) {
  const m = decrireFeuille(contenu);
  const [[titreSouche, reference] = ['', ''], ...souche] = m.souche;
  return (
    <article lang={m.langue} aria-label={m.nom} className="grid min-h-[1123px] w-[794px] grid-cols-[158px_minmax(0,1fr)] bg-white text-[14px] leading-[1.4]">
      <div className="flex flex-col gap-4 border-r-2 border-dotted border-encre pt-11 pr-3.5 pb-10 pl-[22px]">
        <div><span className="block text-[12px]">{titreSouche}</span><b className="text-numero">{reference}</b></div>
        {souche.map(([nom, valeur]) => <Info key={nom} nom={nom} valeur={valeur} />)}
        {m.tampon && <div data-tampon className="mt-5 -rotate-6 border-[3px] border-numero px-1 py-1.5 text-center leading-tight text-numero"><b className="block text-[20px]">{m.tampon[0]}</b><span className="text-[11px] whitespace-nowrap">{m.tampon[1]}</span></div>}
      </div>
      <div className="flex min-w-0 flex-col pt-11 pr-11 pb-8 pl-[34px]">
        <header className="flex justify-between gap-6">
          <div className="min-w-0 break-words whitespace-pre-line">
            {m.logo && <img src={`data:${m.logo.type};base64,${m.logo.base64}`} alt="" className="mb-3 max-h-20 max-w-56 object-contain object-left" />}
            <b className="block text-[23px] leading-[1.1] tracking-tight">{m.entreprise.nom}</b>
            {m.entreprise.lignes.join('\n')}
          </div>
          <div className="shrink-0 text-right">
            <b className="block text-[46px] leading-[0.85] tracking-[-0.05em]">{m.titre}</b>
            {m.mention && <b className="mt-3 block text-base">{m.mention}</b>}
            {m.numero && <b className="mt-3 block text-xl text-numero">{m.numero}</b>}
            {m.demo && <b className="mt-2 block text-[13px]">{m.demo}</b>}
          </div>
        </header>
        <div className="mt-6 mb-5 grid grid-cols-[1.5fr_1fr_1fr] border-[1.5px] border-encre [&>*]:px-3 [&>*]:py-2.5 [&>*+*]:border-l [&>*+*]:border-encre">
          <div className="min-w-0 break-words whitespace-pre-line">
            <span className="block text-[12px]">{m.client.titre}</span><b>{m.client.nom}</b>
            {m.client.lignes.map(l => `\n${l}`).join('')}
          </div>
          {m.dates.map(([nom, valeur]) => <Info key={nom} nom={nom} valeur={valeur} />)}
        </div>
        <div role="table" className="flex flex-1 flex-col border-[1.5px] border-encre">
          <div role="row" className={`grid ${COLONNES} border-b-[1.5px] border-encre text-[12.5px] font-bold [&>*]:px-2.5 [&>*]:py-1.5 [&>*+*]:border-l [&>*+*]:border-encre [&>*+*]:text-right`}>
            {m.colonnes.map(n => <span key={n} role="columnheader">{n}</span>)}
          </div>
          {m.lignes.map((l, i) => (
            <div key={i} role="row" className={`grid ${COLONNES} ${m.serre ? 'text-[11.5px]' : ''} min-h-[46px] border-b border-trait [&>*]:px-2.5 [&>*]:py-2 [&>*+*]:border-l [&>*+*]:border-encre [&>*+*]:text-right`}>
              <span role="cell" className="min-w-0 break-words">{l.designation}{l.mention && <span className="block text-[12px]">{l.mention}</span>}</span>
              <span role="cell" className="min-w-0 break-words">{l.quantite}</span>
              <span role="cell">{l.prix}</span>
              <span role="cell">{l.montant}</span>
            </div>
          ))}
          <div aria-hidden="true" className={`grid flex-1 ${COLONNES} [&>*+*]:border-l [&>*+*]:border-encre`} style={{ background: 'repeating-linear-gradient(#fff 0 45px, var(--color-trait) 45px 46px)' }}><i /><i /><i /><i /></div>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_330px] gap-5">
          <div className="min-w-0 space-y-2 pt-3 text-[13px] break-words whitespace-pre-line">
            {m.acompte.length > 0 && <p>{m.acompte.map(([nom, valeur]) => <span key={nom} className="block">{nom} <b>{valeur}</b></span>)}</p>}
            {m.note && <p>{m.note}</p>}
            {m.paiement && <p><b>{m.paiement.titre}</b>{'\n'}{m.paiement.texte}</p>}
          </div>
          <dl className="self-start border-[1.5px] border-t-0 border-encre">
            {m.sommes.map(([nom, valeur]) => <div key={nom} className="flex justify-between gap-3 border-b border-trait px-2.5 py-1.5"><dt>{nom}</dt><dd className="whitespace-nowrap">{valeur}</dd></div>)}
            <div className="flex justify-between gap-3 bg-aplat px-2.5 py-2.5 text-[21px] font-bold text-white"><dt>{m.total[0]}</dt><dd className="whitespace-nowrap">{m.total[1]}</dd></div>
          </dl>
        </div>
        {m.conditions && <p className="mt-4 text-[12px] break-words whitespace-pre-line">{m.conditions}</p>}
      </div>
    </article>
  );
}

/** Réduit la feuille à la largeur disponible, sans jamais l'agrandir. `libre` : ce qui bouge peut en dépasser. */
export function Apercu({ children, libre = false }: { children: ReactNode; libre?: boolean }) {
  const cadre = useRef<HTMLDivElement>(null); const feuille = useRef<HTMLDivElement>(null);
  const [{ echelle, hauteur }, setTaille] = useState({ echelle: 1, hauteur: 1123 });
  // Avant le premier affichage : une feuille en taille réelle, même un instant, dérègle le défilement d'un téléphone.
  useLayoutEffect(() => {
    const mesurer = () => { if (cadre.current && feuille.current) setTaille({ echelle: Math.min(1, cadre.current.clientWidth / 794), hauteur: feuille.current.offsetHeight }); };
    const o = new ResizeObserver(mesurer);
    if (cadre.current) o.observe(cadre.current);
    if (feuille.current) o.observe(feuille.current);
    mesurer();
    return () => o.disconnect();
  }, []);
  return <div ref={cadre} className={`mx-auto w-full max-w-[794px] ${libre ? '' : 'overflow-hidden'}`} style={{ height: hauteur * echelle }}><div ref={feuille} className="w-[794px] origin-top-left" style={{ transform: `scale(${echelle})` }}>{children}</div></div>;
}
