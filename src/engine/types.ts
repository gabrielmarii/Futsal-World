export type Pos = 'GOL' | 'FIX' | 'ALA' | 'PIV';
export type Div = 'ouro' | 'prata';

export interface Attrs { fin: number; pas: number; dri: number; mar: number; vel: number; fis: number; gol: number }
export interface Look { skin: number; hair: number; hairColor: number; beard: number; brow: number; jaw: number }

export interface Player {
  id: number;
  name: string;
  num: number;
  age: number;
  pos: Pos;
  foot: 'D' | 'E';
  height: number;
  look: Look;
  a: Attrs;
  pot: number;
  energy: number;
  morale: number;
  /** Média móvel das últimas notas. */
  form: number;
  apps: number;
  goals: number;
  assists: number;
  ratingSum: number;
  yellows: number;
  reds: number;
  /** Partidas que ainda vai perder. */
  injured: number;
  suspended: number;
  wage: number;
  contract: number;
  listed?: boolean;
  /** Atleta real (nome, número e posição da LNF): aparece com a camisa, sem rosto inventado. */
  real?: boolean;
}

export type Formation = '3-1' | '2-2' | '4-0';
export type Press = 'alta' | 'meia' | 'baixa';
export type Mentality = 'defensiva' | 'equilibrada' | 'ofensiva';
export interface Tactic {
  formation: Formation;
  press: Press;
  mentality: Mentality;
  /** Goleiro-linha: quinto homem no ataque, com o gol exposto. */
  flyGk: boolean;
  /** Rodízio automático do quarteto por cansaço. */
  autoSub: boolean;
}

export interface Squad {
  clubId: string;
  players: Player[];
  /** Quinteto: goleiro + 4 de linha, na ordem das posições da formação. */
  five: number[];
  tactic: Tactic;
}

export type Comp = 'liga' | 'copa';
export type Stage = 'fase' | 'oitavas' | 'quartas' | 'semi' | 'final' | '32avos';
export interface Goal { side: 0 | 1; min: number; playerId: number; assistId?: number }
export interface Fixture {
  id: string;
  comp: Comp;
  div?: Div;
  stage: Stage;
  leg?: 1 | 2;
  round: number;
  home: string;
  away: string;
  score?: [number, number];
  /** Placar da prorrogação e dos pênaltis, quando houve. */
  extra?: [number, number];
  pens?: [number, number];
  goals?: Goal[];
}
export interface Slot { date: string; comp: Comp; stage: Stage; leg?: 1 | 2; round: number }

export interface News { id: number; date: string; kind: 'jogo' | 'mercado' | 'clube' | 'imprensa' | 'elenco'; title: string; body: string; playerId?: number; clubId?: string; read?: boolean }
export type Training = 'equilibrado' | 'finalizacao' | 'passe' | 'marcacao' | 'fisico' | 'descanso';
export interface Offer { id: number; playerId: number; clubId: string; value: number }
export interface HistoryRow { season: number; clubId: string; div: Div; pos: number; liga: string; copa: string }

export interface Career {
  version: 1;
  seed: number;
  coach: string;
  clubId: string;
  season: number;
  slotIndex: number;
  slots: Slot[];
  divs: Record<Div, string[]>;
  squads: Record<string, Squad>;
  fixtures: Fixture[];
  money: number;
  board: number;
  fans: number;
  training: Training;
  ticket: number;
  sponsor?: { name: string; perMatch: number; perWin: number };
  sponsorOffers: { name: string; perMatch: number; perWin: number }[];
  market: Player[];
  offers: Offer[];
  news: News[];
  nextId: number;
  history: HistoryRow[];
  ledger: { date: string; label: string; value: number }[];
  /** Entrevista pendente depois do jogo. */
  press?: { q: string; ctx: 'vitoria' | 'empate' | 'derrota' };
  seasonOver?: { champion: string; cup: string; pos: number; promoted: string[]; relegated: string[]; fired?: boolean };
}
