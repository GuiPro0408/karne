export function nomFichierPdf(numero: string, client: string): string {
  const nom = client.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-+|-+$/g, '');
  return `${[numero, nom].filter(Boolean).join('-')}.pdf`;
}
