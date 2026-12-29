import { useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { useTextes } from '../textes';

const BOITE = 'w-full border border-encre bg-white px-3 aria-invalid:border-2 aria-invalid:border-numero';
type Aide = { nom: string; aide?: ReactNode; erreur?: string | null | undefined };

export function Bouton({ principal, className = '', ...reste }: ButtonHTMLAttributes<HTMLButtonElement> & { principal?: boolean }) {
  const style = principal ? 'bg-aplat text-white font-bold border-aplat' : 'bg-white border-encre';
  return <button type="button" className={`min-h-12 cursor-pointer border px-5 py-2 text-left disabled:cursor-default disabled:opacity-60 ${style} ${className}`} {...reste} />;
}
export const Lien = ({ className = '', ...reste }: ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" className={`min-h-11 cursor-pointer text-left underline underline-offset-4 disabled:opacity-60 ${className}`} {...reste} />;
export const Boutons = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap gap-3">{children}</div>;

function Entourage({ id, nom, aide, erreur, className = '', children }: Aide & { id: string; className?: string | undefined; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm">{nom}</label>
      {children}
      {aide && <p id={`${id}-a`} className="mt-1 text-sm">{aide}</p>}
      {erreur && <p id={`${id}-e`} role="alert" className="mt-1 text-sm text-numero">{erreur}</p>}
    </div>
  );
}
const lien = (id: string, { aide, erreur }: Aide) => ({ id, 'aria-invalid': !!erreur, 'aria-describedby': [aide && `${id}-a`, erreur && `${id}-e`].filter(Boolean).join(' ') || undefined });

export function Champ({ nom, aide, erreur, className, ...reste }: InputHTMLAttributes<HTMLInputElement> & Aide) {
  const id = useId(); const a = { nom, aide, erreur };
  return <Entourage id={id} className={className} {...a}><input className={`h-12 ${BOITE}`} {...lien(id, a)} {...reste} /></Entourage>;
}
export function Zone({ nom, aide, erreur, className, ...reste }: TextareaHTMLAttributes<HTMLTextAreaElement> & Aide) {
  const id = useId(); const a = { nom, aide, erreur };
  return <Entourage id={id} className={className} {...a}><textarea rows={3} className={`block py-2.5 ${BOITE}`} {...lien(id, a)} {...reste} /></Entourage>;
}
export function Choix({ nom, aide, erreur, className, ...reste }: SelectHTMLAttributes<HTMLSelectElement> & Aide) {
  const id = useId(); const a = { nom, aide, erreur };
  return <Entourage id={id} className={className} {...a}><select className={`h-12 ${BOITE}`} {...lien(id, a)} {...reste} /></Entourage>;
}
export const Case = ({ nom, ...reste }: InputHTMLAttributes<HTMLInputElement> & { nom: string }) => (
  <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" className="size-5 shrink-0 accent-aplat" {...reste} />{nom}</label>
);

/** Clavier numérique ; garde le texte tapé tel quel et ne transmet que les valeurs comprises. */
export function Nombre({ nom, valeur, lire, ecrire, change, className, ...reste }: { nom: string; valeur: number; lire: (t: string) => number | null; ecrire: (n: number) => string; change: (n: number) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  const t = useTextes();
  const [texte, setTexte] = useState<string | null>(null);
  const invalide = texte !== null && lire(texte) === null;
  return (
    <Champ nom={nom} className={className} inputMode="decimal" autoComplete="off" enterKeyHint="done" value={texte ?? ecrire(valeur)} erreur={invalide ? t.nombre : null} style={{ textAlign: 'right' }}
      onFocus={e => { if (texte === null) setTexte(ecrire(valeur).replace(/[,\u202f]/g, '')); const champ = e.target; requestAnimationFrame(() => champ.select()); }}
      onChange={e => { setTexte(e.target.value); const n = lire(e.target.value); if (n !== null) change(n); }}
      onBlur={() => { if (!invalide) setTexte(null); }} {...reste} />
  );
}

export const Alerte = ({ children }: { children: ReactNode }) => <div role="alert" className="border-2 border-numero bg-white px-4 py-3 text-numero">{children}</div>;
export const Tampon = ({ children }: { children: ReactNode }) => <b role="status" className="block w-max max-w-full -rotate-6 border-[3px] border-numero px-2 py-1 text-base leading-tight text-numero">{children}</b>;
export const Titre = ({ children }: { children: ReactNode }) => <h1 className="text-3xl font-bold tracking-tighter sm:text-4xl">{children}</h1>;

/** Fenêtre modale du navigateur : piège le clavier, se ferme avec Échap, rend le focus. En bas de l'écran sur téléphone. */
export function Dialogue({ titre, fermer, children }: { titre: string; fermer: () => void; children: ReactNode }) {
  const t = useTextes();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    // Un formulaire commence à son premier champ ; une confirmation, jamais sur le bouton qui l'accepte.
    (d?.querySelector<HTMLElement>('input:not([type=checkbox]), select, textarea') ?? d?.querySelector('h2'))?.focus();
    return () => d?.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={e => { e.preventDefault(); fermer(); }} className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto bg-panneau p-5 text-encre backdrop:bg-encre/60 sm:m-auto sm:max-w-xl sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-4">
        <h2 id={id} tabIndex={-1} className="outline-none text-2xl font-bold tracking-tight">{titre}</h2>
        <Lien onClick={fermer} className="-my-2">{t.fermer}</Lien>
      </div>
      {children}
    </dialog>
  );
}
