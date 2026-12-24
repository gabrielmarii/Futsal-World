import { useState } from 'react';
import { CLUB } from '../../data/clubs';
import * as K from '../../engine/career';
import { DIV_NAME, STAGE_NAME, table, winnerOf } from '../../engine/season';
import type { Career, Comp, Div, Fixture, Stage } from '../../engine/types';
import { useGame } from '../../store/game';
import { Crest, Face, Modal, day } from '../kit';

type View = 'tabela' | 'jogos' | 'mata' | 'copa' | 'artilharia';
export function Season() {
  const c = useGame((s) => s.career)!, mine = K.divOf(c, c.clubId);
  const [div, setDiv] = useState<Div>(mine), [v, setV] = useState<View>('tabela');
  return (
    <div className="season">
      <div className="row wrap"><div className="seg">{([['tabela', 'Tabela'], ['jogos', 'Meus jogos'], ['mata', 'Mata-mata'], ['copa', 'Copa'], ['artilharia', 'Artilharia']] as [View, string][]).map(([k, n]) => <button key={k} className={v === k ? 'on' : ''} onClick={() => setV(k)}>{n}</button>)}</div>
        {(v === 'tabela' || v === 'mata' || v === 'artilharia') && <div className="seg">{(['ouro', 'prata'] as Div[]).map((d) => <button key={d} className={d === div ? 'on' : ''} onClick={() => setDiv(d)}>{DIV_NAME[d]}</button>)}</div>}</div>
      {v === 'tabela' && <Table c={c} div={div} />}{v === 'jogos' && <Mine c={c} />}{v === 'mata' && <Bracket c={c} comp="liga" div={div} />}{v === 'copa' && <Bracket c={c} comp="copa" />}{v === 'artilharia' && <Scorers c={c} div={div} />}
    </div>
  );
}
function Table({ c, div }: { c: Career; div: Div }) {
  return (
    <div className="panel scroll"><table className="full"><thead><tr><th /><th>Clube</th><th>Pts</th><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th><th>Últimos</th></tr></thead><tbody>{table(c, div).map((r, i) => <tr key={r.id} className={`${r.id === c.clubId ? 'me' : ''} ${i < 4 ? 'z1' : i < 12 ? 'z2' : i > 13 && div === 'ouro' ? 'z3' : ''}`}><td>{i + 1}</td><td><span className="tn"><Crest id={r.id} size={26} />{CLUB[r.id].name}</span></td><td><b>{r.pts}</b></td><td>{r.j}</td><td>{r.v}</td><td>{r.e}</td><td>{r.d}</td><td>{r.gp}</td><td>{r.gc}</td><td>{r.gp - r.gc}</td><td><span className="last">{r.last.slice(-5).map((x, k) => <i key={k} className={x} title={{ v: 'Vitória', e: 'Empate', d: 'Derrota' }[x]}>{x.toUpperCase()}</i>)}</span></td></tr>)}</tbody></table>
      <p className="legend"><span className="z1">Direto às quartas</span><span className="z2">Oitavas</span>{div === 'ouro' && <span className="z3">Cai para a Liga Silver</span>}</p></div>
  );
}
function Score({ f }: { f: Fixture }) { return f.score ? <b className="sc">{f.score[0]} x {f.score[1]}{f.pens && <small> ({f.pens[0]} x {f.pens[1]})</small>}</b> : <b className="sc">x</b>; }
function Mine({ c }: { c: Career }) {
  const xs = c.slots.map((s, i) => ({ s, f: K.myFixture(c, i) })).filter((x) => x.f);
  return <div className="panel games">{xs.map(({ s, f }) => { const w = f!.score ? winnerOf(f!) : undefined; return <div key={f!.id} className={`game ${f!.score ? (!w ? 'e' : w === c.clubId ? 'v' : 'd') : ''}`}><small>{day(s.date)}</small><span className="h">{CLUB[f!.home].name}<Crest id={f!.home} size={26} /></span><Score f={f!} /><span><Crest id={f!.away} size={26} />{CLUB[f!.away].name}</span><small>{s.comp === 'copa' ? 'Copa LNF' : 'Liga'}{s.stage === 'fase' ? `, rodada ${s.round}` : `, ${STAGE_NAME[s.stage].toLowerCase()}`}</small></div>; })}</div>;
}
function Bracket({ c, comp, div }: { c: Career; comp: Comp; div?: Div }) {
  const stages = (comp === 'copa' ? ['32avos', 'oitavas', 'quartas', 'semi', 'final'] : ['oitavas', 'quartas', 'semi', 'final']) as Stage[];
  const of = (s: Stage) => c.fixtures.filter((f) => f.comp === comp && f.stage === s && (comp === 'copa' || f.div === div));
  if (!of(stages[0]).length) return <p className="note">{comp === 'copa' ? 'A primeira fase é sorteada depois da segunda rodada da liga. São jogos únicos, com 32 clubes.' : 'O mata-mata começa depois da rodada 15. Os quatro primeiros esperam nas quartas, e do 5º ao 12º jogam as oitavas em ida e volta. Vale a soma de pontos; se empatar, tem prorrogação e pênaltis.'}</p>;
  return <div className="brk">{stages.map((s) => { const fs = of(s), ties = fs.filter((f) => f.leg !== 2); return <section key={s}><h3>{STAGE_NAME[s]}</h3>{ties.map((a) => { const b = fs.find((f) => f.leg === 2 && f.home === a.away); return <div key={a.id} className={`tie ${[a.home, a.away].includes(c.clubId) ? 'me' : ''}`}>{[a.home, a.away].map((id, k) => <span key={id}><Crest id={id} size={22} />{CLUB[id].name}<b>{a.score?.[k] ?? ''}</b>{b && <b>{b.score?.[1 - k] ?? ''}</b>}{(b ?? a).pens && <small>{(b ?? a).pens![b ? 1 - k : k]}</small>}</span>)}</div>; })}{!ties.length && <p className="dim">A definir</p>}</section>; })}</div>;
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
      {o.champion && <div className="champs"><div><Crest id={o.champion} size={84} /><b>{CLUB[o.champion].name}</b><small>Campeão da {DIV_NAME[K.divOf(c, c.clubId)]}</small></div><div><Crest id={o.cup} size={84} /><b>{CLUB[o.cup].name}</b><small>Campeão da Copa LNF</small></div></div>}
      {o.champion && <p>O {CLUB[c.clubId].name} terminou a primeira fase em {o.pos}º. Sobem {o.promoted.map((x) => CLUB[x].name).join(' e ')}. Caem {o.relegated.map((x) => CLUB[x].name).join(' e ')}.</p>}
      {o.fired && <p>A diretoria do {CLUB[c.clubId].name} perdeu a confiança no trabalho. Estes clubes querem você:</p>}
      {!o.fired && inv.length > 0 && <p>Seu trabalho chamou atenção. Você pode ficar ou aceitar um convite:</p>}
      <div className="opts">{inv.map((id) => <button key={id} className="opt" onClick={() => nx(id)}><Crest id={id} size={48} /><b>{CLUB[id].name}</b><small>{DIV_NAME[K.divOf(c, id)]}</small></button>)}</div>
      {!o.fired && <div className="row end"><button className="cta big" data-first="" onClick={() => nx()}>Seguir no {CLUB[c.clubId].name}</button></div>}
    </Modal>
  );
}
