import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { formaterPourcentage, lirePourcentage, type Langue } from '../domaine/argent';
import { contientCarte, ressembleACarte, sansCarte } from '../domaine/carte';
import { entrepriseDeDepart } from '../domaine/devis';
import type { Entreprise, Image } from '../domaine/modele';
import type { Serie } from '../domaine/numeros';
import { lireLogo } from '../donnees/image';
import { useTextes } from '../textes';
import { useAction, useKarne, useSaisie } from './contexte';
import { Alerte, Bouton, Boutons, Case, Champ, Choix, Nombre, Titre, Zone } from './elements';

const lireJours = (t: string) => (/^\d{1,3}$/.test(t.trim()) ? Number(t) : null);

function Partie({ titre, children }: { titre: string; children: ReactNode }) {
  const id = useId();
  return <section aria-labelledby={id} className="space-y-4 border-t border-encre py-7 first:border-t-0 first:pt-0 last:pb-0"><h2 id={id} className="text-xl font-bold tracking-tight">{titre}</h2>{children}</section>;
}

function Numero({ serie }: { serie: Serie }) {
  const t = useTextes(); const e = t.entreprise;
  const { depot, donnees, departs, aujourdhui } = useKarne();
  const annee = aujourdhui.slice(0, 4); const cle = `${serie}-${annee}`;
  const rang = donnees.compteurs[cle];
  const libre = rang === undefined || departs[cle] === rang;
  const [texte, setTexte] = useState(String((rang ?? 0) + 1));
  const [faux, setFaux] = useState(false);
  const { occupe, echec, faire } = useAction();
  const prochain = `${cle}-${String((rang ?? 0) + 1).padStart(3, '0')}`;
  const fixer = (ev: FormEvent) => {
    ev.preventDefault();
    const bon = /^[1-9]\d{0,5}$/.test(texte.trim());
    setFaux(!bon);
    if (bon) void faire(() => depot.fixerDepart(serie, Number(annee), Number(texte)));
  };
  return (
    <div className="border-b border-trait pb-4 last:border-b-0">
      <p><span className="block text-sm">{e.prochains[serie]}</span><b className="text-numero">{prochain}</b>{!libre && ` (${e.commencee})`}</p>
      {libre && <form onSubmit={fixer} className="mt-2 flex items-start gap-3"><Champ className="w-40" nom={`${cle}-`} aria-label={e.prochains[serie]} inputMode="numeric" autoComplete="off" value={texte} onChange={x => setTexte(x.target.value)} erreur={faux ? e.numeroInvalide : echec} /><Bouton type="submit" className="mt-6" disabled={occupe}>{e.fixer}</Bouton></form>}
    </div>
  );
}

