import type { Div } from '../engine/types';

/**
 * Clubes da LNF 2026 (divisão principal) e da LNF Silver 2026.
 * Nomes, cidades e ginásios vêm das páginas da LNF; elencos em squads.ts. Escudos são desenhos genéricos.
 * Cores aproximadas; as de São Miguel e Lages são provisórias (sem fonte).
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
  k('atlantico', 'Atlântico', 'ATL', 'Erechim', 'RS', 'Caldeirão do Galo', 3500, ['#0f7a45', '#c8202f', '#ffffff'], 'redondo', 79, 'ouro'),
  k('magnus', 'Magnus', 'MAG', 'Sorocaba', 'SP', 'Arena Sorocaba', 4263, ['#1b2a6b', '#f39a1e', '#ffffff'], 'losango', 80, 'ouro'),
  k('praia', 'Praia Clube', 'PRA', 'Uberlândia', 'MG', 'Arena G3', 1500, ['#1658b8', '#ffd23c', '#ffffff'], 'redondo', 78, 'ouro'),
  k('jaragua', 'Jaraguá', 'JAR', 'Jaraguá do Sul', 'SC', 'Arena Jaraguá', 8000, ['#f2c500', '#141414', '#d3202f'], 'escudo', 78, 'ouro'),
  k('pato', 'Pato', 'PAT', 'Pato Branco', 'PR', 'Arena Cláudio Petrycoski', 5000, ['#1d9ad6', '#ffffff', '#0c2c4d'], 'faixa', 75, 'ouro'),
  k('acbf', 'Carlos Barbosa', 'ACBF', 'Carlos Barbosa', 'RS', 'Centro Municipal de Eventos', 4000, ['#e8641b', '#17181c', '#ffffff'], 'escudo', 77, 'ouro'),
  k('campomourao', 'Campo Mourão', 'CAM', 'Campo Mourão', 'PR', 'Ginásio Belin Carolo', 4500, ['#c9202c', '#f4d11c', '#ffffff'], 'redondo', 74, 'ouro'),
  k('cascavel', 'Cascavel', 'CAS', 'Cascavel', 'PR', 'Ginásio Odilon Reinhardt', 1800, ['#f1c40f', '#12291f', '#d62b2b'], 'losango', 76, 'ouro'),
  k('umuarama', 'Umuarama', 'UMU', 'Umuarama', 'PR', 'Ginásio Amário Vieira da Costa', 4500, ['#2a9c4b', '#f4e04d', '#0d2f1a'], 'faixa', 72, 'ouro'),
  k('corinthians', 'Corinthians', 'COR', 'São Paulo', 'SP', 'Ginásio Wlamir Marques', 7000, ['#f2f2f2', '#121212', '#c4202e'], 'redondo', 77, 'ouro'),
  k('tubarao', 'Tubarão', 'TUB', 'Tubarão', 'SC', 'Arena Multiuso Estener Soratto', 5000, ['#0b3c8c', '#ffffff', '#38b6e8'], 'escudo', 72, 'ouro'),
  k('minas', 'Minas', 'MIN', 'Belo Horizonte', 'MG', 'Arena UniBH', 3600, ['#123a7a', '#ffffff', '#d62b2b'], 'losango', 74, 'ouro'),
  k('marreco', 'Marreco', 'MAR', 'Francisco Beltrão', 'PR', 'Complexo Esportivo Arrudão', 3500, ['#0e6f3c', '#ffffff', '#f2b705'], 'redondo', 71, 'ouro'),
  k('saojose', 'São José', 'SJO', 'São José dos Campos', 'SP', 'Ginásio Altos de Santana', 1500, ['#2f7fd1', '#f6d32d', '#ffffff'], 'faixa', 70, 'ouro'),
  k('intelli', 'Santo André/Intelli', 'INT', 'Santo André', 'SP', 'Ginásio Noêmia Assunção', 3000, ['#e4631f', '#1e3f8f', '#ffffff'], 'losango', 69, 'ouro'),

  k('vasco', 'Vasco', 'VAS', 'Rio de Janeiro', 'RJ', 'Ginásio Álvaro da Costa Melo', 2000, ['#16161a', '#ffffff', '#cc1f2f'], 'faixa', 71, 'prata'),
  k('chopinzinho', 'Chopinzinho', 'CHO', 'Chopinzinho', 'PR', 'Ginásio Deonisto Debona', 2000, ['#a81c2b', '#f5d033', '#ffffff'], 'escudo', 70, 'prata'),
  k('blumenau', 'Blumenau', 'BLU', 'Blumenau', 'SC', 'Vila Esportiva Bernardo Werner', 3200, ['#c42032', '#f4f4f4', '#1c5a37'], 'redondo', 69, 'prata'),
  k('saomiguel', 'São Miguel', 'SMI', 'São Miguel do Iguaçu', 'PR', 'Ginásio Joelson Marcelino', 4500, ['#5b2a86', '#f7c325', '#ffffff'], 'losango', 68, 'prata'),
  k('joacaba', 'Joaçaba', 'JOA', 'Joaçaba', 'SC', 'Ginásio UNOESC', 3500, ['#0c7b5b', '#ffffff', '#e03131'], 'escudo', 68, 'prata'),
  k('saolourenco', 'São Lourenço', 'SLO', 'São Lourenço do Oeste', 'SC', 'Arena São Lourenço', 1600, ['#1f6fb5', '#e5332a', '#ffffff'], 'faixa', 68, 'prata'),
  k('concordia', 'Concórdia', 'CON', 'Concórdia', 'SC', 'Centro de Eventos de Concórdia', 3000, ['#137a3f', '#f1f1f1', '#e3b505'], 'redondo', 66, 'prata'),
  k('sport', 'Sport', 'SPT', 'Recife', 'PE', 'Ginásio Marcelino Lopes', 1200, ['#c3141f', '#141414', '#f5c400'], 'faixa', 67, 'prata'),
  k('saocaetano', 'São Caetano', 'SCA', 'São Caetano do Sul', 'SP', 'Centro Esportivo Joaquim Cambaúva Rabello', 1200, ['#1d3f9b', '#e53935', '#ffffff'], 'escudo', 67, 'prata'),
  k('dracena', 'Dracena', 'DRA', 'Dracena', 'SP', 'Ginásio Alaor Ferrari', 1100, ['#127a7a', '#ffd34d', '#ffffff'], 'losango', 65, 'prata'),
  k('velez', 'Vélez Camaquã', 'VEL', 'Camaquã', 'RS', 'Ginásio Wadislau Niemxeski', 2000, ['#e9eef6', '#1b3f94', '#1b3f94'], 'escudo', 65, 'prata'),
  k('juventudems', 'Juventude', 'JUV', 'Dourados', 'MS', 'Ginásio Ulysses Guimarães', 3500, ['#1a8f4d', '#ffffff', '#103d24'], 'redondo', 64, 'prata'),
  k('lages', 'Lages', 'LAG', 'Lages', 'SC', 'Ginásio Jones Minosso', 5000, ['#f08a1c', '#1c7a3e', '#ffffff'], 'losango', 65, 'prata'),
  k('americarn', 'América', 'AME', 'Natal', 'RN', 'Ginásio Nélio Dias', 10000, ['#d21f2b', '#ffffff', '#7a0f17'], 'escudo', 64, 'prata'),
  k('apodi', 'Apodi', 'APO', 'Apodi', 'RN', 'Ginásio Vilson Custódio', 4000, ['#2362c4', '#ffe04a', '#ffffff'], 'faixa', 66, 'prata'),
  k('balsas', 'Balsas', 'BAL', 'Balsas', 'MA', 'Ginásio Georgiana Pflueger', 4500, ['#7b1f3a', '#f2e6c9', '#e3a81b'], 'redondo', 65, 'prata'),
];
export const CLUB: Record<string, Club> = Object.fromEntries(CLUBS.map((c) => [c.id, c]));
