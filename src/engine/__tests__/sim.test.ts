import { describe, expect, it } from 'vitest';
import { CLUB } from '../../data/clubs';
import { MatchSim, type EvType } from '../match/sim';
import { makeSquad } from '../players';
import { Rng } from '../rng';

const squad = (club: string, str: number, seed: number) => { let id = seed * 100; return makeSquad(new Rng(seed), CLUB[club], () => id++, str); };
const play = (seed: number, sa = 76, sb = 76, tied?: (a: number, b: number) => boolean) =>
  new MatchSim({ home: squad('magnus', sa, seed), away: squad('pato', sb, seed + 500), seed, tied }).finish();

describe('partida', () => {
  it('repete o mesmo jogo com a mesma semente', () => {
    expect(play(3).events).toEqual(play(3).events);
  });

  it('tem números de futsal de verdade', () => {
    const N = 40, s = Array.from({ length: N }, (_, i) => play(i + 1));
    const avg = (f: (m: MatchSim) => number) => s.reduce((a, m) => a + f(m), 0) / N;
    const ev = (t: EvType) => avg((m) => m.events.filter((e) => e.type === t).length);
    const st = (k: keyof MatchSim['teams'][0]['st']) => avg((m) => m.teams[0].st[k] + m.teams[1].st[k]);
    const r = { gols: avg((m) => m.score[0] + m.score[1]), chutes: st('shots'), noGol: st('onTarget'), faltas: st('fouls'), escanteios: st('corners'), passes: st('passes'), certos: st('passOk'), amarelo: ev('amarelo'), vermelho: ev('vermelho'), penalti: ev('penalti'), tiro10: ev('tiro10'), trave: ev('trave'), trocas: ev('troca'), tempo: avg((m) => m.time) };
    if (process.env.BAL) console.log(r);
    expect(r.gols).toBeGreaterThan(4); expect(r.gols).toBeLessThan(8);
    expect(r.faltas).toBeGreaterThan(8); expect(r.faltas).toBeLessThan(24);
    expect(r.chutes).toBeGreaterThan(25); expect(r.chutes).toBeLessThan(75);
    expect(r.vermelho).toBeLessThan(0.6);
  });

  it('o time mais forte vence mais, sem ser certeza', () => {
    const N = 40; let w = 0, l = 0;
    for (let i = 0; i < N; i++) { const [a, b] = play(i + 90, 72, 81).score; if (b > a) w++; else if (a > b) l++; }
    if (process.env.BAL) console.log({ w, l });
    expect(w).toBeGreaterThan(l * 1.8); expect(w).toBeLessThan(N);
  });

  it('mata-mata empatado vai à prorrogação e aos pênaltis até ter vencedor', () => {
    let pens = 0, extra = 0;
    for (let i = 0; i < 40; i++) {
      const m = play(i + 300, 75, 75, (a, b) => a === b);
      if (m.events.some((e) => e.type === 'prorrogacao')) extra++;
      const [a, b] = m.teams;
      if (a.pens.length) { pens++; expect(a.score).toBe(b.score); expect(a.pens.filter(Boolean).length).not.toBe(b.pens.filter(Boolean).length); } else expect(a.score).not.toBe(b.score);
    }
    expect(extra).toBeGreaterThan(0); expect(pens).toBeGreaterThan(0);
  });

  it('aceita trocas volantes, tempo técnico e goleiro-linha', () => {
    const home = squad('magnus', 76, 8); home.tactic.autoSub = false;
    const m = new MatchSim({ home, away: squad('pato', 76, 9), seed: 5, user: 0 });
    for (let i = 0; i < 300; i++) m.step(1 / 30);
    const out = m.teams[0].court[2].rp.p.id, inn = m.bench(m.teams[0]).find((r) => r.p.pos === 'ALA')!.p.id;
    expect(m.sub(0, out, inn)).toBe(true);
    expect(m.teams[0].court.some((a) => a.rp.p.id === inn)).toBe(true);
    expect(m.sub(0, out, inn)).toBe(false);
    expect(m.askTimeout(0)).toBe(true);
    m.setTactic(0, { flyGk: true });
    while (m.half === 1 && m.phase !== 'intervalo') m.step(1 / 30);
    expect(m.teams[0].timeouts).toBe(0);
    expect(m.events.some((e) => e.type === 'goleirolinha')).toBe(true);
    m.finish();
    for (const t of m.teams) expect(t.court.length).toBeLessThanOrEqual(5);
  });
});
