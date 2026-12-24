import { Rng, clamp } from '../rng';
import { SLOTS, fit, ovr } from '../players';
import type { Player, Pos, Squad, Tactic } from '../types';

/**
 * Partida de futsal simulada por agentes: 10 jogadores e a bola se movem numa quadra de 40 x 20 m.
 * Não depende de React nem de tela. A quadra 3D, a prancheta e o "pular para o fim" usam este mesmo motor.
 *
 * Eixos: x no comprimento (-20..20), y na largura (-10..10), z é a altura da bola.
 * O cronômetro é parado, como no futsal: só corre com a bola em jogo, CLOCK vezes mais rápido que a ação.
 */
export const HALF_X = 20, HALF_Y = 10, GOAL_Y = 1.5, GOAL_Z = 2, AREA = 6;
export const CLOCK = 6;
export const STEP = 1 / 30;
const HALF_SECS = 20 * 60, EXTRA_SECS = 5 * 60;
const FRICTION = 2.4, G = 9.8;

export type Side = 0 | 1;
export type RestartKind = 'inicio' | 'lateral' | 'escanteio' | 'arremesso' | 'falta' | 'tiro10' | 'penalti';
export type Phase = 'bola' | 'parada' | 'intervalo' | 'fim';
export type EvType = 'inicio' | 'gol' | 'defesa' | 'trave' | 'fora' | 'bloqueio' | 'falta' | 'amarelo' | 'vermelho' | 'penalti' | 'tiro10' | 'troca' | 'tempo' | 'goleirolinha' | 'volta' | 'intervalo' | 'prorrogacao' | 'penaltis' | 'cobranca' | 'desarme' | 'fim';
export interface Ev { id: number; type: EvType; side: Side; half: number; min: number; p?: number; p2?: number; ok?: boolean; score: [number, number] }

export interface RP {
  p: Player; energy: number; on: boolean; out: boolean;
  goals: number; assists: number; shots: number; saves: number; steals: number; yellow: number; red: boolean; fouls: number;
  secs: number; rating: number;
}
export interface Agent {
  rp: RP; side: Side; slot: number;
  x: number; y: number; vx: number; vy: number; tx: number; ty: number; sprint: boolean;
  /** Direção do corpo, em radianos. */
  face: number;
  stun: number; cool: number; kick: number; dive: number; diveDir: number; celebrate: number;
  /** Drible em andamento e descanso até o próximo, em segundos. */
  feint: number; feintCool: number;
  mark?: Agent;
}
export interface Team {
  side: Side; squad: Squad; tactic: Tactic; roster: RP[]; court: Agent[];
  score: number; pens: boolean[];
  /** Faltas acumuladas no período. */
  fouls: number;
  timeouts: number; wantTimeout: boolean; shortFor: number; boost: number;
  st: { shots: number; onTarget: number; poss: number; passes: number; passOk: number; fouls: number; corners: number; saves: number };
}
export interface Restart { kind: RestartKind; side: Side; x: number; y: number; wait: number; taker?: Agent; shootout?: boolean; /** Há quanto tempo a cobrança espera a pessoa. */ held?: number }
export type Act = 'passe' | 'chute' | 'drible' | 'bote' | 'troca';
export type Level = 'facil' | 'normal' | 'dificil';
/** A pessoa no controle de um jogador por vez. Sem ele, a partida é a do modo técnico. */
export interface Pilot {
  side: Side; level: Level;
  /** Direcional nos eixos da quadra, de -1 a 1. */
  mx: number; my: number; sprint: boolean;
  active: Agent | null;
  /** Comando apertado um pouco antes da hora: vale por um instante. */
  act?: { k: 'passe' | 'chute' | 'drible'; power: number; until: number };
  switchAt: number;
}
/** Segundos para cobrar ou para o goleiro soltar a bola, como na regra. */
export const FOUR = 4;
/** Quanto o adversário rende e corre em cada dificuldade. */
const LEVELS: Record<Level, [skill: number, speed: number]> = { facil: [0.88, 0.91], normal: [1, 1], dificil: [1.14, 1.06] };
export interface MatchOpts {
  home: Squad; away: Squad; seed: number;
  /** Lado controlado pela pessoa; o outro é do computador. */
  user?: Side;
  /** Mata-mata: precisa de vencedor. `tied(h, a)` diz se o placar atual leva à prorrogação. */
  tied?: (home: number, away: number) => boolean;
}

const d2 = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
/** Distância do ponto p ao segmento ab. */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return d2(px, py, ax + dx * t, ay + dy * t);
}

/** Lugares no ataque, no sentido do gol adversário (u) e na largura (v). O índice 0 é o goleiro. */
const SPOTS: Record<Tactic['formation'], [number, number][]> = {
  '3-1': [[-18, 0], [-4, 0], [3, -7.4], [3, 7.4], [12, 1.5]],
  '2-2': [[-18, 0], [-3, -4.5], [-3, 5], [10, -6], [10, 5]],
  '4-0': [[-18, 0], [2, -7.8], [-2, -2.6], [-2, 2.8], [2, 7.8]],
};

export class MatchSim {
  rng: Rng;
  teams: [Team, Team];
  half = 1;
  clock = HALF_SECS;
  time = 0;
  phase: Phase = 'parada';
  restart?: Restart;
  events: Ev[] = [];
  ball = {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    owner: null as Agent | null, mode: 'solta' as 'solta' | 'passe' | 'chute',
    from: null as Agent | null, to: null as Agent | null, assist: null as Agent | null, last: 0 as Side,
    tried: new Set<Agent>(), freeAt: 0,
  };
  /** 0 a 1: temperatura do ginásio, para o som e a torcida. */
  heat = 0.25;
  shootout = false;
  user?: Side;
  pilot: Pilot | null = null;
  private tied?: MatchOpts['tied'];
  private decideAt = 0;
  private coachAt = 0;
  private marksAt = 0;
  /** Cobrança direta em andamento: o goleiro da pessoa pode escolher o canto. */
  private spotKick = false;
  private evId = 1;
  private kickoffSide: Side;
  /** Placar no fim do tempo normal, quando há prorrogação. */
  private regular: [number, number] = [0, 0];

  constructor(o: MatchOpts) {
    this.rng = new Rng(o.seed);
    this.user = o.user;
    this.tied = o.tied;
    this.teams = [this.makeTeam(o.home, 0), this.makeTeam(o.away, 1)];
    this.kickoffSide = this.rng.chance(0.5) ? 0 : 1;
    this.emit('inicio', this.kickoffSide);
    this.setRestart('inicio', this.kickoffSide, 0, 0, 2.2);
    this.snap();
  }

  private makeTeam(sq: Squad, side: Side): Team {
    const roster = sq.players.filter((p) => p.injured <= 0 && p.suspended <= 0).map((p): RP => ({
      p, energy: p.energy, on: false, out: false, goals: 0, assists: 0, shots: 0, saves: 0, steals: 0, yellow: 0, red: false, fouls: 0, secs: 0, rating: 6,
    }));
    const t: Team = {
      side, squad: sq, tactic: { ...sq.tactic, flyGk: false }, roster, court: [], score: 0, pens: [], fouls: 0, timeouts: 1, wantTimeout: false, shortFor: 0,
      // mandante joga embalado pela torcida
      boost: side === 0 ? 0.02 : 0,
      st: { shots: 0, onTarget: 0, poss: 0, passes: 0, passOk: 0, fouls: 0, corners: 0, saves: 0 },
    };
    sq.five.forEach((id, i) => {
      const rp = roster.find((r) => r.p.id === id && !r.on) ?? roster.find((r) => !r.on && (i > 0 || r.p.pos === 'GOL')) ?? roster.find((r) => !r.on);
      if (!rp) return;
      rp.on = true;
      t.court.push(this.agent(rp, side, i));
    });
    return t;
  }
  private agent(rp: RP, side: Side, slot: number): Agent {
    return { rp, side, slot, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, sprint: false, face: 0, stun: 0, cool: 0, kick: 0, dive: 0, diveDir: 1, celebrate: 0, feint: 0, feintCool: 0 };
  }

