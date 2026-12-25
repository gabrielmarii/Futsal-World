import { useState } from 'react';
import { CLUB } from '../../data/clubs';
import * as K from '../../engine/career';
import { ovr } from '../../engine/players';
import { STAGE_NAME, compName, firstLeg, table } from '../../engine/season';
import type { Fixture, News, Training } from '../../engine/types';
import { useGame } from '../../store/game';
import { Bar, Crest, Face, Modal, day } from '../kit';
import { Trophy, decisive } from '../liga';

export const stageLine = (f: Pick<Fixture, 'comp' | 'div' | 'stage' | 'leg' | 'round'>) => `${compName(f)}, ${f.stage === 'fase' ? `rodada ${f.round}` : `${STAGE_NAME[f.stage].toLowerCase()}${f.leg ? (f.leg === 1 ? ' (ida)' : ' (volta)') : ''}`}`;

export function Central() {
  const { career: c0, go, act, setTab } = useGame(), c = c0!;
  const [news, setNews] = useState<News | null>(null), [i, setI] = useState(0), [tr, setTr] = useState(false);
  const f = K.myFixture(c), slot = c.slots[c.slotIndex], div = K.divOf(c, c.clubId);
  const t = table(c, div), me = t.findIndex((r) => r.id === c.clubId), from = Math.max(0, Math.min(t.length - 5, me - 2));
  const sq = K.mySquad(c), item = c.news[Math.min(i, c.news.length - 1)];
  const ahead: { f: Fixture; date: string }[] = [];
  for (let s = c.slotIndex + (f ? 1 : 0); s < c.slots.length && ahead.length < 4; s++) { const x = K.myFixture(c, s); if (x) ahead.push({ f: x, date: c.slots[s].date }); }
  const avg = (g: (p: (typeof sq.players)[0]) => number) => sq.players.reduce((a, p) => a + g(p), 0) / sq.players.length;
  const out = sq.players.filter((p) => p.injured > 0 || p.suspended > 0);
  const one = f?.leg === 2 ? firstLeg(c, f) : undefined;
  return (
    <div className="hub">
      {f ? (
        <button className={`tile play ${decisive(f.stage) ? 'gold' : ''}`} data-first="" onClick={() => go('pre')}>
          <span className="ptxt"><h2>{f.stage === 'final' ? 'Jogar a final' : f.stage === 'semi' ? 'Jogar a semifinal' : 'Jogar partida'}</h2><b>{day(slot.date, { weekday: 'long', day: 'numeric', month: 'long' })}</b><span>{stageLine(f)}</span><small>{CLUB[f.home].arena}{one?.score ? `. Ida: ${CLUB[one.home].short} ${one.score[0]} x ${one.score[1]} ${CLUB[one.away].short}` : ''}</small></span>
          <span className="vs"><span><Crest id={f.home} size={78} />{CLUB[f.home].name}</span>{decisive(f.stage) ? <Trophy /> : <i>x</i>}<span><Crest id={f.away} size={78} />{CLUB[f.away].name}</span></span>
        </button>
      ) : (
        <button className="tile play" data-first="" onClick={() => act((d) => K.closeSlot(d))}>
          <span className="ptxt"><h2>Avançar data</h2><b>{day(slot.date, { weekday: 'long', day: 'numeric', month: 'long' })}</b><span>{stageLine({ ...slot, div })}</span><small>Seu time folga. Os outros jogos serão disputados.</small></span>
        </button>
      )}
      {item && (
        <section className="tile news" style={{ '--n': CLUB[item.clubId ?? c.clubId].c[0] } as React.CSSProperties}>
          <NewsArt n={item} />
          <button className="nbody" onClick={() => { setNews(item); act((d) => { const n = d.news.find((x) => x.id === item.id); if (n) n.read = true; }); }}><h3>{item.title}</h3><p>{item.body}</p></button>
          <div className="dots">{c.news.slice(0, 6).map((n, k) => <button key={n.id} className={k === i ? 'on' : ''} aria-label={`Notícia ${k + 1}: ${n.title}`} onClick={() => setI(k)} />)}</div>
        </section>
      )}
      <button className="tile tab" onClick={() => setTab('temporada')}>
        <h3>Tabela</h3>
        <table><thead><tr><th /><th /><th>J</th><th>SG</th><th>Pts</th></tr></thead><tbody>{t.slice(from, from + 5).map((r, k) => <tr key={r.id} className={r.id === c.clubId ? 'me' : ''}><td>{from + k + 1}</td><td><span className="tn"><Crest id={r.id} size={22} />{CLUB[r.id].name}</span></td><td>{r.j}</td><td>{r.gp - r.gc}</td><td><b>{r.pts}</b></td></tr>)}</tbody></table>
      </button>
      <button className="tile" onClick={() => setTr(true)}><h3>Treino da semana</h3><b className="mid">{K.TRAININGS[c.training].name}</b><p className="dim">{K.TRAININGS[c.training].text}</p><span className="link">Mudar o foco</span></button>
      <button className="tile" onClick={() => setTab('elenco')}><h3>Elenco</h3>
        <span className="kv">Energia<Bar v={avg((p) => p.energy)} label="Energia" /></span><span className="kv">Moral<Bar v={avg((p) => p.morale)} label="Moral" /></span>
        <p className="dim">{out.length ? `Fora do próximo jogo: ${out.map((p) => p.name).join(', ')}` : 'Todos disponíveis para o próximo jogo.'}</p></button>
      <section className="next"><h3>Próximos jogos</h3><div>{ahead.map(({ f: x, date }) => { const o = x.home === c.clubId ? x.away : x.home; return <div key={x.id} className="nx"><Crest id={o} size={38} /><span><b>{CLUB[o].name}</b><small>{day(date)}, {x.home === c.clubId ? 'em casa' : 'fora'}</small><small>{compName(x)}</small></span></div>; })}{!ahead.length && <p className="dim">Os próximos adversários dependem dos resultados desta data.</p>}</div></section>
      {news && <Modal title={news.title} onClose={() => setNews(null)}><p className="dim">{day(news.date, { day: 'numeric', month: 'long', year: 'numeric' })}</p><p className="lead">{news.body}</p></Modal>}
      {tr && <Modal title="Treino da semana" onClose={() => setTr(false)}><div className="opts">{(Object.keys(K.TRAININGS) as Training[]).map((k) => <button key={k} className={`opt ${k === c.training ? 'on' : ''}`} onClick={() => { act((d) => { d.training = k; }, `Treino: ${K.TRAININGS[k].name}`); setTr(false); }}><b>{K.TRAININGS[k].name}</b><small>{K.TRAININGS[k].text}</small></button>)}</div></Modal>}
    </div>
  );
}

/** Imagem da notícia: sala de imprensa com o painel do clube e o personagem da vez. */
function NewsArt({ n }: { n: News }) {
  const c = useGame((s) => s.career)!, id = n.clubId ?? c.clubId;
  let p, club = c.clubId;
  if (n.playerId) for (const s of Object.values(c.squads)) { const x = s.players.find((q) => q.id === n.playerId); if (x) { p = x; club = s.clubId; break; } }
  const s = c.squads[id]; if (!p && n.kind !== 'clube') { p = [...s.players].sort((a, b) => ovr(b) - ovr(a))[0]; club = id; }
  return <div className="art" aria-hidden="true"><div className="wall">{Array.from({ length: 18 }, (_, k) => <Crest key={k} id={id} size={58} />)}</div>{p ? <Face p={p} club={club} size={300} /> : <Crest id={id} size={170} />}</div>;
}
