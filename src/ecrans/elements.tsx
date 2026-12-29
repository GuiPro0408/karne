import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';

export function Bouton({ principal, className = '', ...reste }: ButtonHTMLAttributes<HTMLButtonElement> & { principal?: boolean }) {
  const style = principal ? 'bg-aplat text-white font-bold border-aplat' : 'bg-white border-encre';
  return <button type="button" className={`min-h-12 cursor-pointer border px-5 py-2 text-left disabled:cursor-default disabled:opacity-60 ${style} ${className}`} {...reste} />;
}

export function Champ({ nom, erreur, className = '', ...reste }: InputHTMLAttributes<HTMLInputElement> & { nom: string; erreur?: string | null | undefined }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm">{nom}</label>
      <input id={id} className="h-12 w-full border border-encre bg-white px-3 aria-invalid:border-2 aria-invalid:border-numero" aria-invalid={!!erreur} aria-describedby={erreur ? `${id}-e` : undefined} {...reste} />
      {erreur && <p id={`${id}-e`} role="alert" className="mt-1 text-sm text-numero">{erreur}</p>}
    </div>
  );
}

export const Alerte = ({ children }: { children: ReactNode }) => <p role="alert" className="border-2 border-numero px-4 py-3 text-numero">{children}</p>;
export const Tampon = ({ children }: { children: ReactNode }) => <b role="status" className="block w-max max-w-full -rotate-6 border-[3px] border-numero px-2 py-1 text-base leading-tight text-numero">{children}</b>;
