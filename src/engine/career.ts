import { CLUB, CLUBS } from '../data/clubs';
import type { MatchSim } from './match/sim';
import { bestFive, fixFive, freeNum, makePlayer, makeSquad, ovr, strength, value, wageFor } from './players';
import { Rng, clamp } from './rng';
import { buildSlots, compName, ensureFixtures, quickResult, roundRobin, STAGE_NAME, table, tieWinner, winnerOf } from './season';
import type { Attrs, Career, Div, Fixture, News, Player, Pos, Squad, Training } from './types';

export const MIN_SQUAD = 9, MAX_SQUAD = 22;
export const divOf = (c: Pick<Career, 'divs'>, id: string): Div => (c.divs.ouro.includes(id) ? 'ouro' : 'prata');
export const mySquad = (c: Career) => c.squads[c.clubId];
export const today = (c: Career) => (c.slots[c.slotIndex] ?? c.slots[c.slots.length - 1]).date;
/** Sorteio do dia: depende só do save, então recarregar não muda o resultado. */
const rngFor = (c: Career, salt: number) => new Rng(c.seed * 31 + c.season * 7919 + c.slotIndex * 104729 + salt);

export function newCareer(coach: string, clubId: string, seed: number, season = 2026): Career {
  const r = new Rng(seed);
  let id = 1;
  const squads: Record<string, Squad> = {};
  for (const club of CLUBS) squads[club.id] = makeSquad(r, club, () => id++);
  const c: Career = {
    version: 1, seed, coach: coach.trim() || 'Professor', clubId, season, slotIndex: 0, slots: buildSlots(season),
    divs: { ouro: CLUBS.filter((x) => x.div === 'ouro').map((x) => x.id), prata: CLUBS.filter((x) => x.div === 'prata').map((x) => x.id) },
    squads, fixtures: [], money: 0, board: 60, fans: 60, training: 'equilibrado', ticket: 25, sponsorOffers: [], market: [], offers: [], news: [], nextId: id, history: [], ledger: [],
  };
  squads[clubId].tactic.autoSub = true;
  c.money = budgetFor(c, clubId);
  startSeason(c, r);
  addNews(c, 'clube', `${c.coach} assume o ${CLUB[clubId].name}`, `O novo técnico foi apresentado em ${CLUB[clubId].city}. A meta da diretoria é ${goalText(c)}.`);
  return c;
}
const budgetFor = (c: Career, id: string) => Math.round((Math.pow(1.13, CLUB[id].str - 64) * 260_000 * (divOf(c, id) === 'ouro' ? 1.2 : 1)) / 1000) * 1000;

function startSeason(c: Career, r: Rng) {
  c.slots = buildSlots(c.season); c.slotIndex = 0; c.fixtures = []; c.offers = []; c.seasonOver = undefined; c.press = undefined;
  for (const div of ['ouro', 'prata'] as Div[]) roundRobin(c.divs[div], r).forEach((g, i) => {
    const slot = c.slots.findIndex((s) => s.comp === 'liga' && s.stage === 'fase' && s.round === i + 1);
    g.forEach(([home, away], n) => c.fixtures.push({ id: `${slot}-${div}${n}`, comp: 'liga', div, stage: 'fase', round: i + 1, home, away }));
  });
  c.market = Array.from({ length: 14 }, () => makePlayer(r, c.nextId++, r.pick<Pos>(['GOL', 'FIX', 'FIX', 'ALA', 'ALA', 'ALA', 'PIV', 'PIV']), r.range(60, 75)));
  c.sponsor = undefined;
  const k = CLUB[c.clubId].str;
  c.sponsorOffers = r.shuffle(['Quadra Forte', 'Café Serrano', 'Banco Prumo', 'Tintas Aurora', 'Mercado Estação', 'Rede Voltagem']).slice(0, 3).map((name, i) => {
    const base = Math.pow(1.1, k - 64) * 9000, safe = [1.35, 1, 0.55][i];
    return { name, perMatch: Math.round((base * safe) / 100) * 100, perWin: Math.round((base * (1.9 - safe) * 1.5) / 100) * 100 };
  });
  ensureFixtures(c, 0);
}