  // ───────────────────────── consultas ─────────────────────────
  /** Sentido do ataque: os times trocam de lado a cada período. */
  dir(side: Side): 1 | -1 { return ((this.half % 2 === 1) === (side === 0) ? 1 : -1); }
  get score(): [number, number] { return [this.teams[0].score, this.teams[1].score]; }
  get minute() {
    const len = this.half <= 2 ? HALF_SECS : EXTRA_SECS;
    const before = this.half <= 2 ? (this.half - 1) * 20 : 40 + (Math.min(4, this.half) - 3) * 5;
    return Math.max(1, Math.min(before + len / 60, before + Math.floor((len - this.clock) / 60) + 1));
  }
  keeper(t: Team) { return t.court.find((a) => a.slot === 0); }
  slotPos(t: Team, slot: number): Pos { return SLOTS[t.tactic.formation][slot]; }
  eff(a: Agent, k: keyof Player['a']): number {
    const t = this.teams[a.side];
    const f = a.slot === 0 && k !== 'gol' ? 1 : fit(a.rp.p, this.slotPos(t, a.slot));
    return a.rp.p.a[k] * f * (0.8 + 0.2 * (a.rp.energy / 100)) * (0.97 + 0.03 * (a.rp.p.morale / 75)) * (1 + t.boost) * (this.pilot && this.pilot.side !== a.side ? LEVELS[this.pilot.level][0] : 1);
  }
  bench(t: Team) { return t.roster.filter((r) => !r.on && !r.out); }

  private emit(type: EvType, side: Side, p?: RP, p2?: RP, ok?: boolean) {
    this.events.push({ id: this.evId++, type, side, half: this.half, min: this.minute, p: p?.p.id, p2: p2?.p.id, ok, score: this.score });
  }

  // ───────────────────────── comandos do técnico ─────────────────────────
  /** Troca volante: vale com a bola rolando. */
  sub(side: Side, outId: number, inId: number): boolean {
    const t = this.teams[side];
    const a = t.court.find((x) => x.rp.p.id === outId);
    const rp = t.roster.find((r) => r.p.id === inId);
    if (!a || !rp || rp.on || rp.out || this.phase === 'fim') return false;
    // o goleiro não sai com um lance de gol em andamento
    if (this.ball.mode === 'chute' && a.slot === 0) return false;
    if (this.ball.owner === a) { const m = t.court.find((x) => x !== a && x.slot !== 0); if (m && this.phase === 'bola') this.pass(a, m); }
    const old = a.rp;
    old.on = false; rp.on = true;
    a.rp = rp;
    if (this.phase === 'bola') { a.x = -this.dir(side) * 5; a.y = -HALF_Y - 0.4; a.vx = a.vy = 0; }
    this.emit('troca', side, rp, old);
    return true;
  }
  /** Troca dois jogadores de lugar dentro da quadra. */
  swapSlots(side: Side, idA: number, idB: number) {
    const t = this.teams[side];
    const a = t.court.find((x) => x.rp.p.id === idA), b = t.court.find((x) => x.rp.p.id === idB);
    if (a && b) [a.rp, b.rp] = [b.rp, a.rp];
  }
  setTactic(side: Side, part: Partial<Tactic>) {
    const t = this.teams[side];
    const was = t.tactic.flyGk;
    t.tactic = { ...t.tactic, ...part };
    if (!was && t.tactic.flyGk) this.emit('goleirolinha', side);
  }
  askTimeout(side: Side): boolean {
    const t = this.teams[side];
    if (t.timeouts <= 0 || t.wantTimeout || this.phase === 'fim' || this.phase === 'intervalo' || this.shootout || this.half > 2) return false;
    t.wantTimeout = true;
    if (this.phase === 'parada') this.takeTimeout();
    return true;
  }
  private takeTimeout() {
    for (const t of this.teams) if (t.wantTimeout && this.restart) {
      t.wantTimeout = false; t.timeouts--;
      this.restart.wait += 3.5;
      for (const a of [...this.teams[0].court, ...this.teams[1].court]) a.rp.energy = Math.min(100, a.rp.energy + 5);
      t.boost = Math.min(0.05, t.boost + 0.02);
      this.teams[1 - t.side].boost = Math.max(-0.03, this.teams[1 - t.side].boost - 0.012);
      this.emit('tempo', t.side);
    }
  }
  /** Conversa de vestiário. O efeito depende do placar. */
  resume(talk?: 'cobrar' | 'motivar' | 'acalmar') {
    if (this.phase !== 'intervalo') return;
    if (talk != null && this.user != null) {
      const t = this.teams[this.user], diff = t.score - this.teams[1 - this.user].score;
      const fx = talk === 'cobrar' ? (diff < 0 ? 0.03 : -0.015) : talk === 'motivar' ? (diff <= 0 ? 0.02 : 0.01) : diff > 0 ? 0.02 : 0;
      t.boost = clamp(t.boost + fx, -0.05, 0.06);
      if (talk === 'acalmar') for (const r of t.roster) r.energy = Math.min(100, r.energy + 3);
    }
    this.half++;
    this.clock = this.half <= 2 ? HALF_SECS : EXTRA_SECS;
    if (this.half <= 2) for (const t of this.teams) { t.fouls = 0; t.timeouts = 1; }
    const side: Side = this.half % 2 === 1 ? this.kickoffSide : ((1 - this.kickoffSide) as Side);
    this.setRestart('inicio', side, 0, 0, 1.8);
    this.snap();
  }
  /** Roda até o fim sem desenhar nada. Quem estava controlando entrega o time ao computador. */
  finish() {
    this.release();
    let guard = 0;
    while (this.phase !== 'fim' && guard++ < 400_000) { if (this.phase === 'intervalo') this.resume(); this.step(STEP); }
    return this;
  }

