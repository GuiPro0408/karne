import { installer, useInstallation } from '../hors-ligne/installation';
import { useTextes } from '../textes';
import { Bouton } from './elements';

/** Rien si l'application est déjà installée ou si le navigateur ne le propose pas. */
export function Installer({ premiereFois = false }: { premiereFois?: boolean }) {
  const i = useTextes().installer;
  const etat = useInstallation();
  if (etat === 'rien') return null;
  return (
    <section aria-label={i.titre} className="space-y-3 border-2 border-encre bg-white p-5">
      <h2 className="text-lg font-bold">{etat === 'iphone' ? i.iphoneTitre : i.titre}</h2>
      {etat === 'iphone' ? <><p>{i.iphonePourquoi}</p><ol className="list-decimal space-y-1 pl-6">{i.iphoneGestes.map(g => <li key={g}>{g}</li>)}</ol>{!premiereFois && <p className="text-sm">{i.iphoneDonnees}</p>}</>
        : <><p>{i.pourquoi}</p><Bouton onClick={() => void installer()}>{i.bouton}</Bouton></>}
    </section>
  );
}
