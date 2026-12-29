import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { formaterInstant, formaterJour } from '../domaine/dates';
import { lireNumero, type Serie } from '../domaine/numeros';
import { ErreurSauvegarde, type CodeSauvegarde, type Resume } from '../domaine/sauvegarde';
import { ErreurDonnees } from '../donnees/depot';
import type { EtatSauvegarde, Examen, FichierPret, Sauvegardes } from '../donnees/sauvegardes';
import { useTextes } from '../textes';
import type { Textes } from '../textes/en';
import { Alerte, Bouton, Champ, Tampon } from './elements';

export const useSauvegarde = (s: Sauvegardes): EtatSauvegarde => useSyncExternalStore(s.observer, s.etat);

/** Une action à la fois ; un échec s'affiche, il ne se perd pas. */
function useAction() {
  const t = useTextes();
  const [occupe, setOccupe] = useState(false);
  const [echec, setEchec] = useState<string | null>(null);
  const faire = async (agir: () => Promise<unknown>) => {
    setOccupe(true); setEchec(null);
    try { await agir(); } catch (e) { setEchec(e instanceof ErreurDonnees && e.code === 'stockage_plein' ? t.stockagePlein : t.echec); }
    setOccupe(false);
  };
  return { occupe, echec, faire };
}

function tampon(e: EtatSauvegarde, t: Textes): string {
  if (e.enCours) return t.tampon.enCours;
  if (e.erreur) return t.tampon.erreur;
  if (e.dossier === 'a_autoriser' || e.dossier === 'introuvable') return t.tampon.acces;
  if (!e.verifiee) return t.tampon.aucune;
  return e.changements === 0 && !(e.aRefaire && e.dossier === 'pret') ? t.tampon.ajour : t.tampon.attente;
}

function Partie({ titre, children }: { titre: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-4 border-t border-encre py-7 first:border-t-0 first:pt-0 last:pb-0">
      <h2 id={id} className="text-xl font-bold tracking-tight">{titre}</h2>
      {children}
    </section>
  );
}

const Boutons = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap gap-3">{children}</div>;

function Dossier({ s, e }: { s: Sauvegardes; e: EtatSauvegarde }) {
  const t = useTextes(); const d = t.dossier;
  const { occupe, echec, faire } = useAction();
  const nom = e.nomDossier ?? '';
  const oublier = <Bouton disabled={occupe} onClick={() => faire(s.oublierDossier)}>{d.oublier}</Bouton>;
  return (
    <Partie titre={d.titre}>
      {e.dossier === 'non_pris_en_charge' && <p>{d.impossible}</p>}
      {e.dossier === 'aucun' && <><p>{d.aucun}</p><Bouton principal disabled={occupe} onClick={() => faire(s.choisirDossier)}>{d.choisir}</Bouton></>}
      {e.dossier === 'pret' && <><p>{d.pret(nom)}</p><Boutons><Bouton disabled={occupe} onClick={() => faire(s.sauvegarder)}>{d.maintenant}</Bouton>{oublier}</Boutons></>}
      {e.dossier === 'a_autoriser' && <><Alerte>{d.perdu(nom)}</Alerte><Boutons><Bouton principal disabled={occupe} onClick={() => faire(s.redonnerAcces)}>{d.redonner}</Bouton>{oublier}</Boutons></>}
      {e.dossier === 'introuvable' && <><Alerte>{d.introuvable(nom)}</Alerte><Boutons><Bouton principal disabled={occupe} onClick={() => faire(s.redonnerAcces)}>{d.reessayer}</Bouton><Bouton disabled={occupe} onClick={() => faire(s.choisirDossier)}>{d.autre}</Bouton></Boutons></>}
      {e.erreur && <Alerte>{t.erreur[e.erreur]}</Alerte>}
      {echec && <Alerte>{echec}</Alerte>}
    </Partie>
  );
}

function Copie({ s, e }: { s: Sauvegardes; e: EtatSauvegarde }) {
  const t = useTextes(); const c = t.copie;
  const [pret, setPret] = useState<FichierPret | null>(null);
  const [impossible, setImpossible] = useState(false);
  const { occupe, echec, faire } = useAction();
  // Préparé d'avance : sur iPhone, le partage ne s'ouvre que juste après l'appui.
  useEffect(() => {
    let actuel = true;
    setPret(null);
    s.preparer().then(p => { if (actuel) setPret(p); }, () => { if (actuel) setPret(null); });
    return () => { actuel = false; };
  }, [s, e.signature]);
  const remettre = (moyen: 'partage' | 'telechargement') => faire(async () => { if (pret) setImpossible((await s.remettre(pret, moyen)) === 'impossible'); });
  return (
    <Partie titre={c.titre}>
      <p>{c.texte}</p>
      <Boutons>
        {pret?.partageable && <Bouton disabled={occupe} onClick={() => remettre('partage')}>{c.partager}</Bouton>}
        <Bouton disabled={occupe || !pret} onClick={() => remettre('telechargement')}>{c.telecharger}</Bouton>
      </Boutons>
      {e.preparee && <p role="status">{c.preparee(formaterInstant(e.preparee.instant, t.langue))} {c.depuis(e.changementsDepuisPreparation ?? 0)}</p>}
      {impossible && <Alerte>{c.impossible}</Alerte>}
      {echec && <Alerte>{echec}</Alerte>}
    </Partie>
  );
}