  // ───────────────────────── controle direto de um jogador ─────────────────────────
  takeControl(side: Side, level: Level) { this.pilot = { side, level, mx: 0, my: 0, sprint: false, active: null, switchAt: 0 }; this.pickActive(); }
  release() { this.pilot = null; }
  /** O time da pessoa está com a bola, recebendo um passe ou na própria cobrança. */
  get attacking(): boolean {
    const p = this.pilot, b = this.ball;
    if (!p) return false;
    if (this.restart) return this.restart.side === p.side;
    return b.owner ? b.owner.side === p.side : b.mode === 'passe' && b.from?.side === p.side;
  }
  /** Segundos que restam para a pessoa cobrar, ou nada se não é a vez dela. */
  get countdown(): number | undefined {
    const r = this.restart;
    return r?.held != null ? Math.max(0, FOUR - r.held) : undefined;
  }
  /** Botão apertado. `power` vai de 0 a 1 e só vale para o chute. */
  command(k: Act, power = 0.5) {
    const p = this.pilot;
    if (!p) return;
    if (k === 'troca') this.switchPlayer();
    else if (k === 'bote') this.tackle();
    else p.act = { k, power: clamp(power, 0, 1), until: this.time + 0.5 };
  }
  private field(side: Side) { const c = this.teams[side].court, f = c.filter((a) => a.slot !== 0); return f.length ? f : c; }
  private nearest(list: Agent[]) { const b = this.ball; return list.reduce<Agent | null>((p, a) => (!p || d2(a.x, a.y, b.x, b.y) < d2(p.x, p.y, b.x, b.y) ? a : p), null); }
  private switchPlayer() {
    const p = this.pilot!;
    if (this.attacking) return;
    const next = this.nearest(this.field(p.side).filter((a) => a !== p.active));
    if (next) { p.active = next; p.switchAt = this.time + 1.2; }
  }
  /** Quem a pessoa controla agora: o dono da bola, quem vai receber ou o mais perto na marcação. */
  private pickActive() {
    const p = this.pilot!, b = this.ball, r = this.restart;
    if (p.active && !this.teams[p.side].court.includes(p.active)) p.active = null;
    if (r) { if (r.side === p.side) p.active = r.taker ?? null; else if (!p.active || p.active.slot === 0) p.active = this.nearest(this.field(p.side)); return; }
    if (b.owner?.side === p.side) { p.active = b.owner; return; }
    if (b.mode === 'passe' && b.from?.side === p.side && b.to && this.teams[p.side].court.includes(b.to)) { p.active = b.to; return; }
    if (b.mode === 'chute' && b.from === p.active && p.active) return;
    const near = this.nearest(this.field(p.side));
    if (!p.active || p.active.slot === 0) { p.active = near; return; }
    if (!near || near === p.active || this.time < p.switchAt) return;
    // só troca sozinho quando outro está bem mais perto, para não tirar o jogador da mão da pessoa
    if (d2(p.active.x, p.active.y, b.x, b.y) - d2(near.x, near.y, b.x, b.y) > (b.owner ? 5 : 2.5)) { p.active = near; p.switchAt = this.time + 0.8; }
  }
  /** Goleiro com a bola na mão não anda; como goleiro-linha, joga com os pés. */
  private holding(a: Agent) { return a.slot === 0 && !this.teams[a.side].tactic.flyGk; }
  /** O direcional manda no jogador ativo. Quem espera um passe vai à bola por conta própria; solto na defesa, marca sozinho. */
  private steer() {
    const p = this.pilot!, a = p.active, m = Math.hypot(p.mx, p.my);
    if (!a || this.restart || this.holding(a) || (this.ball.mode === 'passe' && this.ball.to === a)) return;
    if (m < 0.15) { if (this.ball.owner === a) { a.tx = a.x; a.ty = a.y; a.sprint = false; } return; }
    const k = Math.min(1, m) * 3 / m;
    a.tx = a.x + p.mx * k; a.ty = a.y + p.my * k; a.sprint = p.sprint;
  }
  /** Companheiro na direção do direcional, ou na do corpo se ele estiver solto. */
  passTarget(): Agent | null {
    const p = this.pilot, a = p?.active;
    if (!p || !a || !this.attacking) return null;
    const ang = Math.hypot(p.mx, p.my) > 0.25 ? Math.atan2(p.my, p.mx) : a.face;
    let best: Agent | null = null, bs = 1e9;
    for (const m of this.teams[p.side].court) {
      const dist = d2(a.x, a.y, m.x, m.y);
      if (m === a || dist < 1) continue;
      const off = Math.abs(Math.atan2(Math.sin(Math.atan2(m.y - a.y, m.x - a.x) - ang), Math.cos(Math.atan2(m.y - a.y, m.x - a.x) - ang)));
      const s = off + dist * 0.018 + (this.holding(m) ? 0.35 : 0);
      if (s < bs) { bs = s; best = m; }
    }
    return best;
  }
  /** Executa o comando guardado. Devolve se algo saiu. */
  private runAct(a: Agent, bonus = 0): boolean {
    const p = this.pilot!, c = p.act;
    if (!c) return false;
    p.act = undefined;
    if (c.k === 'drible') {
      if (this.restart || this.holding(a) || a.feintCool > 0) return false;
      const g = Math.hypot(p.mx, p.my) > 0.25 ? Math.atan2(p.my, p.mx) : a.face;
      a.feint = 0.45; a.feintCool = 1.5; a.vx += Math.cos(g) * 2.6; a.vy += Math.sin(g) * 2.6; a.rp.energy = Math.max(8, a.rp.energy - 0.6);
      return true;
    }
    // da mão, o goleiro só lança; e a cobrança de fundo não vale chute
    if (c.k === 'chute' && !this.holding(a)) { this.launch(a); this.shoot(a, bonus, { y: p.my, power: c.power }); return true; }
    const to = this.passTarget();
    if (!to) return false;
    this.launch(a); this.pass(a, to);
    return true;
  }
  /** Tira a bola da marca numa cobrança; com a bola rolando não faz nada. */
  private launch(a: Agent) {
    const r = this.restart, b = this.ball;
    if (!r) return;
    this.phase = 'bola'; this.restart = undefined; this.spotKick = r.kind === 'penalti' || r.kind === 'tiro10';
    b.owner = a; b.last = a.side; b.x = r.x; b.y = r.y;
  }
  private tackle() {
    const a = this.pilot!.active, own = this.ball.owner;
    if (!a || this.phase !== 'bola' || a.stun > 0 || a.cool > 0 || own?.side === a.side) return;
    a.cool = 0.6; a.kick = 0.25;
    if (!own) return;
    if (d2(a.x, a.y, own.x, own.y) > 1.5) { a.stun = 0.35; return; } // bote no vazio
    if (this.holding(own)) return;
    // de frente ou de lado é mais limpo do que por trás
    const behind = Math.cos(own.face - Math.atan2(own.y - a.y, own.x - a.x)) > 0.5;
    this.challenge(a, own, behind ? -0.04 : 0.14, behind ? 1.5 : 0.7);
  }

  // ───────────────────────── laço principal ─────────────────────────
  step(dt: number) {
    if (this.phase === 'fim' || this.phase === 'intervalo') return;
    this.time += dt;
    const live = this.phase === 'bola';
    this.heat += ((0.22 + (live ? 0.1 : 0)) - this.heat) * dt * 0.25;
    if (live && !this.shootout) this.tickClock(dt);
    if (this.phase !== 'bola' && this.phase !== 'parada') return;
    if (this.time >= this.coachAt) { this.coachAt = this.time + 0.8; this.coach(0); this.coach(1); }
    if (this.time >= this.marksAt) { this.marksAt = this.time + 0.6; this.assignMarks(); }
    if (this.pilot) { this.pickActive(); if (this.pilot.act && this.time > this.pilot.act.until) this.pilot.act = undefined; }
    this.targets();
    if (this.pilot) this.steer();
    for (const t of this.teams) for (const a of t.court) this.move(a, dt);
    if (this.phase === 'parada') this.tickRestart(dt);
    else this.play(dt);
  }

  private tickClock(dt: number) {
    const s = dt * CLOCK;
    this.clock -= s;
    for (const t of this.teams) {
      if (t.shortFor > 0) { t.shortFor -= s; if (t.shortFor <= 0) this.restorePlayer(t); }
      if (this.ball.owner?.side === t.side) t.st.poss += s;
      for (const r of t.roster) {
        if (r.on) {
          r.secs += s;
          const gk = t.court.find((a) => a.rp === r)?.slot === 0;
          const load = gk ? 0.25 : t.tactic.press === 'alta' ? 1.25 : t.tactic.press === 'baixa' ? 0.85 : 1;
          r.energy = Math.max(8, r.energy - (s / 60) * load * (4.4 - r.p.a.fis * 0.026));
        } else r.energy = Math.min(r.p.energy, r.energy + (s / 60) * 2.6);
      }
    }
    if (this.clock <= 0) {
      this.clock = 0;
      // o lance de chute em andamento termina antes do apito
      if (this.ball.mode !== 'chute') this.endHalf();
    }
  }

  private endHalf() {
    this.ball.owner = null; this.ball.mode = 'solta'; this.ball.vx = this.ball.vy = this.ball.vz = 0;
    const isTie = this.tied?.(this.teams[0].score, this.teams[1].score) ?? false;
    if (this.half === 1) { this.phase = 'intervalo'; this.emit('intervalo', 0); return; }
    if (this.half === 2 && isTie) { this.regular = this.score; this.phase = 'intervalo'; this.emit('prorrogacao', 0); return; }
    if (this.half === 3) { this.phase = 'intervalo'; this.emit('intervalo', 0); return; }
    // a prorrogação vale por si: empate nela leva aos pênaltis
    if (this.half === 4 && this.teams[0].score - this.regular[0] === this.teams[1].score - this.regular[1]) { this.startShootout(); return; }
    this.end();
  }
  private end() {
    this.phase = 'fim'; this.restart = undefined;
    for (const t of this.teams) {
      const o = this.teams[1 - t.side];
      const res = t.score > o.score ? 0.4 : t.score < o.score ? -0.35 : 0;
      for (const r of t.roster) if (r.secs > 0) {
        const gk = r.p.pos === 'GOL';
        r.rating = clamp(6.1 + res + r.goals * 0.85 + r.assists * 0.5 + r.saves * 0.09 + r.steals * 0.1 - r.fouls * 0.07 - r.yellow * 0.25 - (r.red ? 1.4 : 0) - (gk ? o.score * 0.16 : 0) + this.rng.gauss() * 0.22, 3, 10);
      }
    }
    this.emit('fim', 0);
  }

