import type { Div } from '../engine/types';

/**
 * Clubes da LNF 2026 (divisão principal) e da LNF Silver 2026.
 * Nomes e cidades são reais; escudos são desenhos genéricos nas cores do clube, e os elencos são fictícios.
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
  k('joinville', 'Joinville', 'JEC', 'Joinville', 'SC', 'Centreventos Cau Hansen', 2500, ['#d3202f', '#111318', '#ffffff'], 'escudo', 80, 'ouro'),
  k('atlantico', 'Atlântico', 'ATL', 'Erechim', 'RS', 'Caldeirão do Galo', 3500, ['#0f7a45', '#c8202f', '#ffffff'], 'redondo', 79, 'ouro'),
  k('magnus', 'Magnus', 'MAG', 'Sorocaba', 'SP', 'Arena Sorocaba', 5000, ['#1b2a6b', '#f39a1e', '#ffffff'], 'losango', 80, 'ouro'),
  k('praia', 'Praia Clube', 'PRA', 'Uberlândia', 'MG', 'Arena Praia', 2200, ['#1658b8', '#ffd23c', '#ffffff'], 'redondo', 78, 'ouro'),
  k('jaragua', 'Jaraguá', 'JAR', 'Jaraguá do Sul', 'SC', 'Arena Jaraguá', 8000, ['#f2c500', '#141414', '#d3202f'], 'escudo', 78, 'ouro'),
  k('pato', 'Pato', 'PAT', 'Pato Branco', 'PR', 'Ginásio Dolivar Lavarda', 1500, ['#1d9ad6', '#ffffff', '#0c2c4d'], 'faixa', 75, 'ouro'),
  k('acbf', 'Carlos Barbosa', 'ACBF', 'Carlos Barbosa', 'RS', 'Centro Municipal de Eventos', 4000, ['#e8641b', '#17181c', '#ffffff'], 'escudo', 77, 'ouro'),
  k('campomourao', 'Campo Mourão', 'CAM', 'Campo Mourão', 'PR', 'Ginásio Belin Carolo', 4500, ['#c9202c', '#f4d11c', '#ffffff'], 'redondo', 74, 'ouro'),
  k('cascavel', 'Cascavel', 'CAS', 'Cascavel', 'PR', 'Ginásio da Neva', 1800, ['#f1c40f', '#12291f', '#d62b2b'], 'losango', 76, 'ouro'),
  k('umuarama', 'Umuarama', 'UMU', 'Umuarama', 'PR', 'Ginásio Amário Vieira da Costa', 4500, ['#2a9c4b', '#f4e04d', '#0d2f1a'], 'faixa', 72, 'ouro'),
  k('corinthians', 'Corinthians', 'COR', 'São Paulo', 'SP', 'Ginásio Wlamir Marques', 7000, ['#f2f2f2', '#121212', '#c4202e'], 'redondo', 77, 'ouro'),
  k('tubarao', 'Tubarão', 'TUB', 'Tubarão', 'SC', 'Ginásio Estener Soratto', 3600, ['#0b3c8c', '#ffffff', '#38b6e8'], 'escudo', 72, 'ouro'),
  k('minas', 'Minas', 'MIN', 'Belo Horizonte', 'MG', 'Arena UniBH', 3600, ['#123a7a', '#ffffff', '#d62b2b'], 'losango', 74, 'ouro'),
  k('marreco', 'Marreco', 'MAR', 'Francisco Beltrão', 'PR', 'Arrudão', 3500, ['#0e6f3c', '#ffffff', '#f2b705'], 'redondo', 71, 'ouro'),
  k('saojose', 'São José', 'SJO', 'São José dos Campos', 'SP', 'Tênis Clube', 2500, ['#2f7fd1', '#f6d32d', '#ffffff'], 'faixa', 70, 'ouro'),
  k('intelli', 'Santo André/Intelli', 'INT', 'Santo André', 'SP', 'Ginásio Noêmia Assunção', 1000, ['#e4631f', '#1e3f8f', '#ffffff'], 'losango', 69, 'ouro'),

  k('vasco', 'Vasco', 'VAS', 'Rio de Janeiro', 'RJ', 'Ginásio de São Januário', 2500, ['#16161a', '#ffffff', '#cc1f2f'], 'faixa', 71, 'prata'),
  k('chopinzinho', 'Chopinzinho', 'CHO', 'Chopinzinho', 'PR', 'Ginásio de Chopinzinho', 2000, ['#a81c2b', '#f5d033', '#ffffff'], 'escudo', 70, 'prata'),
  k('blumenau', 'Blumenau', 'BLU', 'Blumenau', 'SC', 'Complexo Bernardo Werner', 5000, ['#c42032', '#f4f4f4', '#1c5a37'], 'redondo', 69, 'prata'),
  k('esportefuturo', 'Esporte Futuro', 'EFU', 'Toledo', 'PR', 'Ginásio Alcides Pan', 3780, ['#5b2a86', '#f7c325', '#ffffff'], 'losango', 68, 'prata'),
  k('joacaba', 'Joaçaba', 'JOA', 'Joaçaba', 'SC', 'Centro de Eventos da Unoesc', 5500, ['#0c7b5b', '#ffffff', '#e03131'], 'escudo', 68, 'prata'),
  k('saolourenco', 'São Lourenço', 'SLO', 'São Lourenço do Oeste', 'SC', 'Ginásio do CEIM', 1900, ['#1f6fb5', '#e5332a', '#ffffff'], 'faixa', 68, 'prata'),
  k('concordia', 'Concórdia', 'CON', 'Concórdia', 'SC', 'Ginásio de Concórdia', 2200, ['#137a3f', '#f1f1f1', '#e3b505'], 'redondo', 66, 'prata'),
  k('sport', 'Sport', 'SPT', 'Recife', 'PE', 'Ginásio da Ilha', 2500, ['#c3141f', '#141414', '#f5c400'], 'faixa', 67, 'prata'),
  k('saocaetano', 'São Caetano', 'SCA', 'São Caetano do Sul', 'SP', 'Ginásio Milton Feijão', 3000, ['#1d3f9b', '#e53935', '#ffffff'], 'escudo', 67, 'prata'),
  k('dracena', 'Dracena', 'DRA', 'Dracena', 'SP', 'Ginásio de Dracena', 1800, ['#127a7a', '#ffd34d', '#ffffff'], 'losango', 65, 'prata'),
  k('velez', 'Vélez Camaquã', 'VEL', 'Camaquã', 'RS', 'Ginásio de Camaquã', 1800, ['#e9eef6', '#1b3f94', '#1b3f94'], 'escudo', 65, 'prata'),
  k('juventudems', 'Juventude', 'JUV', 'Dourados', 'MS', 'Ginásio de Dourados', 2500, ['#1a8f4d', '#ffffff', '#103d24'], 'redondo', 64, 'prata'),
  k('sorriso', 'Sorriso', 'SOR', 'Sorriso', 'MT', 'Ginásio de Sorriso', 2000, ['#f08a1c', '#1c7a3e', '#ffffff'], 'losango', 65, 'prata'),
  k('americarn', 'América', 'AME', 'Natal', 'RN', 'Ginásio de Natal', 2500, ['#d21f2b', '#ffffff', '#7a0f17'], 'escudo', 64, 'prata'),
  k('apodi', 'Apodi', 'APO', 'Apodi', 'RN', 'Ginásio de Apodi', 1500, ['#2362c4', '#ffe04a', '#ffffff'], 'faixa', 66, 'prata'),
  k('balsas', 'Balsas', 'BAL', 'Balsas', 'MA', 'Ginásio de Balsas', 1500, ['#7b1f3a', '#f2e6c9', '#e3a81b'], 'redondo', 65, 'prata'),
];
export const CLUB: Record<string, Club> = Object.fromEntries(CLUBS.map((c) => [c.id, c]));
