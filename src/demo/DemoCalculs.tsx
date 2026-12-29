// Page de démonstration de l'étape 1 : elle montre les calculs. L'écran de devis la remplacera à l'étape 3.
import { useId, useState, type ReactNode } from 'react';
import { formaterMontant, MONTANT_MAX, formaterPourcentage, formaterQuantite, lireMontant, lirePourcentage, lireQuantite } from '../domaine/argent';
import { calculerAvoir } from '../domaine/avoirs';
import { calculerAcompte, calculerSiPossible, calculerTotaux, type Contenu, type Ligne } from '../domaine/calculs';
import { ajouterJours, formaterJour, jourAMaurice } from '../domaine/dates';
import { etatFacture, type EtatFacture } from '../domaine/etats';
import { LIGNES_EXEMPLE } from '../domaine/exemple';
import { attribuerNumero } from '../domaine/numeros';
import { refusMouvement, type Mouvement } from '../domaine/paiements';

const rs = (c: number) => formaterMontant(c, 'fr');
const NOMS: Record<EtatFacture, string> = { brouillon: 'Brouillon', emise: 'Émise', payee_en_partie: 'Payée en partie', payee: 'Payée', en_retard: 'En retard', annulee: 'Annulée par avoir' };
const CHAMP = 'h-12 w-full border border-encre bg-white px-3 aria-invalid:border-2 aria-invalid:border-numero';

/** Garde le texte tapé tel quel et ne transmet que les valeurs comprises. */
function Nombre({ nom, valeur, lire, ecrire, change, suffixe }: { nom: string; valeur: number; lire: (t: string) => number | null; ecrire: (n: number) => string; change: (n: number) => void; suffixe?: string }) {
  const id = useId();
  const [texte, setTexte] = useState<string | null>(null);
  const invalide = texte !== null && lire(texte) === null;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm">{nom}{suffixe && ` (${suffixe})`}</label>
      <input id={id} className={`${CHAMP} text-right`} inputMode="decimal" autoComplete="off" value={texte ?? ecrire(valeur)} aria-invalid={invalide} aria-describedby={invalide ? `${id}-e` : undefined}
        onFocus={e => { setTexte(ecrire(valeur)); e.target.select(); }}
        onChange={e => { setTexte(e.target.value); const n = lire(e.target.value); if (n !== null) change(n); }}
        onBlur={() => { if (!invalide) setTexte(null); }} />
      {invalide && <p id={`${id}-e`} className="mt-1 text-sm text-numero">Nombre non compris, la dernière valeur est gardée.</p>}
    </div>
  );
}

