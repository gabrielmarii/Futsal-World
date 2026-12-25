import { useState } from 'react';
import { CLUBS, type Club } from '../../data/clubs';
import type { Div } from '../../engine/types';
import { DIV_NAME } from '../../engine/season';
import { useGame } from '../../store/game';
import { Backdrop } from '../App';
import { Bar, Crest } from '../kit';

const level = (c: Club) => (c.str >= 78 ? 'Briga pelo título' : c.str >= 74 ? 'Quer os playoffs' : c.str >= 69 ? 'Elenco em formação' : 'Desafio grande');
export function NewCareer() {
  const { start, go } = useGame();
  const [div, setDiv] = useState<Div>('ouro'), [id, setId] = useState('magnus'), [name, setName] = useState('');
  const club = CLUBS.find((c) => c.id === id)!;
  return (
    <div className="page newc" style={{ '--club': club.c[0], '--club2': club.c[1] } as React.CSSProperties}>
      <Backdrop />
      <div className="phead"><button className="btn" onClick={() => go('titulo')}>Voltar</button><header className="lhead"><h1>{DIV_NAME[div]}</h1><b>2026</b></header>
        <div className="seg">{(['ouro', 'prata'] as Div[]).map((d) => <button key={d} className={d === div ? 'on' : ''} onClick={() => { setDiv(d); setId(CLUBS.find((c) => c.div === d)!.id); }}>{DIV_NAME[d]}</button>)}</div></div>
      <h2>Escolha o seu clube</h2>
      <div className="ngrid">
        <div className="clubs">{CLUBS.filter((c) => c.div === div).map((c) => <button key={c.id} className={`clubt ${c.id === id ? 'on' : ''}`} aria-pressed={c.id === id} onClick={() => setId(c.id)}><Crest id={c.id} size={54} /><b>{c.name}</b><small>{c.city}, {c.uf}</small></button>)}</div>
        <form className="panel sign" onSubmit={(e) => { e.preventDefault(); start(name, id); }}>
          <div className="signhead"><Crest id={id} size={104} /><div><h2>{club.name}</h2><p className="dim">{club.city}, {club.uf}</p></div></div>
          <dl><dt>Ginásio</dt><dd>{club.arena}</dd><dt>Capacidade</dt><dd>{club.cap.toLocaleString('pt-BR')} pessoas</dd><dt>Força do elenco</dt><dd className="barline"><Bar v={(club.str - 55) * 3.7} label="Força" tone="b" />{club.str}</dd><dt>Momento</dt><dd>{level(club)}</dd></dl>
          <label>Seu nome<input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="Como a torcida vai te chamar" /></label>
          <button className="cta big">Assumir o {club.name}</button>
        </form>
      </div>
    </div>
  );
}
