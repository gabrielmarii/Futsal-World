/** Ginásios com visual próprio. Quem não está aqui usa o ginásio padrão, nas cores do mandante. */
export type Side3 = 'fundo' | 'frente' | 'esquerda' | 'direita' | 'canto';
export interface Venue {
  rows: number; crowd: number;
  /** Taco: matiz, saturação e luz. */
  wood: [number, number, number];
  apron: string; paintedAreas: boolean; centre: [string, string]; apronText: string;
  step: string; wall: string; floor: string; night: string;
  /** Placa abaixo da arquibancada do letreiro. */
  sign: string;
  /** Frases que o telão alterna com o placar. */
  phrases: string[][];
  /** Cor da cadeira; `x` vai do centro da arquibancada para a direita. Nulo é corredor. */
  seat(side: Side3, x: number, row: number): string | null;
  /** Letreiro nas cadeiras: ali a torcida senta menos, para dar para ler. */
  mosaic(side: Side3, x: number): boolean;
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

export const VENUES: Record<string, Venue> = {
  // Ginásio Poliesportivo Wlamir Marques, a partir das fotos e do vídeo de referência
  corinthians: {
    rows: 14, crowd: 0.5, wood: [28, 60, 51], apron: '#0d0d10', paintedAreas: false, centre: ['#0d0d10', '#b5121b'], apronText: 'CORINTHIANS',
    step: '#2b2c31', wall: '#141519', floor: '#47494f', night: '#060608', sign: 'GINÁSIO POLIESPORTIVO WLAMIR MARQUES', phrases: [['AQUI É', 'CORINTHIANS'], ['SANGUE', 'NO OLHO']],
    mosaic: (s, x) => s === 'direita' && Math.abs(x) < 8.6,
    seat(s, x, row) {
      const a = Math.abs(x);
      if (s === 'canto') return RED;
      if (s === 'esquerda') return Math.abs(a - 8) < 0.5 ? null : RED;
      if (s === 'direita') {
        if (a > 8.7) return RED;
        if (a > 7.9) return null;
        const c = TIMAO[11 - row]?.[Math.round(x / SEAT + 10)];
        return c === '#' ? BLACK : GOLD;
      }
      if (Math.abs(a - 9) < 0.5 || Math.abs(a - 18.5) < 0.5) return null;
      return a < 9 ? BLACK : a < 18.5 ? GREY : RED;
    },
  },
};
