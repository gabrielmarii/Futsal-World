import { FIRST, LAST, NICK } from '../data/names';
import type { Club } from '../data/clubs';
import { SQUADS } from '../data/squads';
import { Rng, clamp } from './rng';
import type { Attrs, Look, Player, Pos, Squad, Tactic } from './types';

const W: Record<Pos, Partial<Attrs>> = {
  GOL: { gol: 0.8, pas: 0.12, fis: 0.08 },
  FIX: { mar: 0.42, pas: 0.24, fis: 0.16, vel: 0.1, dri: 0.04, fin: 0.04 },
  ALA: { dri: 0.27, vel: 0.23, pas: 0.2, fin: 0.17, mar: 0.13 },
  PIV: { fin: 0.42, dri: 0.18, fis: 0.18, pas: 0.14, vel: 0.08 },
};
export const POS_NAME: Record<Pos, string> = { GOL: 'Goleiro', FIX: 'Fixo', ALA: 'Ala', PIV: 'Pivô' };
export const ATTR_NAME: Record<keyof Attrs, string> = { fin: 'Finalização', pas: 'Passe', dri: 'Drible', mar: 'Marcação', vel: 'Velocidade', fis: 'Físico', gol: 'Goleiro' };

export function ovr(p: Pick<Player, 'a' | 'pos'>, as: Pos = p.pos): number {
  let s = 0;
  for (const [k, w] of Object.entries(W[as])) s += p.a[k as keyof Attrs] * (w as number);
  return Math.round(s);
}

/** Quanto o jogador rende de verdade hoje: energia, moral e fase pesam. */
export function condition(p: Player): number {
  return 0.86 + 0.09 * (p.energy / 100) + 0.03 * (p.morale / 100) + 0.02 * clamp((p.form - 5) / 4, 0, 1);
}

export function value(p: Player): number {
  const o = ovr(p);
  const base = Math.pow(1.17, o - 60) * 45_000;
  const age = p.age <= 21 ? 1.35 : p.age <= 26 ? 1.2 : p.age <= 30 ? 1 : p.age <= 33 ? 0.6 : 0.3;
  return Math.round((base * age * (1 + Math.max(0, p.pot - o) * 0.03)) / 1000) * 1000;
}
export const wageFor = (o: number) => Math.round((1500 * Math.pow(1.105, o - 60)) / 100) * 100;

function look(r: Rng): Look {
  return { skin: r.int(0, 5), hair: r.int(0, 7), hairColor: r.weighted([0, 1, 2, 3, 4], (i) => [6, 5, 2, 1, 0.7][i]), beard: r.weighted([0, 1, 2, 3], (i) => [4, 3, 2, 2][i]), brow: r.int(0, 2), jaw: r.int(0, 2) };
}

export function makePlayer(r: Rng, id: number, pos: Pos, target: number, age = Math.round(clamp(26 + r.gauss() * 4.6, 17, 38))): Player {
  const a: Attrs = { fin: 0, pas: 0, dri: 0, mar: 0, vel: 0, fis: 0, gol: 0 };
  for (const k of Object.keys(a) as (keyof Attrs)[]) {
    const w = W[pos][k] ?? 0;
    // atributos importantes para a posição ficam perto do nível; os outros caem
    a[k] = Math.round(clamp(target - (w > 0.1 ? 0 : 9) + r.gauss() * 4, 25, 97));
  }
  if (pos === 'GOL') { a.fin = r.int(25, 48); a.dri = r.int(28, 50); a.mar = r.int(30, 50); } else a.gol = r.int(12, 28);
  const p: Player = {
    id, pos, age, a, num: 0,
    name: r.chance(0.3) ? r.pick(NICK) : r.chance(0.5) ? `${r.pick(FIRST)} ${r.pick(LAST)}` : r.pick(LAST),
    foot: r.chance(0.3) ? 'E' : 'D',
    height: Math.round((pos === 'GOL' ? 186 : pos === 'FIX' ? 179 : pos === 'PIV' ? 180 : 174) + r.gauss() * 5),
    look: look(r), pot: 0, energy: 100, morale: 68 + r.int(0, 14), form: 6.5,
    apps: 0, goals: 0, assists: 0, ratingSum: 0, yellows: 0, reds: 0, injured: 0, suspended: 0,
    wage: 0, contract: r.int(1, 3),
  };
  // puxa os atributos para o nível alvo
  const d = target - ovr(p);
  for (const k of Object.keys(W[pos]) as (keyof Attrs)[]) a[k] = Math.round(clamp(a[k] + d, 25, 97));
  const o = ovr(p);
  p.pot = Math.round(clamp(o + Math.max(0, (27 - age) * r.range(0.4, 1.6)), o, 96));
  p.wage = wageFor(o);
  return p;
}