/** Meta da diretoria conforme a força do elenco dentro da divisão. */
export function goalRank(c: Career): number {
  const div = divOf(c, c.clubId);
  const pos = [...c.divs[div]].sort((a, b) => CLUB[b].str - CLUB[a].str).indexOf(c.clubId) + 1;
  return pos <= 4 ? 4 : pos <= 8 ? 8 : pos <= 12 ? 12 : 14;
}
export function goalText(c: Career) {
  const g = goalRank(c);
  return g === 4 ? 'terminar entre os quatro primeiros e ir direto às quartas' : g === 8 ? 'ficar entre os oito primeiros' : g === 12 ? 'chegar aos playoffs' : 'escapar das duas últimas posições';
}

export function addNews(c: Career, kind: News['kind'], title: string, body: string, extra: Partial<News> = {}) {
  c.news.unshift({ id: c.nextId++, date: today(c), kind, title, body, ...extra });
  if (c.news.length > 60) c.news.length = 60;
}
function cash(c: Career, label: string, v: number) {
  v = Math.round(v);
  if (!v) return;
  c.money += v;
  c.ledger.unshift({ date: today(c), label, value: v });
  if (c.ledger.length > 80) c.ledger.length = 80;
}

// ───────────────────────── dia de jogo ─────────────────────────
export const slotFixtures = (c: Career, idx = c.slotIndex) => c.fixtures.filter((f) => f.id.startsWith(`${idx}-`));
export const myFixture = (c: Career, idx = c.slotIndex) => slotFixtures(c, idx).find((f) => f.home === c.clubId || f.away === c.clubId);
export function attendance(c: Career, f: Fixture): number {
  const club = CLUB[f.home], r = new Rng(c.seed + c.slotIndex * 13 + club.cap);
  const mine = f.home === c.clubId;
  const hype = 0.42 + (mine ? c.fans : 60) / 260 + (CLUB[f.away].str - 66) / 80 + (f.stage === 'final' ? 0.4 : f.stage !== 'fase' ? 0.2 : 0);
  const price = mine ? clamp(1.35 - c.ticket / 70, 0.25, 1.25) : 1;
  return Math.round(club.cap * clamp(hype * price + r.range(-0.05, 0.05), 0.08, 1));
}

/** Passa o resultado da partida ao vivo para a carreira. */
export function applyMatch(c: Career, f: Fixture, m: MatchSim) {
  f.score = m.score;
  const extra = m.events.filter((e) => e.type === 'gol' && e.half > 2);
  if (m.half > 2) f.extra = [extra.filter((e) => e.side === 0).length, extra.filter((e) => e.side === 1).length];
  if (m.shootout) f.pens = [m.teams[0].pens.filter(Boolean).length, m.teams[1].pens.filter(Boolean).length];
  f.goals = m.events.filter((e) => e.type === 'gol').map((e) => ({ side: e.side, min: e.min, playerId: e.p!, assistId: e.p2 }));
  const r = rngFor(c, 5);
  for (const t of m.teams) {
    const sq = c.squads[t.squad.clubId];
    for (const x of t.roster) {
      if (x.secs <= 0) continue;
      const p = sq.players.find((q) => q.id === x.p.id);
      if (!p) continue;
      p.apps++; p.goals += x.goals; p.assists += x.assists; p.ratingSum += x.rating; p.form = p.form * 0.6 + x.rating * 0.4;
      p.energy = Math.round(x.energy);
      booked(c, p, x.yellow, x.red, sq.clubId);
      if (r.chance(0.012 + (x.energy < 40 ? 0.03 : 0))) hurt(c, p, r, sq.clubId);
    }
  }
}
function booked(c: Career, p: Player, y: number, red: boolean, clubId: string) {
  const before = Math.floor(p.yellows / 3);
  p.yellows += y;
  if (red) { p.reds++; p.suspended = -1; } else if (Math.floor(p.yellows / 3) > before) p.suspended = -1;
  if (p.suspended === -1 && clubId === c.clubId) addNews(c, 'elenco', `${p.name} está suspenso`, red ? 'Foi expulso e cumpre um jogo de suspensão.' : 'Recebeu o terceiro cartão amarelo e fica fora do próximo jogo.', { playerId: p.id });
}
function hurt(c: Career, p: Player, r: Rng, clubId: string) {
  const [what, n] = r.pick([['entorse no tornozelo', 2], ['lesão muscular na coxa', 3], ['pancada no joelho', 1], ['dores na virilha', 1], ['lesão no joelho', 5]] as [string, number][]);
  p.injured = -n;
  if (clubId === c.clubId) addNews(c, 'elenco', `${p.name} se machucou`, `O departamento médico confirmou ${what}. ${n === 1 ? 'Fica fora de um jogo.' : `Fica fora de ${n} jogos.`}`, { playerId: p.id });
}

