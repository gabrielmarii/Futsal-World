import { CLUB } from '../../data/clubs';
import * as K from '../../engine/career';
import { DIV_NAME } from '../../engine/season';
import { useGame } from '../../store/game';
import { Bar, day, money } from '../kit';

export function Club() {
  const { career, act } = useGame(), c = career!, club = CLUB[c.clubId];
  const wages = K.mySquad(c).players.reduce((a, p) => a + p.wage, 0);
  return (
    <div className="office">
      <section className="panel"><h3>Diretoria e torcida</h3>
        <span className="kv">Confiança da diretoria<Bar v={c.board} label="Confiança" /></span><span className="kv">Apoio da torcida<Bar v={c.fans} label="Apoio" /></span>
        <p>A meta da temporada é {K.goalText(c)}. Se a confiança chegar a zero, você perde o cargo.</p></section>
      <section className="panel"><h3>Ingresso</h3><p className="dim">Jogos no {club.arena}, para {club.cap.toLocaleString('pt-BR')} pessoas. Ingresso caro rende mais por pessoa e esvazia o ginásio.</p>
        <label className="range"><span>Preço: <b>{money(c.ticket)}</b></span><input type="range" min={10} max={80} step={5} value={c.ticket} onChange={(e) => { const v = +e.target.value; act((d) => { d.ticket = v; }); }} /></label></section>
      <section className="panel"><h3>Patrocínio</h3>{c.sponsor ? <p><b>{c.sponsor.name}</b> paga {money(c.sponsor.perMatch)} por jogo e mais {money(c.sponsor.perWin)} por vitória, até o fim da temporada.</p> : <div className="stack">{c.sponsorOffers.map((s, i) => <button key={s.name} className="opt" onClick={() => act((d) => K.pickSponsor(d, i), `Contrato fechado com ${s.name}`)}><b>{s.name}</b><small>{money(s.perMatch)} por jogo e {money(s.perWin)} por vitória</small></button>)}</div>}</section>
      <section className="panel"><h3>Caixa</h3><b className="mid">{money(c.money)}</b><p className="dim">Folha salarial: {money(wages)} por mês.</p><ul className="ledger">{c.ledger.slice(0, 14).map((l, i) => <li key={i}><small>{day(l.date, { day: '2-digit', month: 'short' })}</small><span>{l.label}</span><b className={l.value < 0 ? 'neg' : 'pos'}>{l.value < 0 ? '-' : '+'}{money(Math.abs(l.value))}</b></li>)}{!c.ledger.length && <li><span className="dim">Os lançamentos aparecem depois do primeiro jogo.</span></li>}</ul></section>
      <section className="panel"><h3>Sua carreira</h3>{c.history.length ? <table><thead><tr><th>Ano</th><th>Clube</th><th>Divisão</th><th>Fase</th><th>Liga</th><th>Copa</th></tr></thead><tbody>{c.history.map((h, i) => <tr key={i}><td>{h.season}</td><td>{CLUB[h.clubId].name}</td><td>{DIV_NAME[h.div]}</td><td>{h.pos}º</td><td>{h.liga}</td><td>{h.copa}</td></tr>)}</tbody></table> : <p className="dim">Sua primeira temporada está em andamento. O resumo aparece aqui quando ela terminar.</p>}</section>
    </div>
  );
}
