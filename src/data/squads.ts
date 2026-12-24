import type { Pos } from '../engine/types';

/**
 * Elencos reais da temporada 2026, das páginas de equipes da LNF (lnfoficial.com.br/equipes, consultadas em 24/12/2026).
 * Cada linha: número, nome de quadra e posição (G, F, A, P). Traz até 18 nomes por clube, não a lista inteira.
 * - Onde a LNF não informa a posição, entrou como pivô (P): é a que falta em quase todas as páginas da Silver.
 * - Quem aparece em dois clubes (trocou de time no ano) ficou em um só.
 * - Força, idade, altura, pé e valores não vêm da LNF: são estimativas do jogo.
 */
const RAW: Record<string, string> = {
  joinville: '1 Matheus G,16 Kleyton G,22 Nando G,5 Alves F,11 Henrique F,13 Braian F,14 Pinheiro F,7 Luisinho A,8 Kevin A,10 Robinho A,18 Henmi A,20 Xuxa A,71 Dieguinho A,87 Lukinhas A,96 Elano A,9 Rufino P,25 Jacaré P,99 De Nez P',
  atlantico: '1 Ryan G,18 Rodrigo G,23 Portigliotti G,3 Erick F,4 Kaiky F,15 Léo Oliveira F,19 Batalha F,5 PL A,6 Pelle A,7 Ruanzin A,8 Pedro Paraguai A,10 Chape A,11 Hugo A,12 Allan A,14 Serginho A,9 Mariano P,25 Malcom P,27 Dudu P',
  magnus: '1 Leandro G,2 André Deko G,3 Pedro Rueckl G,4 Lucas Gomes F,14 Rodrigo F,28 Kaio Marinho F,5 Carlinhos A,6 Mendonça A,7 Joãozinho A,8 Pepita A,10 Leandro Lino A,11 Dieguinho A,17 Ryan A,20 Vagner A,9 Andrey P,25 Kauê P,77 Bruno Andrade P',
  praia: '2 Pedro G,16 Pietro G,30 Gian Wolverine G,8 Andrezinho F,10 Cabreúva F,55 Rafinha F,7 Murilo A,11 Gui Santos A,12 Bruno Iacovino A,17 Luiz Fernando A,23 Bazzinho A,27 Claudinho A,66 Vilian A,88 Rudi A,9 Gouvêa P,15 Gui Farinho P,99 Pesk P',
  jaragua: '1 Gamba G,22 Nicolas G,33 Cadu G,8 Leco F,16 Caetano F,28 Nenén F,88 Marcenio F,2 Tatinho A,7 Bruninho A,10 Pedrinho A,11 William A,17 Dian Luka A,18 Nattan A,26 Bruno A,32 Ruan A,14 Eka P,20 João P,66 Russo P',
  pato: '1 Djony G,3 Alysson G,33 Renato G,8 Gleidson F,57 Hiago F,77 Biel F,93 Max F,5 Zé Marques A,11 Duduzinho A,12 Vitinho A,14 Dudu A,15 Maicon A,16 Léo Catolé A,19 Mendes A,23 Luan A,9 Calvanese P,28 Brayan P,88 Jhonnas P',
  acbf: '1 Ângelo G,17 Henrique G,20 Vitão G,3 Gian F,8 Luis F,12 Ritter F,18 Scheffer F,5 Kayke A,6 JK A,7 Juninho A,10 William Bolt A,11 Marcolla A,14 Fogaça A,15 Meleca A,23 Vitinho A,9 Barbosinha P,19 Vilela P,21 João Guilherme P',
  campomourao: '2 Françoar G,23 Canton G,34 Leo G,3 Guilherme Lima F,16 Kauê F,1 Kaduzin A,5 Gustavo A,6 Selbach A,7 Baron A,10 Jabá A,11 Luan A,12 Guilherme A,30 Samuel Jr A,77 Jhony A,88 Pebinha A,15 Renan P,18 Tom P',
  cascavel: '1 Nicolas G,20 Ayran G,23 Neto G,8 Léo Maciel F,22 Gabriel F,27 Carlão F,61 Beraldo F,4 Samuel A,5 Geovani A,10 Russo A,16 Dantas A,17 Zequinha A,77 Leozinho A,80 Cangu A,9 Dallastra P,14 Vini P,38 Israel P,99 Kaio P',
  umuarama: '2 Rhuan G,12 Rafa Freitas G,22 Buiu G,5 Lucas F,8 Ferro F,16 Léo Brum F,70 Léo Brandão F,6 Vini Moraes A,11 Heitor A,20 Adenilson A,21 Macau A,56 Juninho A,77 Joãozinho A,88 Sawhan A,97 Vini Rod A,9 Vini Zarpellon P,10 Capinha P,30 Ernandes P',
  corinthians: '1 Koji G,2 Kelvin G,3 Lucas Oliveira G,14 Lucas Martins F,20 Caio Barros F,30 Papagaio F,34 Paiva F,7 Morales A,12 Igor Bredof A,13 Vandinho A,17 Kevin A,21 Renatinho A,31 Maicon A,35 Michel A,66 Patrick A,11 Rick P,19 Fabinho P,98 Nicolas P',
  tubarao: '1 Dudu Rigotti G,3 William G,17 Erick G,5 Bruno F,8 João Rigotti F,18 Túlio F,29 Duio F,4 Bigode A,10 Coxinha A,11 Pastega A,14 Glauber A,27 Alemão A,30 Luquinhas A,44 Phablinho A,55 Duduzinho A,6 Iuri P,12 Evandro P,19 Poveda P',
  minas: '1 Anderson G,2 Virtuoso G,22 Thalisson G,4 Felipe Potengi F,31 Farina F,44 Mineiro F,85 Clemente F,5 Willian A,6 Thierry Henrri A,7 Marco Túlio A,10 Bryan A,12 Higo A,13 Thainan A,17 Maia A,27 Ryanzinho A,9 Lucas Silva P,21 Raul P,77 Igor Costa P',
  marreco: '1 Lucas Dagnese G,3 Léo Parisotto G,25 Velloso G,2 Attos F,7 Dudu França F,23 Amadeu F,28 Kevin Ferreira F,5 Leo A,8 Caio Carioca A,10 Juninho A,11 Lucas Reginatto A,17 Léo Negrini A,18 Gustavinho A,24 Luisinho A,99 Pulguinha A,9 Matheus Gaúcho P,31 Vitão P,33 Ronald P',
  saojose: '1 Barack G,12 David G,18 Hélio Neves G,35 Gomes F,55 Biel F,71 Juninho F,4 Dentinho A,7 Caio A,8 Nicolas A,11 Erick A,14 Espeto A,15 Yan A,19 Robinho A,77 Lukinhas A,9 Fabinho P,17 Taubaté P,75 Gustagol P',
  intelli: '1 Gabi G,22 Eric G,33 Rafão G,3 Arthur F,8 Mancine F,10 Casagrande F,41 Bruno F,6 Robinho A,7 Betinho A,11 Jezin A,20 Léo Matos A,21 Felipinho A,27 Dudu A,29 DD A,77 Xaropinho A,9 Bob P,14 Vinícius P,93 Gui Reis P',

  vasco: '19 Gabriel G,84 Higor G,88 Renan G,3 Felipe F,7 Loureiro F,8 Marquinhos F,15 Rafa Félix F,6 Kadu A,10 Raul Rocha A,12 PK A,17 Mithyuê A,23 Murillo A,70 Neto A,77 Formiga A,80 Rabisco A,1 Jotha P,11 Coito P,99 Elisandro Imperador P',
  chopinzinho: '1 Hulk G,19 João Neto G,83 Willian G,7 Neguinho F,16 Thales F,31 São Pedro F,87 Léo Souza F,5 Vitor Hugo A,8 Ian A,10 Ceará A,11 Matheus A,12 Kelven A,14 Lucão A,15 Vinissin A,22 Suelton A,6 João Batista P,9 Lucas P,20 Cappa P',
  blumenau: '1 Dalton G,2 Kelwin G,19 Bertoldo G,4 DG F,5 Freyer F,7 Deivão F,12 Marco F,8 Gamarra A,10 Bona A,14 Thiaguinho A,17 Erik A,20 Bateria A,22 Marinho A,25 Ceará A,29 Coutinho A,68 Marquinhos P,70 Nick P,77 Lucas P',
  saomiguel: '1 João G,2 Mateus G,19 Michalski G,5 Luiz F,16 Juan F,25 JP F,28 Delegado F,3 Yago A,4 Galinho A,6 Vitinho Ceará A,7 Tomate A,8 Caique A,11 Pedro A,20 Crygor A,77 Arthur A,9 Romão P,14 Vitor Bala P,18 Mamute P',
  joacaba: '3 Guilherme G,12 Léo Gil G,20 Jackson G,6 Rizzi F,7 Júlio F,23 Pastel F,8 Lucas Borges A,9 Ceará A,10 Kiuan A,11 Vitinho A,17 William A,21 Biro A,27 Sili A,5 Eduardo P,14 Galiotto P,15 Breno P,77 Dimas P',
  saolourenco: '1 Felipe dos Santos G,22 Serjão G,26 Saraiva G,4 Pirulito F,16 Gabriel F,21 Thauan F,31 Churrasco F,7 Ian A,8 Nathan A,10 Claudinho A,12 Pedro Henrique A,17 Pedrinho A,18 Vico A,20 Marcos Vinicius A,77 Léo A,11 Selbach P,23 Gessé P,30 Marco Antônio P',
  concordia: '1 Mendonça G,2 Tilim G,16 Léo G,8 Soster F,19 Índio F,81 Chico F,98 Kris Maranhão F,11 Orlandini A,13 Gui Pimenta A,15 Antônio A,17 Kevin A,18 Esquerda A,20 Vitinho A,21 Douglinhas A,22 Dudu A,7 Natã Clei P,9 Tonhão P,10 Samuel P',
  sport: '1 Arthur G,2 Jefe G,20 Thiago Soares G,7 Major F,10 Rafael Rato F,11 Joãozinho F,18 Marcílio F,5 Diece A,6 Aquino A,8 Neto Lira A,17 Sapinho A,22 Caio A,31 Iago A,77 Rick A,87 Danilo A,4 Gabriel P,9 Guilherme P,13 Henrique P',
  saocaetano: '1 Andrey Lima G,22 Mateus G,23 Buchecha G,5 Léo F,8 Segala F,26 Paulinho F,37 Thalles F,7 Maurício A,12 Pietro Silva A,17 Gabriel A,30 Yuri A,32 Marcelinho A,33 Lukinha A,55 Gustavinho A,57 William A,10 Rodriguinho P,11 Índio P,19 Botinho P',
  dracena: '2 Benites G,20 Victor Scheidt G,98 Tiago G,13 Gu Cardozo F,16 Pelé F,23 Paulo Victor F,96 Matheusão F,6 Lipe A,7 Alanzinho A,8 Lucas A,10 Nandinho A,11 Cabelinho A,12 Marcelinho A,27 Sandrinho A,46 Pavão A,9 Vitinho P,90 Kauan P',
  velez: '2 Obina G,14 Pedro G,21 Betinho G,1 Xitão F,8 Henrique Luft F,10 Juninho F,5 Fabinho A,6 Wendell A,7 Gurgel A,12 Pedro Gato A,20 Otávio A,27 Gui Falcão A,98 Foguinho A,10 Salah A,11 José P,16 Genaro P,18 Lucas P',
  juventudems: '1 Thiago G,2 Jackson G,12 Luiz G,7 Wellington F,8 Juninho F,13 Hygor Mauá F,4 Ryan A,5 Pogba A,6 Erick Carmo A,11 Ronald A,14 Magrelo A,16 Lucas Freitas A,17 Joãozinho A,18 Juninho Fonseca A,9 Flaviano P,10 Acre P,15 Riquelme P',
  lages: '1 Maicão G,4 Eric G,22 Alison G,5 Vini F,11 Josué F,80 Teteu F,3 Guto A,7 Cattoni A,10 Marquinhos A,12 Ricardo A,20 Bernardo A,29 Guilherme A,77 Willian A,87 Gabriel A,6 Christian Alano P,14 Isac P,15 Vacaria P',
  americarn: '1 Paraíba G,2 Rapadura G,17 Davi G,5 Rogério F,12 Roldão F,14 Caíque F,18 Felipe F,7 Jucimar A,8 Rickelb A,10 Richardson A,11 DD A,13 Bruno A,19 Parminha A,20 Lenon A,22 David Boneca A,9 Betinho P,15 O Mago P,92 Sabará P',
  apodi: '2 Abner G,22 Thiago G,30 Daniel G,8 Rodrigo F,88 Tuty F,4 Vitor A,7 João Wesley A,10 Batatinha A,11 Maiquinho A,12 Alan A,13 Marlon A,14 Levy A,17 Tiqueno A,18 Luanzinho A,19 Matheus A,25 Pedro Carioca A,91 André Nem P',
  balsas: '1 Gabriel G,2 Danilo G,30 Inaldo G,5 Carlos Recife F,6 Weskley F,12 André F,61 Fredson F,4 A4 A,7 Rodriguinho A,8 Jeandson A,10 Adson A,11 Wekson A,14 Luis A,15 Leandro A,16 Cleyton A,9 Cacau P,13 João Gustavo P,79 Rani P',
};
const POS: Record<string, Pos> = { G: 'GOL', F: 'FIX', A: 'ALA', P: 'PIV' };
export interface Real { num: number; name: string; pos: Pos }
export const SQUADS: Record<string, Real[]> = Object.fromEntries(Object.entries(RAW).map(([id, s]) => [id, s.split(',').map((x) => {
  const m = /^(\d+) (.+) ([GFAP])$/.exec(x)!;
  return { num: +m[1], name: m[2], pos: POS[m[3]] };
})]));
