import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { creerSaisie } from './saisie';

interface V { a: string; b: string }
const V0: V = { a: '', b: '' };
let ecrits: V[]; let notes: [V, string | null][]; let oublis: number; let panne: boolean; let avantFin: () => Promise<void>;
const creer = (stocke: V | null = V0) => creerSaisie<V>({ stocke, depart: () => V0, delai: 500, ecrire: async v => { await avantFin(); if (panne) throw new Error('panne'); ecrits.push(v); }, nettoyer: v => (v.a === 'vide' ? null : v), noter: (v, avant) => notes.push([v, avant]), oublier: () => { oublis++; } });
beforeEach(() => { vi.useFakeTimers(); ecrits = []; notes = []; oublis = 0; panne = false; avantFin = async () => undefined; });
afterEach(() => { vi.useRealTimers(); });
const passer = () => vi.advanceTimersByTimeAsync(500);

test('enregistre une seule fois, après une pause', async () => { const s = creer(); s.changer({ a: '1' }); s.changer({ a: '12' }); await passer(); expect(ecrits).toEqual([{ a: '12', b: '' }]); await s.enregistrer(); expect(ecrits).toHaveLength(1); });

describe('version venue de la base', () => {
  test('un autre onglet l’emporte quand on ne tape pas', () => { const s = creer(); s.recevoir({ a: 'autre', b: '' }); expect(s.lire().valeur.a).toBe('autre'); });
  test('jamais pendant qu’on tape', () => { const s = creer(); s.changer({ a: 'moi' }); s.recevoir({ a: 'autre', b: '' }); expect(s.lire().valeur.a).toBe('moi'); });
  test('l’écho tardif d’une écriture précédente ne ramène pas en arrière', async () => {
    const s = creer(); s.changer({ a: '1' }); await passer(); s.changer({ b: '2' }); await s.enregistrer();
    s.recevoir({ a: '1', b: '' }); expect(s.lire().valeur).toEqual({ a: '1', b: '2' });
    s.changer({ a: '1x' }); await passer(); expect(ecrits.at(-1)).toEqual({ a: '1x', b: '2' });
  });
  test('après l’écho de la dernière écriture, un autre onglet peut revenir à une ancienne valeur', async () => {
    const s = creer(); s.changer({ a: '1' }); await passer(); s.changer({ a: '2' }); await passer(); s.recevoir({ a: '2', b: '' }); s.recevoir({ a: '1', b: '' }); expect(s.lire().valeur.a).toBe('1');
  });
});

test('un échec s’affiche, garde la saisie, et le prochain essai réussit', async () => {
  const s = creer(); panne = true; s.changer({ a: '1' }); await passer(); expect(s.lire()).toMatchObject({ valeur: { a: '1' }, erreur: new Error('panne') });
  panne = false; await s.enregistrer(); expect(ecrits).toEqual([{ a: '1', b: '' }]); expect(s.lire().erreur).toBeNull();
});
test('partir note ce qui n’est pas encore écrit, même pendant une écriture', async () => {
  let finir = () => {}; avantFin = () => new Promise(ok => { finir = ok; }); const s = creer(); s.changer({ a: '1' }); const e = s.enregistrer(); await vi.advanceTimersByTimeAsync(0);
  s.partir(); expect(notes).toEqual([[{ a: '1', b: '' }, JSON.stringify(V0)]]); finir(); await e; expect(oublis).toBe(1); s.partir(); expect(notes).toHaveLength(1);
});
test('rien à garder : rien d’écrit ni de noté', async () => { const s = creer(null); s.changer({ a: 'vide' }); await passer(); s.partir(); expect([ecrits, notes]).toEqual([[], []]); });