function MotDePasse({ s, e }: { s: Sauvegardes; e: EtatSauvegarde }) {
  const m = useTextes().motDePasse;
  const [ouvert, setOuvert] = useState(false);
  const [mot, setMot] = useState(''); const [encore, setEncore] = useState('');
  const [erreur, setErreur] = useState<'court' | 'different' | null>(null);
  const { occupe, echec, faire } = useAction();
  const fermer = () => { setOuvert(false); setMot(''); setEncore(''); setErreur(null); };
  const valider = (ev: FormEvent) => {
    ev.preventDefault();
    const probleme = mot.length < 8 ? 'court' : mot !== encore ? 'different' : null;
    setErreur(probleme);
    if (!probleme) void faire(async () => { await s.protegerPar(mot); fermer(); });
  };
  return (
    <Partie titre={m.titre}>
      <p>{e.protege ? m.avec : m.sans}</p>
      {ouvert ? (
        <form onSubmit={valider} className="space-y-4">
          <p className="font-bold">{m.avertissement}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Champ nom={m.champ} type="password" autoComplete="new-password" autoFocus value={mot} onChange={x => setMot(x.target.value)} erreur={erreur === 'court' ? m.court : null} />
            <Champ nom={m.encore} type="password" autoComplete="new-password" value={encore} onChange={x => setEncore(x.target.value)} erreur={erreur === 'different' ? m.different : null} />
          </div>
          <Boutons><Bouton principal type="submit" disabled={occupe}>{m.valider}</Bouton><Bouton disabled={occupe} onClick={fermer}>{m.annuler}</Bouton></Boutons>
        </form>
      ) : (
        <Boutons>
          <Bouton onClick={() => setOuvert(true)}>{e.protege ? m.changer : m.ajouter}</Bouton>
          {e.protege && <Bouton disabled={occupe} onClick={() => faire(s.retirerMotDePasse)}>{m.retirer}</Bouton>}
        </Boutons>
      )}
      {echec && <Alerte>{echec}</Alerte>}
    </Partie>
  );
}

const SERIES: Serie[] = ['F', 'D', 'A'];
const CHAMPS = ['entreprise', 'clients', 'devis', 'factures', 'avoirs', 'brouillons', 'derniereFacture', 'dernierJour'] as const;

function Confirmation({ examen, s, finir }: { examen: Examen; s: Sauvegardes; finir: (message: string | null) => void }) {
  const t = useTextes(); const r = t.restaurer;
  const titre = useRef<HTMLHeadingElement>(null);
  const [numeros, setNumeros] = useState<Record<Serie, string>>({ F: '', D: '', A: '' });
  const [essaye, setEssaye] = useState(false);
  const { occupe, echec, faire } = useAction();
  useEffect(() => titre.current?.focus(), []);
  const propre = (serie: Serie) => numeros[serie].trim().toUpperCase();
  const faux = (serie: Serie) => propre(serie) !== '' && lireNumero(propre(serie))?.serie !== serie;
  const valeur = (x: Resume, c: (typeof CHAMPS)[number]) => (c === 'dernierJour' && x.dernierJour ? formaterJour(x.dernierJour, t.langue) : (x[c] ?? r.rien));
  const annee = (examen.fichier.dernierJour ?? examen.entete.creeLe).slice(0, 4);
  const confirmer = () => {
    setEssaye(true);
    if (!SERIES.some(faux)) void faire(async () => { await s.importer(examen, SERIES.map(propre).filter(Boolean)); finir(examen.chiffre && !s.etat().protege ? `${r.reussi} ${r.sansMotDePasse}` : r.reussi); });
  };
  return (
    <div className="space-y-5 border-2 border-encre p-4 sm:p-5">
      <h3 ref={titre} tabIndex={-1} className="font-bold outline-none">{r.fait(formaterInstant(Date.parse(examen.entete.creeLe), t.langue))}</h3>
      <table className="w-full border-collapse text-left">
        <thead><tr className="border-b border-encre text-sm"><td /><th scope="col" className="py-2 pr-3">{r.maintenant}</th><th scope="col" className="py-2">{r.fichier}</th></tr></thead>
        <tbody>{CHAMPS.map(c => <tr key={c} className="border-b border-trait align-top"><th scope="row" className="py-2 pr-3 font-normal">{r.lignes[c]}</th><td className="py-2 pr-3">{valeur(examen.actuel, c)}</td><td className="py-2">{valeur(examen.fichier, c)}</td></tr>)}</tbody>
      </table>
      <p>{r.apres}</p>
      <div className="grid gap-4 sm:grid-cols-3">
        {SERIES.map(x => <Champ key={x} nom={r.numeros[x]} placeholder={`${x}-${annee}-012`} autoCapitalize="characters" autoComplete="off" value={numeros[x]} onChange={ev => setNumeros({ ...numeros, [x]: ev.target.value })} erreur={essaye && faux(x) ? r.numeroInvalide(`${x}-${annee}-012`) : null} />)}
      </div>
      <p className="font-bold">{r.remplace}</p>
      <Boutons>
        <Bouton disabled={occupe} onClick={() => faire(async () => s.remettre(await s.preparer(), 'telechargement'))}>{r.dabord}</Bouton>
        <Bouton disabled={occupe} onClick={() => finir(null)}>{r.annuler}</Bouton>
        <Bouton principal disabled={occupe} onClick={confirmer}>{r.confirmer}</Bouton>
      </Boutons>
      {echec && <Alerte>{echec}</Alerte>}
    </div>
  );
}