  // ───────────────────────── bola parada ─────────────────────────
  private setRestart(kind: RestartKind, side: Side, x: number, y: number, wait = 1.1, shootout = false) {
    this.phase = 'parada';
    const b = this.ball;
    b.owner = null; b.mode = 'solta'; b.vx = b.vy = b.vz = 0; b.z = 0; b.x = x; b.y = y; b.assist = null; b.to = null;
    this.restart = { kind, side, x, y, wait, shootout };
    const t = this.teams[side];
    const field = t.court.filter((a) => a.slot !== 0);
    const pool = kind === 'arremesso' ? t.court.filter((a) => a.slot === 0) : field.length ? field : t.court;
    this.restart.taker = kind === 'penalti' || kind === 'tiro10'
      ? shootout ? this.nextKicker(t) : pool.reduce((p, a) => (this.eff(a, 'fin') > this.eff(p, 'fin') ? a : p), pool[0])
      : pool.reduce((p, a) => (d2(a.x, a.y, x, y) < d2(p.x, p.y, x, y) ? a : p), pool[0]);
    if (this.pilot) { this.pilot.act = undefined; this.pickActive(); }
    if (!shootout) this.takeTimeout();
  }
  private tickRestart(dt: number) {
    const r = this.restart!;
    r.wait -= dt;
    if (r.wait > 0 || !r.taker) return;
    const a = r.taker, near = d2(a.x, a.y, r.x, r.y);
    if (near > 0.9 && r.wait > -2.5) return;
    if (near > 0.9) { a.x = r.x; a.y = r.y; }
    const direct = r.kind === 'penalti' ? 0.6 : r.kind === 'tiro10' ? 0.3 : r.kind === 'falta' ? 0.1 : 0;
    if (this.pilot?.side === a.side) {
      // espera a pessoa; se os segundos acabarem, o time cobra sozinho
      r.held = (r.held ?? 0) + dt;
      if (this.pilot.act && (!(r.kind === 'penalti' || r.kind === 'tiro10') || this.pilot.act.k === 'chute') && this.runAct(a, direct)) return;
      if (r.held < FOUR) return;
    }
    this.launch(a);
    const goalD = d2(r.x, r.y, this.dir(a.side) * HALF_X, 0);
    if (r.kind === 'penalti' || r.kind === 'tiro10') this.shoot(a, direct);
    else if (r.kind === 'falta' && goalD < 13 && this.rng.chance(0.6)) this.shoot(a, direct);
    else { const m = this.bestPass(a, true); if (m) this.pass(a, m.to); else this.decideAt = this.time + 0.3; }
  }

  private out(side: Side, x: number, y: number) {
    // saiu pela linha de fundo ou pela lateral; `side` tocou por último
    const other = (1 - side) as Side;
    if (Math.abs(x) >= HALF_X) {
      const end = Math.sign(x) as 1 | -1;
      const defends: Side = this.dir(0) === end ? 1 : 0;
      if (side === defends) { this.teams[other].st.corners++; this.setRestart('escanteio', other, end * HALF_X, Math.sign(y || 1) * HALF_Y); }
      else this.setRestart('arremesso', defends, end * (HALF_X - 2.5), clamp(y, -2, 2));
    } else this.setRestart('lateral', other, clamp(x, -19.5, 19.5), Math.sign(y) * HALF_Y, 0.9);
  }

  private foul(by: Agent, on: Agent) {
    const t = this.teams[by.side], x = on.x, y = on.y, d = this.dir(on.side);
    t.fouls++; t.st.fouls++; by.rp.fouls++;
    this.emit('falta', by.side, by.rp, on.rp);
    const r = this.rng.next(), lastMan = d2(x, y, d * HALF_X, 0) < 9 && this.rng.chance(0.06);
    if (r < 0.006 || lastMan && r < 0.4) this.sendOff(by);
    else if (r < 0.13) { by.rp.yellow++; this.emit('amarelo', by.side, by.rp); if (by.rp.yellow >= 2) this.sendOff(by); }
    const inArea = d * x > HALF_X - AREA && Math.abs(y) < GOAL_Y + AREA * 0.8;
    if (inArea) { this.emit('penalti', on.side, on.rp); this.heat = 0.9; this.setRestart('penalti', on.side, d * (HALF_X - 6), 0, 2.4); }
    // da sexta falta em diante: tiro livre sem barreira, a 10 metros
    else if (t.fouls >= 6) { this.emit('tiro10', on.side, on.rp); this.heat = 0.8; const near = d * x > HALF_X - 10; this.setRestart('tiro10', on.side, near ? x : d * (HALF_X - 10), near ? y : 0, 2.4); }
    else this.setRestart('falta', on.side, x, y, 1.5);
  }
  private sendOff(a: Agent) {
    const t = this.teams[a.side];
    a.rp.red = true; a.rp.out = true; a.rp.on = false;
    this.emit('vermelho', a.side, a.rp);
    if (a.slot === 0) {
      // sem goleiro não dá: entra o reserva e sai um jogador de linha
      const gk = this.bench(t).sort((p, q) => q.p.a.gol - p.p.a.gol)[0];
      if (gk) { a.rp = gk; gk.on = true; const f = t.court.filter((x) => x.slot !== 0).pop(); if (f) { f.rp.on = false; t.court = t.court.filter((x) => x !== f); } } else t.court = t.court.filter((x) => x !== a);
    } else t.court = t.court.filter((x) => x !== a);
    t.shortFor = 120; // dois minutos com um a menos
  }
  private restorePlayer(t: Team) {
    t.shortFor = 0;
    if (t.court.length >= 5) return;
    const slot = [0, 1, 2, 3, 4].find((s) => !t.court.some((a) => a.slot === s));
    const rp = this.bench(t).filter((r) => (r.p.pos === 'GOL') === (slot === 0)).sort((p, q) => q.energy + ovr(q.p) - p.energy - ovr(p.p))[0];
    if (slot == null || !rp) return;
    rp.on = true;
    const a = this.agent(rp, t.side, slot);
    a.x = -this.dir(t.side) * 5; a.y = -HALF_Y - 0.4;
    t.court.push(a);
    this.emit('volta', t.side, rp);
  }

  // ───────────────────────── disputa de pênaltis ─────────────────────────
  private startShootout() {
    this.shootout = true; this.half = 5; this.clock = 0;
    for (const t of this.teams) this.setTactic(t.side, { flyGk: false });
    this.emit('penaltis', 0);
    this.nextPen();
  }
  private nextKicker(t: Team): Agent {
    const order = [...t.court.filter((a) => a.slot !== 0)].sort((a, b) => this.eff(b, 'fin') - this.eff(a, 'fin'));
    return order[t.pens.length % order.length];
  }
  private nextPen() {
    const [a, b] = this.teams;
    const ga = a.pens.filter(Boolean).length, gb = b.pens.filter(Boolean).length;
    const na = a.pens.length, nb = b.pens.length;
    const decided = na <= 5 && nb <= 5 ? ga > gb + (5 - nb) || gb > ga + (5 - na) : na === nb && ga !== gb;
    if (decided) return this.end();
    const side: Side = na <= nb ? 0 : 1;
    this.heat = 0.85;
    this.setRestart('penalti', side, this.dir(side) * (HALF_X - 6), 0, 2.2, true);
  }
  private penDone(shooter: Agent, ok: boolean) {
    this.teams[shooter.side].pens.push(ok);
    this.emit('cobranca', shooter.side, shooter.rp, undefined, ok);
    if (ok) shooter.celebrate = 1.5;
    this.nextPen();
  }

