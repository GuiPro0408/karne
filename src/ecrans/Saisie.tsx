import { useEffect, useRef, useState } from 'react';
import { formaterMontant, formaterPourcentage, formaterQuantite, lireMontant, lirePourcentage, lireQuantite, type Langue } from '../domaine/argent';
import { contientCarte, ressembleACarte, sansCarte } from '../domaine/carte';
import { calculerSiPossible, montantLigne, type Ligne, type Part } from '../domaine/calculs';
import { entrepriseDeDepart, estVide, nouveauDevis } from '../domaine/devis';
import { nouvelleFacture } from '../domaine/factures';
import type { Devis, Facture, Prestation } from '../domaine/modele';
import { ErreurDonnees } from '../donnees/depot';
import { Apercu, Feuille } from '../documents/Feuille';
import { useTextes } from '../textes';
import { FicheClient } from './Clients';
import { useAction, useKarne, useSaisie } from './contexte';
import { Alerte, Bouton, Boutons, Case, Champ, ChampJour, Choix, Dialogue, Lien, Nombre, Zone } from './elements';
import { noterArrivee, oublierArrivee } from './arrivee';
import { Emettre } from './Emettre';
import { Unites } from './Prestations';
import { aller } from './route';

const VISIBLES = 8;

/** Garde la barre du total au-dessus du clavier, y compris sur iPhone où il recouvre la page. */
function useHauteurClavier(): number {
  const [hauteur, setHauteur] = useState(0);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    // Un zoom change aussi cette mesure : il ne doit pas déplacer la barre.
    const mesurer = () => setHauteur(v.scale > 1.01 ? 0 : Math.max(0, Math.round(window.innerHeight - v.height - v.offsetTop)));
    v.addEventListener('resize', mesurer); v.addEventListener('scroll', mesurer);
    return () => { v.removeEventListener('resize', mesurer); v.removeEventListener('scroll', mesurer); };
  }, []);
  return hauteur;
}

function Partage({ nom, part, change }: { nom: string; part: Part; change: (p: Part) => void }) {
  const t = useTextes(); const d = t.devis;
  const choisir = (type: string) => change(type === 'aucune' ? { type } : { type: type as 'pourcentage' | 'montant', valeur: 0 });
  return (
    <div className="grid grid-cols-2 gap-3">
      <Choix nom={nom} value={part.type} onChange={e => choisir(e.target.value)}>{(['aucune', 'pourcentage', 'montant'] as const).map(x => <option key={x} value={x}>{d.sorte[x]}</option>)}</Choix>
      {part.type === 'pourcentage' && <Nombre key="p" nom={d.valeurPart.pourcentage} valeur={part.valeur} lire={lirePourcentage} ecrire={formaterPourcentage} change={valeur => change({ type: 'pourcentage', valeur })} />}
      {part.type === 'montant' && <Nombre key="m" nom={d.valeurPart.montant} valeur={part.valeur} lire={lireMontant} ecrire={n => formaterMontant(n, t.langue)} change={valeur => change({ type: 'montant', valeur })} />}
    </div>
  );
}

function EditionLigne({ ligne: l, change, retirer, terminer, surQuantite }: { ligne: Ligne; change: (p: Partial<Ligne>) => void; retirer: () => void; terminer: () => void; surQuantite: boolean }) {
  const t = useTextes(); const d = t.devis;
  const { depot, donnees } = useKarne();
  const { occupe, echec, faire } = useAction();
  const gardee = donnees.prestations.some(p => p.designation === l.designation.trim() && p.prixUnitaire === l.prixUnitaire && p.unite === l.unite);
  const garder = () => faire(() => depot.enregistrerPrestation({ id: crypto.randomUUID(), designation: l.designation.trim(), unite: l.unite, prixUnitaire: l.prixUnitaire, soumiseTva: l.soumiseTva }));
  return (
    <div className="space-y-3 border-l-4 border-aplat bg-white p-4">
      <Champ nom={d.designation} autoFocus={!surQuantite} autoComplete="off" value={l.designation} onChange={e => change({ designation: e.target.value })} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_1.3fr]">
        <Nombre nom={d.quantite} autoFocus={surQuantite} valeur={l.quantite} lire={x => lireQuantite(x, t.langue)} ecrire={n => formaterQuantite(n, t.langue)} change={quantite => change({ quantite })} />
        <Champ nom={d.unite} list="unites" autoComplete="off" value={l.unite} onChange={e => change({ unite: e.target.value })} />
        <Nombre className="col-span-2 sm:col-span-1" nom={d.prix} valeur={l.prixUnitaire} lire={lireMontant} ecrire={n => formaterMontant(n, t.langue)} change={prixUnitaire => change({ prixUnitaire })} />
      </div>
      {donnees.entreprise?.tva && <Case nom={d.soumise} checked={l.soumiseTva} onChange={e => change({ soumiseTva: e.target.checked })} />}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Bouton onClick={terminer}>{d.terminer}</Bouton>
        <Lien onClick={retirer}>{d.retirer}</Lien>
        {l.designation.trim() !== '' && (gardee ? <span role="status" className="text-sm">{d.gardee}</span> : <Lien disabled={occupe} onClick={garder}>{d.garder}</Lien>)}
      </div>
      {echec && <Alerte>{echec}</Alerte>}
    </div>
  );
}