/** Fecha a data: demais jogos, finanças, treino, notícias e chaves. Chamar depois de `applyMatch`, se houve jogo. */
export function closeSlot(c: Career) {
  const r = rngFor(c, 1), slot = c.slots[c.slotIndex], games = slotFixtures(c), mine = myFixture(c);
  for (const f of games) {
    if (f.score) continue;
    for (const id of [f.home, f.away]) c.squads[id].five = bestFive(c.squads[id]);
    quickResult(c, f, r);
    for (const side of [0, 1] as const) quickStats(c, f, side, r);
  }
  for (const f of games) for (const id of [f.home, f.away]) for (const p of c.squads[id].players) {
    // quem cumpriu a data desconta um jogo; negativo é punição ou lesão nova, que começa a contar agora
    p.suspended = p.suspended < 0 ? 1 : Math.max(0, p.suspended - 1);
    p.injured = p.injured < 0 ? -p.injured : Math.max(0, p.injured - 1);
  }
  finances(c, mine, r);
  if (mine) reactions(c, mine, r);
  const nxt = c.slots[c.slotIndex + 1];
  const days = nxt ? (Date.parse(nxt.date) - Date.parse(slot.date)) / 864e5 : 14;
  train(c, days, r);
  for (const s of Object.values(c.squads)) for (const p of s.players) {
    const k = s.clubId === c.clubId ? (c.training === 'descanso' ? 1.35 : c.training === 'fisico' ? 0.85 : 1) : 1;
    p.energy = Math.round(clamp(p.energy + days * 6.2 * k, 0, 100));
  }
  marketMoves(c, r);
  headlines(c, slot, r);
  c.slotIndex++;
  if (c.slotIndex >= c.slots.length) { c.slotIndex = c.slots.length - 1; closeSeason(c, r); return; }
  ensureFixtures(c, c.slotIndex);
  const me = mySquad(c); me.five = fixFive(me);
  if (c.board <= 0) c.seasonOver = { champion: '', cup: '', pos: 0, promoted: [], relegated: [], fired: true };
}

function quickStats(c: Career, f: Fixture, side: 0 | 1, r: Rng) {
  const s = c.squads[side ? f.away : f.home], [a, b] = side ? [f.score![1], f.score![0]] : f.score!;
  const used = [...s.five, ...s.players.filter((p) => !s.five.includes(p.id) && p.pos !== 'GOL' && p.injured <= 0 && p.suspended <= 0).slice(0, 5).map((p) => p.id)];
  for (const id of used) {
    const p = s.players.find((q) => q.id === id)!;
    const g = f.goals!.filter((x) => x.side === side && x.playerId === id).length, as = f.goals!.filter((x) => x.side === side && x.assistId === id).length;
    const rating = clamp(6.2 + Math.sign(a - b) * 0.4 + g * 0.85 + as * 0.5 + r.gauss() * 0.4 - (p.pos === 'GOL' ? (b - 3) * 0.15 : 0), 3, 10);
    p.apps++; p.goals += g; p.assists += as; p.ratingSum += rating; p.form = p.form * 0.6 + rating * 0.4; p.energy = Math.max(35, p.energy - r.int(12, 28));
    booked(c, p, r.chance(0.07) ? 1 : 0, r.chance(0.006), s.clubId);
    if (r.chance(0.01)) hurt(c, p, r, s.clubId);
  }
}

function finances(c: Career, f: Fixture | undefined, r: Rng) {
  const wages = mySquad(c).players.reduce((a, p) => a + p.wage, 0);
  if (c.slots[c.slotIndex].comp === 'liga') cash(c, 'Salários da semana', -wages / 4);
  if (!f) return;
  if (f.home === c.clubId) { const n = attendance(c, f); cash(c, `Bilheteria: ${n.toLocaleString('pt-BR')} pessoas`, n * c.ticket * 0.55); }
  if (c.sponsor) { cash(c, `Patrocínio ${c.sponsor.name}`, c.sponsor.perMatch); if (iWon(c, f) === 'vitoria') cash(c, 'Bônus por vitória', c.sponsor.perWin); }
  const adv = f.comp === 'copa' || f.leg === 2 ? tieWinner(c, f) === c.clubId : false;
  if (adv) cash(c, `Prêmio: ${STAGE_NAME[f.stage]} da ${compName(f)}`, ({ '32avos': 15, oitavas: 30, quartas: 60, semi: 110, final: 300, fase: 0 }[f.stage] ?? 0) * 1000);
  void r;
}
const iWon = (c: Career, f: Fixture): 'vitoria' | 'empate' | 'derrota' => {
  const w = winnerOf(f);
  return !w ? 'empate' : w === c.clubId ? 'vitoria' : 'derrota';
};

