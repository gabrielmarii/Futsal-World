import type { Career, Comp, Div, Fixture, Slot, Squad, Stage } from './types';
import { Rng } from './rng';
import { ovr, strength } from './players';

export const STAGE_NAME: Record<Stage, string> = { fase: 'Primeira fase', '32avos': '1ª fase', oitavas: 'Oitavas', quartas: 'Quartas', semi: 'Semifinal', final: 'Final' };
export const DIV_NAME: Record<Div, string> = { ouro: 'Liga Nacional', prata: 'Liga Silver' };
export const compName = (f: { comp: Comp; div?: Div }) => (f.comp === 'copa' ? 'Copa LNF' : DIV_NAME[f.div ?? 'ouro']);

const iso = (d: Date) => d.toISOString().slice(0, 10);
/** 15 rodadas aos sábados, cinco datas de copa às quartas-feiras e mata-mata de ida e volta. */
export function buildSlots(season: number): Slot[] {
  const d = new Date(Date.UTC(season, 2, 28));
  while (d.getUTCDay() !== 6) d.setUTCDate(d.getUTCDate() + 1);
  const at = (days: number) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + days); return iso(x); };
  const out: Slot[] = [];
  const cup: Record<number, Stage> = { 2: '32avos', 5: 'oitavas', 8: 'quartas', 11: 'semi', 14: 'final' };
  for (let r = 1; r <= 15; r++) {
    out.push({ date: at((r - 1) * 7), comp: 'liga', stage: 'fase', round: r });
    if (cup[r]) out.push({ date: at((r - 1) * 7 + 4), comp: 'copa', stage: cup[r], round: r });
  }
  (['oitavas', 'quartas', 'semi', 'final'] as Stage[]).forEach((stage, i) => {
    for (const leg of [1, 2] as const) out.push({ date: at((15 + i * 2 + leg - 1) * 7), comp: 'liga', stage, leg, round: 16 + i * 2 + leg - 1 });
  });
  return out;
}

/** Turno único pelo método do círculo, com mandos equilibrados. */
export function roundRobin(ids: string[], r: Rng): [string, string][][] {
  const t = r.shuffle(ids), n = t.length, rounds: [string, string][][] = [];
  for (let k = 0; k < n - 1; k++) {
    const g: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) { const a = t[i], b = t[n - 1 - i]; g.push((i === 0 ? k % 2 === 0 : i % 2 === 0) ? [a, b] : [b, a]); }
    rounds.push(g);
    t.splice(1, 0, t.pop()!);
  }
  return rounds;
}

export interface Row { id: string; j: number; v: number; e: number; d: number; gp: number; gc: number; pts: number; last: ('v' | 'e' | 'd')[] }
export function table(c: Pick<Career, 'divs' | 'fixtures'>, div: Div): Row[] {
  const m = new Map<string, Row>(c.divs[div].map((id) => [id, { id, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, pts: 0, last: [] }]));
  for (const f of c.fixtures) {
    if (f.comp !== 'liga' || f.stage !== 'fase' || f.div !== div || !f.score) continue;
    const add = (id: string, a: number, b: number) => {
      const r = m.get(id)!; r.j++; r.gp += a; r.gc += b;
      if (a > b) { r.v++; r.pts += 3; r.last.push('v'); } else if (a === b) { r.e++; r.pts++; r.last.push('e'); } else { r.d++; r.last.push('d'); }
    };
    add(f.home, f.score[0], f.score[1]); add(f.away, f.score[1], f.score[0]);
  }
  return [...m.values()].sort((a, b) => b.pts - a.pts || b.v - a.v || (b.gp - b.gc) - (a.gp - a.gc) || b.gp - a.gp || (a.id < b.id ? -1 : 1));
}

export const winnerOf = (f: Fixture): string | undefined => {
  if (!f.score) return undefined;
  const s = f.pens ?? f.score;
  return s[0] === s[1] ? undefined : s[0] > s[1] ? f.home : f.away;
};
/** O jogo precisa de prorrogação com este placar? Copa: empate. Volta do mata-mata: pontos iguais nos dois jogos (saldo não conta). */
export function tiedAt(c: Pick<Career, 'fixtures'>, f: Fixture): ((h: number, a: number) => boolean) | undefined {
  if (f.comp === 'copa') return (h, a) => h === a;
  if (f.leg !== 2) return undefined;
  const one = firstLeg(c, f);
  if (!one?.score) return (h, a) => h === a;
  const [x, y] = one.score; // o visitante de hoje jogou a ida em casa
  const diff = Math.sign(y - x);
  return (h, a) => Math.sign(h - a) + diff === 0;
}
export const firstLeg = (c: Pick<Career, 'fixtures'>, f: Fixture) => c.fixtures.find((g) => g.comp === 'liga' && g.stage === f.stage && g.leg === 1 && g.home === f.away && g.away === f.home);
export function tieWinner(c: Pick<Career, 'fixtures'>, two: Fixture): string {
  if (two.comp === 'copa') return winnerOf(two)!;
  const one = firstLeg(c, two)!;
  if (two.pens) return two.pens[0] > two.pens[1] ? two.home : two.away;
  const s = Math.sign(two.score![0] - two.score![1]) + Math.sign(one.score![1] - one.score![0]);
  // com pontos iguais no tempo normal, vale quem ganhou a prorrogação (o placar final já a inclui)
  return s > 0 ? two.home : s < 0 ? two.away : two.extra && two.extra[0] < two.extra[1] ? two.away : two.home;
}

