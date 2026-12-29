import { useEffect, useState, type ReactNode } from 'react';
import { formaterMontant } from '../domaine/argent';
import { contientCarte } from '../domaine/carte';
import { calculerSiPossible } from '../domaine/calculs';
import { estDepasse, formaterJour } from '../domaine/dates';
import { controlerEmission, type Manque } from '../domaine/emission';
import type { Devis, Facture } from '../domaine/modele';
import { attribuerNumero, verifierDateEmission } from '../domaine/numeros';
import type { ContenuFeuille } from '../documents/modele';
import type { Vu } from '../donnees/depot';
import type { Imprimable } from '../pdf/polices';
import { useTextes } from '../textes';
import { useAction, useKarne } from './contexte';
import { Alerte, Bouton, Boutons, Case, Dialogue } from './elements';

/** Une horloge déréglée se signale avant tout numéro définitif : l'utilisateur confirme alors la date du jour. */
export function useDateEmission(): { bonne: boolean; avertissement: ReactNode } {
  const d = useTextes().devis;
  const { donnees, aujourdhui } = useKarne();
  const [confirmee, setConfirmee] = useState(false);
  const date = verifierDateEmission(aujourdhui, donnees.derniereEmission);
  return {
    bonne: date === 'normale' || confirmee,
    avertissement: date !== 'normale' && <><Alerte>{date === 'anterieure' ? d.dateAnterieure : d.dateLointaine}</Alerte><Case nom={d.dateBonne} checked={confirmee} onChange={e => setConfirmee(e.target.checked)} /></>,
  };
}

/** Dit ce qui manque, ou demande une dernière confirmation : le numéro attribué est définitif. */
export function Emettre({ document, contenu, fermer, emettre, fait, avant, garder }: {
  document: Devis | Facture;
  contenu: ContenuFeuille | null;
  fermer: () => void;
  emettre: (vu: Vu) => Promise<unknown>;
  fait: () => void;
  /** Le devis accepté : son total, et ce qu'il faut savoir avant de le facturer. */
  avant?: { total: number; remarque: string | null };
  garder?: { agir: () => Promise<unknown>; fait: () => void };
}) {
  const t = useTextes(); const d = t.devis; const f = t.factures;
  const { donnees, aujourdhui } = useKarne();
  const { bonne, avertissement } = useDateEmission();
  const { occupe, echec, faire } = useAction();
  const [imprimable, setImprimable] = useState<Imprimable | null>(null);
  const aImprimer = JSON.stringify(contenu);
  useEffect(() => {
    let actuel = true;
    const c = JSON.parse(aImprimer) as ContenuFeuille | null;
    // Sans connexion la première fois, le contrôle est sauté : l'écran du PDF le refera.
    if (c) import('../pdf/polices').then(m => m.verifierCaracteres(c)).then(x => { if (actuel) setImprimable(x); }, () => undefined);
    return () => { actuel = false; };
  }, [aImprimer]);

  const estDevis = 'etat' in document;
  const limite = estDevis ? document.validite : document.echeance;
  const { entreprise } = donnees;
  const client = donnees.clients.find(c => c.id === document.clientId) ?? null;
  const controle: { bloquants: Manque[]; avertissements: Manque[] } = entreprise ? controlerEmission(estDevis ? 'devis' : 'facture', { entreprise, client, lignes: document.lignes }) : { bloquants: ['nom'], avertissements: [] };
  const manques = [...controle.bloquants, ...(estDepasse(limite, aujourdhui) ? [estDevis ? 'validite' as const : 'echeance' as const] : [])];
  const totaux = calculerSiPossible({ lignes: document.lignes, remise: document.remise, tva: entreprise?.tva ?? null });
  const carte = contientCarte(document);
  const vide = manques.length === 0 && !!imprimable?.vide;
  const boutonGarder = garder && <Bouton disabled={occupe} onClick={async () => { if (await faire(garder.agir)) garder.fait(); }}>{f.garder}</Bouton>;
  if (manques.length > 0 || !totaux || carte || vide) {
    return (
      <Dialogue titre={d.manque} fermer={fermer}>
        <ul className="mb-5 list-disc space-y-2 pl-5">{manques.map(m => <li key={m}>{t.manques[m]}</li>)}{!totaux && <li>{t.tropGrand}</li>}{carte && <li>{t.carte}</li>}{vide && <li>{t.pdf.vide(imprimable.absents.join(' '))}</li>}</ul>
        {echec && <div className="mb-5"><Alerte>{echec}</Alerte></div>}
        <Boutons><Bouton principal onClick={fermer}>{t.fermer}</Bouton>{boutonGarder}</Boutons>
      </Dialogue>
    );
  }
  const ancien = estDevis ? donnees.devis.find(x => x.id === document.remplace)?.emission : undefined;
  const rs = (n: number) => formaterMontant(n, t.langue);
  return (
    <Dialogue titre={estDevis ? d.confirmer : f.confirmer} fermer={fermer}>
      <div className="space-y-5">
        {avant?.remarque && <p className="font-bold">{avant.remarque}</p>}
        <dl className="border-y border-encre [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:border-b [&>div]:border-trait [&>div]:py-2.5 [&>div:last-child]:border-b-0 [&_dd]:text-right [&_dd]:font-bold">
          <div><dt>{d.client}</dt><dd>{client?.nom}</dd></div>
          <div><dt>{entreprise?.tva ? d.totalTva : d.total}</dt><dd>Rs {rs(totaux.total)}</dd></div>
          <div><dt>{d.prochain}</dt><dd className="text-numero">{attribuerNumero(donnees.compteurs, estDevis ? 'D' : 'F', aujourdhui).numero}</dd></div>
          <div><dt>{d.date}</dt><dd>{formaterJour(aujourdhui, t.langue)}</dd></div>
          <div><dt>{estDevis ? d.validite : f.echeance}</dt><dd>{formaterJour(limite, t.langue)}</dd></div>
        </dl>
        {avant && avant.total !== totaux.total && <Alerte>{f.ecart(rs(avant.total), rs(totaux.total))}</Alerte>}
        <p>{estDevis ? d.figer : f.figer}{ancien && ` ${d.remplacera(ancien.numero)}`}</p>
        {!estDevis && entreprise?.tva && <p>{f.tvaDue}</p>}
        {controle.avertissements.length > 0 && <div><p>{f.avertissements}</p><ul className="list-disc pl-5">{controle.avertissements.map(m => <li key={m}>{t.manques[m]}</li>)}</ul></div>}
        {imprimable && imprimable.absents.length > 0 && <p>{t.pdf.absents(imprimable.absents.join(' '))}</p>}
        {avertissement}
        {echec && <Alerte>{echec}</Alerte>}
        <Boutons>
          <Bouton principal disabled={occupe || !bonne} onClick={async () => { if (await faire(() => emettre({ document, total: totaux.total }))) fait(); }}>{estDevis ? d.numeroter : f.emettreOui}</Bouton>
          {boutonGarder ?? <Bouton disabled={occupe} onClick={fermer}>{t.annuler}</Bouton>}
        </Boutons>
      </div>
    </Dialogue>
  );
}
