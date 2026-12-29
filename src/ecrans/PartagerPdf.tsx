import { useEffect, useState } from 'react';
import type { ContenuFeuille } from '../documents/modele';
import { telecharger } from '../donnees/destinations';
import { useTextes } from '../textes';
import { Alerte, Bouton } from './elements';

type Pret = { fichier: File; absents: string[] };
type Suite = 'remis' | 'annule' | 'impossible' | 'telecharge';

/** Préparé dès l'ouverture : le navigateur n'ouvre le menu de partage que juste après un appui. */
export function PartagerPdf({ contenu, secondaire = false }: { contenu: ContenuFeuille; secondaire?: boolean }) {
  const p = useTextes().pdf;
  const [pret, setPret] = useState<Pret | 'echec' | null>(null);
  const [suite, setSuite] = useState<Suite | null>(null);
  const [occupe, setOccupe] = useState(false);
  useEffect(() => {
    let actuel = true;
    setPret(null); setSuite(null);
    import('../pdf').then(m => m.fabriquerPdf(contenu)).then(x => { if (actuel) setPret(x); }, () => { if (actuel) setPret('echec'); });
    return () => { actuel = false; };
  }, [contenu]);

  if (pret === 'echec') return <div className="space-y-3"><Alerte>{p.echec}</Alerte>{/* Un navigateur peut retenir l'échec d'un module : recharger est le seul nouvel essai sûr. */}<Bouton onClick={() => location.reload()}>{p.reessayer}</Bouton></div>;
  const fichier = pret?.fichier;
  const partageable = !!fichier && !!navigator.canShare?.({ files: [fichier] });
  const partager = async () => {
    if (!fichier) return;
    setOccupe(true); setSuite(null);
    try { await navigator.share({ files: [fichier] }); setSuite('remis'); } catch (e) { setSuite(e instanceof DOMException && e.name === 'AbortError' ? 'annule' : 'impossible'); }
    setOccupe(false);
  };
  return (
    <div className="grid gap-3">
      {!pret && <p role="status">{p.prepare}</p>}
      {partageable && <Bouton principal={!secondaire} disabled={occupe} onClick={partager}>{p.partager}</Bouton>}
      {fichier && <Bouton principal={!partageable && !secondaire} onClick={() => { telecharger(fichier); setSuite('telecharge'); }}>{p.telecharger}</Bouton>}
      {pret && pret.absents.length > 0 && <p className="text-sm">{p.absents(pret.absents.join(' '))}</p>}
      {suite && (suite === 'impossible' ? <Alerte>{p.impossible}</Alerte> : <p role="status" className="text-sm">{p[suite]}</p>)}
    </div>
  );
}