function reactions(c: Career, f: Fixture, r: Rng) {
  const res = iWon(c, f), opp = f.home === c.clubId ? f.away : f.home;
  const gap = strength(c.squads[opp]) - strength(mySquad(c));
  const w = res === 'vitoria' ? 3 + gap * 0.35 : res === 'empate' ? gap * 0.3 : -3.2 + gap * 0.3;
  c.board = clamp(c.board + clamp(w, -7, 7), 0, 100);
  c.fans = clamp(c.fans + clamp(w * 1.1, -7, 7), 5, 100);
  const played = new Set(mySquad(c).five);
  for (const p of mySquad(c).players) p.morale = clamp(Math.round(p.morale + (res === 'vitoria' ? 3 : res === 'empate' ? 0 : -3) + (played.has(p.id) ? 1 : -1)), 10, 100);
  const [a, b] = f.home === c.clubId ? f.score! : [f.score![1], f.score![0]];
  const star = [...(f.goals ?? [])].filter((g) => (g.side === 0) === (f.home === c.clubId)).map((g) => mySquad(c).players.find((p) => p.id === g.playerId)!).filter(Boolean)[0];
  const me = CLUB[c.clubId].name, you = CLUB[opp].name, pens = f.pens ? ` (${f.pens[0]} a ${f.pens[1]} nos pênaltis)` : '';
  addNews(c, 'jogo', res === 'vitoria' ? r.pick([`${me} vence o ${you} por ${a} a ${b}`, `${me} faz ${a} a ${b} no ${you}`]) + pens : res === 'empate' ? `${me} e ${you} empatam em ${a} a ${b}` : r.pick([`${you} supera o ${me} por ${b} a ${a}`, `${me} perde do ${you}: ${b} a ${a}`]) + pens,
    star ? `${star.name} marcou pelo ${me} na ${compName(f)}. O próximo treino já é na segunda-feira.` : `O ataque passou em branco na ${compName(f)}. A comissão técnica promete ajustes.`, { clubId: opp, playerId: star?.id });
  c.press = r.chance(0.55) ? { ctx: res, q: r.pick(QUESTIONS[res]).replace('{opp}', you).replace('{star}', star?.name ?? 'o time') } : undefined;
}
const QUESTIONS = {
  vitoria: ['O time já pode pensar em título?', 'O que decidiu o jogo contra o {opp}?', 'O quanto {star} foi importante hoje?'],
  empate: ['O empate com o {opp} teve gosto de derrota?', 'Faltou coragem para buscar a vitória?'],
  derrota: ['O que deu errado contra o {opp}?', 'A torcida vaiou no fim. Você entende a cobrança?', 'Você se sente ameaçado no cargo?'],
};
export type Tone = 'grupo' | 'ambicao' | 'cobranca';
export const TONES: Record<'vitoria' | 'empate' | 'derrota', Record<Tone, string>> = {
  vitoria: { grupo: 'O mérito é do grupo. Todo mundo correu junto.', ambicao: 'Este time pode brigar com qualquer um.', cobranca: 'Vencemos, mas ainda erramos demais.' },
  empate: { grupo: 'O grupo lutou até o fim e merece respeito.', ambicao: 'Vamos buscar esses pontos na próxima rodada.', cobranca: 'Empate não serve para quem quer crescer.' },
  derrota: { grupo: 'A responsabilidade é minha, não deles.', ambicao: 'Uma derrota não muda o nosso objetivo.', cobranca: 'Alguns precisam render muito mais.' },
};
export const TONE_FX: Record<Tone, string> = { grupo: 'Sobe a moral do elenco', ambicao: 'Anima a torcida e aumenta a cobrança', cobranca: 'Agrada a diretoria e pesa no elenco' };
export function answerPress(c: Career, tone: Tone) {
  if (!c.press) return;
  const [m, b, f] = tone === 'grupo' ? [4, -0.5, 1] : tone === 'ambicao' ? [1, -1.5, 5] : [-4, 4, 0];
  for (const p of mySquad(c).players) p.morale = clamp(p.morale + m, 10, 100);
  c.board = clamp(c.board + b, 1, 100); c.fans = clamp(c.fans + f, 5, 100);
  addNews(c, 'imprensa', `${c.coach}: "${TONES[c.press.ctx][tone]}"`, `Declaração dada depois do último jogo do ${CLUB[c.clubId].name}.`);
  c.press = undefined;
}