const SHAPE: Pos[] = ['GOL', 'GOL', 'FIX', 'FIX', 'FIX', 'ALA', 'ALA', 'ALA', 'ALA', 'ALA', 'PIV', 'PIV', 'PIV', 'ALA'];
const NUMS: Record<Pos, number[]> = { GOL: [1, 12, 22, 30], FIX: [3, 4, 5, 14, 15, 25], ALA: [6, 7, 8, 10, 11, 17, 18, 20, 21, 77], PIV: [9, 19, 23, 29, 99] };

export function freeNum(squad: Player[], pos: Pos): number {
  const used = new Set(squad.map((p) => p.num));
  for (const n of NUMS[pos]) if (!used.has(n)) return n;
  for (let n = 2; n < 100; n++) if (!used.has(n)) return n;
  return 0;
}

export const DEFAULT_TACTIC: Tactic = { formation: '3-1', press: 'meia', mentality: 'equilibrada', flyGk: false, autoSub: true };

export function makeSquad(r: Rng, club: Club, id: () => number, str = club.str): Squad {
  const players: Player[] = [];
  const seen: Record<string, number> = {}, names = new Set<string>();
  const roster = SQUADS[club.id];
  for (const x of roster ?? SHAPE.map((pos) => ({ pos, name: '', num: 0 }))) {
    const { pos } = x, depth = seen[pos] = (seen[pos] ?? 0) + 1;
    // a LNF não publica notas: a força vem do clube, com variação sorteada, e cai para os últimos da posição
    const drop = pos === 'ALA' ? (depth <= 2 ? 0 : depth <= 4 ? 3 : 7) : (depth - 1) * 3.5;
    const p = makePlayer(r, id(), pos, str + 1.5 - drop + r.gauss() * 1.6);
    if (roster) { p.name = x.name; p.real = true; } else while (names.has(p.name)) p.name = `${r.pick(FIRST)} ${r.pick(LAST)}`;
    names.add(p.name);
    p.num = x.num && !players.some((q) => q.num === x.num) ? x.num : freeNum(players, pos);
    players.push(p);
  }
  const tactic: Tactic = { ...DEFAULT_TACTIC, formation: r.pick(['3-1', '3-1', '2-2', '4-0'] as const), press: r.pick(['alta', 'meia', 'meia', 'baixa'] as const) };
  const s: Squad = { clubId: club.id, players, five: [], tactic };
  s.five = bestFive(s);
  return s;
}

/** Posições da formação, na ordem dos lugares em quadra (goleiro primeiro). */
export const SLOTS: Record<Tactic['formation'], Pos[]> = {
  '3-1': ['GOL', 'FIX', 'ALA', 'ALA', 'PIV'],
  '2-2': ['GOL', 'FIX', 'ALA', 'ALA', 'PIV'],
  '4-0': ['GOL', 'ALA', 'FIX', 'ALA', 'ALA'],
};
/** Fora de posição rende menos. */
export function fit(p: Player, slot: Pos): number {
  if (p.pos === slot) return 1;
  if (p.pos === 'GOL' || slot === 'GOL') return 0.35;
  return p.pos === 'ALA' || slot === 'ALA' ? 0.95 : 0.9;
}
export const available = (p: Player) => p.injured <= 0 && p.suspended <= 0;

export function bestFive(s: Pick<Squad, 'players' | 'tactic'>): number[] {
  const used = new Set<number>();
  return SLOTS[s.tactic.formation].map((slot) => {
    const c = s.players.filter((p) => !used.has(p.id));
    const pool = c.filter(available).length ? c.filter(available) : c;
    const best = pool.reduce((b, p) => (score(p, slot) > score(b, slot) ? p : b));
    used.add(best.id);
    return best.id;
  });
}
const score = (p: Player, slot: Pos) => ovr(p, slot) * fit(p, slot) * condition(p) * (p.energy < 55 ? 0.9 : 1);

/** Troca quem não pode jogar por quem pode, sem mexer no resto do quinteto. */
export function fixFive(s: Squad): number[] {
  const by = new Map(s.players.map((p) => [p.id, p]));
  const five = s.five.length === 5 ? [...s.five] : bestFive(s);
  const slots = SLOTS[s.tactic.formation];
  five.forEach((id, i) => {
    const p = by.get(id);
    if (p && available(p)) return;
    const pool = s.players.filter((q) => available(q) && !five.includes(q.id));
    if (pool.length) five[i] = pool.reduce((b, q) => (score(q, slots[i]) > score(b, slots[i]) ? q : b)).id;
  });
  return five;
}

/** Força do time no dia: quinteto pesa mais que o banco. */
export function strength(s: Squad): number {
  const by = new Map(s.players.map((p) => [p.id, p]));
  const slots = SLOTS[s.tactic.formation];
  const st = fixFive(s).map((id, i) => { const p = by.get(id)!; return ovr(p, slots[i]) * fit(p, slots[i]) * condition(p); });
  const bench = s.players.filter((p) => !s.five.includes(p.id) && p.pos !== 'GOL' && available(p)).map((p) => ovr(p) * condition(p)).sort((a, b) => b - a).slice(0, 4);
  const avg = (x: number[]) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);
  return avg(st) * 0.72 + avg(bench.length ? bench : st) * 0.28;
}
