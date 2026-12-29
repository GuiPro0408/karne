import { useEffect, useState } from 'react';
import { formaterMontant } from '../domaine/argent';
import { contientCarte } from '../domaine/carte';
import { calculerSiPossible } from '../domaine/calculs';
import { estDepasse, formaterJour } from '../domaine/dates';
import { controlerEmission, type Manque } from '../domaine/emission';
import type { Devis } from '../domaine/modele';
import type { ContenuFeuille } from '../documents/modele';
import type { Imprimable } from '../pdf/polices';
import { attribuerNumero, verifierDateEmission } from '../domaine/numeros';
import { useTextes } from '../textes';
import { useAction, useKarne } from './contexte';
import { Alerte, Bouton, Boutons, Case, Dialogue } from './elements';

/** Dit ce qui manque, ou demande une dernière confirmation : le numéro attribué est définitif. */
export function EnvoyerDevis({ devis, contenu, fermer, enregistrer, envoye }: { devis: Devis; contenu: ContenuFeuille | null; fermer: () => void; enregistrer: () => Promise<void>; envoye: () => void }) {
  const t = useTextes(); const d = t.devis;
  const { depot, donnees, aujourdhui } = useKarne();
  const [dateBonne, setDateBonne] = useState(false);
  const { occupe, echec, faire } = useAction();
  const [imprimable, setImprimable] = useState<Imprimable | null>(null);
  useEffect(() => {
    let actuel = true;
    // Sans connexion la première fois, le contrôle est sauté : l'écran du PDF le refera.
    if (contenu) import('../pdf/polices').then(m => m.verifierCaracteres(contenu)).then(x => { if (actuel) setImprimable(x); }, () => undefined);
    return () => { actuel = false; };
  }, [JSON.stringify(contenu)]);
  const { entreprise } = donnees;
  const client = donnees.clients.find(c => c.id === devis.clientId) ?? null;
  const manques: Manque[] = entreprise ? controlerEmission('devis', { entreprise, client, lignes: devis.lignes }).bloquants : ['nom'];
  if (estDepasse(devis.validite, aujourdhui)) manques.push('validite');
  const totaux = calculerSiPossible({ lignes: devis.lignes, remise: devis.remise, tva: entreprise?.tva ?? null });
  const carte = contientCarte(devis);
  const vide = manques.length === 0 && !!imprimable?.vide;
  if (manques.length > 0 || !totaux || carte || vide) {
    return (
      <Dialogue titre={d.manque} fermer={fermer}>
        <ul className="mb-5 list-disc space-y-2 pl-5">{manques.map(m => <li key={m}>{t.manques[m]}</li>)}{!totaux && <li>{t.tropGrand}</li>}{carte && <li>{t.carte}</li>}{vide && <li>{t.pdf.vide(imprimable.absents.join(' '))}</li>}</ul>
        <Bouton principal onClick={fermer}>{t.fermer}</Bouton>
      </Dialogue>
    );
  }
  const date = verifierDateEmission(aujourdhui, donnees.derniereEmission);
  const ancien = donnees.devis.find(x => x.id === devis.remplace)?.emission;
  const envoyer = async () => { if (await faire(async () => { await enregistrer(); await depot.emettre('devis', devis.id, aujourdhui, { document: devis, total: totaux.total }); })) envoye(); };
  return (
    <Dialogue titre={d.confirmer} fermer={fermer}>
      <div className="space-y-5">
        <dl className="border-y border-encre [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:border-b [&>div]:border-trait [&>div]:py-2.5 [&>div:last-child]:border-b-0 [&_dd]:text-right [&_dd]:font-bold">
          <div><dt>{d.client}</dt><dd>{client?.nom}</dd></div>
          <div><dt>{entreprise?.tva ? d.totalTva : d.total}</dt><dd>Rs {formaterMontant(totaux.total, t.langue)}</dd></div>
          <div><dt>{d.prochain}</dt><dd className="text-numero">{attribuerNumero(donnees.compteurs, 'D', aujourdhui).numero}</dd></div>
          <div><dt>{d.date}</dt><dd>{formaterJour(aujourdhui, t.langue)}</dd></div>
          <div><dt>{d.validite}</dt><dd>{formaterJour(devis.validite, t.langue)}</dd></div>
        </dl>
        <p>{d.figer}{ancien && ` ${d.remplacera(ancien.numero)}`}</p>
        {imprimable && imprimable.absents.length > 0 && <p>{t.pdf.absents(imprimable.absents.join(' '))}</p>}
        {date !== 'normale' && <><Alerte>{date === 'anterieure' ? d.dateAnterieure : d.dateLointaine}</Alerte><Case nom={d.dateBonne} checked={dateBonne} onChange={e => setDateBonne(e.target.checked)} /></>}
        {echec && <Alerte>{echec}</Alerte>}
        <Boutons><Bouton principal disabled={occupe || (date !== 'normale' && !dateBonne)} onClick={envoyer}>{d.numeroter}</Bouton><Bouton disabled={occupe} onClick={fermer}>{t.annuler}</Bouton></Boutons>
      </div>
    </Dialogue>
  );
}