  // ───────────────────────── comissão técnica automática ─────────────────────────
  private coach(side: Side) {
    const t = this.teams[side], o = this.teams[1 - side];
    const ai = this.user !== side;
    if (this.shootout) return;
    if (t.tactic.autoSub || ai) {
      for (const a of t.court) {
        if (a.slot === 0 || this.ball.owner === a || this.restart?.taker === a || this.pilot?.active === a) continue;
        const e = a.rp.energy, cap = a.rp.p.energy;
        if (e > cap - 17 && e > 50) continue;
        const pos = this.slotPos(t, a.slot);
        const best = this.bench(t).filter((r) => r.p.pos !== 'GOL' && r.energy > e + 8).map((r) => ({ r, s: ovr(r.p, pos) * fit(r.p, pos) * (0.7 + 0.3 * r.energy / 100) })).sort((p, q) => q.s - p.s)[0];
        if (best && this.rng.chance(0.5)) { this.sub(side, a.rp.p.id, best.r.p.id); break; }
      }
    }
    if (!ai) return;
    const diff = t.score - o.score;
    const late = this.half === 2 && this.clock < 210;
    const want = late && diff < 0 && diff >= -3;
    if (want !== t.tactic.flyGk) this.setTactic(side, { flyGk: want, mentality: want ? 'ofensiva' : 'equilibrada' });
    if (diff <= -2 && t.timeouts > 0 && this.half <= 2 && this.clock < 700 && this.rng.chance(0.02)) this.askTimeout(side);
  }

  // ───────────────────────── posicionamento ─────────────────────────
  private assignMarks() {
    const poss = this.ball.owner?.side ?? this.ball.last;
    const def = this.teams[1 - poss], att = this.teams[poss];
    const free = new Set(att.court.filter((a) => a.slot !== 0 || att.tactic.flyGk));
    const gx = -this.dir(def.side) * HALF_X;
    // quem está mais perto do gol é marcado primeiro
    const order = [...free].sort((a, b) => d2(a.x, a.y, gx, 0) - d2(b.x, b.y, gx, 0));
    const ds = new Set(def.court.filter((a) => a.slot !== 0));
    for (const a of ds) a.mark = undefined;
    for (const m of order) {
      let best: Agent | undefined, bd = 1e9;
      for (const a of ds) { const c = d2(a.x, a.y, m.x + (gx - m.x) * 0.15, m.y * 0.85); if (c < bd) { bd = c; best = a; } }
      if (best) { best.mark = m; ds.delete(best); }
    }
  }

  private spot(a: Agent): [number, number] {
    const t = this.teams[a.side], d = this.dir(a.side), b = this.ball;
    const bu = b.x * d, bv = b.y * d;
    let [u, v] = SPOTS[t.tactic.formation][a.slot];
    const push = t.tactic.mentality === 'ofensiva' ? 2 : t.tactic.mentality === 'defensiva' ? -2 : 0;
    if (a.slot === 0) {
      if (t.tactic.flyGk && bu > -8) return [clamp(bu - 5, -4, 6), -clamp(bv * 0.4, -4, 4)];
      return [clamp(-18.6 + (bu + 20) * 0.16, -18.6, -13), clamp(bv * 0.12, -1.2, 1.2)];
    }
    // rodízio de movimentação: ninguém fica parado, e o 4-0 circula mais
    const w = t.tactic.formation === '4-0' ? 3.2 : 1.7;
    u += clamp(bu * 0.55, -9, 8) + push + Math.sin(this.time * 0.9 + a.slot * 1.9 + a.side) * w;
    v += Math.cos(this.time * 0.7 + a.slot * 2.3) * w * 0.75;
    // segundo pau: o homem do lado oposto fecha na trave
    if (bu > 8 && a.slot >= 3 && v * bv < 0) { u = 16.8; v = Math.sign(v) * 2.4; }
    // cobertura: sempre sobra um atrás da linha da bola
    if (a.slot === (t.tactic.formation === '4-0' ? 2 : 1)) u = Math.min(u, bu - 3);
    return [clamp(u, -17, 17.6), clamp(v, -9, 9)];
  }

  private targets() {
    const b = this.ball, r = this.restart;
    for (const t of this.teams) {
      const d = this.dir(t.side), ownX = -d * HALF_X;
      const attacking = r ? r.side === t.side : (b.owner?.side ?? (b.mode === 'passe' ? b.from?.side : b.last)) === t.side;
      let chaser: Agent | undefined;
      if (!r && !b.owner && b.mode !== 'chute') {
        const px = b.x + b.vx * 0.35, py = b.y + b.vy * 0.35;
        const pool = t.court.filter((a) => a.stun <= 0 && (a.slot !== 0 || d2(b.x, b.y, ownX, 0) < 6.5));
        chaser = b.mode === 'passe' && b.to?.side === t.side ? b.to : pool.reduce<Agent | undefined>((p, a) => (!p || d2(a.x, a.y, px, py) < d2(p.x, p.y, px, py) ? a : p), undefined);
        if (b.mode === 'passe' && b.to?.side !== t.side) chaser = undefined;
      }
      for (const a of t.court) {
        a.sprint = false;
        if (r?.shootout) { this.penSpots(a, r); continue; }
        if (r && r.taker === a) { a.tx = r.x - (r.kind === 'penalti' || r.kind === 'tiro10' ? d * clamp(r.wait, 0, 1.6) : 0); a.ty = r.y; a.sprint = true; continue; }
        if (r && (r.kind === 'penalti' || r.kind === 'tiro10')) {
          // todos atrás da linha da bola; o goleiro na linha
          if (a.slot === 0 && a.side !== r.side) { a.tx = ownX + d * 0.4; a.ty = 0; } else { const rd = this.dir(r.side); a.tx = r.x - rd * (5.2 + (a.slot % 3)); a.ty = -7.5 + a.slot * 3 + a.side * 1.5; }
          continue;
        }
        if (r?.kind === 'inicio') {
          const [u, v] = SPOTS[t.tactic.formation][a.slot];
          const um = a.slot === 0 ? -18.5 : Math.min(-1.2, u * 0.5 - (attacking ? 2 : 4.5));
          a.tx = d * um; a.ty = d * v * 0.75; continue;
        }
        if (a.slot === 0 && !(t.tactic.flyGk && attacking)) { this.keeperTarget(a, attacking); continue; }
        if (a === b.owner) { this.carry(a); continue; }
        if (a === chaser) { a.tx = b.x + b.vx * 0.3; a.ty = b.y + b.vy * 0.3; a.sprint = true; continue; }
        if (attacking) {
          const [u, v] = this.spot(a);
          a.tx = u * d; a.ty = v * d;
          // corta para o espaço quando está muito marcado
          a.sprint = Math.abs(a.tx - a.x) > 5;
        } else this.defendTarget(a, t, ownX, d);
        if (r && a.side !== r.side) {
          const q = d2(a.tx, a.ty, r.x, r.y);
          if (q < 5) { const dx = ownX - r.x, dy = -r.y, l = Math.hypot(dx, dy) || 1; a.tx = r.x + (dx / l) * 5 + (dy / l) * (a.slot - 2.5) * 0.8; a.ty = r.y + (dy / l) * 5 - (dx / l) * (a.slot - 2.5) * 0.8; }
        }
      }
    }
  }
  private penSpots(a: Agent, r: Restart) {
    const d = this.dir(r.side);
    if (a === r.taker) { a.tx = r.x - d * clamp(r.wait * 1.4, 0, 2); a.ty = 0; } else if (a.slot === 0) { a.tx = a.side === r.side ? d * 6 : d * (HALF_X - 0.3); a.ty = a.side === r.side ? 8 : Math.sin(this.time * 5) * 0.4; } else { a.tx = d * -0.6; a.ty = (a.side ? 1 : -1) * (1.2 + a.slot * 0.9); }
  }

