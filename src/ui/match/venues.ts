/**
 * Os ginásios de cada clube, tirados de fotos do interior. Medidas são aproximadas: a quadra é sempre a mesma e o
 * resto se ajusta à arquibancada. `approx` marca os que só têm fotos parciais (formato e teto são estimativa).
 */
export type Side4 = 'fundo' | 'frente' | 'esquerda' | 'direita';
export type Side3 = Side4 | 'canto';
type Taco = [number, number, number];
/** Cor da cadeira; `x` vai do centro da arquibancada para a direita. Nulo é degrau sem cadeira. */
export type SeatFn = (x: number, row: number, side: Side3) => string | null;
export interface Tier {
  rows: number;
  /** Altura da primeira fila e recuo em relação à quadra. */
  y?: number; z?: number;
  /** Cor do degrau; em lista, as filas alternam. */
  step: string | string[];
  seat?: SeatFn;
  /** Escadas de acesso: posições e cor. */
  aisles?: number[]; aisle?: string;
  /** Parede da frente da arquibancada e grade por cima. */
  base: string; rail?: string; fence?: boolean;
  crowd?: number;
  /** Trecho mais baixo, com patamar no alto: de x a x, só as primeiras filas. */
  cut?: [number, number, number];
  /** Grade no chão, em vez de sobre a mureta, e corrimão nas pontas. */
  railFloor?: boolean; sideRail?: boolean;
}
export interface Wall {
  c: string;
  /** Faixas pintadas: altura, espessura e cor. */
  bands?: [number, number, string][];
  brick?: string;
  /** Placas de concreto: cor das juntas horizontais. */
  panels?: string;
  /** Janelas em fita ou blocos vazados. */
  win?: { y: number; h: number; c: string; frame: string; kind?: 'vidro' | 'cobogo' | 'grade'; step?: number };
  cols?: [number, string];
}
/** Placa, faixa ou letreiro. `x` a partir do centro do lado, `y` do meio da peça. Sem fundo, só a letra. */
export interface Sign { side: Side4; x: number; y: number; w: number; h: number; t: string; bg?: string; ink: string; at?: 'parede' | 'grade' | number; art?: 'camisa' | 'brasil' | 'sao-paulo' | 'sorocaba' }
export interface Venue {
  /** Piso: taco (matiz, saturação e luz) ou placa colorida. */
  court: Taco | string;
  /** Área em volta da quadra; `taco` continua o piso. */
  apron: string;
  /** Retângulo central, área do gol e disco do meio. */
  mid?: string; areas?: string; centre?: [string, string];
  apronText?: string; ink?: string;
  under: string; night: string;
  sides: Partial<Record<Side4, Tier[]>>;
  corners?: boolean;
  wall: Wall; ends?: Partial<Record<Side4, Partial<Wall>>>;
  roof: { kind: 'arco' | 'aguas' | 'plano' | 'cupula'; h: number; up: number; c: string; steel: string; truss?: number; grid?: boolean; sky?: string; lamp?: string; lamps?: [number, number] };
  screen?: 'telao' | 'cubo' | { side: Side4; x: number; y: number; w: number };
  signs?: Sign[];
  phrases?: string[][];
  /** Letreiro nas cadeiras: ali a torcida senta menos, para dar para ler. */
  mosaic?(side: Side3, x: number): boolean;
  approx?: boolean;
  crowd?: number;
}

// TIMÃO em cadeiras, de cima para baixo; o til ocupa as duas primeiras linhas
const TIMAO = [
  '.............##.#....',
  '............#.##.....',
  '###.#.#...#..##...##.',
  '.#..#.##.##.#..#.#..#',
  '.#..#.#.#.#.#..#.#..#',
  '.#..#.#...#.####.#..#',
  '.#..#.#...#.#..#.#..#',
  '.#..#.#...#.#..#.#..#',
  '.#..#.#...#.#..#..##.',
];
export const SEAT = 0.62;
const RED = '#a3161d', GREY = '#a9acb2', BLACK = '#1b1c20', GOLD = '#d9b21c';

/** Mistura fixa de cores, sempre igual para a mesma cadeira. */
const mix = (...c: string[]): SeatFn => (x, row) => { const h = Math.sin(Math.round(x * 10) * 12.98 + row * 78.23) * 43758.5; return c[Math.floor((h - Math.floor(h)) * c.length)]; };
/** Blocos de cores lado a lado. */
const blocks = (w: number, ...c: string[]): SeatFn => (x) => c[((Math.floor(x / w + 0.5) % c.length) + c.length) % c.length];
const all = (c: string): SeatFn => () => c;
const long = (t: Tier[], rest: Venue['sides'] = {}): Venue['sides'] => ({ fundo: t, frente: t, ...rest });
const round = (t: Tier[]): Venue['sides'] => ({ fundo: t, frente: t, esquerda: t, direita: t });
const A4 = [-15, -5, 5, 15], A3 = [-12, 0, 12], A2 = [-6, 6];
/** Gente em pé atrás da placa, onde não há arquibancada. */
const standing = (base: string): Tier => ({ rows: 1, y: 0.1, step: base, base, crowd: 0.55 });

const corinthians = (...aisles: number[]): Tier => ({
  aisles, rows: 14, step: '#2b2c31', base: '#141519', crowd: 0.5,
  seat(x, row, s) {
    const a = Math.abs(x);
    if (s === 'canto') return RED;
    if (s === 'esquerda') return RED;
    if (s === 'direita') {
      if (a > 7.9) return RED;
      const c = TIMAO[11 - row]?.[Math.round(x / SEAT + 10)];
      return c === '#' ? BLACK : GOLD;
    }
    return a < 9 ? BLACK : a < 18.5 ? GREY : RED;
  },
});

/** Cadeiras da Arena Sorocaba: vermelhas embaixo, amarelas em cima, misturadas no caminho. */
const sorocaba: Tier = {
  rows: 12, y: 0.95, step: '#b4ada0', aisle: '#c6c0b3', base: '#b4ada0', rail: '#eeb111', railFloor: true, sideRail: true, crowd: 0.42,
  seat: (x, row) => { const h = Math.sin(Math.round(x * 10) * 12.98 + row * 78.23) * 43758.5; return h - Math.floor(h) < (row - 0.5) / 10 ? '#f3c312' : '#d42a20'; },
};

