// Données inventées et calculs communs aux deux maquettes. Montants en centimes entiers, quantités en millièmes.
const EX = {
  entreprise: { nom: 'Atelier Zetwal', metier: 'Menuiserie et agencement', adresse: ['Adresse de démonstration', 'Maurice'], brn: 'DEMO-0001', tva: 'DEMO-0001', tel: '0000 0000', compte: 'Compte de démonstration' },
  client: { nom: 'Pension Lakaz Lapli', adresse: ['Adresse de démonstration', 'Maurice'], brn: 'DEMO-0002' },
  lignes: [
    { t: 'Meuble bas de cuisine, chêne clair', d: 'Trois caissons, portes pleines', q: 3000, u: 'm', p: 845000 },
    { t: 'Plan de travail, pose comprise', d: 'Chants poncés et huilés', q: 3200, u: 'm', p: 420000 },
    { t: 'Charnières à fermeture douce', d: '', q: 12000, u: 'pièces', p: 18550 },
    { t: 'Dépose et évacuation de l’ancien meuble', d: '', q: 1000, u: 'forfait', p: 350000 },
  ],
  remisePct: 5, tvaPct: 15, acomptePct: 30,
  devis: { no: 'D-2026-018', date: '29 décembre 2026', limite: '28 janvier 2027' },
  facture: { no: 'F-2027-001', date: '4 janvier 2027', limite: '3 février 2027' },
};
const div = (n, d) => Math.floor((n * 2 + d) / (d * 2)); // arrondi au centime le plus proche
EX.lignes.forEach(l => (l.m = div(l.q * l.p, 1000)));
const C = {}; C.brut = EX.lignes.reduce((s, l) => s + l.m, 0); C.remise = div(C.brut * EX.remisePct, 100); C.net = C.brut - C.remise;
C.tva = div(C.net * EX.tvaPct, 100); C.total = C.net + C.tva; C.acompte = div(C.total * EX.acomptePct, 100); C.solde = C.total - C.acompte;
const rs = c => { const e = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+$)/g, '\u202f'); return e + '.' + String(c % 100).padStart(2, '0'); };
const qte = q => String(q / 1000);
