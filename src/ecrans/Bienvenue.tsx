import { useState, type FormEvent } from 'react';
import { entrepriseDeDepart } from '../domaine/devis';
import type { Sauvegardes } from '../donnees/sauvegardes';
import { useTextes } from '../textes';
import { useAction, useKarne } from './contexte';
import { Alerte, Auteur, Bouton, Champ, Lien } from './elements';
import { Installer } from './Installer';
import { Restaurer, useSauvegarde } from './Sauvegarde';
import { aller } from './route';

/** Nouvel appareil, ou application tout juste installée : les données reviennent d'un fichier. */
function Reprise({ s }: { s: Sauvegardes }) {
  return <div className="border-2 border-encre p-5"><Restaurer s={s} e={useSauvegarde(s)} /></div>;
}

export function Bienvenue({ essayer }: { essayer: () => void }) {
  const t = useTextes(); const b = t.bienvenue;
  const { depot, sauvegardes, changerLangue } = useKarne();
  const [nom, setNom] = useState('');
  const [manque, setManque] = useState(false);
  const [reprise, setReprise] = useState(false);
  const { occupe, echec, faire } = useAction();
  const commencer = async (e: FormEvent) => {
    e.preventDefault();
    if (nom.trim() === '') return setManque(true);
    void sauvegardes?.demanderDurabilite();
    if (await faire(() => depot.enregistrerEntreprise(entrepriseDeDepart(nom, t.langue)))) aller(`quotes/new/${crypto.randomUUID()}`, { remplacer: true });
  };
  return (
    <main className="grid min-h-dvh items-center px-4 py-8 sm:px-8">
      <div className="mx-auto grid w-full max-w-4xl bg-white sm:grid-cols-[190px_minmax(0,1fr)]">
        <div className="flex items-start justify-between gap-4 border-b-2 border-dotted border-encre p-5 sm:flex-col sm:border-r-2 sm:border-b-0 sm:py-10">
          <h1 className="text-5xl font-bold tracking-tighter">Karne</h1>
          <Lien lang={t.langue === 'en' ? 'fr' : 'en'} onClick={changerLangue}>{t.autreLangue}</Lien>
        </div>
        <div className="space-y-6 p-5 sm:p-10">
          <p className="max-w-[24ch] text-2xl leading-tight font-bold tracking-tight sm:text-3xl">{b.slogan}</p>
          <Installer premiereFois />
          <form onSubmit={commencer} className="space-y-4">
            <Champ nom={b.nom} autoComplete="organization" value={nom} onChange={e => setNom(e.target.value)} erreur={manque && nom.trim() === '' ? b.nomManque : null} />
            {echec && <Alerte>{echec}</Alerte>}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3"><Bouton principal type="submit" disabled={occupe}>{b.commencer}</Bouton><Lien disabled={occupe} onClick={essayer}>{b.essayer}</Lien>{sauvegardes && !reprise && <Lien onClick={() => setReprise(true)}>{b.restaurer}</Lien>}</div>
          </form>
          {sauvegardes && reprise && <Reprise s={sauvegardes} />}
          <p className="border-t border-trait pt-5">{b.donnees}</p>
          <p className="text-sm">{b.limite}</p>
          <Auteur className="border-t border-trait pt-3" />
        </div>
      </div>
    </main>
  );
}
