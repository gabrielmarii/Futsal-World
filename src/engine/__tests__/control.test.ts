import { describe, expect, it } from 'vitest';
import { CLUB } from '../../data/clubs';
import { FOUR, HALF_X, MatchSim, STEP, type Level } from '../match/sim';
import { makeSquad } from '../players';
import { Rng } from '../rng';

const squad = (club: string, str: number, seed: number) => { let id = seed * 100; return makeSquad(new Rng(seed), CLUB[club], () => id++, str); };
const game = (seed: number, level: Level = 'normal', tied?: (a: number, b: number) => boolean) => {
  const m = new MatchSim({ home: squad('magnus', 76, seed), away: squad('pato', 76, seed + 500), seed, user: 0, tied });
  m.takeControl(0, level);
  return m;
};
const until = (m: MatchSim, ok: () => boolean, max = 6000) => { let i = 0; while (!ok() && i++ < max) { if (m.phase === 'intervalo') m.resume(); m.step(STEP); } return ok(); };
/** Passa a bola para um jogador de linha da pessoa, sem ninguém por perto. */
const give = (m: MatchSim, x = 0, y = 0) => {
  until(m, () => m.phase === 'bola');
  const a = m.teams[0].court.find((p) => p.slot === 1)!;
  m.teams[1].court.forEach((o, i) => { if (o.slot) { o.x = -m.dir(0) * 15; o.y = -8 + i * 3; } });
  Object.assign(a, { x, y, vx: 0, vy: 0, stun: 0 }); Object.assign(m.ball, { owner: a, mode: 'solta', x, y, z: 0, vx: 0, vy: 0, vz: 0 });
  m.step(STEP);
  return a;
};
/** Pessoa razoável: avança, passa quando apertada, chuta de perto e dá o bote. */
function bot(m: MatchSim) {
  const p = m.pilot, a = p?.active;
  if (!p || !a) return;
  const d = m.dir(0), b = m.ball, gx = d * HALF_X, t = Math.round(m.time * 30);
  if (m.attacking) {
    const near = Math.min(...m.teams[1].court.map((o) => Math.hypot(o.x - a.x, o.y - a.y)));
    const l = Math.hypot(gx - a.x, a.y) || 1; p.mx = (gx - a.x) / l; p.my = -a.y / l; p.sprint = near > 3;
    if (t % 10) return;
    if (m.restart) m.command(m.restart.kind === 'penalti' || m.restart.kind === 'tiro10' ? 'chute' : 'passe', 0.6);
    else if (l < 9) m.command('chute', 0.6); else if (near < 1.8) m.command(t % 20 ? 'passe' : 'drible');
  } else {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; p.mx = (b.x - a.x) / l; p.my = (b.y - a.y) / l; p.sprint = l > 2;
    if (l < 1.3 && t % 20 === 0) m.command('bote');
  }
}
const run = (m: MatchSim) => { let i = 0; while (m.phase !== 'fim' && i++ < 200_000) { if (m.phase === 'intervalo') m.resume(); bot(m); m.step(STEP); } return m; };

