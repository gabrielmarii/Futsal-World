import type { Div } from '../engine/types';

/**
 * Clubes da LNF 2026 (divisão principal) e da LNF Silver 2026.
 * Nomes, cidades e ginásios vêm das páginas da LNF; elencos em squads.ts. Escudos são desenhos genéricos.
 * Cores tiradas dos uniformes nas fotos de 2025 e 2026. O Vasco mandou os jogos de 2026 em Duque de Caxias.
 */
export interface Club {
  id: string; name: string; short: string; city: string; uf: string;
  arena: string; cap: number;
  /** Cor principal, secundária e do detalhe do escudo. */
  c: [string, string, string];
  crest: 'escudo' | 'redondo' | 'losango' | 'faixa';
  str: number; div: Div;
}
const k = (id: string, name: string, short: string, city: string, uf: string, arena: string, cap: number,
  c: [string, string, string], crest: Club['crest'], str: number, div: Div): Club => ({ id, name, short, city, uf, arena, cap, c, crest, str, div });

export const CLUBS: Club[] = [
  k('joinville', 'Joinville', 'JEC', 'Joinville', 'SC', 'Centreventos Cau Hansen', 4000, ['#d3202f', '#111318', '#ffffff'], 'escudo', 80, 'ouro'),
  k('atlantico', 'Atlântico', 'ATL', 'Erechim', 'RS', 'Caldeirão do Galo', 3500, ['#b3152e', '#ffffff', '#0f7a45'], 'redondo', 79, 'ouro'),
  k('magnus', 'Magnus', 'MAG', 'Sorocaba', 'SP', 'Arena Sorocaba', 4263, ['#f2a81d', '#1b2a6b', '#ffffff'], 'losango', 80, 'ouro'),
  k('praia', 'Praia Clube', 'PRA', 'Uberlândia', 'MG', 'Arena G3', 1500, ['#f4e01a', '#17181c', '#1658b8'], 'redondo', 78, 'ouro'),
  k('jaragua', 'Jaraguá', 'JAR', 'Jaraguá do Sul', 'SC', 'Arena Jaraguá', 8000, ['#f2c500', '#141414', '#d3202f'], 'escudo', 78, 'ouro'),
  k('pato', 'Pato', 'PAT', 'Pato Branco', 'PR', 'Arena Cláudio Petrycoski', 5000, ['#1d9ad6', '#ffffff', '#0c2c4d'], 'faixa', 75, 'ouro'),
  k('acbf', 'Carlos Barbosa', 'ACBF', 'Carlos Barbosa', 'RS', 'Centro Municipal de Eventos', 4000, ['#e8641b', '#17181c', '#ffffff'], 'escudo', 77, 'ouro'),
  k('campomourao', 'Campo Mourão', 'CAM', 'Campo Mourão', 'PR', 'Ginásio Belin Carolo', 4500, ['#17181e', '#c9202c', '#ffffff'], 'redondo', 74, 'ouro'),
  k('cascavel', 'Cascavel', 'CAS', 'Cascavel', 'PR', 'Ginásio Odilon Reinhardt', 1800, ['#cf1f33', '#1c2550', '#ffffff'], 'losango', 76, 'ouro'),
  k('umuarama', 'Umuarama', 'UMU', 'Umuarama', 'PR', 'Ginásio Amário Vieira da Costa', 4500, ['#2450c0', '#16245c', '#f4c81c'], 'faixa', 72, 'ouro'),
  k('corinthians', 'Corinthians', 'COR', 'São Paulo', 'SP', 'Ginásio Wlamir Marques', 7000, ['#f2f2f2', '#121212', '#c4202e'], 'redondo', 77, 'ouro'),
  k('tubarao', 'Tubarão', 'TUB', 'Tubarão', 'SC', 'Arena Multiuso Estener Soratto', 5000, ['#0b3c8c', '#ffffff', '#38b6e8'], 'escudo', 72, 'ouro'),
  k('minas', 'Minas', 'MIN', 'Belo Horizonte', 'MG', 'Arena UniBH', 3600, ['#123a7a', '#ffffff', '#d62b2b'], 'losango', 74, 'ouro'),
  k('marreco', 'Marreco', 'MAR', 'Francisco Beltrão', 'PR', 'Complexo Esportivo Arrudão', 3500, ['#0e6f3c', '#ffffff', '#f2b705'], 'redondo', 71, 'ouro'),
  k('saojose', 'São José', 'SJO', 'São José dos Campos', 'SP', 'Ginásio Altos de Santana', 1500, ['#f3e11e', '#1b2346', '#2f7fd1'], 'faixa', 70, 'ouro'),
  k('intelli', 'Santo André/Intelli', 'INT', 'Santo André', 'SP', 'Ginásio Noêmia Assunção', 3000, ['#1f4fc0', '#ffffff', '#d62b2b'], 'losango', 69, 'ouro'),

  k('vasco', 'Vasco', 'VAS', 'Rio de Janeiro', 'RJ', 'Vila Olímpica de Duque de Caxias', 2000, ['#16161a', '#ffffff', '#cc1f2f'], 'faixa', 71, 'prata'),
  k('chopinzinho', 'Chopinzinho', 'CHO', 'Chopinzinho', 'PR', 'Ginásio Deonisto Debona', 2000, ['#17181c', '#ffffff', '#e0552a'], 'escudo', 70, 'prata'),
  k('blumenau', 'Blumenau', 'BLU', 'Blumenau', 'SC', 'Vila Esportiva Bernardo Werner', 3200, ['#17181c', '#c42032', '#f2b705'], 'redondo', 69, 'prata'),
  k('saomiguel', 'São Miguel', 'SMI', 'São Miguel do Iguaçu', 'PR', 'Ginásio Joelson Marcelino', 4500, ['#f7d325', '#18224a', '#ffffff'], 'losango', 68, 'prata'),
  k('joacaba', 'Joaçaba', 'JOA', 'Joaçaba', 'SC', 'Ginásio UNOESC', 3500, ['#2b33b0', '#f5cf1e', '#ffffff'], 'escudo', 68, 'prata'),
  k('saolourenco', 'São Lourenço', 'SLO', 'São Lourenço do Oeste', 'SC', 'Arena São Lourenço', 1600, ['#1f9a94', '#18233f', '#ffffff'], 'faixa', 68, 'prata'),
  k('concordia', 'Concórdia', 'CON', 'Concórdia', 'SC', 'Centro de Eventos de Concórdia', 3000, ['#ffffff', '#d62b2b', '#137a3f'], 'redondo', 66, 'prata'),
  k('sport', 'Sport', 'SPT', 'Recife', 'PE', 'Ginásio Marcelino Lopes', 1200, ['#c3141f', '#141414', '#f5c400'], 'faixa', 67, 'prata'),
  k('saocaetano', 'São Caetano', 'SCA', 'São Caetano do Sul', 'SP', 'Centro Esportivo Joaquim Cambaúva Rabello', 1200, ['#2036c8', '#ffffff', '#e53935'], 'escudo', 67, 'prata'),
  k('dracena', 'Dracena', 'DRA', 'Dracena', 'SP', 'Ginásio Alaor Ferrari', 1100, ['#3a3fc0', '#ffffff', '#ffd34d'], 'losango', 65, 'prata'),
  k('velez', 'Vélez Camaquã', 'VEL', 'Camaquã', 'RS', 'Ginásio Wadislau Niemxeski', 2000, ['#e9eef6', '#1b3f94', '#1b3f94'], 'escudo', 65, 'prata'),
  k('juventudems', 'Juventude', 'JUV', 'Dourados', 'MS', 'Ginásio Ulysses Guimarães', 3500, ['#f2c21c', '#17181c', '#ffffff'], 'redondo', 64, 'prata'),
  k('lages', 'Lages', 'LAG', 'Lages', 'SC', 'Ginásio Jones Minosso', 5000, ['#7fbfe6', '#1f3fb0', '#ffffff'], 'losango', 65, 'prata'),
  k('americarn', 'América', 'AME', 'Natal', 'RN', 'Ginásio Nélio Dias', 10000, ['#d21f2b', '#ffffff', '#7a0f17'], 'escudo', 64, 'prata'),
  k('apodi', 'Apodi', 'APO', 'Apodi', 'RN', 'Ginásio Vilson Custódio', 4000, ['#f3d91e', '#17181c', '#2f9c3c'], 'faixa', 66, 'prata'),
  k('balsas', 'Balsas', 'BAL', 'Balsas', 'MA', 'Ginásio Georgiana Pflueger', 4500, ['#ffffff', '#2b2f8f', '#d62b2b'], 'redondo', 65, 'prata'),
];
export const CLUB: Record<string, Club> = Object.fromEntries(CLUBS.map((c) => [c.id, c]));