function MesPrestations({ ajouter }: { ajouter: (p: Prestation) => void }) {
  const t = useTextes(); const d = t.devis;
  const { donnees } = useKarne();
  const [toutes, setToutes] = useState(false);
  const liste = [...donnees.prestations].sort((a, b) => a.designation.localeCompare(b.designation, t.langue));
  if (liste.length === 0) return null;
  const bouton = (p: Prestation) => <button key={p.id} type="button" className="min-h-11 cursor-pointer border border-encre bg-white px-3 py-2 text-left" onClick={() => { setToutes(false); ajouter(p); }}>+ {p.designation}</button>;
  return (
    <div className="mt-5">
      <p className="mb-2 text-sm">{d.mesPrestations}</p>
      <div className="flex flex-wrap gap-2">{liste.slice(0, VISIBLES).map(bouton)}{liste.length > VISIBLES && <Lien className="px-2" onClick={() => setToutes(true)}>{d.toutes}</Lien>}</div>
      {toutes && <Dialogue titre={d.toutes} fermer={() => setToutes(false)}><div className="grid gap-2">{liste.map(bouton)}</div></Dialogue>}
    </div>
  );
}

type Document = Devis | Facture;

/** Un brouillon de devis ou de facture : même geste, même écran. Seules changent la date et l'émission. */
export function Saisie({ type, id, stocke }: { type: 'devis' | 'factures'; id: string; stocke: Document | null }) {
  const t = useTextes(); const d = t.devis; const f = t.factures;
  const { depot, donnees, aujourdhui, demo } = useKarne();
  const entreprise = donnees.entreprise ?? entrepriseDeDepart('', t.langue);
  const estDevis = type === 'devis';
  const liste = estDevis ? 'quotes' : 'invoices';
  const { valeur: v, changer, enregistrer, echec } = useSaisie<Document>({
    type, id, stocke, depart: () => (estDevis ? nouveauDevis(id, entreprise, aujourdhui) : nouvelleFacture(id, entreprise, aujourdhui)),
    ecrire: x => ('etat' in x ? depot.enregistrerBrouillon('devis', x) : depot.enregistrerBrouillon('factures', x)),
    nettoyer: (x, nouveau) => { const propre = contientCarte(x) ? sansCarte(x) : x; return nouveau && estVide(propre) ? null : propre; },
  });
  const limite = 'etat' in v ? v.validite : v.echeance;
  const devisAccepte = 'etat' in v ? undefined : donnees.devis.find(x => x.id === v.devisId)?.emission;
  const origine = devisAccepte?.numero ?? null;
  const [ouverte, setOuverte] = useState<{ i: number; surQuantite: boolean } | null>(null);
  const [apercu, setApercu] = useState(false);
  const [fenetre, setFenetre] = useState<'client' | 'envoi' | 'suppression' | null>(null);
  const suppression = useAction();
  const clavier = useHauteurClavier();
  const effacee = useRef(false);

  // Supprimé dans un autre onglet : rien à faire ici, et surtout pas le recréer.
  const vu = useRef(false);
  useEffect(() => { if (stocke) vu.current = true; else if (vu.current && !effacee.current) aller(liste, { remplacer: true }); }, [stocke, liste]);

  const rs = (n: number) => formaterMontant(n, t.langue);
  const totaux = calculerSiPossible({ lignes: v.lignes, remise: v.remise, tva: entreprise.tva });
  const client = donnees.clients.find(c => c.id === v.clientId) ?? null;
  const ancien = 'etat' in v ? donnees.devis.find(x => x.id === v.remplace)?.emission : undefined;
  const ligne = (i: number, plus: Partial<Ligne>) => changer({ lignes: v.lignes.map((l, j) => (j === i ? { ...l, ...plus } : l)) });
  const ajouter = (l: Ligne, surQuantite: boolean) => { changer({ lignes: [...v.lignes, l] }); setOuverte({ i: v.lignes.length, surQuantite }); };
  const montant = (l: Ligne) => { try { return rs(montantLigne(l.prixUnitaire, l.quantite)); } catch { return '…'; } };
  // Un nombre illisible affiche la valeur précédente : le corriger avant de figer quoi que ce soit.
  const envoyer = () => { const faux = document.querySelector<HTMLElement>('main [data-nombre-faux]'); if (faux) { setApercu(false); faux.focus(); } else setFenetre('envoi'); };
  const supprimer = async () => {
    effacee.current = true;
    if (await suppression.faire(async () => { await enregistrer(); 
      // Jamais enregistré : il n'y a rien à supprimer.
      await depot.supprimerBrouillon(type, v.id).catch(e => { if (!(e instanceof ErreurDonnees && e.code === 'introuvable')) throw e; });
    })) aller(liste, { remplacer: true });
    else effacee.current = false;
  };
  const onglet = (actif: boolean) => `min-h-11 flex-1 cursor-pointer border border-encre px-4 ${actif ? 'bg-encre text-white' : 'bg-white'}`;

  return (
    <div className="lg:grid lg:h-full lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)]">
      <div className="flex flex-col bg-panneau lg:min-h-0">
        <div className="px-4 pt-4 pb-32 sm:px-8 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pb-8">
          <a href={`#/${liste}`} className="inline-flex min-h-11 items-center underline underline-offset-4">← {estDevis ? d.retour : f.retour}</a>
          <h1 className="mt-1 mb-4 text-3xl font-bold tracking-tighter">{ancien ? `${d.remplace} ${ancien.numero}` : estDevis ? d.nouveau : f.nouvelle}</h1>
          {origine && <p className="-mt-3 mb-4">{f.duDevis(origine)}</p>}
          <div className="mb-5 flex lg:hidden"><button type="button" aria-pressed={!apercu} className={onglet(!apercu)} onClick={() => setApercu(false)}>{d.saisie}</button><button type="button" aria-pressed={apercu} className={onglet(apercu)} onClick={() => setApercu(true)}>{d.apercu}</button></div>
          {echec && <div className="mb-5"><Alerte>{echec}</Alerte></div>}
          {contientCarte(v.lignes) && <div className="mb-5"><Alerte>{t.carte}</Alerte></div>}
          <div className={apercu ? 'hidden lg:block' : ''}>
            <div className="flex items-end gap-3">
              <Choix className="min-w-0 flex-1" nom={d.client} value={v.clientId ?? ''} onChange={e => changer({ clientId: e.target.value || null })}>
                <option value="">{d.choisirClient}</option>
                {donnees.clients.filter(c => !c.archive || c.id === v.clientId).sort((a, b) => a.nom.localeCompare(b.nom, t.langue)).map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </Choix>
              <Bouton onClick={() => setFenetre('client')}>{d.nouveauClient}</Bouton>
            </div>

            <h2 className="mt-7 mb-2 text-xl font-bold tracking-tight">{d.lignes}</h2>
            <Unites id="unites" />
            <ul className={v.lignes.length > 0 ? 'mb-4 border-t border-encre' : ''}>
              {v.lignes.map((l, i) => (
                <li key={i} className="border-b border-trait">
                  {ouverte?.i === i ? <EditionLigne ligne={l} surQuantite={ouverte.surQuantite} change={plus => ligne(i, plus)} terminer={() => setOuverte(null)} retirer={() => { changer({ lignes: v.lignes.filter((_, j) => j !== i) }); setOuverte(null); }} /> : (
                    <button type="button" className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 py-2.5 text-left" onClick={() => setOuverte({ i, surQuantite: false })}>
                      <span className="min-w-0"><span className="block break-words">{l.designation || d.sansNom}</span><span className="text-sm">{formaterQuantite(l.quantite, t.langue)} {l.unite} × {rs(l.prixUnitaire)}</span></span>
                      <span className="shrink-0">{montant(l)}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <Bouton onClick={() => ajouter({ designation: '', quantite: 1000, unite: d.uniteDepart, prixUnitaire: 0, soumiseTva: true }, false)}>{d.ajouter}</Bouton>
            <MesPrestations ajouter={p => ajouter({ designation: p.designation, quantite: 1000, unite: p.unite, prixUnitaire: p.prixUnitaire, soumiseTva: p.soumiseTva }, true)} />

            <h2 className="mt-8 mb-3 text-xl font-bold tracking-tight">{d.conditions}</h2>
            <div className="space-y-4">
              <Partage nom={d.remise} part={v.remise} change={remise => changer({ remise })} />
              <Partage nom={d.acompte} part={v.acompte} change={acompte => changer({ acompte })} />
              <div className="grid grid-cols-2 gap-3">
                <ChampJour nom={estDevis ? d.validite : f.echeance} valeur={limite} change={j => changer(estDevis ? { validite: j } : { echeance: j })} />
                <Choix nom={d.langue} value={v.langue} onChange={e => changer({ langue: e.target.value as Langue })}><option value="en">{d.langues.en}</option><option value="fr">{d.langues.fr}</option></Choix>
              </div>
              <Zone nom={d.note} value={v.note} onChange={e => changer({ note: e.target.value })} erreur={ressembleACarte(v.note) ? t.carte : null} />
            </div>
            {(stocke || !estVide(v)) && <Lien className="mt-6" onClick={() => setFenetre('suppression')}>{d.supprimer}</Lien>}
          </div>
          {apercu && totaux && <div className="lg:hidden"><Apercu><Feuille {...feuille()} /></Apercu></div>}
        </div>
        <div className="fixed inset-x-0 z-10 flex items-center justify-between gap-4 bg-aplat px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-white sm:px-8 lg:static" style={{ bottom: clavier }}>
          <div className="min-w-0" role="status"><span className="block text-sm">{entreprise.tva ? d.totalTva : d.total}</span>{totaux ? <b className="text-2xl leading-tight whitespace-nowrap">Rs {rs(totaux.total)}</b> : <b>{t.tropGrand}</b>}</div>
          <button type="button" className="min-h-12 shrink-0 cursor-pointer bg-white px-6 font-bold text-aplat" onClick={envoyer}>{estDevis ? d.envoyer : f.emettre}</button>
        </div>
      </div>
      <div tabIndex={0} role="region" aria-label={d.apercu} className="hidden overflow-y-auto p-8 lg:block">{totaux && <Apercu><Feuille {...feuille()} /></Apercu>}</div>

      {fenetre === 'client' && <FicheClient client={null} fermer={() => setFenetre(null)} fait={clientId => changer({ clientId })} />}
      {fenetre === 'envoi' && (
        <Emettre document={v} contenu={totaux ? feuille() : null} fermer={() => setFenetre(null)}
          {...(devisAccepte ? { avant: { total: devisAccepte.totaux.total, remarque: null } } : {})}
          emettre={async vu => {
            await enregistrer();
            // Noté avant : la facture s'affiche dès que la base répond.
            if (!estDevis) noterArrivee(v.id);
            try { await depot.emettre(type, v.id, aujourdhui, vu); } catch (e) { oublierArrivee(); throw e; }
          }}
          fait={() => { aller(`${liste}/${v.id}`, { remplacer: true }); }} />
      )}
      {fenetre === 'suppression' && (
        <Dialogue titre={d.supprimer} fermer={() => setFenetre(null)}>
          <p className="mb-5">{d.supprimerSur}</p>
          {suppression.echec && <div className="mb-5"><Alerte>{suppression.echec}</Alerte></div>}
          <Boutons><Bouton principal disabled={suppression.occupe} onClick={supprimer}>{d.supprimerOui}</Bouton><Bouton onClick={() => setFenetre(null)}>{t.annuler}</Bouton></Boutons>
        </Dialogue>
      )}
    </div>
  );

  function feuille() {
    return { type: estDevis ? 'devis' as const : 'facture' as const, langue: v.langue, numero: null, jour: aujourdhui, limite, origine, entreprise, client, lignes: sansCarte(v.lignes), remise: v.remise, acompte: v.acompte, note: sansCarte(v.note), totaux: totaux!, logo: donnees.images.find(i => i.id === entreprise.logo) ?? null, demo };
  }
}