/** Cria os jogos da data, quando eles dependem do que já aconteceu. */
export function ensureFixtures(c: Career, idx: number) {
  const s = c.slots[idx];
  if (!s || c.fixtures.some((f) => f.id.startsWith(`${idx}-`))) return;
  const r = new Rng(c.seed + c.season * 1000 + idx);
  const mk = (n: number, home: string, away: string, div?: Div): Fixture => ({ id: `${idx}-${n}`, comp: s.comp, div, stage: s.stage, leg: s.leg, round: s.round, home, away });
  if (s.comp === 'copa') {
    const prev = c.slots.findIndex((x, i) => i < idx && x.comp === 'copa' && next(x.stage) === s.stage);
    const teams = s.stage === '32avos' ? [...c.divs.ouro, ...c.divs.prata] : c.fixtures.filter((f) => f.id.startsWith(`${prev}-`)).map((f) => winnerOf(f)!);
    // primeira fase: Liga contra Silver, com mando da Silver
    const pairs: [string, string][] = s.stage === '32avos' ? (() => { const a = r.shuffle(c.divs.prata), b = r.shuffle(c.divs.ouro); return a.map((x, i) => [x, b[i]] as [string, string]); })() : (() => { const t = r.shuffle(teams); return Array.from({ length: t.length / 2 }, (_, i) => [t[i * 2], t[i * 2 + 1]] as [string, string]); })();
    pairs.forEach(([h, a], i) => c.fixtures.push(mk(i, h, a)));
    return;
  }
  if (s.stage === 'fase') return;
  let n = 0;
  for (const div of ['ouro', 'prata'] as Div[]) {
    const rank = table(c, div).map((x) => x.id), seed = (id: string) => rank.indexOf(id);
    let pairs: [string, string][];
    if (s.leg === 2) pairs = c.fixtures.filter((f) => f.div === div && f.stage === s.stage && f.leg === 1).map((f) => [f.away, f.home]);
    else {
      const win = (st: Stage) => c.fixtures.filter((f) => f.div === div && f.stage === st && f.leg === 2).map((f) => tieWinner(c, f));
      let ties: [string, string][];
      if (s.stage === 'oitavas') ties = [[rank[7], rank[8]], [rank[6], rank[9]], [rank[5], rank[10]], [rank[4], rank[11]]];
      else if (s.stage === 'quartas') { const w = win('oitavas'); ties = [0, 1, 2, 3].map((i) => [rank[i], w[i]]); } else if (s.stage === 'semi') { const w = win('quartas'); ties = [[w[0], w[3]], [w[1], w[2]]]; } else { const w = win('semi'); ties = [[w[0], w[1]]]; }
      // quem tem a melhor campanha decide em casa: joga a ida fora
      pairs = ties.map(([a, b]) => (seed(a) < seed(b) ? [b, a] : [a, b]));
    }
    for (const [h, a] of pairs) c.fixtures.push(mk(n++, h, a, div));
  }
}
const next = (s: Stage): Stage | undefined => ({ '32avos': 'oitavas', oitavas: 'quartas', quartas: 'semi', semi: 'final' } as Partial<Record<Stage, Stage>>)[s];

/** Resultado estatístico dos jogos que a pessoa não acompanha: mesma média de gols da partida simulada. */
export function quickResult(c: Career, f: Fixture, r: Rng) {
  const H = c.squads[f.home], A = c.squads[f.away];
  const diff = strength(H) - strength(A) + 1.4;
  const lam = (d: number, k = 1) => Math.min(9, 2.85 * k * Math.exp(d / 15));
  const score: [number, number] = [r.poisson(lam(diff)), r.poisson(lam(-diff))];
  f.goals = [];
  const add = (side: 0 | 1, n: number, from: number, to: number) => { for (let i = 0; i < n; i++) f.goals!.push(scorer(side ? A : H, side, r.int(from, to), r)); };
  add(0, score[0], 1, 40); add(1, score[1], 1, 40);
  if (tiedAt(c, f)?.(score[0], score[1])) {
    const e: [number, number] = [r.poisson(lam(diff, 0.24)), r.poisson(lam(-diff, 0.24))];
    f.extra = e; add(0, e[0], 41, 50); add(1, e[1], 41, 50);
    score[0] += e[0]; score[1] += e[1];
    if (e[0] === e[1]) { const w = r.chance(0.5), n = r.int(3, 5); f.pens = w ? [n, n - 1] : [n - 1, n]; }
  }
  f.score = score;
  f.goals.sort((a, b) => a.min - b.min);
}
function scorer(s: Squad, side: 0 | 1, min: number, r: Rng) {
  const xs = s.players.filter((p) => p.pos !== 'GOL' && p.injured <= 0 && p.suspended <= 0);
  const w = (p: Squad['players'][0]) => Math.pow(p.a.fin / 60, 3) * (s.five.includes(p.id) ? 2 : 1) * (p.pos === 'PIV' ? 1.5 : p.pos === 'FIX' ? 0.6 : 1);
  const g = r.weighted(xs, w), as = r.chance(0.68) ? r.weighted(xs.filter((p) => p !== g), (p) => ovr(p) - 50) : undefined;
  return { side, min, playerId: g.id, assistId: as?.id };
}