describe('controle dos jogadores', () => {
  it('o direcional leva o jogador que está com a bola', () => {
    const m = game(1), a = give(m);
    expect(m.pilot!.active).toBe(a);
    m.pilot!.my = 1; m.pilot!.sprint = true;
    for (let i = 0; i < 24; i++) m.step(STEP);
    expect(a.y).toBeGreaterThan(2.5); expect(Math.abs(a.x)).toBeLessThan(1.2);
  });

  it('parado, segura a bola: o computador não decide pela pessoa', () => {
    const m = game(2), a = give(m);
    for (let i = 0; i < 30; i++) m.step(STEP);
    expect(m.ball.owner).toBe(a);
  });

  it('o passe vai para quem está na direção apontada, e o controle vai junto', () => {
    const m = game(3), a = give(m), to = m.teams[0].court.find((x) => x.slot === 3)!;
    Object.assign(to, { x: a.x, y: 6, vx: 0, vy: 0 });
    m.pilot!.my = 1;
    expect(m.passTarget()).toBe(to);
    m.command('passe'); m.step(STEP);
    expect(m.ball.to).toBe(to);
    m.step(STEP); expect(m.pilot!.active).toBe(to);
  });

  it('o chute vai para o canto mirado e mais forte com a barra cheia', () => {
    const at = (my: number, power: number, seed: number) => { const m = game(seed); give(m, m.dir(0) * 14, 0); m.pilot!.my = my; m.command('chute', power); m.step(STEP); const b = m.ball; expect(b.mode).toBe('chute'); return { v: Math.hypot(b.vx, b.vy), y: b.y + b.vy * ((m.dir(0) * HALF_X - b.x) / b.vx) }; };
    const N = 30, avg = (f: (s: number) => number) => Array.from({ length: N }, (_, i) => f(i + 10)).reduce((a, b) => a + b, 0) / N;
    expect(avg((s) => at(1, 0.5, s).y)).toBeGreaterThan(0.7); expect(avg((s) => at(-1, 0.5, s).y)).toBeLessThan(-0.7);
    expect(at(0, 1, 5).v).toBeGreaterThan(at(0, 0.1, 5).v * 1.2);
  });

  it('dá o bote só quando a pessoa aperta, e troca de marcador', () => {
    let won = 0;
    for (let s = 1; s <= 40; s++) {
      const m = game(s); until(m, () => m.phase === 'bola' && m.ball.owner?.side === 1 && m.ball.owner.slot !== 0);
      const o = m.ball.owner!, a = m.pilot!.active!; expect(a.side).toBe(0);
      m.command('troca'); expect(m.pilot!.active).not.toBe(a);
      const me = m.pilot!.active!; Object.assign(me, { x: o.x - m.dir(1) * -0.9, y: o.y, stun: 0, cool: 0 });
      m.command('bote'); if (m.ball.owner !== o && m.phase === 'bola') won++;
    }
    expect(won).toBeGreaterThan(5); expect(won).toBeLessThan(35);
  });

  it('a cobrança espera a pessoa por quatro segundos e depois sai sozinha', () => {
    const m = game(4);
    until(m, () => m.countdown != null, 60_000);
    const r = m.restart!; let t = 0;
    while (m.restart === r && t < 10) { m.step(STEP); t += STEP; }
    expect(t).toBeGreaterThan(FOUR - 0.2); expect(t).toBeLessThan(FOUR + 0.2);
  });

  it('conduzir para fora da quadra dá lateral ao adversário', () => {
    const m = game(6); give(m, 0, 8); m.pilot!.my = 1;
    expect(until(m, () => !!m.restart, 60)).toBe(true);
    expect(m.restart).toMatchObject({ kind: 'lateral', side: 1 });
  });

  it('soltar o controle devolve a partida ao técnico, e ela termina', () => {
    const m = game(7); for (let i = 0; i < 200; i++) m.step(STEP);
    expect(m.finish().phase).toBe('fim'); expect(m.pilot).toBeNull();
  });

  it('partidas inteiras têm placar de futsal e a dificuldade pesa', () => {
    const N = 16, bal = (l: Level) => { let f = 0, a = 0, time = 0; for (let i = 1; i <= N; i++) { const m = run(game(i, l)); expect(m.phase).toBe('fim'); f += m.score[0] / N; a += m.score[1] / N; time += m.time / N; } return { f, a, time }; };
    const e = bal('facil'), n = bal('normal'), h = bal('dificil');
    if (process.env.BAL) console.log({ e, n, h });
    expect(n.f + n.a).toBeGreaterThan(3); expect(n.f + n.a).toBeLessThan(14);
    expect(e.f - e.a).toBeGreaterThan(h.f - h.a);
  });

  it('mata-mata controlado passa pelos pênaltis e termina com vencedor', () => {
    let pens = 0;
    for (let i = 0; i < 25; i++) { const m = run(game(i + 40, 'normal', (a, b) => a === b)); expect(m.phase).toBe('fim'); if (m.teams[0].pens.length) pens++; }
    expect(pens).toBeGreaterThan(0);
  });
});