// ───────────────────────── treino ─────────────────────────
export const TRAININGS: Record<Training, { name: string; text: string; keys: (keyof Attrs)[] }> = {
  equilibrado: { name: 'Equilibrado', text: 'Evolui um pouco de tudo.', keys: ['fin', 'pas', 'dri', 'mar', 'vel', 'fis'] },
  finalizacao: { name: 'Finalização', text: 'Chute e jogada de pivô.', keys: ['fin', 'dri'] },
  passe: { name: 'Passe e rodízio', text: 'Troca de passes e saída de pressão.', keys: ['pas', 'dri'] },
  marcacao: { name: 'Marcação', text: 'Pressão, cobertura e goleiros.', keys: ['mar', 'fis'] },
  fisico: { name: 'Físico', text: 'Arranque e resistência. Cansa mais.', keys: ['vel', 'fis'] },
  descanso: { name: 'Recuperação', text: 'Sem evolução. O elenco descansa mais.', keys: [] },
};
function train(c: Career, days: number, r: Rng) {
  const keys = TRAININGS[c.training].keys, up: string[] = [];
  if (!keys.length) return;
  for (const p of mySquad(c).players) {
    const room = p.pot - ovr(p);
    if (room <= 0 || p.injured > 0) continue;
    const pace = (p.age <= 21 ? 0.42 : p.age <= 25 ? 0.26 : p.age <= 29 ? 0.12 : 0.05) * (days / 7);
    if (!r.chance(pace)) continue;
    const k = p.pos === 'GOL' ? 'gol' : r.pick(keys), was = ovr(p);
    p.a[k] = Math.min(97, p.a[k] + r.int(1, 2));
    if (ovr(p) > was) { up.push(p.name); p.wage = Math.max(p.wage, wageFor(was)); }
  }
  if (up.length) addNews(c, 'elenco', up.length === 1 ? `${up[0]} evoluiu nos treinos` : `${up.length} jogadores evoluíram nos treinos`, `Foco da semana: ${TRAININGS[c.training].name.toLowerCase()}. Destaque${up.length > 1 ? 's' : ''}: ${up.slice(0, 4).join(', ')}.`);
}

