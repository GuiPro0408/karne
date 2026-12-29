import { useState } from 'react';
import { formaterInstant } from '../domaine/dates';
import type { Sauvegardes } from '../donnees/sauvegardes';
import { useTextes } from '../textes';
import { useAction } from './contexte';
import { Alerte, Bouton, Boutons, Lien } from './elements';
import { useFichierPret, useSauvegarde } from './Sauvegarde';

/** Après une facture émise : un geste pour ne pas la perdre. Inutile si le dossier automatique s'en charge. */
export function RappelSauvegarde({ s }: { s: Sauvegardes }) {
  const t = useTextes(); const c = t.copie;
  const e = useSauvegarde(s);
  const pret = useFichierPret(s, e.signature);
  const [ferme, setFerme] = useState(false);
  const [fait, setFait] = useState<'remis' | 'annule' | 'impossible' | null>(null);
  const { occupe, echec, faire } = useAction();
  if (ferme || e.dossier === 'pret') return null;
  const remettre = (moyen: 'partage' | 'telechargement') => faire(async () => { if (pret) setFait(await s.remettre(pret, moyen)); });
  return (
    <section aria-label={t.factures.sauver} className="space-y-3 border-2 border-encre bg-white p-4">
      <h2 className="font-bold">{t.factures.sauver}</h2>
      {fait === 'remis' && e.preparee ? <p role="status">{c.preparee(formaterInstant(e.preparee.instant, t.langue))}</p> : <>
        <p className="text-sm">{t.factures.sauverTexte}</p>
        <Boutons>
          {pret?.partageable && <Bouton disabled={occupe} onClick={() => remettre('partage')}>{c.partager}</Bouton>}
          <Bouton disabled={occupe || !pret} onClick={() => remettre('telechargement')}>{c.telecharger}</Bouton>
        </Boutons>
      </>}
      {fait === 'impossible' && <Alerte>{c.impossible}</Alerte>}
      {echec && <Alerte>{echec}</Alerte>}
      <Lien onClick={() => setFerme(true)}>{fait === 'remis' ? t.fermer : t.factures.plusTard}</Lien>
    </section>
  );
}