  private defendTarget(a: Agent, t: Team, ownX: number, d: 1 | -1) {
    const b = this.ball, m = a.mark;
    const near = b.owner && b.owner.side !== a.side;
    const line = t.tactic.press === 'alta' ? 16 : t.tactic.press === 'meia' ? 1.5 : -5;
    let x: number, y: number;
    if (!m) { x = ownX + d * 5; y = b.y * 0.4; } else {
      const on = m === b.owner;
      // quem prende a bola demais recebe a marcação em cima, em qualquer lugar da quadra
      const hunt = on && this.pilot?.side === m.side && this.time - this.heldSince > 2.5;
      if (hunt) { a.tx = m.x; a.ty = m.y; a.sprint = true; return; }
      const k = on ? 0.09 : 0.2;
      x = m.x + (ownX - m.x) * k; y = m.y + (0 - m.y) * k;
      if (!on) { x += (b.x - x) * 0.12; y += (b.y - y) * 0.12; }
      a.sprint = on || Math.abs((m.x - a.x)) > 4;
    }
    // altura da marcação: recua até a linha combinada
    const u = Math.min(x * d, line + (near && m === b.owner ? 1.5 : 0));
    a.tx = clamp(u, -18.5, 18.5) * d; a.ty = clamp(y, -9.6, 9.6);
  }

  private keeperTarget(a: Agent, attacking: boolean) {
    const d = this.dir(a.side), b = this.ball, gx = -d * HALF_X;
    if (attacking) { const [u, v] = this.spot(a); a.tx = u * d; a.ty = v * d; if (b.owner === a) { a.tx = a.x; a.ty = a.y; } return; }
    if (b.mode === 'chute' && b.from?.side !== a.side) {
      const tt = Math.abs((a.x - b.x) / (b.vx || 1));
      a.tx = a.x; a.ty = clamp(b.y + b.vy * tt, -1.9, 1.9); a.sprint = true; return;
    }
    const dist = d2(b.x, b.y, gx, 0), out = clamp(dist < 8 ? 2.3 - dist * 0.1 : 1.1, 0.7, 2.4);
    a.tx = gx + ((b.x - gx) / (dist || 1)) * out; a.ty = clamp((b.y / (dist || 1)) * out * 1.3, -1.6, 1.6);
    if (!b.owner && b.mode === 'solta' && dist < 4) { a.tx = b.x; a.ty = b.y; a.sprint = true; }
  }

  /** Condução: escolhe a direção com mais avanço e menos marcação. */
  private carry(a: Agent) {
    const d = this.dir(a.side), gx = d * HALF_X, opp = this.teams[1 - a.side].court;
    let best = -1e9;
    const base = Math.atan2(-a.y, gx - a.x);
    for (let i = -3; i <= 3; i++) {
      const ang = base + i * 0.5, x = a.x + Math.cos(ang) * 2.6, y = a.y + Math.sin(ang) * 2.6;
      if (Math.abs(x) > 19 || Math.abs(y) > 9.4) continue;
      let s = Math.cos(i * 0.5) * 0.9;
      for (const o of opp) { const q = d2(o.x, o.y, x, y); if (q < 3) s -= (3 - q) * 0.55; }
      if (s > best) { best = s; a.tx = x; a.ty = y; }
    }
    a.sprint = best > 0.4;
  }

  private move(a: Agent, dt: number) {
    a.stun = Math.max(0, a.stun - dt); a.cool = Math.max(0, a.cool - dt); a.kick = Math.max(0, a.kick - dt);
    a.feint = Math.max(0, a.feint - dt); a.feintCool = Math.max(0, a.feintCool - dt);
    a.dive = Math.max(0, a.dive - dt); a.celebrate = Math.max(0, a.celebrate - dt);
    const max = (3.6 + a.rp.p.a.vel * 0.034) * (0.86 + 0.14 * a.rp.energy / 100) * (a.sprint ? 1 : 0.72) * (this.ball.owner === a ? 0.88 : 1) * (a.stun > 0 ? 0.15 : 1) * (a.feint > 0 ? 1.3 : 1) * (this.pilot && this.pilot.side !== a.side ? LEVELS[this.pilot.level][1] : 1);
    const dx = a.tx - a.x, dy = a.ty - a.y, l = Math.hypot(dx, dy);
    const v = Math.min(max, l * 4);
    const wx = l > 0.05 ? (dx / l) * v : 0, wy = l > 0.05 ? (dy / l) * v : 0;
    const mine = this.pilot?.active === a;
    if (mine && a.sprint && this.phase === 'bola') a.rp.energy = Math.max(8, a.rp.energy - dt * 0.35);
    const k = Math.min(1, dt * (mine ? 11 : 7));
    a.vx += (wx - a.vx) * k; a.vy += (wy - a.vy) * k;
    a.x += a.vx * dt; a.y += a.vy * dt;
    for (const t of this.teams) for (const o of t.court) if (o !== a) {
      const q = d2(o.x, o.y, a.x, a.y);
      if (q < 0.7 && q > 0.001) { const p = (0.7 - q) * 0.5; a.x += ((a.x - o.x) / q) * p; a.y += ((a.y - o.y) / q) * p; }
    }
    if (mine) { a.x = clamp(a.x, -20.6, 20.6); a.y = clamp(a.y, -10.6, 10.6); }
    const sp = Math.hypot(a.vx, a.vy);
    // o goleiro anda de lado, sempre de frente para a bola
    const want = sp > 1 && a.slot !== 0 ? Math.atan2(a.vy, a.vx) : Math.atan2(this.ball.y - a.y, this.ball.x - a.x);
    let df = want - a.face;
    while (df > Math.PI) df -= 2 * Math.PI;
    while (df < -Math.PI) df += 2 * Math.PI;
    a.face += df * Math.min(1, dt * 9);
  }
  /** Coloca todos direto nos lugares (começo de período). */
  private snap() { this.assignMarks(); this.targets(); for (const t of this.teams) for (const a of t.court) { a.x = a.tx; a.y = a.ty; a.vx = a.vy = 0; a.face = this.dir(t.side) > 0 ? 0 : Math.PI; } }