function Rangee({ nom, detail, montant, fort }: { nom: string; detail?: string; montant: string; fort?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 px-4 py-2.5 ${fort ? 'bg-aplat text-xl font-bold text-white' : 'border-b border-trait'}`}>
      <dt className="min-w-0">{nom}{detail && <span className="block text-sm">{detail}</span>}</dt>
      <dd className="shrink-0 whitespace-nowrap">{montant}</dd>
    </div>
  );
}

const Titre = ({ children }: { children: ReactNode }) => <h2 className="mb-3 text-xl font-bold tracking-tight">{children}</h2>;

export function DemoCalculs() {
  const aujourdhuiReel = jourAMaurice(new Date());
  const [lignes, setLignes] = useState<Ligne[]>(LIGNES_EXEMPLE);
  const [assujetti, setAssujetti] = useState(true);
  const [taux, setTaux] = useState(1500);
  const [remise, setRemise] = useState(500);
  const [acompte, setAcompte] = useState(3000);
  const [recu, setRecu] = useState(0);
  const [corrigee, setCorrigee] = useState(-1);
  const [emission] = useState(aujourdhuiReel);
  const [tropGrand, setTropGrand] = useState(false);
  const [jour, setJour] = useState(aujourdhuiReel);
  const echeance = ajouterJours(emission, 30);

  const contenu: Contenu = { lignes, remise: { type: 'pourcentage', valeur: remise }, tva: assujetti ? { taux } : null };
  const t = calculerTotaux(contenu);
  const a = calculerAcompte(t.total, { type: 'pourcentage', valeur: acompte });
  const ligneCorrigee = lignes[corrigee];
  const avoir = ligneCorrigee && ligneCorrigee.quantite > 0 ? calculerAvoir(contenu, [], lignes.map((l, i) => (i === corrigee ? l.quantite : 0))) : null;
  const paiement: Mouvement = { id: 'paiement', sens: 'paiement', montant: recu };
  // Le paiement précède l'avoir : il se compare au total de la facture.
  const refus = recu > 0 ? refusMouvement(t.total, [], [], paiement) : null;
  const suivi = etatFacture({ emise: true, echeance, total: t.total, avoirs: avoir ? [avoir.total] : [], mouvements: recu > 0 && !refus ? [paiement] : [] }, jour);
  const numero = attribuerNumero({}, 'F', emission).numero;

  const modifier = (i: number, plus: Partial<Ligne>) => {
    const suite = lignes.map((l, j) => (j === i ? { ...l, ...plus } : l));
    const possible = calculerSiPossible({ ...contenu, lignes: suite }) !== null;
    setTropGrand(!possible);
    if (possible) setLignes(suite);
  };
  const retirer = (i: number) => { setLignes(ls => ls.filter((_, j) => j !== i)); setCorrigee(-1); };

  return (
    <div className="pb-24 lg:grid lg:h-dvh lg:grid-cols-[minmax(0,600px)_minmax(0,1fr)] lg:pb-0">
      <main className="bg-panneau px-4 py-6 sm:px-8 lg:overflow-y-auto">
        <h1 className="text-4xl font-bold tracking-tighter">Karne</h1>
        <p className="mt-1 mb-7 max-w-prose">Étape 1 : les calculs. Change un chiffre, chaque total suit. Données inventées, rien n’est enregistré.</p>

        <Titre>Lignes</Titre>
        {tropGrand && <p role="alert" className="mb-3 text-numero">Le total dépasserait Rs {rs(MONTANT_MAX)}. La dernière valeur est gardée.</p>}
        <ul className="border-t border-encre">
          {lignes.map((l, i) => (
            <li key={i} className="border-b border-trait py-4">
              <div className="mb-3 flex items-end gap-3">
                <label className="min-w-0 flex-1 text-sm">Prestation
                  <input className={`${CHAMP} mt-1 text-base`} value={l.designation} onChange={e => modifier(i, { designation: e.target.value })} />
                </label>
                <button type="button" className="h-12 cursor-pointer px-2 underline underline-offset-4" onClick={() => retirer(i)} aria-label={`Retirer ${l.designation || `la ligne ${i + 1}`}`}>Retirer</button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Nombre nom="Quantité" suffixe={l.unite} valeur={l.quantite} lire={lireQuantite} ecrire={n => formaterQuantite(n, 'fr')} change={quantite => modifier(i, { quantite })} />
                <Nombre nom="Prix unitaire" suffixe="Rs" valeur={l.prixUnitaire} lire={lireMontant} ecrire={rs} change={prixUnitaire => modifier(i, { prixUnitaire })} />
              </div>
              {assujetti && (
                <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3">
                  <input type="checkbox" className="size-5 accent-aplat" checked={l.soumiseTva} onChange={e => modifier(i, { soumiseTva: e.target.checked })} /> Soumise à la TVA
                </label>
              )}
            </li>
          ))}
        </ul>
        <button type="button" className="mt-4 h-12 cursor-pointer border border-encre px-5" onClick={() => setLignes(ls => [...ls, { designation: '', quantite: 1000, unite: 'unité', prixUnitaire: 0, soumiseTva: true }])}>Ajouter une ligne</button>

        <div className="mt-9"><Titre>Conditions</Titre></div>
        <label className="mb-3 flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 accent-aplat" checked={assujetti} onChange={e => setAssujetti(e.target.checked)} /> Entreprise assujettie à la TVA
        </label>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Nombre nom="Remise" suffixe="%" valeur={remise} lire={lirePourcentage} ecrire={formaterPourcentage} change={setRemise} />
          <Nombre nom="Acompte" suffixe="%" valeur={acompte} lire={lirePourcentage} ecrire={formaterPourcentage} change={setAcompte} />
          {assujetti && <Nombre nom="TVA" suffixe="%" valeur={taux} lire={lirePourcentage} ecrire={formaterPourcentage} change={n => { const possible = calculerSiPossible({ ...contenu, tva: { taux: n } }) !== null; setTropGrand(!possible); if (possible) setTaux(n); }} />}
        </div>

        <div className="mt-9"><Titre>Après l’émission</Titre></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Nombre nom="Paiement reçu" suffixe="Rs" valeur={recu} lire={lireMontant} ecrire={rs} change={setRecu} />
            {refus && <p role="alert" className="mt-1 text-sm text-numero">Refusé : ce paiement dépasse le total de la facture.</p>}
          </div>
          <label className="text-sm">Date du jour, pour essayer le retard
            <input type="date" className={`${CHAMP} mt-1 text-base`} value={jour} onChange={e => { if (e.target.value) setJour(e.target.value); }} />
          </label>
          <label className="text-sm sm:col-span-2">Corriger une ligne par un avoir
            <select className={`${CHAMP} mt-1 text-base`} value={corrigee} onChange={e => setCorrigee(Number(e.target.value))}>
              <option value={-1}>Aucun avoir</option>
              {lignes.map((l, i) => <option key={i} value={i}>{l.designation || `Ligne ${i + 1}`}</option>)}
            </select>
          </label>
        </div>
      </main>

      <section aria-label="Détail du calcul" className="px-4 py-6 sm:px-8 lg:overflow-y-auto lg:py-10">
        <div className="mx-auto grid max-w-3xl bg-white sm:grid-cols-[150px_minmax(0,1fr)]">
          <div className="flex flex-wrap gap-x-8 gap-y-4 border-b-2 border-dotted border-encre p-5 text-sm sm:flex-col sm:border-r-2 sm:border-b-0">
            <div>Facture<b className="block text-numero">{numero}</b></div>
            <div>Date<b className="block">{formaterJour(emission, 'fr')}</b></div>
            <div>Échéance<b className="block">{formaterJour(echeance, 'fr')}</b></div>
            <div className="sm:mt-auto"><b className="block w-max max-w-full -rotate-6 border-[3px] border-numero px-2 py-1 text-base leading-tight text-numero" role="status">{NOMS[suivi.etat]}</b></div>
          </div>
          <div className="min-w-0 p-5 sm:p-8">
            <Titre>Du premier prix au reste à payer</Titre>
            <dl className="border border-encre">
              {lignes.map((l, i) => <Rangee key={i} nom={l.designation || `Ligne ${i + 1}`} detail={`${formaterQuantite(l.quantite, 'fr')} ${l.unite} × ${rs(l.prixUnitaire)}`} montant={rs(t.montants[i] ?? 0)} />)}
              <Rangee nom="Sous-total" montant={rs(t.sousTotal)} />
              {t.remise > 0 && <Rangee nom={`Remise ${formaterPourcentage(remise)} %`} montant={rs(-t.remise)} />}
              {t.tva && <Rangee nom="Montant soumis à la TVA" montant={rs(t.tva.base)} />}
              {t.tva && t.tva.nonSoumis > 0 && <Rangee nom="Montant non soumis" montant={rs(t.tva.nonSoumis)} />}
              {t.tva && <Rangee nom={`TVA ${formaterPourcentage(t.tva.taux)} %`} montant={rs(t.tva.montant)} />}
              <Rangee nom="Total Rs" montant={rs(t.total)} fort />
            </dl>
            <dl className="mt-5 border border-encre">
              <Rangee nom={`Acompte ${formaterPourcentage(acompte)} %`} montant={rs(a.acompte)} />
              <Rangee nom="Solde après acompte" montant={rs(a.solde)} />
              {avoir && <Rangee nom="Avoir" detail={t.tva ? 'Avec la remise et la TVA de la facture' : 'Avec la remise de la facture'} montant={rs(-avoir.total)} />}
              <Rangee nom="Déjà payé" montant={rs(suivi.paye)} />
              {suivi.aRembourser > 0 ? <Rangee nom="À rembourser au client" montant={rs(suivi.aRembourser)} fort /> : <Rangee nom="Reste à payer" montant={rs(suivi.reste)} fort />}
            </dl>
          </div>
        </div>
      </section>

      <div className="fixed inset-x-0 bottom-0 flex items-baseline justify-between gap-4 bg-aplat px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-white lg:hidden" aria-hidden="true">
        <span>{assujetti ? 'Total, TVA comprise' : 'Total'}</span><b className="text-2xl whitespace-nowrap">Rs {rs(t.total)}</b>
      </div>
    </div>
  );
}
