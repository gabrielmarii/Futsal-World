import { CLUB } from '../../data/clubs';
import type { Ev, MatchSim } from './sim';

const T: Partial<Record<Ev['type'], string[]>> = {
  gol: ['Gol do {time}! {a} bate cruzado e corre para o abraço.', 'É rede! {a} aparece livre e marca para o {time}.', 'Gol! {a} solta a bomba e não dá chance ao goleiro.', 'Que jogada do {time}! {a} só completa para o gol.'],
  defesa: ['{a} cresce na frente de {b} e salva!', 'Defesaça de {a} no chute de {b}.', '{b} arrisca, {a} espalma.', '{a} fecha o ângulo e fica com a bola.'],
  trave: ['Na trave! {a} quase marca.', 'A bola de {a} explode no poste!'],
  fora: ['{a} chuta para fora.', '{a} pega mal na bola e ela sai.', 'Passa perto o chute de {a}.'],
  bloqueio: ['{a} se joga na bola e bloqueia {b}.', 'O chute de {b} para em {a}.'],
  falta: ['Falta de {a} em {b}. São {n} do {time} no período.'],
  amarelo: ['Cartão amarelo para {a}.'],
  vermelho: ['{a} está expulso! {time} joga dois minutos com um a menos.'],
  penalti: ['Pênalti para o {time}! {a} foi derrubado na área.'],
  tiro10: ['Passou da quinta falta: tiro livre sem barreira para o {time}.'],
  tempo: ['O {time} pede tempo.'],
  goleirolinha: ['Goleiro-linha! O {time} arrisca com cinco no ataque.'],
  volta: ['O {time} volta a ter cinco em quadra com {a}.'],
  desarme: ['{a} rouba a bola de {b} na marcação.'],
  intervalo: ['Fim do período. Os times vão para o vestiário.'],
  prorrogacao: ['Tudo igual! O jogo vai para a prorrogação.'],
  penaltis: ['Nada resolvido. A vaga sai nos pênaltis!'],
};
export function narrate(m: MatchSim, e: Ev): string {
  if (e.type === 'inicio') return 'Bola rolando no ginásio!';
  if (e.type === 'fim') return 'Fim de jogo!';
  const name = (id?: number) => { for (const t of m.teams) { const r = t.roster.find((x) => x.p.id === id); if (r) return r.p.name; } return ''; };
  const club = CLUB[m.teams[e.side].squad.clubId].name;
  if (e.type === 'cobranca') return e.ok ? `${name(e.p)} converte para o ${club}.` : `${name(e.p)} desperdiça a cobrança.`;
  const xs = T[e.type];
  if (!xs) return '';
  let s = xs[e.id % xs.length].replace('{a}', name(e.p)).replace('{b}', name(e.p2)).replace('{time}', club);
  if (e.type === 'falta') s = s.replace('{n}', String(m.events.filter((x) => x.type === 'falta' && x.side === e.side && x.half === e.half && x.id <= e.id).length)).replace('São 1 do', 'É a primeira do');
  if (e.type === 'gol' && e.p2 != null) s += ` Passe de ${name(e.p2)}.`;
  return s;
}
/** Lances que merecem aparecer grandes na tela. */
export const BIG: Ev['type'][] = ['gol', 'trave', 'vermelho', 'penalti', 'tiro10', 'goleirolinha', 'prorrogacao', 'penaltis'];