export const VENUES: Record<string, Venue> = {
  // Ginásio Poliesportivo Wlamir Marques, a partir das fotos e do vídeo de referência
  corinthians: {
    court: [28, 60, 51], apron: '#0d0d10', centre: ['#0d0d10', '#b5121b'], apronText: 'CORINTHIANS',
    under: '#47494f', night: '#060608', sides: { ...long([corinthians(-18.5, -9, 9, 18.5)]), esquerda: [corinthians(-8, 8)], direita: [corinthians(-8.3, 8.3)] }, corners: true, wall: { c: '#141519' },
    roof: { kind: 'arco', h: 2, up: 17, c: '#0b0b0d', steel: '#26272c' }, screen: 'telao',
    phrases: [['AQUI É', 'CORINTHIANS'], ['SANGUE', 'NO OLHO']],
    signs: [{ side: 'direita', x: 0, y: 0.86, w: 13, h: 0.8, t: 'GINÁSIO POLIESPORTIVO WLAMIR MARQUES', bg: '#0d0d10', ink: '#ffffff', at: 'grade' }],
    mosaic: (s, x) => s === 'direita' && Math.abs(x) < 8.6,
  },
  joinville: {
    court: [30, 58, 40], apron: 'taco', centre: ['#b3202c', '#ffffff'], under: '#8a5a2c', night: '#17120f',
    sides: {
      ...long([
        { rows: 7, step: '#4b4744', seat: blocks(5, '#a8322c', '#1d2438'), aisles: A4, aisle: '#c9a227', base: '#d6c7a0', rail: '#2a2a2e' },
        { rows: 6, y: 6.2, z: 5, step: '#5a5552', seat: blocks(6, '#1d2438', '#a8322c'), aisles: A3, aisle: '#6a625c', base: '#e8e6e0', rail: '#c9c9c4' },
      ]),
      esquerda: [{ rows: 7, step: '#4b4744', seat: blocks(5, '#1d2438', '#a8322c'), aisles: [0], aisle: '#c9a227', base: '#d6c7a0', rail: '#2a2a2e' }, { rows: 5, y: 6.2, z: 5, step: '#5a5552', seat: all('#1d2438'), aisles: A2, aisle: '#6a625c', base: '#e8e6e0', rail: '#c9c9c4' }],
    },
    wall: { c: '#b98f5c', cols: [8, '#8f6c45'] }, ends: { direita: { c: '#8a4a2a', cols: undefined } },
    roof: { kind: 'arco', h: 11, up: 6, c: '#4a3a31', steel: '#241c18', truss: 0.8 },
    signs: [
      { side: 'fundo', x: 0, y: 1, w: 15, h: 1.3, t: 'TRICOLOR', bg: '#121216', ink: '#ffffff', at: 'grade' }, { side: 'esquerda', x: 0, y: 1, w: 13, h: 1.3, t: 'UNIÃO TRICOLOR', bg: '#121216', ink: '#e8e8e8', at: 'grade' },
      { side: 'fundo', x: -17, y: 1, w: 10, h: 1.1, t: 'UNIDOS PELO JEC', bg: '#121216', ink: '#ffffff', at: 'grade' }, { side: 'direita', x: 0, y: 3.8, w: 12, h: 5.6, t: '', bg: '#0c0a0a', ink: '#ffffff' },
    ],
  },
  atlantico: {
    court: [16, 72, 34], apron: 'taco', under: '#6a2c16', night: '#101114',
    sides: { ...long([{ rows: 9, y: 1.6, step: '#33363b', aisles: A4, aisle: '#4a4e55', base: '#a3242c', rail: '#8b9096', fence: true }]), esquerda: [{ rows: 6, y: 1.6, step: '#33363b', aisles: [0], aisle: '#4a4e55', base: '#a3242c', rail: '#8b9096', fence: true }] },
    wall: { c: '#eceae6', brick: '#cfccc6', bands: [[3.1, 0.35, '#b3202c'], [7.4, 0.5, '#b3202c']], cols: [7, '#b3202c'] }, ends: { esquerda: { win: { y: 6, h: 4.4, c: '#dfeaf2', frame: '#40454c', step: 1.6 } } },
    roof: { kind: 'arco', h: 9.5, up: 7, c: '#22262b', steel: '#0e1013', truss: 0.6 },
    signs: [
      { side: 'direita', x: 3, y: 5.4, w: 12, h: 2.4, t: 'CAMISA 6', bg: '#b3152e', ink: '#ffffff' }, { side: 'direita', x: -7, y: 5.2, w: 5, h: 2.2, t: 'GALO', bg: '#0f7a45', ink: '#ffffff' },
      { side: 'fundo', x: 0, y: 8.6, w: 9, h: 1.2, t: 'CALDEIRÃO DO GALO', bg: '#ffffff', ink: '#b3152e' }, { side: 'fundo', x: -13, y: 8.6, w: 5, h: 1.1, t: 'ERECHIM', bg: '#0f7a45', ink: '#ffffff' }, { side: 'fundo', x: 13, y: 8.6, w: 5, h: 1.1, t: 'ATLÂNTICO', bg: '#b3152e', ink: '#ffffff' },
    ],
  },
  // Arena Sorocaba, pelas fotos de referência e pela quadra azul-clara de 2026
  magnus: {
    court: '#1f9ad6', apron: '#1b2436', centre: ['#e8702e', '#ffffff'], under: '#aea799', night: '#23231f',
    sides: {
      ...long([{ ...sorocaba, aisles: [-16.4, -8.2, 0, 8.2, 16.4], cut: [-8.2, 8.2, 5] }]),
      esquerda: [{ ...sorocaba, aisles: [0] }], direita: [{ ...sorocaba, aisles: [0] }],
    },
    wall: { c: '#a59d8d', panels: '#857e70', win: { y: 9, h: 5.4, c: '#f1ecd6', frame: '#a39c89', kind: 'grade' }, cols: [6.4, '#8d8677'] },
    roof: { kind: 'plano', h: 14, up: 0.4, c: '#8d99a6', steel: '#8b8371', truss: 1.8, grid: true, lamps: [18, 2] },
    signs: [
      { side: 'fundo', x: 3.4, y: 8, w: 3, h: 3.4, t: '12', ink: '#17181c', art: 'camisa' }, { side: 'fundo', x: -4, y: 7.4, w: 6.6, h: 1.8, t: 'SOROCABA', bg: '#17181c', ink: '#f2c41c' },
      { side: 'fundo', x: -14, y: 9, w: 6, h: 1.7, t: 'ARENA SOROCABA', bg: '#17181c', ink: '#ffffff' }, { side: 'fundo', x: 14, y: 9, w: 6, h: 1.7, t: 'MAGNUS FUTSAL', bg: '#17181c', ink: '#f2c41c' },
      { side: 'fundo', x: -5, y: 11.4, w: 1.7, h: 2.4, t: '', ink: '', art: 'sao-paulo', at: -8 }, { side: 'fundo', x: 0, y: 11.4, w: 1.7, h: 2.4, t: '', ink: '', art: 'brasil', at: -8 }, { side: 'fundo', x: 5, y: 11.4, w: 1.7, h: 2.4, t: '', ink: '', art: 'sorocaba', at: -8 },
    ],
    screen: { side: 'direita', x: -9.2, y: 8, w: 4.6 },
  },
  jaragua: {
    court: [36, 48, 61], apron: '#17181c', centre: ['#e8641b', '#f2f2f2'], under: '#1f3fc4', night: '#1a1d20',
    sides: {
      ...long([
        { rows: 7, step: '#8b8d90', seat: all('#d9dcde'), aisles: A4, aisle: '#a6a8aa', base: '#17181c', rail: '#a7abb0' },
        { rows: 9, y: 6.4, z: 4.2, step: '#85878a', seat: all('#c5bfc0'), aisles: A4, aisle: '#a2a4a6', base: '#9a9da0', rail: '#a7abb0' },
      ]),
      esquerda: [{ rows: 6, step: '#8b8d90', seat: all('#e6a765'), aisles: [0], aisle: '#a6a8aa', base: '#17181c', rail: '#a7abb0' }, { rows: 9, y: 6.4, z: 4.2, step: '#85878a', seat: all('#b9a3a6'), aisles: A2, aisle: '#a2a4a6', base: '#9a9da0', rail: '#a7abb0' }],
      direita: [{ rows: 6, step: '#8b8d90', seat: all('#e6a765'), aisles: [0], aisle: '#a6a8aa', base: '#17181c', rail: '#a7abb0' }, { rows: 9, y: 6.4, z: 4.2, step: '#85878a', seat: all('#c5bfc0'), aisles: A2, aisle: '#a2a4a6', base: '#9a9da0', rail: '#a7abb0' }],
    },
    wall: { c: '#8f9396', win: { y: 11.6, h: 2.2, c: '#e8f1f2', frame: '#5b6166', step: 2 } },
    roof: { kind: 'arco', h: 14, up: 5, c: '#cfd3d2', steel: '#6b7074', truss: 1 },
    signs: [{ side: 'esquerda', x: 0, y: 11, w: 12, h: 1.2, t: 'ARENA JARAGUÁ', ink: '#22252a', bg: '#b9bcbe' }, { side: 'fundo', x: 0, y: 6, w: 13, h: 0.9, t: 'JARAGUÁ FUTSAL', bg: '#f2c500', ink: '#141414', at: 4.2 }],
    screen: { side: 'direita', x: 0, y: 11.6, w: 4.6 },
  },
  pato: {
    court: [23, 78, 42], apron: 'taco', centre: ['#a4508a', '#ffffff'], under: '#5b3216', night: '#06080d',
    sides: round([{ rows: 13, step: '#33425a', aisles: A3, aisle: '#596a84', base: '#2b3446', rail: '#8a94a3', crowd: 0.97 }]), corners: true,
    wall: { c: '#272d38', bands: [[8.6, 1.6, '#1b3f86']] },
    roof: { kind: 'plano', h: 13.4, up: 0.8, c: '#101318', steel: '#050608', truss: 1.6, lamp: '#f0f4ff', lamps: [9, 6] },
    signs: [{ side: 'fundo', x: 0, y: 9.5, w: 12, h: 1.5, t: 'ARENA CLÁUDIO PETRYCOSKI', bg: '#1b3f86', ink: '#ffffff' }, { side: 'esquerda', x: 0, y: 1, w: 14, h: 1.3, t: 'TORCIDA CAMISA 12', bg: '#6d1626', ink: '#ffffff', at: 'grade' }],
    screen: { side: 'direita', x: 0, y: 9.7, w: 4.4 },
  },
  acbf: {
    court: [42, 52, 61], apron: '#d9502a', areas: '#d9502a', centre: ['#f1ead6', '#2f6fc0'], ink: '#2f6fc0', under: '#3c3c41', night: '#14161b',
    sides: round([{ rows: 11, y: 1.3, step: '#47484d', seat: (x, r) => (r < 3 ? '#eceae4' : r > 7 && (Math.floor(x / 4) & 1) ? '#eceae4' : '#dd5426'), aisles: A3, aisle: '#5c5d62', base: '#3a3b40', rail: '#2b4fa8' }]), corners: true,
    wall: { c: '#c9bd6f', bands: [[0, 6.8, '#4a4d55']], win: { y: 8, h: 1.5, c: '#eef2ea', frame: '#4b5058', step: 1.4 } },
    roof: { kind: 'plano', h: 12.8, up: 1.6, c: '#39404d', steel: '#141a28', truss: 1.8 },
    signs: [{ side: 'direita', x: -4, y: 7.2, w: 6, h: 2, t: 'CAPITAL DO FUTSAL', bg: '#d9502a', ink: '#ffffff' }, { side: 'direita', x: 4, y: 7.2, w: 6, h: 2, t: 'CARLOS BARBOSA', bg: '#f1ead6', ink: '#d9502a' }],
  },
  campomourao: {
    court: '#169fdd', apron: '#262458', under: '#58504a', night: '#15110f',
    sides: { ...long([{ rows: 10, y: 1.5, step: '#5b4a40', seat: all('#c3161c'), aisles: A3, aisle: '#d8b21e', base: '#8a4833', rail: '#e0b820' }]), esquerda: [{ rows: 8, y: 1.5, step: '#5b4a40', seat: all('#c3161c'), aisles: [0], aisle: '#8b8780', base: '#8a4833', rail: '#e0b820' }] },
    wall: { c: '#6d3b2b', brick: '#4f2a1f', win: { y: 7.6, h: 2, c: '#8fb7d6', frame: '#33373c', step: 2 } }, ends: { direita: { c: '#e3e0d8', brick: undefined, win: undefined } },
    roof: { kind: 'aguas', h: 10.2, up: 4.4, c: '#5e5650', steel: '#2e2a27', truss: 0.7 },
    signs: [{ side: 'esquerda', x: 0, y: 1.4, w: 14, h: 1.4, t: 'TORCIDA JOVEM', bg: '#17181e', ink: '#ffffff', at: 'grade' }, { side: 'direita', x: 0, y: 5, w: 11, h: 1.8, t: 'CAMPO MOURÃO', bg: '#c9202c', ink: '#ffffff' }],
  },
  cascavel: {
    court: [40, 46, 60], ink: '#1c2550', apron: '#1b3fb4', under: '#c9c9c6', night: '#1a1c20',
    sides: { ...long([{ rows: 8, y: 1.3, step: '#6c6f74', aisles: A3, aisle: '#8b8e92', base: '#e9e9e6', rail: '#c9ccd0', crowd: 0.9 }]), esquerda: [standing('#e9e9e6')], direita: [standing('#e9e9e6')] },
    wall: { c: '#e8e8e5', brick: '#cdcdc9', bands: [[2.2, 1.6, '#2a2c31']], cols: [8, '#d6d6d2'] },
    roof: { kind: 'aguas', h: 10.4, up: 3, c: '#b9bbbd', steel: '#74787d', truss: 0.8 },
    signs: [{ side: 'esquerda', x: 0, y: 6.2, w: 16, h: 3, t: 'CALDEIRÃO DOS CAMPEÕES', bg: '#17181c', ink: '#e6d23a' }, { side: 'direita', x: 0, y: 6.2, w: 14, h: 2.4, t: 'NOVO GINÁSIO DA NEVA', bg: '#17181c', ink: '#ffffff' }, { side: 'direita', x: -8, y: 1.6, w: 4, h: 3.2, t: '', bg: '#1b3070', ink: '#ffffff' }],
  },
  umuarama: {
    court: '#2b62cc', apron: '#e06a48', centre: ['#e9edf2', '#e9edf2'], ink: '#1f3fb0', under: '#7f8288', night: '#22231f',
    sides: round([{ rows: 11, y: 1.4, step: '#9a9b97', seat: (x, r) => (r < 2 ? '#2346a8' : r < 5 ? '#eceae2' : Math.abs(((x + 60) % 20) - 10) < 5 ? '#c5282a' : '#eebc14'), aisles: A3, aisle: '#c04a44', base: '#1f5ea8', rail: '#a33a34' }]), corners: true,
    wall: { c: '#e9e6dc', win: { y: 7, h: 1.6, c: '#eaf2f4', frame: '#c8553a', step: 2 } },
    roof: { kind: 'arco', h: 9.4, up: 7, c: '#b5b1a2', steel: '#d8d3c4', truss: 1, sky: '#ffffff' },
    signs: [{ side: 'direita', x: 0, y: 9, w: 12, h: 1.7, t: 'UMUARAMA FUTSAL', ink: '#1f3fb0' }, { side: 'fundo', x: 0, y: 6.2, w: 12, h: 1, t: 'GINÁSIO AMÁRIO VIEIRA DA COSTA', bg: '#1f3fb0', ink: '#ffffff' }],
  },
  tubarao: {
    court: '#2743b8', apron: '#23284a', centre: ['#eef1f5', '#eef1f5'], ink: '#0b3c8c', under: '#9b968a', night: '#24262a',
    sides: round([{ rows: 11, y: 1.2, step: '#3f5c78', seat: mix('#1f93d8', '#1d469c', '#1f93d8', '#2a6cc0'), aisles: [-16, -8, 0, 8, 16], aisle: '#e4b92c', base: '#b9b4a6', rail: '#dfe2e4' }]), corners: true,
    wall: { c: '#d9d0bc', win: { y: 7.8, h: 2, c: '#e6eef2', frame: '#8d8778', step: 2.2 }, cols: [9, '#c6bca6'] },
    roof: { kind: 'arco', h: 11.6, up: 3.6, c: '#8f948f', steel: '#c9ccc6', truss: 1.3, lamps: [10, 5] },
    signs: [{ side: 'fundo', x: -8, y: 8.8, w: 6, h: 1.1, t: 'CAMPEÃO', bg: '#14315f', ink: '#ffffff' }, { side: 'fundo', x: 8, y: 8.8, w: 6, h: 1.1, t: 'TUBARÃO FUTSAL', bg: '#14315f', ink: '#ffffff' }],
  },
  minas: {
    court: [38, 56, 59], ink: '#123a7a', apron: '#1f3a78', under: '#8a8c90', night: '#101319',
    sides: {
      ...long([{ rows: 6, step: '#4a4f5a', seat: all('#232f96'), aisles: A3, aisle: '#7b7e85', base: '#17295c', rail: '#9aa0a8' }, { rows: 8, y: 4.9, z: 3, step: '#8b8d92', seat: all('#2b38a8'), aisles: A4, aisle: '#a0a2a6', base: '#7d8087', rail: '#aab0b8' }]),
      esquerda: [{ rows: 7, y: 4.4, z: 1, step: '#8b8d92', seat: all('#2b38a8'), aisles: [0], aisle: '#a0a2a6', base: '#7d8087', rail: '#aab0b8' }],
    },
    wall: { c: '#6d7178', bands: [[9.6, 1.3, '#c98a2c']] }, ends: { direita: { c: '#d9dadb', bands: [] } },
    roof: { kind: 'plano', h: 13.4, up: 1, c: '#22252b', steel: '#0f1115', truss: 1.4 }, approx: true,
    signs: [{ side: 'direita', x: 0, y: 5.6, w: 11, h: 1.8, t: 'MINAS TÊNIS CLUBE', bg: '#123a7a', ink: '#ffffff' }], screen: { side: 'direita', x: 0, y: 9, w: 4.6 },
  },
  marreco: {
    court: '#2b34c4', apron: '#1c68cc', mid: '#2a8ae0', under: '#6b6558', night: '#14192a',
    sides: round([{ rows: 8, y: 1.9, step: '#6d675c', seat: blocks(3, '#efb916', '#1f3f96'), aisles: A3, aisle: '#857f72', base: '#1a349a', rail: '#9aa0a6' }]), corners: true,
    wall: { c: '#d4d3cb', bands: [[0, 6.6, '#bd9a3a'], [9, 0.7, '#f2efc9']], cols: [8, '#2a4a86'] },
    roof: { kind: 'aguas', h: 10.4, up: 3.8, c: '#2f4f9c', steel: '#171d2e', truss: 1.3 },
    signs: [{ side: 'esquerda', x: 0, y: 8.6, w: 13, h: 2, t: 'MARRECO', bg: '#0e6f3c', ink: '#f2b705' }, { side: 'fundo', x: 0, y: 7.4, w: 10, h: 1.3, t: 'ARRUDÃO', bg: '#1f3f96', ink: '#ffffff' }],
  },
  blumenau: {
    court: [27, 42, 48], apron: 'taco', mid: '#bb3a30', centre: ['#f0eeea', '#f0eeea'], ink: '#17181c', under: '#5b5d60', night: '#1b1d1c',
    sides: { ...long([{ rows: 8, y: 1.4, step: '#66696d', aisles: A3, aisle: '#dcb61e', base: '#5a5d61', rail: '#1f6040', crowd: 0.7 }]), esquerda: [{ rows: 7, y: 1.4, step: '#66696d', seat: all('#1f7a54'), aisles: [0], aisle: '#dcb61e', base: '#5a5d61', rail: '#1f6040' }], direita: [{ rows: 5, y: 1.4, step: '#66696d', aisles: [0], aisle: '#dcb61e', base: '#5a5d61', rail: '#1f6040' }] },
    wall: { c: '#8b8e8c', win: { y: 6.2, h: 4.6, c: '#d6cf9a', frame: '#7b7d72', step: 1.5 } },
    roof: { kind: 'plano', h: 12.8, up: 0.6, c: '#77796f', steel: '#c2c3b6', truss: 1.8 }, approx: true,
    signs: [{ side: 'direita', x: 0, y: 5.8, w: 11, h: 1.1, t: 'BLUMENAU FUTSAL', bg: '#1f7a8c', ink: '#ffffff' }],
  },
  praia: {
    court: [38, 52, 57], ink: '#1658b8', apron: 'taco', under: '#a9977a', night: '#1a1d22',
    sides: { fundo: [standing('#dedbd2')], frente: [{ rows: 7, y: 1.2, step: '#9b9a94', aisles: A3, aisle: '#c4c2ba', base: '#dedbd2', rail: '#1c4a9c' }], esquerda: [standing('#dedbd2')], direita: [standing('#dedbd2')] },
    wall: { c: '#e6e4dc', brick: '#c9c6bc', bands: [[7.6, 0.8, '#d9c9a6']], win: { y: 8.6, h: 2, c: '#2c3440', frame: '#1c4a9c', step: 1.4 }, cols: [6.5, '#1f4c9e'] }, ends: { esquerda: { brick: undefined, win: { y: 2.8, h: 3.6, c: '#3a4454', frame: '#e6e4dc', step: 1.4 } } },
    roof: { kind: 'aguas', h: 11, up: 3, c: '#4c4a45', steel: '#1f3f80', truss: 0.7 }, approx: true, crowd: 0.7,
    signs: [{ side: 'fundo', x: 0, y: 6.6, w: 9, h: 1.3, t: 'PRAIA CLUBE', bg: '#1658b8', ink: '#ffd23c' }],
  },
  saojose: {
    court: '#3f72d6', apron: '#3f72d6', centre: ['#d64f3e', '#ffffff'], under: '#d9b53a', night: '#0f1c33',
    sides: long([{ rows: 7, y: 1.2, step: '#38679f', aisles: A2, aisle: '#4d7db4', base: '#1b4fae', rail: '#e2b91d' }]),
    wall: { c: '#3b7ebd', brick: '#326fa8', bands: [[0, 4.2, '#1657c6']] },
    roof: { kind: 'aguas', h: 10.4, up: 3, c: '#8b949c', steel: '#4b5560', truss: 0.7 }, approx: true,
    signs: [{ side: 'esquerda', x: 9, y: 1.5, w: 3, h: 3, t: '', bg: '#1b6b3a', ink: '#ffffff' }, { side: 'direita', x: 0, y: 5.8, w: 12, h: 1.6, t: 'SÃO JOSÉ FUTSAL', bg: '#f3e11e', ink: '#1b2346' }],
  },
  intelli: {
    court: [22, 42, 30], apron: 'taco', under: '#3c2a20', night: '#0e1420',
    sides: { ...long([{ rows: 9, y: 1.4, step: '#1b4cb6', aisles: A3, aisle: '#e4e8ec', base: '#1c57c0', rail: '#16399a', fence: true }]), esquerda: [{ rows: 6, y: 1.4, step: '#1b4cb6', aisles: [0], aisle: '#e4e8ec', base: '#1c57c0', rail: '#16399a', fence: true }] },
    wall: { c: '#dfe4ea', bands: [[0, 4, '#1c57c0']] },
    roof: { kind: 'aguas', h: 10.6, up: 3.2, c: '#7d848c', steel: '#3b434e', truss: 0.8 }, approx: true,
    signs: [{ side: 'direita', x: 0, y: 6.2, w: 11, h: 1.6, t: 'SANTO ANDRÉ', ink: '#1c4cb0' }],
  },
  // As partidas de 2026 foram na Vila Olímpica de Duque de Caxias; é ela que está nas fotos
  vasco: {
    court: [20, 42, 46], apron: 'taco', under: '#8a7768', night: '#16202c',
    sides: { ...long([{ rows: 9, y: 1.5, step: '#2f86d6', aisles: A3, aisle: '#e8edf1', base: '#2470bd', rail: '#1d3a78', fence: true }]), esquerda: [{ rows: 6, y: 1.5, step: '#2f86d6', aisles: [0], aisle: '#e8edf1', base: '#2470bd', rail: '#1d3a78', fence: true }] },
    wall: { c: '#e2e6e8', bands: [[0, 5, '#4b97db']] },
    roof: { kind: 'aguas', h: 10.6, up: 3.2, c: '#8b9096', steel: '#454c56', truss: 0.8 }, approx: true,
    signs: [{ side: 'direita', x: 0, y: 6.8, w: 13, h: 1.5, t: 'VILA OLÍMPICA DE CAXIAS', ink: '#1d3a78' }],
  },
  chopinzinho: {
    court: '#2f74de', apron: '#2f74de', mid: '#ee7634', centre: ['#4a4d55', '#ffffff'], under: '#b7b19c', night: '#191713',
    sides: long([{ rows: 9, y: 1.7, step: '#a19878', aisles: A3, aisle: '#b7ae90', base: '#c9c1a8', rail: '#b9bcbe' }]),
    wall: { c: '#d9d6c9', cols: [10, '#c9c5b6'] }, ends: { esquerda: { c: '#f0eee6', cols: undefined } },
    roof: { kind: 'plano', h: 12.8, up: 1.2, c: '#4a2c20', steel: '#2a1b15', truss: 0.8 },
    signs: [{ side: 'esquerda', x: 0, y: 6, w: 13, h: 2.2, t: 'CHOPINZINHO', ink: '#1b1c1f' }, { side: 'esquerda', x: 0, y: 4.7, w: 12, h: 0.16, t: '', bg: '#c9402c', ink: '#ffffff' }, { side: 'esquerda', x: 0, y: 4.5, w: 12, h: 0.12, t: '', bg: '#3f9a46', ink: '#ffffff' }, { side: 'direita', x: 4, y: 6.6, w: 5, h: 3.2, t: 'AQUI O ESPORTE ACONTECE!', bg: '#1f7a45', ink: '#ffffff' }],
    screen: { side: 'direita', x: -5, y: 7, w: 4.2 },
  },
  saomiguel: {
    court: '#2648b4', apron: '#2f5cc4', mid: '#dc3c46', centre: ['#50535c', '#ffffff'], under: '#1c4f86', night: '#141c2c',
    sides: round([{ rows: 8, y: 2, step: '#2358ba', aisles: A3, aisle: '#ecc81c', base: '#1f6a9c', rail: '#62c03c', fence: true }]), corners: true,
    wall: { c: '#2a62b0', bands: [[5.6, 1.4, '#dcb92a']], cols: [7, '#dcb92a'], win: { y: 7.6, h: 1.8, c: '#cfe0ea', frame: '#50606e', step: 1.8 } },
    roof: { kind: 'arco', h: 10.4, up: 5, c: '#b5b9bb', steel: '#6b7276', truss: 0.8 },
    signs: [{ side: 'direita', x: 0, y: 8.8, w: 12, h: 1.6, t: 'SÃO MIGUEL FUTSAL', bg: '#f7d325', ink: '#18224a' }],
  },
  joacaba: {
    court: [27, 48, 32], apron: 'taco', centre: ['#eef1ee', '#ffffff'], ink: '#2b33b0', under: '#4a3423', night: '#1b2126',
    sides: { ...long([{ rows: 9, y: 1.4, step: ['#93bfd4', '#d3dcdf'], seat: (_x, r) => (r > 4 ? '#2c74b6' : null), aisles: A3, aisle: '#e8c21c', base: '#b9cdd6', rail: '#25272c' }]), esquerda: [{ rows: 7, y: 1.4, step: ['#8fc4a4', '#b9d8c4'], aisles: [0], aisle: '#e8c21c', base: '#a9cbb6', rail: '#25272c' }], direita: [{ rows: 7, y: 1.4, step: ['#8fc4a4', '#b9d8c4'], aisles: [0], aisle: '#e8c21c', base: '#a9cbb6', rail: '#25272c' }] },
    wall: { c: '#dde3e4' }, ends: { esquerda: { c: '#a9d4b6' } },
    roof: { kind: 'aguas', h: 11, up: 3, c: '#c4c9ca', steel: '#838b90', truss: 0.8 },
    signs: [{ side: 'fundo', x: 14, y: 8.2, w: 7, h: 1.8, t: 'UNOESC', ink: '#1f4fa0' }, { side: 'esquerda', x: 0, y: 7.9, w: 11, h: 1.4, t: 'JOAÇABA FUTSAL', bg: '#2b33b0', ink: '#f5cf1e' }],
  },
  saolourenco: {
    court: [18, 44, 49], apron: 'taco', under: '#d2d3d2', night: '#171a1e',
    sides: { ...long([{ rows: 10, y: 1.4, step: '#d6d8da', seat: all('#1d2946'), aisles: A3, aisle: '#eceded', base: '#e4e5e6', rail: '#f0f1f2' }]), esquerda: [{ rows: 2, y: 4.4, z: 1, step: '#e4e5e6', base: '#eceded', rail: '#f0f1f2', crowd: 0.8 }] },
    wall: { c: '#e9eaeb', bands: [[8.2, 1.1, '#cfe0f0']], win: { y: 10, h: 1.1, c: '#eef6fb', frame: '#60676e', step: 1.8 } },
    roof: { kind: 'aguas', h: 11.6, up: 2.6, c: '#5b6268', steel: '#20262c', truss: 1.7 },
    signs: [{ side: 'direita', x: 0, y: 7.6, w: 12, h: 1.7, t: 'ARENA SÃO LOURENÇO', bg: '#1f7a45', ink: '#ffffff' }],
    screen: { side: 'direita', x: 0, y: 10.2, w: 3.8 },
  },
  concordia: {
    court: '#3a36b6', apron: '#2a5ccc', under: '#a59c82', night: '#1b1a16',
    sides: { ...long([{ rows: 7, y: 4.4, z: 1.6, step: '#8b8574', seat: blocks(8, '#b3262c', '#1f8a56'), aisles: A3, aisle: '#a29b88', base: '#d9d0b2', rail: '#eef0ee' }]), esquerda: [standing('#5a4a3c')], direita: [standing('#5a4a3c')] },
    wall: { c: '#d9d0b2' }, ends: { esquerda: { c: '#4b443a' }, direita: { c: '#4b443a' } },
    roof: { kind: 'aguas', h: 11.6, up: 2.6, c: '#6b675c', steel: '#36342e', truss: 1 }, approx: true,
    signs: [{ side: 'fundo', x: 0, y: 3.9, w: 48, h: 0.95, t: 'CONCÓRDIA / SC          CONCÓRDIA / SC          CONCÓRDIA / SC', bg: '#1b9c88', ink: '#ffffff', at: 1.6 }],
  },
  sport: {
    court: '#565c7c', apron: '#454a66', under: '#2b2b30', night: '#0f0f12',
    sides: { ...long([{ rows: 8, y: 1.5, step: '#3a3a3f', aisles: A2, aisle: '#c3141f', base: '#c3141f', rail: '#1b1b1f', crowd: 0.95 }]) },
    wall: { c: '#8b8c8e', bands: [[0, 1.8, '#17171a'], [1.8, 3.8, '#c01822']], win: { y: 6.4, h: 3.4, c: '#aab0b4', frame: '#6a6c70', kind: 'cobogo', step: 5 } },
    roof: { kind: 'aguas', h: 10.4, up: 5, c: '#4b5058', steel: '#22262d', truss: 1 }, approx: true,
    signs: [{ side: 'direita', x: 0, y: 4, w: 16, h: 1.7, t: 'SPORT CLUB DO RECIFE', bg: '#121214', ink: '#f2e01c' }, { side: 'esquerda', x: 0, y: 4, w: 16, h: 1.7, t: 'GINÁSIO MARCELINO LOPES', bg: '#121214', ink: '#f2c81c' }, { side: 'fundo', x: 0, y: 7.6, w: 22, h: 2, t: 'MOVIDO A TORCIDA', bg: '#e8c21c', ink: '#c01822' }],
  },
  saocaetano: {
    court: '#303339', apron: '#24262b', under: '#4a4c50', night: '#14181f',
    sides: { ...long([{ rows: 7, y: 1.6, step: '#2c8fca', aisles: A3, aisle: '#e2be22', base: '#dcb825', rail: '#ecc41c' }]), esquerda: [{ rows: 2, y: 4, z: 0.6, step: '#8a8d90', base: '#1f3c80', rail: '#ecc41c', crowd: 0.6 }], direita: [{ rows: 2, y: 4, z: 0.6, step: '#8a8d90', base: '#1f3c80', rail: '#ecc41c', crowd: 0.6 }] },
    wall: { c: '#d8d0b4', bands: [[0, 7.6, '#24458e']] },
    roof: { kind: 'plano', h: 12.8, up: 0.4, c: '#7b776c', steel: '#c9c3b2', truss: 0.5, lamps: [8, 4] },
    signs: [{ side: 'direita', x: 0, y: 8.8, w: 12, h: 1.4, t: 'SÃO CAETANO FUTSAL', ink: '#1f3c80' }],
  },
  dracena: {
    court: '#5b70d6', apron: '#5b70d6', centre: ['#4b4e58', '#ffffff'], under: '#a9aaa6', night: '#1a1d20',
    sides: long([{ rows: 6, y: 1.9, step: ['#4f9c48', '#e0bc24', '#2f5cae'], aisles: A2, aisle: '#e0bc24', base: '#eceae4', rail: '#3f8f3c' }]),
    wall: { c: '#eceae4', brick: '#d9d7d0', bands: [[2, 0.9, '#4f9c48']] },
    roof: { kind: 'arco', h: 9.4, up: 6.4, c: '#4d555d', steel: '#23292f', truss: 0.9 },
    signs: [{ side: 'direita', x: 0, y: 5.4, w: 10, h: 1.5, t: 'DRACENA FUTSAL', ink: '#3a3fc0' }], screen: { side: 'esquerda', x: 0, y: 6.6, w: 4.6 },
  },
  velez: {
    court: '#2b6cd4', apron: '#2b6cd4', mid: '#ee8a34', centre: ['#4a4f5c', '#ffffff'], under: '#1c3570', night: '#0e1422',
    sides: { ...long([{ rows: 8, y: 1.5, step: '#a9b0ba', aisles: A3, aisle: '#c6ccd4', base: '#1d44b0', rail: '#1c3fb0', crowd: 0.93 }]), esquerda: [{ rows: 5, y: 1.5, step: '#a9b0ba', aisles: [0], aisle: '#c6ccd4', base: '#1d44b0', rail: '#1c3fb0' }] },
    wall: { c: '#d3d8df', cols: [6, '#1c3fa0'], bands: [[8.8, 0.8, '#1c3fa0']] },
    roof: { kind: 'aguas', h: 10.6, up: 3.4, c: '#2b3444', steel: '#161c28', truss: 0.9, lamp: '#cfe4ff' },
    signs: [
      { side: 'fundo', x: -13, y: 7.6, w: 7, h: 1.6, t: 'ALVI AZUL', bg: '#16285a', ink: '#ffffff' }, { side: 'fundo', x: 0, y: 7.6, w: 9, h: 1.6, t: 'CAMAQUÃ É VÉLEZ', bg: '#1b3f94', ink: '#ffffff' }, { side: 'fundo', x: 13, y: 7.6, w: 7, h: 1.6, t: 'ALVI AZUL', bg: '#16285a', ink: '#ffffff' },
      { side: 'esquerda', x: 0, y: 7, w: 9, h: 1.8, t: 'CAMISA 6', bg: '#16285a', ink: '#ffffff' }, { side: 'direita', x: 0, y: 5.6, w: 10, h: 2.4, t: 'VÉLEZ', bg: '#101522', ink: '#ffffff' },
    ],
  },
  juventudems: {
    court: '#1f52c2', apron: '#f0dc3e', under: '#d9c63a', night: '#1d2024',
    sides: { ...long([{ rows: 9, y: 1.4, step: '#74797f', aisles: A3, aisle: '#e6b71e', base: '#8b9197', rail: '#2350b0', fence: true }]), esquerda: [{ rows: 6, y: 1.4, step: '#74797f', aisles: [0], aisle: '#e6b71e', base: '#8b9197', rail: '#2350b0', fence: true }] },
    wall: { c: '#a3a8ad', cols: [8, '#c4c8cb'] },
    roof: { kind: 'aguas', h: 11, up: 3, c: '#b4b8bb', steel: '#e0e2e3', truss: 0.8 },
    signs: [{ side: 'direita', x: 0, y: 5.6, w: 12, h: 1.8, t: 'DOURADOS', bg: '#1f4fb0', ink: '#ffffff' }],
  },
  lages: {
    court: '#4a60cc', apron: '#efe04c', under: '#4a4a4c', night: '#1a1817',
    sides: { ...long([{ rows: 9, y: 1.5, step: '#45454a', seat: all('#cf3a2e'), aisles: A3, aisle: '#dcb92c', base: '#a8a49a', rail: '#9c3a30', crowd: 0.6 }]), esquerda: [{ rows: 8, y: 1.5, step: '#45454a', seat: all('#dcb71c'), aisles: [0], aisle: '#dcb92c', base: '#a8a49a', rail: '#9c3a30', crowd: 0.6 }], direita: [{ rows: 8, y: 1.5, step: '#45454a', seat: all('#2740a8'), aisles: [0], aisle: '#dcb92c', base: '#a8a49a', rail: '#9c3a30', crowd: 0.6 }] },
    wall: { c: '#b8a88f', win: { y: 7.6, h: 2.6, c: '#f3f7f8', frame: '#6a5d4e', step: 2.6 } },
    roof: { kind: 'aguas', h: 11, up: 3.4, c: '#5d5650', steel: '#322d29', truss: 0.9 }, approx: true,
    signs: [{ side: 'direita', x: 0, y: 11, w: 12, h: 1.2, t: 'JONES MINOSSO', bg: '#a8322c', ink: '#ffffff' }],
  },
  americarn: {
    court: '#2a62da', apron: '#2f82e4', mid: '#ec6a30', under: '#c9b98c', night: '#221c12',
    sides: round([{ rows: 6, y: 1.5, step: '#8f8468', seat: all('#1f56b0'), aisles: A3, aisle: '#a89c7e', base: '#c4b48c', rail: '#2a5cb8' }, { rows: 9, y: 6.2, z: 4, step: '#8f8468', seat: all('#2465c4'), aisles: A4, aisle: '#a89c7e', base: '#ece8dc', rail: '#2a5cb8' }]), corners: true,
    wall: { c: '#a3926a' },
    roof: { kind: 'cupula', h: 11.6, up: 7, c: '#b7a578', steel: '#8b7a52', sky: '#efeee6', lamp: '#fff4d8' },
    signs: [{ side: 'fundo', x: 0, y: 6, w: 30, h: 0.75, t: 'O ESPORTE TEM A FORÇA DE MUDAR O MUNDO', bg: '#ece8dc', ink: '#26282c', at: 4 }, { side: 'esquerda', x: 0, y: 7.2, w: 11, h: 1.6, t: 'TMV', bg: '#c4202b', ink: '#ffffff', at: 4 }],
  },
  apodi: {
    court: '#3d9a84', apron: '#3d9a84', mid: '#e87a4c', centre: ['#eceeea', '#eceeea'], ink: '#23262a', under: '#5b8f82', night: '#20292a',
    sides: { ...long([{ rows: 6, y: 1.3, step: ['#46aea2', '#d8662f'], aisles: A2, aisle: '#8fc9bf', base: '#46aea2', rail: '#3b4a4c' }]), direita: [{ rows: 5, y: 1.3, step: '#4b5152', aisles: [0], aisle: '#6a7071', base: '#2f9c3e', rail: '#3b4a4c' }] },
    wall: { c: '#7cc6b9', win: { y: 5.4, h: 2.8, c: '#ea7a24', frame: '#7cc6b9', kind: 'cobogo', step: 4 }, cols: [4, '#6ab5a8'] }, ends: { direita: { c: '#2f9c3e', cols: undefined, win: undefined }, esquerda: { win: { y: 4.6, h: 4, c: '#f4fbfa', frame: '#7cc6b9', kind: 'cobogo', step: 4 } } },
    roof: { kind: 'arco', h: 9.2, up: 5.6, c: '#d4d8d6', steel: '#3b474b', truss: 0.8 },
    signs: [{ side: 'esquerda', x: 0, y: 3.6, w: 9, h: 1.4, t: 'APODI', bg: '#17181c', ink: '#f3d91e' }, { side: 'fundo', x: 0, y: 8.7, w: 8, h: 0.9, t: 'CIDADE DE APODI', bg: '#f3d91e', ink: '#17181c' }], screen: { side: 'esquerda', x: 7.5, y: 3.8, w: 3.6 },
  },
  // Castelinho, em São Luís
  balsas: {
    court: [23, 68, 41], apron: 'taco', centre: ['#7a3a1c', '#ffffff'], under: '#8a4a22', night: '#1b1722',
    sides: { ...long([{ rows: 9, y: 3.4, z: 0.6, step: '#d3d4dc', seat: mix('#d3303a', '#f0f0f2', '#3a86d0'), aisles: A3, aisle: '#ececf0', base: '#e2e2ec', rail: '#f7f7f9' }]), esquerda: [{ rows: 7, y: 3.4, z: 0.6, step: '#d3d4dc', seat: mix('#d3303a', '#f0f0f2', '#3a86d0'), aisles: [0], aisle: '#ececf0', base: '#e2e2ec', rail: '#f7f7f9' }], direita: [{ rows: 7, y: 3.4, z: 0.6, step: '#d3d4dc', seat: mix('#d3303a', '#f0f0f2', '#3a86d0'), aisles: [0], aisle: '#ececf0', base: '#e2e2ec', rail: '#f7f7f9' }] },
    wall: { c: '#e6e6ee', win: { y: 9.8, h: 0.8, c: '#33363e', frame: '#e6e6ee', step: 3 } },
    roof: { kind: 'arco', h: 11.4, up: 5, c: '#8b8088', steel: '#c4b9c0', truss: 1.6, lamps: [13, 2] },
    signs: [{ side: 'fundo', x: 0, y: 2.6, w: 17, h: 1.1, t: 'GINÁSIO GEORGIANA PFLUEGER', bg: '#2a2496', ink: '#ffffff', at: 0.6 }], screen: 'cubo', phrases: [['CASTELINHO', 'SÃO LUÍS']],
  },
};
