import type { Centiemes } from './argent';
import type { Ligne } from './calculs';

export interface AControler {
  entreprise: { nom: string; adresse: string; brn: string; tva: { taux: Centiemes; numero: string } | null };
  client: { nom: string; type: 'entreprise' | 'particulier'; brn: string } | null;
  lignes: readonly Ligne[];
}

export type Manque = 'nom' | 'client' | 'lignes' | 'ligne_incomplete' | 'adresse' | 'brn' | 'numero_tva' | 'brn_client' | 'validite' | 'echeance';

const vide = (texte: string) => texte.trim() === '';

/** Ce qui manque avant d'émettre. Aide à ne rien oublier ; ne garantit pas la conformité du document. */
export function controlerEmission(type: 'devis' | 'facture' | 'avoir', { entreprise, client, lignes }: AControler): { bloquants: Manque[]; avertissements: Manque[] } {
  const bloquants: Manque[] = [];
  const avertissements: Manque[] = [];
  if (vide(entreprise.nom)) bloquants.push('nom');
  if (!client || vide(client.nom)) bloquants.push('client');
  if (lignes.length === 0) bloquants.push('lignes');
  if (lignes.some(l => vide(l.designation) || l.quantite <= 0)) bloquants.push('ligne_incomplete');
  if (type === 'devis') return { bloquants, avertissements };

  const identite = entreprise.tva ? bloquants : avertissements;
  if (vide(entreprise.adresse)) identite.push('adresse');
  if (vide(entreprise.brn)) identite.push('brn');
  if (entreprise.tva && vide(entreprise.tva.numero)) bloquants.push('numero_tva');
  if (client?.type === 'entreprise' && vide(client.brn)) avertissements.push('brn_client');
  return { bloquants, avertissements };
}
