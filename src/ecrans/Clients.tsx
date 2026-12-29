import { useState, type FormEvent } from 'react';
import type { Client } from '../domaine/modele';
import { useTextes } from '../textes';
import { useAction, useKarne } from './contexte';
import { Alerte, Bouton, Boutons, Case, Champ, Choix, Dialogue, Titre, Zone } from './elements';

export function FicheClient({ client, fermer, fait }: { client: Client | null; fermer: () => void; fait?: (id: string) => void }) {
  const t = useTextes(); const c = t.clients;
  const { depot, donnees } = useKarne();
  const [f, setF] = useState<Client>(client ?? { id: crypto.randomUUID(), nom: '', type: 'entreprise', contact: '', adresse: '', brn: '', numeroTva: '', carteIdentite: '', archive: false });
  const [manque, setManque] = useState(false);
  const { occupe, echec, faire } = useAction();
  const texte = (champ: 'nom' | 'contact' | 'adresse' | 'brn' | 'numeroTva' | 'carteIdentite') => ({ value: f[champ], onChange: (e: { target: { value: string } }) => setF({ ...f, [champ]: e.target.value }) });
  const entreprise = f.type === 'entreprise';
  const enregistrer = async (e: FormEvent) => {
    e.preventDefault();
    if (f.nom.trim() === '') return setManque(true);
    // Ce qui n'est plus affiché ne reste pas caché dans la fiche.
    const propre = { ...f, nom: f.nom.trim(), ...(entreprise ? { carteIdentite: '' } : { brn: '', numeroTva: '' }) };
    if (await faire(() => depot.enregistrerClient(propre))) { fait?.(f.id); fermer(); }
  };
  return (
    <Dialogue titre={client ? c.modifier : c.nouveau} fermer={fermer}>
      <form onSubmit={enregistrer} className="space-y-4">
        <Champ nom={c.nom} autoFocus autoComplete="off" {...texte('nom')} erreur={manque && f.nom.trim() === '' ? c.nomManque : null} />
        <Choix nom={c.type} value={f.type} onChange={e => setF({ ...f, type: e.target.value as Client['type'] })}><option value="entreprise">{c.types.entreprise}</option><option value="particulier">{c.types.particulier}</option></Choix>
        <Champ nom={c.contact} autoComplete="off" {...texte('contact')} />
        <Zone nom={c.adresse} rows={2} autoComplete="off" {...texte('adresse')} />
        {entreprise && <Champ nom={c.brn} aide={c.brnAide} autoComplete="off" {...texte('brn')} />}
        {entreprise && donnees.entreprise?.tva && <Champ nom={c.numeroTva} autoComplete="off" {...texte('numeroTva')} />}
        {!entreprise && donnees.entreprise?.tva && <Champ nom={c.carte} aide={c.carteAide} autoComplete="off" {...texte('carteIdentite')} />}
        {echec && <Alerte>{echec}</Alerte>}
        <Boutons>
          <Bouton principal type="submit" disabled={occupe}>{t.enregistrer}</Bouton>
          {client && (client.archive
            ? <Bouton disabled={occupe} onClick={async () => { if (await faire(() => depot.enregistrerClient({ ...client, archive: false }))) fermer(); }}>{c.restaurer}</Bouton>
            : <Bouton disabled={occupe} onClick={async () => { if (await faire(() => depot.retirerClient(client.id))) fermer(); }}>{c.retirer}</Bouton>)}
        </Boutons>
      </form>
    </Dialogue>
  );
}

export function Clients() {
  const t = useTextes(); const c = t.clients;
  const { donnees } = useKarne();
  const [ouvert, setOuvert] = useState<Client | 'nouveau' | null>(null);
  const [archives, setArchives] = useState(false);
  const liste = donnees.clients.filter(x => archives || !x.archive).sort((a, b) => a.nom.localeCompare(b.nom, t.langue));
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><Titre>{c.titre}</Titre><Bouton principal onClick={() => setOuvert('nouveau')}>{c.nouveau}</Bouton></div>
      {donnees.clients.some(x => x.archive) && <Case nom={c.archives} checked={archives} onChange={e => setArchives(e.target.checked)} />}
      {liste.length === 0 ? <p className="bg-white p-6">{c.aucun}</p> : (
        <ul className="bg-white">
          {liste.map(x => (
            <li key={x.id} className="border-b border-trait last:border-b-0">
              <button type="button" className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-4 px-5 py-3 text-left hover:bg-panneau" onClick={() => setOuvert(x)}>
                <span className="min-w-0"><b className="block break-words">{x.nom}</b>{x.contact && <span className="text-sm">{x.contact}</span>}</span>
                <span className="shrink-0 text-sm">{x.archive ? c.archive : c.types[x.type]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {ouvert && <FicheClient client={ouvert === 'nouveau' ? null : ouvert} fermer={() => setOuvert(null)} />}
    </div>
  );
}