// ───────────────────────── mercado ─────────────────────────
export const windowOpen = (c: Career) => c.slots[c.slotIndex]?.stage === 'fase' || c.slots[c.slotIndex]?.comp === 'copa';
export function askPrice(c: Career, clubId: string, p: Player): number {
  const s = c.squads[clubId], key = s.five.includes(p.id) ? 1.55 : 1.15;
  return Math.round((value(p) * key) / 1000) * 1000;
}
export function askWage(c: Career, p: Player) { return Math.round((Math.max(p.wage, wageFor(ovr(p))) * (divOf(c, c.clubId) === 'prata' ? 1.15 : 1.08)) / 100) * 100; }
function canHire(c: Career, cost: number): string | undefined {
  if (!windowOpen(c)) return 'A janela fecha quando começa o mata-mata da liga.';
  if (mySquad(c).players.length >= MAX_SQUAD) return `O elenco está cheio (${MAX_SQUAD} jogadores). Venda ou libere alguém primeiro.`;
  if (c.money < cost) return 'Falta dinheiro em caixa para esta contratação.';
  return undefined;
}
/** Devolve o motivo quando não dá certo. */
export function buy(c: Career, clubId: string, playerId: number): string | undefined {
  const s = c.squads[clubId], p = s?.players.find((x) => x.id === playerId);
  if (!p || clubId === c.clubId) return 'Este jogador não está mais disponível.';
  const price = askPrice(c, clubId, p), no = canHire(c, price);
  if (no) return no;
  if (ovr(p) > strength(mySquad(c)) + 13) return `${p.name} não quer jogar no ${CLUB[c.clubId].name} neste momento.`;
  const wage = askWage(c, p);
  s.players = s.players.filter((x) => x !== p);
  backfill(c, s, p.pos, ovr(p));
  join(c, p, wage);
  cash(c, `Compra de ${p.name}`, -price);
  addNews(c, 'mercado', `${CLUB[c.clubId].name} contrata ${p.name}`, `O jogador chega do ${CLUB[clubId].name} por R$ ${price.toLocaleString('pt-BR')}.`, { playerId: p.id, clubId });
  return undefined;
}
export function signFree(c: Career, playerId: number): string | undefined {
  const p = c.market.find((x) => x.id === playerId);
  if (!p) return 'Este jogador não está mais disponível.';
  const wage = askWage(c, p), no = canHire(c, wage);
  if (no) return no;
  c.market = c.market.filter((x) => x !== p);
  join(c, p, wage);
  cash(c, `Luvas de ${p.name}`, -wage);
  addNews(c, 'mercado', `${p.name} assina com o ${CLUB[c.clubId].name}`, 'O jogador estava sem clube e chega sem custo de transferência.', { playerId: p.id });
  return undefined;
}
function join(c: Career, p: Player, wage: number) {
  const me = mySquad(c);
  p.wage = wage; p.contract = 2; p.listed = false; p.morale = 82; p.num = freeNum(me.players, p.pos);
  me.players.push(p);
}
function backfill(c: Career, s: Squad, pos: Pos, level: number) {
  const r = new Rng(c.seed + c.nextId);
  const n = makePlayer(r, c.nextId++, pos, level - r.range(1, 5), r.int(18, 27));
  n.num = freeNum(s.players, pos); s.players.push(n); s.five = bestFive(s);
}
function canLose(c: Career, p: Player): string | undefined {
  const me = mySquad(c);
  if (me.players.length <= MIN_SQUAD) return `O elenco precisa de pelo menos ${MIN_SQUAD} jogadores.`;
  if (p.pos === 'GOL' && me.players.filter((x) => x.pos === 'GOL').length <= 1) return 'O time ficaria sem goleiro.';
  return undefined;
}
function leave(c: Career, p: Player) { const me = mySquad(c); me.players = me.players.filter((x) => x.id !== p.id); c.offers = c.offers.filter((o) => o.playerId !== p.id); me.five = bestFive(me); }
export function acceptOffer(c: Career, offerId: number): string | undefined {
  const o = c.offers.find((x) => x.id === offerId), p = o && mySquad(c).players.find((x) => x.id === o.playerId);
  if (!o || !p) return 'A proposta não vale mais.';
  const no = canLose(c, p);
  if (no) return no;
  leave(c, p);
  const s = c.squads[o.clubId];
  p.listed = false; p.num = freeNum(s.players, p.pos); s.players.push(p);
  const same = s.players.filter((x) => x.pos === p.pos).sort((a, b) => ovr(a) - ovr(b))[0];
  if (same && same !== p) s.players = s.players.filter((x) => x !== same);
  s.five = bestFive(s);
  cash(c, `Venda de ${p.name}`, o.value);
  addNews(c, 'mercado', `${p.name} é vendido ao ${CLUB[o.clubId].name}`, `O negócio rendeu R$ ${o.value.toLocaleString('pt-BR')} ao caixa.`, { playerId: p.id, clubId: o.clubId });
  return undefined;
}
export function rejectOffer(c: Career, id: number) { c.offers = c.offers.filter((o) => o.id !== id); }
export function toggleListed(c: Career, id: number) { const p = mySquad(c).players.find((x) => x.id === id); if (p) p.listed = !p.listed; }
export function renew(c: Career, id: number): string | undefined {
  const p = mySquad(c).players.find((x) => x.id === id);
  if (!p) return undefined;
  if (p.contract >= 3) return 'O contrato já está no prazo máximo.';
  if (p.morale < 35) return `${p.name} está insatisfeito e não quer renovar agora.`;
  p.contract = Math.min(4, p.contract + 2); p.wage = Math.round((Math.max(p.wage, wageFor(ovr(p))) * 1.06) / 100) * 100; p.morale = clamp(p.morale + 6, 0, 100);
  return undefined;
}
export function release(c: Career, id: number): string | undefined {
  const p = mySquad(c).players.find((x) => x.id === id);
  if (!p) return undefined;
  const no = canLose(c, p);
  if (no) return no;
  leave(c, p);
  cash(c, `Rescisão de ${p.name}`, -p.wage * 2);
  return undefined;
}
export const releaseCost = (p: Player) => p.wage * 2;

