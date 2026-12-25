import { useState } from 'react';
import { CLUB } from '../../data/clubs';
import * as K from '../../engine/career';
import { DIV_NAME, STAGE_NAME, table, tieWinner, winnerOf } from '../../engine/season';
import type { Career, Comp, Div, Fixture, Stage } from '../../engine/types';
import { useGame } from '../../store/game';
import { Crest, Face, Modal, day } from '../kit';
import { LeagueMark, Poster, ScoreCard, decisive, pathOf, roundName } from '../liga';

type View = 'tabela' | 'rodada' | 'jogos' | 'mata' | 'copa' | 'artilharia';
export function Season() {
  const c = useGame((s) => s.career)!, mine = K.divOf(c, c.clubId);
  const [div, setDiv] = useState<Div>(mine), [v, setV] = useState<View>('tabela');
  return (
    <div className="season">
      <header className="lhead"><h1>{v === 'copa' ? 'Copa LNF' : DIV_NAME[v === 'jogos' ? mine : div]}</h1><b>{c.season}</b><LeagueMark /></header>
      <div className="row wrap"><div className="seg">{([['tabela', 'Tabela'], ['rodada', 'Rodada'], ['jogos', 'Meus jogos'], ['mata', 'Mata-mata'], ['copa', 'Copa'], ['artilharia', 'Artilharia']] as [View, string][]).map(([k, n]) => <button key={k} className={v === k ? 'on' : ''} onClick={() => setV(k)}>{n}</button>)}</div>
        {(v === 'tabela' || v === 'rodada' || v === 'mata' || v === 'artilharia') && <div className="seg">{(['ouro', 'prata'] as Div[]).map((d) => <button key={d} className={d === div ? 'on' : ''} onClick={() => setDiv(d)}>{DIV_NAME[d]}</button>)}</div>}</div>
      {v === 'tabela' && <Table c={c} div={div} />}{v === 'rodada' && <Round key={div} c={c} div={div} />}{v === 'jogos' && <Mine c={c} />}{v === 'mata' && <Bracket c={c} comp="liga" div={div} />}{v === 'copa' && <Bracket c={c} comp="copa" />}{v === 'artilharia' && <Scorers c={c} div={div} />}
    </div>
  );
}
function Table({ c, div }: { c: Career; div: Div }) {
  return (
    <div className="panel scroll"><table className="full"><thead><tr><th /><th>Clube</th><th>Pts</th><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th><th>Últimos</th></tr></thead><tbody>{table(c, div).map((r, i) => <tr key={r.id} className={`${r.id === c.clubId ? 'me' : ''} ${i < 4 ? 'z1' : i < 12 ? 'z2' : i > 13 && div === 'ouro' ? 'z3' : ''}`}><td>{i + 1}</td><td><span className="tn"><Crest id={r.id} size={26} />{CLUB[r.id].name}</span></td><td><b>{r.pts}</b></td><td>{r.j}</td><td>{r.v}</td><td>{r.e}</td><td>{r.d}</td><td>{r.gp}</td><td>{r.gc}</td><td>{r.gp - r.gc}</td><td><span className="last">{r.last.slice(-5).map((x, k) => <i key={k} className={x} title={{ v: 'Vitória', e: 'Empate', d: 'Derrota' }[x]}>{x.toUpperCase()}</i>)}</span></td></tr>)}</tbody></table>
      <p className="legend"><span className="z1">Direto às quartas</span><span className="z2">Oitavas</span>{div === 'ouro' && <span className="z3">Cai para a Liga Silver</span>}</p></div>
  );
}
const mark = (c: Career, f: Fixture) => { if (!f.score) return undefined; const w = winnerOf(f); return !w ? 'e' : w === c.clubId ? 'v' : 'd'; };
const mineIn = (c: Career, f: Fixture) => f.home === c.clubId || f.away === c.clubId;
/** Todos os placares de uma rodada da primeira fase. */
function Round({ c, div }: { c: Career; div: Div }) {
  const played = c.fixtures.filter((f) => f.comp === 'liga' && f.stage === 'fase' && f.score).reduce((a, f) => Math.max(a, f.round), 1);
  const [n, setN] = useState(played), at = c.slots.find((s) => s.comp === 'liga' && s.stage === 'fase' && s.round === n)!;
  return (
    <><div className="rounds"><button className="btn" disabled={n === 1} onClick={() => setN(n - 1)} aria-label="Rodada anterior">‹</button><div><h2>Rodada {n}</h2><p className="dim">{day(at.date)}</p></div><button className="btn" disabled={n === 15} onClick={() => setN(n + 1)} aria-label="Próxima rodada">›</button></div>
      <div className="scores">{c.fixtures.filter((f) => f.comp === 'liga' && f.stage === 'fase' && f.div === div && f.round === n).map((f) => <ScoreCard key={f.id} home={f.home} away={f.away} score={f.score} tone={mineIn(c, f) ? 'ouro' : 'liga'} />)}</div></>
  );
}
function Mine({ c }: { c: Career }) {
  const xs = c.slots.map((s, i) => ({ s, f: K.myFixture(c, i) })).filter((x) => x.f);
  return <div className="scores">{xs.map(({ s, f }) => <ScoreCard key={f!.id} home={f!.home} away={f!.away} score={f!.score} pens={f!.pens} mark={mark(c, f!)} tone={decisive(s.stage) ? 'ouro' : 'liga'} label={`${s.comp === 'copa' ? 'Copa, ' : ''}${roundName({ ...f!, ...s })}${f!.score ? '' : `, ${day(s.date, { day: '2-digit', month: 'short' })}`}`} />)}</div>;
}
/** Cartaz da final com os dois jogos e o caminho de cada finalista. */
function Final({ c, fs }: { c: Career; fs: Fixture[] }) {
  const last = fs[fs.length - 1], [who, setWho] = useState(fs.some((f) => f.away === c.clubId) ? fs[0].away : fs[0].home), { comp } = last;
  const champ = last.score && (comp === 'copa' || last.leg === 2) ? tieWinner(c, last) : undefined, slot = c.slots.find((s) => s.comp === comp && s.stage === 'final' && s.leg === last.leg)!;
  return (
    <><Poster clubs={[fs[0].home, fs[0].away]} word="Final" over={comp === 'copa' ? 'A decisão da Copa LNF' : `A decisão da ${DIV_NAME[last.div ?? 'ouro']}`} under={champ ? `${CLUB[champ].name} é o campeão` : `${day(slot.date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${CLUB[last.home].arena}`}>
      <div className="scores">{fs.map((f) => <ScoreCard key={f.id} home={f.home} away={f.away} score={f.score} pens={f.pens} tone="ouro" label={f.leg ? (f.leg === 1 ? 'Ida' : 'Volta') : undefined} />)}</div></Poster>
      <section className="panel"><div className="pathh"><h2>Caminho até a final</h2><div className="seg">{[fs[0].home, fs[0].away].map((id) => <button key={id} className={id === who ? 'on' : ''} aria-pressed={id === who} onClick={() => setWho(id)}>{CLUB[id].name}</button>)}</div></div>
        <div className="scores">{pathOf(c, who, comp).map((f) => <ScoreCard key={f.id} home={f.home} away={f.away} score={f.score} pens={f.pens} label={roundName(f)} />)}</div></section></>
  );
}
function Bracket({ c, comp, div }: { c: Career; comp: Comp; div?: Div }) {
  const stages = (comp === 'copa' ? ['32avos', 'oitavas', 'quartas', 'semi', 'final'] : ['oitavas', 'quartas', 'semi', 'final']) as Stage[];
  const of = (s: Stage) => c.fixtures.filter((f) => f.comp === comp && f.stage === s && (comp === 'copa' || f.div === div));
  if (!of(stages[0]).length) return <p className="note">{comp === 'copa' ? 'A primeira fase é sorteada depois da segunda rodada da liga. São jogos únicos, com 32 clubes.' : 'O mata-mata começa depois da rodada 15. Os quatro primeiros esperam nas quartas, e do 5º ao 12º jogam as oitavas em ida e volta. Vale a soma de pontos; se empatar, tem prorrogação e pênaltis.'}</p>;
  const fin = of('final');
  return <>{fin.length > 0 && <Final c={c} fs={fin} />}<div className="brk">{stages.map((s) => { const fs = of(s), ties = fs.filter((f) => f.leg !== 2); return <section key={s} className={decisive(s) ? 'gold' : ''}><h3>{STAGE_NAME[s]}</h3>{ties.map((a) => { const b = fs.find((f) => f.leg === 2 && f.home === a.away); return <div key={a.id} className={`tie ${[a.home, a.away].includes(c.clubId) ? 'me' : ''}`}>{[a.home, a.away].map((id, k) => <span key={id}><Crest id={id} size={22} />{CLUB[id].name}<b>{a.score?.[k] ?? ''}</b>{b && <b>{b.score?.[1 - k] ?? ''}</b>}{(b ?? a).pens && <small>{(b ?? a).pens![b ? 1 - k : k]}</small>}</span>)}</div>; })}{!ties.length && <p className="dim">A definir</p>}</section>; })}</div></>;
}
function Scorers({ c, div }: { c: Career; div: Div }) {
  const xs = c.divs[div].flatMap((id) => c.squads[id].players.map((p) => ({ p, id }))).filter((x) => x.p.goals > 0).sort((a, b) => b.p.goals - a.p.goals || a.p.apps - b.p.apps).slice(0, 15);
  if (!xs.length) return <p className="note">A artilharia aparece depois da primeira rodada.</p>;
  return <div className="panel scroll"><table className="full"><thead><tr><th /><th>Jogador</th><th>Clube</th><th>Gols</th><th>Assist.</th><th>Jogos</th></tr></thead><tbody>{xs.map(({ p, id }, i) => <tr key={p.id} className={id === c.clubId ? 'me' : ''}><td>{i + 1}</td><td><span className="tn"><Face p={p} club={id} size={32} />{p.name}</span></td><td><span className="tn"><Crest id={id} size={22} />{CLUB[id].name}</span></td><td><b>{p.goals}</b></td><td>{p.assists}</td><td>{p.apps}</td></tr>)}</tbody></table></div>;
}

