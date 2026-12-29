const n = (nombre: number, un: string) => `${nombre} ${un}${nombre === 1 ? '' : 's'}`;

/** Les mots du banc d'essai, qui n'est pas publié. */
export const essai = {
  titre: 'Step 2: data and backup',
  intro: 'Trial page with made-up data, kept apart from any real data. Issue invoices, back up, then restore.',
  facture: 'Issue an invoice',
  dix: 'Issue 10 at once',
  onglet: 'Open a second tab',
  modifier: 'Try to change an issued invoice',
  refuse: 'Refused: an issued invoice cannot be changed.',
  abimer: 'Download a damaged backup',
  effacer: 'Erase the trial data',
  emises: (nombre: number) => `${n(nombre, 'invoice')} issued`,
  aucune: 'No invoice yet.',
};