function marketMoves(c: Career, r: Rng) {
  c.offers = c.offers.filter(() => r.chance(0.6));
  if (!windowOpen(c)) { c.offers = []; return; }
  const others = CLUBS.filter((x) => x.id !== c.clubId);
  for (const p of mySquad(c).players) {
    if (c.offers.some((o) => o.playerId === p.id) || !r.chance(p.listed ? 0.5 : 0.012)) continue;
    const club = r.weighted(others, (x) => Math.max(0.1, 10 - Math.abs(x.str + 1 - ovr(p))));
    const v = Math.round((value(p) * (p.listed ? r.range(0.75, 1.1) : r.range(1.1, 1.6))) / 1000) * 1000;
    c.offers.push({ id: c.nextId++, playerId: p.id, clubId: club.id, value: v });
    addNews(c, 'mercado', `${club.name} faz proposta por ${p.name}`, `O valor é de R$ ${v.toLocaleString('pt-BR')}. Responda em Transferências.`, { playerId: p.id, clubId: club.id });
  }
}

function headlines(c: Career, slot: Career['slots'][0], r: Rng) {
  if (slot.comp === 'liga' && slot.stage === 'fase' && slot.round % 3 === 0) {
    const div = divOf(c, c.clubId), t = table(c, div);
    addNews(c, 'imprensa', `${CLUB[t[0].id].name} lidera a ${div === 'ouro' ? 'Liga Nacional' : 'Liga Silver'}`, `São ${t[0].pts} pontos em ${t[0].j} rodadas, com ${t[0].gp} gols marcados.`, { clubId: t[0].id });
  }
  const out = slotFixtures(c).filter((f) => f.home !== c.clubId && f.away !== c.clubId);
  const big = out.sort((a, b) => Math.abs(b.score![0] - b.score![1]) - Math.abs(a.score![0] - a.score![1]))[0];
  if (big && Math.abs(big.score![0] - big.score![1]) >= 6 && r.chance(0.5)) {
    const w = winnerOf(big)!, l = w === big.home ? big.away : big.home, [a, b] = [Math.max(...big.score!), Math.min(...big.score!)];
    addNews(c, 'imprensa', `${CLUB[w].name} atropela o ${CLUB[l].name}: ${a} a ${b}`, `Foi a maior goleada da data na ${compName(big)}.`, { clubId: w });
  }
}
export function pickSponsor(c: Career, i: number) { const s = c.sponsorOffers[i]; if (!s) return; c.sponsor = s; c.sponsorOffers = []; addNews(c, 'clube', `${s.name} é o novo patrocinador`, 'O contrato vale até o fim da temporada.'); }

// ───────────────────────── fim de temporada ─────────────────────────
function closeSeason(c: Career, _r: Rng) {
  const champ = (div: Div) => tieWinner(c, c.fixtures.find((f) => f.comp === 'liga' && f.div === div && f.stage === 'final' && f.leg === 2)!);
  const fin = c.fixtures.find((f) => f.comp === 'liga' && f.div === 'prata' && f.stage === 'final')!;
  const cup = winnerOf(c.fixtures.find((f) => f.comp === 'copa' && f.stage === 'final')!)!;
  const div = divOf(c, c.clubId), pos = table(c, div).findIndex((x) => x.id === c.clubId) + 1;
  const promoted = [fin.home, fin.away], relegated = table(c, 'ouro').slice(-2).map((x) => x.id);
  const st = (comp: 'liga' | 'copa') => {
    const xs = c.fixtures.filter((f) => f.comp === comp && f.stage !== 'fase' && (f.home === c.clubId || f.away === c.clubId));
    const last = xs[xs.length - 1];
    if (!last) return comp === 'liga' ? 'Primeira fase' : 'Não disputou';
    return last.stage === 'final' ? ((comp === 'copa' ? cup : champ(div)) === c.clubId ? 'Campeão' : 'Vice-campeão') : STAGE_NAME[last.stage];
  };
  c.history.unshift({ season: c.season, clubId: c.clubId, div, pos, liga: st('liga'), copa: st('copa') });
  c.board = clamp(c.board + (goalRank(c) - pos) * 2 + (champ(div) === c.clubId ? 25 : 0), 0, 100);
  c.seasonOver = { champion: champ(div), cup, pos, promoted, relegated, fired: c.board <= 8 };
}