export function SeasonOver() {
  const { career, act } = useGame(), c = career!, o = c.seasonOver!, inv = K.invites(c), won = o.champion === c.clubId || o.cup === c.clubId;
  const nx = (id?: string) => act((d) => K.nextSeason(d, id));
  return (
    <Modal title={o.fired ? 'Você foi demitido' : won ? 'É campeão!' : `Fim da temporada ${c.season}`} wide>
      {o.champion && <Poster tone="laranja" clubs={[won && o.champion !== c.clubId ? o.cup : o.champion]} word="Campeão" over={won && o.champion !== c.clubId ? `Copa LNF ${c.season}` : `${DIV_NAME[K.divOf(c, c.clubId)]} ${c.season}`} under={CLUB[won && o.champion !== c.clubId ? o.cup : o.champion].name} />}
      {o.champion && <div className="champs"><div><Crest id={o.champion} size={48} /><b>{CLUB[o.champion].name}</b><small>Campeão da {DIV_NAME[K.divOf(c, c.clubId)]}</small></div><div><Crest id={o.cup} size={48} /><b>{CLUB[o.cup].name}</b><small>Campeão da Copa LNF</small></div></div>}
      {o.champion && <p>O {CLUB[c.clubId].name} terminou a primeira fase em {o.pos}º. Sobem {o.promoted.map((x) => CLUB[x].name).join(' e ')}. Caem {o.relegated.map((x) => CLUB[x].name).join(' e ')}.</p>}
      {o.fired && <p>A diretoria do {CLUB[c.clubId].name} perdeu a confiança no trabalho. Estes clubes querem você:</p>}
      {!o.fired && inv.length > 0 && <p>Seu trabalho chamou atenção. Você pode ficar ou aceitar um convite:</p>}
      <div className="opts">{inv.map((id) => <button key={id} className="opt" onClick={() => nx(id)}><Crest id={id} size={48} /><b>{CLUB[id].name}</b><small>{DIV_NAME[K.divOf(c, id)]}</small></button>)}</div>
      {!o.fired && <div className="row end"><button className="cta big" data-first="" onClick={() => nx()}>Seguir no {CLUB[c.clubId].name}</button></div>}
    </Modal>
  );
}
