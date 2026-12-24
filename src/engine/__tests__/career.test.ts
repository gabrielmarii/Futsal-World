import { describe, expect, it } from 'vitest';
import { CLUB, CLUBS } from '../../data/clubs';
import { SQUADS } from '../../data/squads';
import * as K from '../career';
import { MatchSim } from '../match/sim';
import { makeSquad, ovr } from '../players';
import { Rng } from '../rng';
import { firstLeg, table, tiedAt, tieWinner } from '../season';
import type { Career } from '../types';

function playSeason(c: Career, live = false) {
  let guard = 0;
  while (!c.seasonOver && guard++ < 60) {
    c.board = Math.max(c.board, 40);
    const f = K.myFixture(c);
    if (f && live) { const m = new MatchSim({ home: c.squads[f.home], away: c.squads[f.away], seed: guard, tied: tiedAt(c, f) }).finish(); K.applyMatch(c, f, m); }
    K.closeSlot(c);
  }
}

describe('carreira', () => {
  it('monta 32 clubes com elencos completos e níveis coerentes', () => {
    const c = K.newCareer('Ana', 'magnus', 1);
    expect(c.divs.ouro).toHaveLength(16); expect(c.divs.prata).toHaveLength(16);
    for (const s of Object.values(c.squads)) {
      expect(s.players).toHaveLength(SQUADS[s.clubId].length); expect(new Set(s.five).size).toBe(5);
      expect(new Set(s.players.map((p) => p.num)).size).toBe(s.players.length);
      expect(s.players.find((p) => p.id === s.five[0])!.pos).toBe('GOL');
      expect(Math.max(...s.players.map((p) => ovr(p)))).toBeLessThan(96);
    }
  });

  it('completa a temporada: 15 rodadas, copa e mata-mata até o campeão', () => {
    const c = K.newCareer('Ana', 'pato', 7);
    playSeason(c, true);
    expect(c.seasonOver?.champion).toBeTruthy(); expect(c.seasonOver?.cup).toBeTruthy();
    for (const d of ['ouro', 'prata'] as const) for (const r of table(c, d)) expect(r.j).toBe(15);
    expect(c.fixtures.filter((f) => f.comp === 'copa')).toHaveLength(31);
    // os quatro primeiros entram direto nas quartas
    const top = table(c, 'ouro').slice(0, 4).map((r) => r.id);
    const oit = c.fixtures.filter((f) => f.div === 'ouro' && f.stage === 'oitavas').flatMap((f) => [f.home, f.away]);
    expect(top.some((t) => oit.includes(t))).toBe(false);
    for (const f of c.fixtures) { expect(f.score).toBeDefined(); if (f.leg === 2) expect(firstLeg(c, f)).toBeDefined(); }
    expect(c.history).toHaveLength(1);
  });

  it('mata-mata conta pontos, não saldo, e a prorrogação decide', () => {
    const one = { id: '1-0', comp: 'liga', div: 'ouro', stage: 'semi', leg: 1, round: 1, home: 'a', away: 'b', score: [7, 0] } as Career['fixtures'][0];
    const two = { ...one, id: '2-0', leg: 2, home: 'b', away: 'a', score: [2, 1] } as Career['fixtures'][0];
    const c = { fixtures: [one, two] };
    expect(tiedAt(c, two)!(2, 1)).toBe(true); expect(tiedAt(c, two)!(1, 1)).toBe(false);
    expect(tieWinner(c, { ...two, score: [2, 2], extra: [0, 1] })).toBe('a');
    expect(tieWinner(c, { ...two, score: [3, 1], extra: [1, 0] })).toBe('b');
  });

  it('acesso e queda trocam dois clubes, e o jogo segue por vários anos', () => {
    const c = K.newCareer('Ana', 'vasco', 11);
    for (let y = 0; y < 4; y++) {
      playSeason(c);
      const o = c.seasonOver!;
      K.nextSeason(c);
      expect(new Set([...c.divs.ouro, ...c.divs.prata]).size).toBe(CLUBS.length);
      for (const p of o.promoted) expect(c.divs.ouro).toContain(p);
      for (const p of o.relegated) expect(c.divs.prata).toContain(p);
      for (const s of Object.values(c.squads)) { expect(s.players.length).toBeGreaterThanOrEqual(K.MIN_SQUAD); expect(s.players.filter((p) => p.pos === 'GOL').length).toBeGreaterThan(0); }
    }
    expect(c.season).toBe(2030);
    expect(JSON.stringify(c).length).toBeLessThan(600_000);
  });

  it('mercado respeita caixa, limites e troca o jogador de clube', () => {
    const c = K.newCareer('Ana', 'joinville', 3);
    const cheap = c.squads.balsas.players.find((p) => p.pos === 'ALA')!;
    c.money = 0;
    expect(K.buy(c, 'balsas', cheap.id)).toMatch(/dinheiro/);
    c.money = 9e6;
    expect(K.buy(c, 'balsas', cheap.id)).toBeUndefined();
    expect(K.mySquad(c).players.some((p) => p.id === cheap.id)).toBe(true);
    expect(c.squads.balsas.players).toHaveLength(SQUADS.balsas.length);
    c.offers = [{ id: 1, playerId: cheap.id, clubId: 'pato', value: 50_000 }];
    const before = c.money;
    expect(K.acceptOffer(c, 1)).toBeUndefined();
    expect(c.money).toBe(before + 50_000);
    expect(c.squads.pato.players.some((p) => p.id === cheap.id)).toBe(true);
    for (const p of K.mySquad(c).players.filter((x) => x.pos === 'GOL').slice(1)) K.release(c, p.id);
    expect(K.release(c, K.mySquad(c).players.find((x) => x.pos === 'GOL')!.id)).toMatch(/goleiro/);
  });

  it('demissão no meio do ano leva a um clube novo sem perder a temporada', () => {
    const c = K.newCareer('Ana', 'magnus', 5);
    c.board = 0; c.squads.magnus.players.forEach((p) => { p.a.gol = 20; p.a.fin = 20; p.a.mar = 20; });
    c.board = 1; K.closeSlot(c); c.board = 0; K.closeSlot(c);
    if (!c.seasonOver) { c.board = 0; c.seasonOver = { champion: '', cup: '', pos: 0, promoted: [], relegated: [], fired: true }; }
    const inv = K.invites(c); expect(inv).toHaveLength(3);
    const at = c.slotIndex; K.nextSeason(c, inv[0]);
    expect(c.clubId).toBe(inv[0]); expect(c.slotIndex).toBe(at); expect(c.season).toBe(2026);
  });

  it('as finanças não quebram nem explodem num ano comum', () => {
    const res = ['magnus', 'pato', 'intelli', 'vasco', 'balsas'].map((id) => { const c = K.newCareer('Ana', id, 21); K.pickSponsor(c, 0); const a = c.money; playSeason(c); return [id, a, c.money]; });
    if (process.env.BAL) console.log(res);
    for (const [, a, b] of res as [string, number, number][]) { expect(b).toBeGreaterThan(-a); expect(b).toBeLessThan(a * 6); }
  });
});

describe('elencos reais', () => {
  it('todo clube tem elenco completo, sem repetir número nem nome', () => {
    expect(Object.keys(SQUADS).sort()).toEqual(CLUBS.map((c) => c.id).sort());
    for (const [id, s] of Object.entries(SQUADS)) {
      const n = (p: string) => s.filter((x) => x.pos === p).length;
      expect(s.length, id).toBeGreaterThanOrEqual(16); expect(s.length, id).toBeLessThanOrEqual(18);
      expect(n('GOL'), id).toBeGreaterThanOrEqual(2); expect(n('FIX'), id).toBeGreaterThanOrEqual(2); expect(n('PIV'), id).toBeGreaterThanOrEqual(1);
      let k = 1; const q = makeSquad(new Rng(1), CLUB[id], () => k++).players;
      expect(new Set(q.map((x) => x.num)).size, id).toBe(s.length); expect(new Set(s.map((x) => x.name)).size, id).toBe(s.length);
    }
  });
});