function Restaurer({ s, e }: { s: Sauvegardes; e: EtatSauvegarde }) {
  const t = useTextes(); const r = t.restaurer;
  const champ = useRef<HTMLInputElement>(null);
  const [texte, setTexte] = useState('');
  const [mot, setMot] = useState('');
  const [refus, setRefus] = useState<CodeSauvegarde | null>(null);
  const [examen, setExamen] = useState<Examen | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const { occupe, echec, faire } = useAction();
  const examiner = (contenu: string, motDePasse: string) => faire(async () => {
    setExamen(null); setRefus(null); setMessage(null);
    try { setExamen(await s.examiner(contenu, motDePasse)); setMot(''); } catch (x) { if (!(x instanceof ErreurSauvegarde)) throw x; setRefus(x.code); }
  });
  const choisir = async (fichier: File | undefined) => { if (!fichier) return; const contenu = await fichier.text().catch(() => ''); setTexte(contenu); setMot(''); await examiner(contenu, ''); };
  const verrouille = refus === 'mot_de_passe_requis' || refus === 'mot_de_passe_faux';
  return (
    <Partie titre={r.titre}>
      <p>{r.texte}</p>
      <input ref={champ} type="file" accept=".txt,text/plain" className="hidden" aria-label={r.choisir} onChange={ev => { void choisir(ev.target.files?.[0]); ev.target.value = ''; }} />
      {!examen && <Boutons>
        <Bouton disabled={occupe} onClick={() => champ.current?.click()}>{r.choisir}</Bouton>
        {e.importAnnulable && <Bouton disabled={occupe} onClick={() => faire(async () => { await s.annulerImport(); setMessage(r.defait); })}>{r.defaire}</Bouton>}
      </Boutons>}
      {verrouille && (
        <form className="space-y-3" onSubmit={ev => { ev.preventDefault(); void examiner(texte, mot); }}>
          <Champ nom={r.motDePasse} type="password" autoComplete="off" autoFocus value={mot} onChange={x => setMot(x.target.value)} erreur={t.refus[refus]} />
          <Bouton principal type="submit" disabled={occupe}>{r.ouvrir}</Bouton>
        </form>
      )}
      {refus && !verrouille && <Alerte>{t.refus[refus]}</Alerte>}
      {examen && <Confirmation examen={examen} s={s} finir={m => { setExamen(null); setTexte(''); setMessage(m); }} />}
      {message && <p role="status" className="font-bold">{message}</p>}
      {echec && <Alerte>{echec}</Alerte>}
    </Partie>
  );
}

export function Sauvegarde({ s }: { s: Sauvegardes }) {
  const t = useTextes();
  const e = useSauvegarde(s);
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-3xl font-bold tracking-tighter sm:text-4xl">{t.titre}</h1>
      <p className="mt-1 mb-6 max-w-prose">{t.intro}</p>
      <div className="grid bg-white sm:grid-cols-[190px_minmax(0,1fr)]">
        <div className="flex flex-wrap items-end gap-x-8 gap-y-5 border-b-2 border-dotted border-encre p-5 sm:flex-col sm:items-start sm:border-r-2 sm:border-b-0 sm:py-8">
          <div className="text-sm">{t.derniere}<b className="block text-base leading-snug">{e.verifiee ? formaterInstant(e.verifiee.instant, t.langue) : t.aucune}</b></div>
          {e.verifiee && <div className="text-sm">{t.depuis}<b className="block text-4xl leading-tight text-numero">{e.changements}</b></div>}
          <Tampon>{tampon(e, t)}</Tampon>
        </div>
        <div className="min-w-0 p-5 sm:p-8">
          <Dossier s={s} e={e} />
          <Copie s={s} e={e} />
          <MotDePasse s={s} e={e} />
          <Restaurer s={s} e={e} />
          <Partie titre={t.savoir.titre}>
            <ul className="list-disc space-y-2 pl-5">
              {!e.durable && <li className="font-bold">{t.savoir.durableNon}</li>}
              {t.savoir.points.map(p => <li key={p}>{p}</li>)}
            </ul>
          </Partie>
        </div>
      </div>
    </div>
  );
}