export function MonEntreprise() {
  const t = useTextes(); const e = t.entreprise;
  const { depot, donnees } = useKarne();
  // Le nouveau logo part avec l'entreprise, dans la même écriture que ce qu'on tape pendant ce temps.
  const [nouveauLogo, setNouveauLogo] = useState<Image | null>(null);
  const logoAEcrire = useRef<Image | null>(null);
  const { valeur: v, changer, enregistrer, echec } = useSaisie<Entreprise>({
    type: 'entreprise', stocke: donnees.entreprise, depart: () => entrepriseDeDepart('', t.langue), ecrire: x => depot.enregistrerEntreprise(x, logoAEcrire.current?.id === x.logo ? logoAEcrire.current ?? undefined : undefined),
    nettoyer: x => (contientCarte(x) ? sansCarte(x) : x),
  });
  const fichier = useRef<HTMLInputElement>(null);
  const [refuse, setRefuse] = useState(false);
  const [ancienneTva, setAncienneTva] = useState(v.tva ?? { taux: 1500, numero: '' });
  const { occupe, echec: echecLogo, faire } = useAction();
  const texte = (champ: 'nom' | 'adresse' | 'telephone' | 'email' | 'brn' | 'paiement' | 'conditions') => ({ value: v[champ], onChange: (x: { target: { value: string } }) => changer({ [champ]: x.target.value }) });
  const tva = (plus: Partial<NonNullable<Entreprise['tva']>>) => { const x = { ...(v.tva ?? ancienneTva), ...plus }; setAncienneTva(x); changer({ tva: x }); };
  const logo = nouveauLogo?.id === v.logo ? nouveauLogo : donnees.images.find(i => i.id === v.logo);
  const changerLogo = (f: File | undefined) => f && faire(async () => {
    const image = await lireLogo(f); setRefuse(!image);
    if (!image) return;
    logoAEcrire.current = image; setNouveauLogo(image);
    changer({ logo: image.id });
    await enregistrer();
  });
  const carte = (x: string) => (ressembleACarte(x) ? t.carte : null);
  const ailleurs = contientCarte({ ...v, paiement: '', conditions: '' });
  return (
    <div className="mx-auto max-w-3xl">
      <Titre>{e.titre}</Titre>
      <p className="mt-1 mb-6 max-w-prose">{e.intro}</p>
      {echec && <div className="mb-5"><Alerte>{echec}</Alerte></div>}
      {ailleurs && <div className="mb-5"><Alerte>{t.carte}</Alerte></div>}
      <div className="bg-white p-5 sm:p-8">
        <Partie titre={e.identite}>
          <Champ nom={e.nom} autoComplete="organization" {...texte('nom')} />
          <Zone nom={e.adresse} rows={2} autoComplete="street-address" {...texte('adresse')} />
          <div className="grid gap-4 sm:grid-cols-2"><Champ nom={e.telephone} type="tel" autoComplete="tel" {...texte('telephone')} /><Champ nom={e.email} type="email" autoComplete="email" {...texte('email')} /></div>
          <Champ nom={e.brn} autoComplete="off" className="sm:w-1/2" {...texte('brn')} />
          <div>
            <p className="mb-2 text-sm">{e.logo}</p>
            {logo && <img src={`data:${logo.type};base64,${logo.base64}`} alt={e.logo} className="mb-3 max-h-24 max-w-64 border border-trait bg-white p-2" />}
            <input ref={fichier} type="file" accept="image/png,image/jpeg" className="hidden" aria-label={e.choisirLogo} onChange={x => { void changerLogo(x.target.files?.[0]); x.target.value = ''; }} />
            <Boutons><Bouton disabled={occupe} onClick={() => fichier.current?.click()}>{logo ? e.changerLogo : e.choisirLogo}</Bouton>{logo && <Bouton onClick={() => changer({ logo: null })}>{e.retirerLogo}</Bouton>}</Boutons>
            <p className="mt-1 text-sm">{e.logoAide}</p>
            {(refuse || echecLogo) && <div className="mt-3"><Alerte>{echecLogo ?? e.logoRefuse}</Alerte></div>}
          </div>
        </Partie>
        <Partie titre={e.tva}>
          <Case nom={e.assujetti} checked={v.tva !== null} onChange={x => (x.target.checked ? tva({}) : changer({ tva: null }))} />
          {v.tva ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Nombre nom={e.taux} valeur={v.tva.taux} lire={lirePourcentage} ecrire={formaterPourcentage} change={taux => tva({ taux })} />
              <Champ nom={e.numeroTva} autoComplete="off" value={v.tva.numero} onChange={x => tva({ numero: x.target.value })} />
            </div>
          ) : <p>{e.tvaAide}</p>}
        </Partie>
        <Partie titre={e.paiement}>
          <Zone nom={e.coordonnees} aide={e.coordonneesAide} autoComplete="off" {...texte('paiement')} erreur={carte(v.paiement)} />
          <Zone nom={e.conditions} autoComplete="off" {...texte('conditions')} erreur={carte(v.conditions)} />
        </Partie>
        <Partie titre={e.defauts}>
          <div className="grid gap-4 sm:grid-cols-3">
            <Nombre nom={e.validite} inputMode="numeric" valeur={v.validiteJours} lire={lireJours} ecrire={String} change={validiteJours => changer({ validiteJours })} />
            <Nombre nom={e.echeance} inputMode="numeric" valeur={v.echeanceJours} lire={lireJours} ecrire={String} change={echeanceJours => changer({ echeanceJours })} />
            <Choix nom={e.langue} value={v.langue} onChange={x => changer({ langue: x.target.value as Langue })}><option value="en">{t.devis.langues.en}</option><option value="fr">{t.devis.langues.fr}</option></Choix>
          </div>
        </Partie>
        <Partie titre={e.numeros}>
          <p>{e.numerosAide}</p>
          {(['D', 'F', 'A'] as const).map(s => <Numero key={s} serie={s} />)}
        </Partie>
        <p className="border-t border-encre pt-6 text-sm">{t.bienvenue.limite}</p>
      </div>
    </div>
  );
}