  // ───────────────────────── bola rolando ─────────────────────────
  private play(dt: number) {
    const b = this.ball;
    if (b.owner) {
      const a = b.owner;
      b.last = a.side; b.z = 0;
      const k = Math.min(1, dt * 16);
      b.x += (a.x + Math.cos(a.face) * 0.45 - b.x) * k; b.y += (a.y + Math.sin(a.face) * 0.45 - b.y) * k;
      this.contest(a);
      if (b.owner !== a || this.phase !== 'bola') return;
      if (this.pilot?.side !== a.side) { if (this.time >= this.decideAt) this.decide(a); return; }
      if (this.runAct(a)) return;
      if (this.holding(a)) { if (this.time - this.heldSince > FOUR) this.decide(a); return; }
      // conduzida para fora, ou para dentro do gol
      if (Math.abs(b.x) > HALF_X && Math.abs(b.y) < GOAL_Y && Math.sign(b.x) === this.dir(a.side)) this.goal(a);
      else if (Math.abs(b.x) > HALF_X || Math.abs(b.y) > HALF_Y) this.out(a.side, b.x, b.y);
      return;
    }
    const px = b.x, py = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.z > 0 || b.vz > 0) { b.vz -= G * dt; if (b.z <= 0) { b.z = 0; b.vz = b.vz < -2 ? -b.vz * 0.4 : 0; } }
    const sp = Math.hypot(b.vx, b.vy);
    if (b.z < 0.05 && sp > 0 && b.mode !== 'chute') { const n = Math.max(0, sp - FRICTION * dt) / sp; b.vx *= n; b.vy *= n; }
    if (b.mode === 'chute') this.shotFlight(px, py);
    else this.looseBall();
    if (this.phase !== 'bola' || b.owner) return;
    if (Math.abs(b.x) > HALF_X || Math.abs(b.y) > HALF_Y) this.out(b.last, b.x, b.y);
  }

  private heldSince = 0;
  private take(a: Agent) {
    const b = this.ball;
    if (b.mode === 'passe' && b.from) {
      if (a.side === b.from.side) { this.teams[a.side].st.passOk++; b.assist = b.from === a ? null : b.from; } else { b.assist = null; a.rp.steals += 0.35; }
    } else if (a.side !== b.last) b.assist = null;
    b.owner = a; b.mode = 'solta'; b.vx = b.vy = b.vz = 0; b.z = 0; b.last = a.side; b.to = null;
    this.heldSince = this.time;
    this.decideAt = this.time + (a.slot === 0 ? 0.8 : this.rng.range(0.25, 0.65));
  }

  private looseBall() {
    const b = this.ball;
    if (b.z > 1.3) return;
    let best: Agent | undefined, bd = 0.75;
    for (const t of this.teams) for (const a of t.court) {
      if (a.stun > 0 || (a === b.from && this.time < b.freeAt)) continue;
      const q = d2(a.x, a.y, b.x, b.y);
      if (q >= bd) continue;
      if (b.mode === 'passe' && a.side !== b.from?.side) {
        // interceptação: uma tentativa por defensor em cada passe
        if (b.tried.has(a)) continue;
        b.tried.add(a);
        if (!this.rng.chance(clamp(0.42 + (this.eff(a, 'mar') - this.eff(b.from!, 'pas')) / 130 + 0.12, 0.08, 0.75))) continue;
      }
      best = a; bd = q;
    }
    if (best) this.take(best);
  }

  private contest(a: Agent) {
    const opp = this.teams[1 - a.side].court;
    for (const o of opp) {
      // o jogador da pessoa só dá o bote quando ela aperta
      if (o === this.pilot?.active) continue;
      if (o.cool > 0 || o.stun > 0 || d2(o.x, o.y, a.x, a.y) > 0.95) continue;
      o.cool = 0.75;
      if (this.holding(a)) continue; // goleiro com a bola na mão
      this.challenge(o, a);
      return;
    }
  }
  /** Disputa entre o marcador `o` e o dono da bola `a`: rouba, faz falta ou é driblado. */
  private challenge(o: Agent, a: Agent, bonus = 0, foulK = 1) {
    const r = this.rng.next();
    const win = clamp(0.27 + bonus + (this.eff(o, 'mar') - this.eff(a, 'dri')) / 130, 0.07, 0.62) * (a.feint > 0 ? 0.3 : 1);
    const inBox = this.dir(a.side) * a.x > HALF_X - AREA && Math.abs(a.y) < 6.3;
    const foulP = foulK * (inBox ? 0.25 : 1) * (0.18 + (this.teams[o.side].tactic.press === 'alta' ? 0.03 : 0)) * (this.teams[o.side].fouls >= 5 ? 0.45 : 1);
    if (r < win) {
      o.rp.steals++;
      const b = this.ball;
      if (this.rng.chance(0.65)) { b.assist = null; this.take(o); if (this.rng.chance(0.15)) this.emit('desarme', o.side, o.rp, a.rp); } else { b.owner = null; b.mode = 'solta'; b.from = a; b.freeAt = this.time + 0.5; const g = this.rng.range(0, 6.28); b.vx = Math.cos(g) * 5; b.vy = Math.sin(g) * 5; b.last = this.rng.chance(0.5) ? o.side : a.side; }
      a.stun = 0.35;
    } else if (r < win + foulP) this.foul(o, a);
    else o.stun = this.rng.range(0.25, 0.6);
  }

  /** Qualidade da finalização de um ponto da quadra, de 0 a 1. */
  private shotQ(side: Side, x: number, y: number) {
    const gx = this.dir(side) * HALF_X, dist = d2(x, y, gx, 0);
    const wide = Math.abs(Math.atan2(y, Math.abs(gx - x) + 0.01));
    return Math.exp(-Math.max(0, dist - 2.5) / 7) * clamp(1.15 - wide * 0.75, 0.05, 1);
  }
  private blockers(a: Agent, tx: number, ty: number, w: number) {
    let n = 0;
    for (const o of this.teams[1 - a.side].court) if (o.slot !== 0 && segDist(o.x, o.y, a.x, a.y, tx, ty) < w) n++;
    return n;
  }

  private bestPass(a: Agent, forced = false) {
    const t = this.teams[a.side], opp = this.teams[1 - a.side].court, d = this.dir(a.side);
    let best: { to: Agent; s: number } | undefined;
    for (const m of t.court) {
      if (m === a) continue;
      const dist = d2(a.x, a.y, m.x, m.y);
      if (dist < 2 || (forced && m.slot === 0 && t.court.length > 2 && dist > 14)) continue;
      let lane = 3, open = 4;
      for (const o of opp) { if (d2(o.x, o.y, a.x, a.y) > 0.8) lane = Math.min(lane, segDist(o.x, o.y, a.x, a.y, m.x, m.y)); open = Math.min(open, d2(o.x, o.y, m.x, m.y)); }
      let s = 0.38 * Math.min(lane, 1.8) / 1.8 + 0.16 * open / 4 + ((m.x - a.x) * d) / 90 + this.shotQ(a.side, m.x, m.y) * 0.55 - Math.max(0, dist - 12) * 0.02;
      if (lane < 0.5) s -= 0.25;
      if (m.slot === 0) s -= t.tactic.flyGk ? 0.05 : 0.3;
      s += this.rng.gauss() * (0.14 - this.eff(a, 'pas') * 0.0011);
      if (!best || s > best.s) best = { to: m, s };
    }
    return best;
  }

  private decide(a: Agent) {
    const t = this.teams[a.side], gx = this.dir(a.side) * HALF_X;
    const gkHold = a.slot === 0;
    const q = this.shotQ(a.side, a.x, a.y);
    const men = t.tactic.mentality === 'ofensiva' ? 0.03 : t.tactic.mentality === 'defensiva' ? -0.03 : 0;
    const shot = q * (0.62 + this.eff(a, 'fin') / 210) - this.blockers(a, gx, 0, 0.55) * 0.17 + men + this.rng.gauss() * 0.06;
    // gol vazio: com o goleiro-linha adiantado, arrisca de longe
    const ok = this.keeper(this.teams[1 - a.side]);
    const empty = !ok || d2(ok.x, ok.y, gx, 0) > 9;
    if (empty && this.blockers(a, gx, 0, 0.5) === 0 && this.rng.chance(0.5)) return this.shoot(a, 0);
    if (!gkHold && shot > 0.2) return this.shoot(a, 0);
    const p = this.bestPass(a);
    let press = 9;
    for (const o of this.teams[1 - a.side].court) press = Math.min(press, d2(o.x, o.y, a.x, a.y));
    const carry = gkHold ? -1 : 0.4 + (this.eff(a, 'dri') - 75) / 160 + (press > 2.5 ? 0.14 : press < 1.3 ? -0.1 : 0) + this.rng.gauss() * 0.07;
    if (p && p.s > carry) return this.pass(a, p.to);
    this.decideAt = this.time + this.rng.range(0.25, 0.55);
  }

  private pass(a: Agent, m: Agent) {
    const b = this.ball, t = this.teams[a.side];
    t.st.passes++;
    const lead = 0.35, dist0 = d2(a.x, a.y, m.x, m.y);
    const err = (1.05 - this.eff(a, 'pas') / 100) * dist0 * 0.24;
    const tx = clamp(m.x + m.vx * lead, -19.4, 19.4) + this.rng.gauss() * err, ty = clamp(m.y + m.vy * lead, -9.6, 9.6) + this.rng.gauss() * err;
    const dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy) || 1, v = Math.sqrt(49 + 2 * FRICTION * l) + l * 0.25;
    b.owner = null; b.mode = 'passe'; b.from = a; b.to = m; b.vx = (dx / l) * v; b.vy = (dy / l) * v; b.vz = 0; b.tried.clear(); b.freeAt = this.time + 0.45;
    // passe por cima quando a linha está fechada
    if (l > 9 && this.blockers(a, tx, ty, 0.6) > 0) b.vz = (G * (l / v)) / 2 * 0.9;
    a.kick = 0.3; a.face = Math.atan2(dy, dx);
  }

  /** `aim`: a pessoa escolhe o canto (y do direcional) e a força. Sem mirar, vai no canto mais longe do goleiro. */
  private shoot(a: Agent, bonus: number, aim?: { y: number; power: number }) {
    const b = this.ball, t = this.teams[a.side], gx = this.dir(a.side) * HALF_X;
    const dist = d2(b.x, b.y, gx, 0), fin = this.eff(a, 'fin');
    let press = 9;
    for (const o of this.teams[1 - a.side].court) press = Math.min(press, d2(o.x, o.y, a.x, a.y));
    // força demais tira a pontaria
    const err = (0.42 + dist * 0.095) * (1.75 - fin / 100) * (press < 1.2 && !bonus ? 1.25 : 1) * (1 - bonus * 0.5) * (aim ? 0.75 + Math.max(0, aim.power - 0.75) * 2.2 : 1);
    const gk = this.keeper(this.teams[1 - a.side]), free = aim && Math.abs(aim.y) < 0.25;
    const corner = !aim ? (this.rng.chance(0.5) ? 1 : -1) * this.rng.range(0.55, 1.35) : free ? (gk && gk.y > 0 ? -1 : 1) * 0.9 : Math.sign(aim.y) * (0.7 + Math.min(1, Math.abs(aim.y)) * 0.55);
    const ty = corner + this.rng.gauss() * err, tz = Math.max(0.05, (aim ? 0.15 + aim.power * 1.45 : this.rng.pick([0.15, 0.4, 1.1, 1.6])) + this.rng.gauss() * err * 0.5);
    const v = aim ? (17 + fin * 0.09) * (0.72 + aim.power * 0.42) : 17 + fin * 0.09 + this.rng.range(-2, 2), dx = gx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy) || 1, T = l / v;
    b.owner = null; b.mode = 'chute'; b.from = a; b.to = null; b.vx = (dx / l) * v; b.vy = (dy / l) * v; b.z = 0.1; b.vz = tz / T + (G * T) / 2; b.tried.clear(); b.last = a.side;
    a.kick = 0.4; a.face = Math.atan2(dy, dx);
    if (!this.shootout) { t.st.shots++; a.rp.shots++; }
    this.heat = Math.min(1, this.heat + 0.18);
  }

  private shotFlight(px: number, _py: number) {
    const b = this.ball, s = b.from!, def = this.teams[1 - s.side], end = this.dir(s.side), gx = end * HALF_X;
    for (const o of def.court) {
      if (b.tried.has(o)) continue;
      if (o.slot === 0) {
        // a bola passou pela linha do goleiro
        if ((o.x - px) * end > 0 && (o.x - b.x) * end > 0 && Math.abs(b.x) < HALF_X) continue;
        if ((o.x - px) * end <= 0 && d2(o.x, o.y, gx, 0) > 4) continue;
        b.tried.add(o);
        const dy = b.y - o.y, d = Math.hypot(dy, Math.max(0, b.z - 1.1) * 0.8);
        const T = d2(o.x, o.y, s.x, s.y) / Math.hypot(b.vx, b.vy);
        o.dive = 0.7; o.diveDir = Math.sign(dy) || 1;
        const goalBound = Math.abs(b.y + b.vy * ((gx - b.x) / b.vx)) < GOAL_Y + 0.05;
        let p = clamp((0.7 + (this.eff(o, 'gol') - 70) / 95) * Math.exp(-((d / 1.45) ** 2)) * clamp(0.72 + T * 0.75, 0.6, 1.25), 0, 0.95);
        // em pênalti e tiro livre, a pessoa escolhe o canto do goleiro com o direcional
        const guess = this.spotKick && this.pilot?.side === o.side && Math.abs(this.pilot.my) > 0.4 ? Math.sign(this.pilot.my) : 0;
        if (guess) { p = guess === o.diveDir ? clamp(p * 1.7, 0, 0.85) : p * 0.25; o.diveDir = guess; }
        if (goalBound && this.rng.chance(p)) return this.save(o);
      } else if (b.z < 1.2 && d2(o.x, o.y, b.x, b.y) < 0.6) {
        b.tried.add(o);
        if (this.shootout || !this.rng.chance(0.42)) continue;
        if (this.rng.chance(0.3)) this.emit('bloqueio', o.side, o.rp, s.rp);
        this.deflect(o);
        return;
      }
    }
    if ((b.x - gx) * end < 0) { if (Math.abs(b.y) > HALF_Y) b.mode = 'solta'; return; }
    const k = (gx - px) / (b.x - px || 1), y = _py + (b.y - _py) * k, ay = Math.abs(y);
    if (ay < GOAL_Y - 0.06 && b.z < GOAL_Z - 0.06) return this.goal(s);
    if (ay < GOAL_Y + 0.1 && b.z < GOAL_Z + 0.1) {
      this.emit('trave', s.side, s.rp); this.heat = Math.min(1, this.heat + 0.35);
      b.x = gx - end * 0.3; b.vx *= -0.35; b.vy = this.rng.range(-5, 5); b.vz = 0; b.mode = 'solta'; b.from = null; b.assist = null;
      if (this.shootout) return this.penDone(s, false);
      if (this.clock <= 0) this.endHalf();
      return;
    }
    if (this.shootout) return this.penDone(s, false);
    if (this.rng.chance(0.4)) this.emit('fora', s.side, s.rp);
    b.mode = 'solta';
    if (this.clock <= 0) return this.endHalf();
    this.out(s.side, gx, y);
  }

  private deflect(o: Agent) {
    const b = this.ball, g = Math.atan2(b.vy, b.vx) + Math.PI + this.rng.range(-1.9, 1.9), v = this.rng.range(3, 9);
    b.mode = 'solta'; b.vx = Math.cos(g) * v; b.vy = Math.sin(g) * v; b.vz = 0; b.last = o.side; b.assist = null; b.from = o; b.freeAt = this.time + 0.3;
    if (this.clock <= 0 && !this.shootout) this.endHalf();
  }
  private save(k: Agent) {
    const b = this.ball, s = b.from!;
    if (this.shootout) return this.penDone(s, false);
    this.teams[s.side].st.onTarget++; this.teams[k.side].st.saves++; k.rp.saves++;
    this.heat = Math.min(1, this.heat + 0.2);
    this.emit('defesa', k.side, k.rp, s.rp);
    if (this.clock <= 0) { b.mode = 'solta'; return this.endHalf(); }
    if (this.rng.chance(0.5)) { b.last = k.side; b.mode = 'solta'; b.assist = null; this.take(k); this.decideAt = this.time + 0.9; } else if (this.rng.chance(0.45)) { const e = Math.sign(k.x); b.last = k.side; this.out(k.side, e * HALF_X, k.diveDir); } else this.deflect(k);
  }

  private goal(s: Agent) {
    const b = this.ball;
    if (this.shootout) return this.penDone(s, true);
    const t = this.teams[s.side], o = this.teams[1 - s.side], as = b.assist && b.assist !== s && b.assist.side === s.side ? b.assist.rp : undefined;
    t.score++; t.st.onTarget++; s.rp.goals++; if (as) as.assists++;
    this.heat = 1;
    s.celebrate = 3; for (const m of t.court) if (m !== s) m.celebrate = 2.2;
    this.emit('gol', s.side, s.rp, as);
    // quem sofre gol com um a menos volta a ter cinco
    if (o.shortFor > 0 && t.court.length > o.court.length) this.restorePlayer(o);
    if (this.clock <= 0) return this.endHalf();
    this.setRestart('inicio', o.side, 0, 0, 3.4);
    // a bola fica na rede durante a comemoração
    b.x = this.dir(s.side) * (HALF_X + 0.6); b.y = clamp(b.y, -1.2, 1.2);
  }
}
