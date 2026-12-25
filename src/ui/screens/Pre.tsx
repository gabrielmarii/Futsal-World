import { useMemo, useState } from 'react';
import { CLUB, CLUBS } from '../../data/clubs';
import * as K from '../../engine/career';
import { MatchSim } from '../../engine/match/sim';
import { bestFive, makeSquad, strength } from '../../engine/players';
import { Rng } from '../../engine/rng';
import { DIV_NAME, tiedAt } from '../../engine/season';
import type { Squad } from '../../engine/types';
import { useGame } from '../../store/game';
import { Backdrop } from '../App';
import { Bar, Crest, day } from '../kit';
import { Poster, decisive } from '../liga';
import { ModePick } from '../match/Pilot';
import { stageLine } from './Central';
import { Court, FORMS, PRESSES } from './Team';

export function Pre() {
  const { career, go, play, setTab } = useGame(), c = career!, f = K.myFixture(c)!;
  const opp = f.home === c.clubId ? f.away : f.home;
  const rival = useMemo<Squad>(() => ({ ...c.squads[opp], five: bestFive(c.squads[opp]) }), [c, opp]);
  const mine = K.mySquad(c), home = f.home === c.clubId ? mine : rival, away = f.home === c.clubId ? rival : mine;
  const people = K.attendance(c, f);
  const begin = () => play(new MatchSim({ home, away, seed: (c.seed ^ (c.season * 7907 + c.slotIndex * 65537)) | 0, user: f.home === c.clubId ? 0 : 1, tied: tiedAt(c, f) }), f);
  return (
    <div className={`page pre ${decisive(f.stage) ? 'gold' : ''}`}><Backdrop />
      <div className="phead"><button className="btn" onClick={() => go('hub')}>Voltar</button><div><h1>{stageLine(f)}</h1><p className="dim">{day(c.slots[c.slotIndex].date, { weekday: 'long', day: 'numeric', month: 'long' })}, {CLUB[f.home].arena}. Público esperado: {people.toLocaleString('pt-BR')}</p></div></div>
      {decisive(f.stage) && <Poster clubs={[f.home, f.away]} word={f.stage === 'final' ? 'Final' : 'Semifinal'} over={`${f.comp === 'copa' ? 'Copa LNF' : DIV_NAME[f.div ?? 'ouro']} ${c.season}`} under={f.leg ? (f.leg === 1 ? 'Jogo de ida' : 'Jogo de volta') : 'Jogo único'} />}
      <Versus a={home} b={away} />
      <div className="row end foot"><ModePick /><button className="btn" onClick={() => { setTab('elenco'); go('hub'); }}>Mudar o time</button><button className="cta big" data-first="" onClick={begin}>Entrar em quadra</button></div>
    </div>
  );
}
function Versus({ a, b }: { a: Squad; b: Squad }) {
  return <div className="versus">{[a, b].map((s) => <section key={s.clubId} className="panel"><div className="signhead"><Crest id={s.clubId} size={64} /><div><h2>{CLUB[s.clubId].name}</h2><span className="barline"><Bar v={(strength(s) - 45) * 2.4} tone="b" label="Força hoje" />{Math.round(strength(s))}</span></div></div><Court five={s.five} players={s.players} club={s.clubId} tactic={s.tactic} /><p className="dim">{s.tactic.formation}, marcação {PRESSES.find((p) => p[0] === s.tactic.press)![1].toLowerCase()}. {FORMS.find((x) => x[0] === s.tactic.formation)![1]}</p></section>)}</div>;
}

export function Friendly() {
  const { go, play } = useGame(), [h, setH] = useState('magnus'), [a, setA] = useState('corinthians'), [seed] = useState(() => (Math.random() * 1e9) | 0);
  const [home, away] = useMemo(() => { let id = 1; const mk = (x: string, n: number) => makeSquad(new Rng(seed + n + x.length * 31 + x.charCodeAt(1)), CLUB[x], () => id++); return [mk(h, 0), mk(a, 9)]; }, [h, a, seed]);
  const sel = (v: string, set: (x: string) => void, no: string, l: string) => <label>{l}<select value={v} onChange={(e) => set(e.target.value)}>{CLUBS.filter((x) => x.id !== no).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>;
  return (
    <div className="page pre" style={{ '--club': CLUB[h].c[0] } as React.CSSProperties}><Backdrop />
      <div className="phead"><button className="btn" onClick={() => go('titulo')}>Voltar</button><h1>Amistoso</h1>{sel(h, setH, a, 'Seu time')}{sel(a, setA, h, 'Adversário')}</div>
      <Versus a={home} b={away} />
      <div className="row end foot"><ModePick /><button className="cta big" data-first="" onClick={() => play(new MatchSim({ home, away, seed, user: 0 }))}>Entrar em quadra</button></div>
    </div>
  );
}