/** Clubes que chamam o técnico: depois de demissão, só os de nível parecido ou menor. */
export function invites(c: Career): string[] {
  const o = c.seasonOver;
  if (!o) return [];
  const me = CLUB[c.clubId].str, good = !o.fired && (o.champion === c.clubId || o.cup === c.clubId || c.board >= 72);
  const lo = o.fired ? me - 9 : me, hi = o.fired ? me : me + 6;
  if (!o.fired && !good) return [];
  const r = rngFor(c, 77);
  const xs = CLUBS.filter((x) => x.id !== c.clubId && x.str >= lo && x.str <= hi);
  return r.shuffle(xs.length >= 3 ? xs : CLUBS.filter((x) => x.id !== c.clubId).sort((a, b) => a.str - b.str).slice(0, 6)).slice(0, 3).map((x) => x.id);
}

export function nextSeason(c: Career, clubId = c.clubId) {
  const o = c.seasonOver;
  if (!o) return;
  const moved = clubId !== c.clubId;
  if (moved) { c.squads[c.clubId].five = bestFive(c.squads[c.clubId]); c.clubId = clubId; c.board = 60; c.fans = 60; c.ledger = []; }
  // demitido no meio do ano: o novo clube assume a partir da mesma data
  if (o.fired && !o.champion) { c.seasonOver = undefined; c.press = undefined; c.offers = []; c.money = Math.round(budgetFor(c, clubId) / 2); const me = mySquad(c); me.five = bestFive(me); addNews(c, 'clube', `${c.coach} é o novo técnico do ${CLUB[clubId].name}`, 'O desafio começa já no próximo jogo.'); return; }
  const r = new Rng(c.seed + (c.season + 1) * 99991);
  c.divs.ouro = [...c.divs.ouro.filter((x) => !o.relegated.includes(x)), ...o.promoted];
  c.divs.prata = [...c.divs.prata.filter((x) => !o.promoted.includes(x)), ...o.relegated];
  c.season++;
  for (const s of Object.values(c.squads)) {
    const mine = s.clubId === c.clubId, stay: Player[] = [];
    for (const p of s.players) {
      p.age++; p.contract--;
      const k = Object.keys(p.a) as (keyof Attrs)[];
      if (p.age >= 32) for (const x of k) p.a[x] = Math.max(25, p.a[x] - (r.chance(0.55) ? r.int(0, 2) : 0) - (x === 'vel' ? 1 : 0));
      else if (!mine) { const room = Math.max(0, p.pot - ovr(p)); if (room) for (const x of k) p.a[x] = Math.min(97, p.a[x] + Math.round(room * r.range(0.1, 0.4))); }
      Object.assign(p, { apps: 0, goals: 0, assists: 0, ratingSum: 0, yellows: 0, reds: 0, injured: 0, suspended: 0, energy: 100, form: 6.5 });
      const gone = p.age > 38 || (p.age > 35 && r.chance(0.4)) || (mine && p.contract <= 0);
      if (!gone) { if (p.contract <= 0) p.contract = r.int(1, 3); stay.push(p); continue; }
      if (mine) addNews(c, 'elenco', p.age > 35 ? `${p.name} se aposenta` : `${p.name} sai no fim do contrato`, p.age > 35 ? 'O jogador encerra a carreira nas quadras.' : 'O vínculo terminou e não foi renovado.');
    }
    s.players = stay;
    // a base completa o elenco
    const need: Record<Pos, number> = { GOL: 2, FIX: 3, ALA: 5, PIV: 3 };
    for (const pos of Object.keys(need) as Pos[]) while (s.players.filter((p) => p.pos === pos).length < need[pos]) {
      const p = makePlayer(r, c.nextId++, pos, CLUB[s.clubId].str - r.range(3, 10), r.int(17, 20));
      p.pot = Math.min(96, p.pot + r.int(2, 9)); p.contract = 3; p.num = freeNum(s.players, pos); s.players.push(p);
    }
    s.five = bestFive(s);
  }
  if (moved) c.money = budgetFor(c, clubId); else cash(c, 'Verba da diretoria', budgetFor(c, clubId) * 0.6);
  c.board = clamp(c.board, 45, 90);
  startSeason(c, r);
  addNews(c, 'clube', `Começa a temporada ${c.season}`, `A meta do ${CLUB[c.clubId].name} é ${goalText(c)}.`);
}
