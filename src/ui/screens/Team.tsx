import { useState } from 'react';
import * as K from '../../engine/career';
import { ATTR_NAME, POS_NAME, SLOTS, available, bestFive, condition, fit, ovr, value } from '../../engine/players';
import type { Attrs, Formation, Mentality, Player, Press, Tactic } from '../../engine/types';
import { useGame } from '../../store/game';
import { Bar, Face, Modal, Ovr, money } from '../kit';

/** Lugares na quadra desenhada, em % (x, y), do goleiro ao ataque. */
const SPOT: Record<Formation, [number, number][]> = {
  '3-1': [[50, 88], [50, 61], [19, 43], [81, 43], [50, 17]],
  '2-2': [[50, 88], [27, 57], [73, 57], [28, 21], [72, 21]],
  '4-0': [[50, 88], [15, 38], [38, 58], [62, 58], [85, 38]],
};
export const FORMS: [Formation, string][] = [['3-1', 'Losango com pivô. Equilíbrio e parede na frente.'], ['2-2', 'Quadrado. Simples e seguro atrás.'], ['4-0', 'Quatro móveis, sem pivô. Pede passe e fôlego.']];
export const PRESSES: [Press, string, string][] = [['alta', 'Quadra toda', 'Rouba mais bolas, cansa e faz mais faltas.'], ['meia', 'Meia quadra', 'Espera o rival na linha do meio.'], ['baixa', 'Recuada', 'Protege a área e poupa energia.']];
export const MENTS: [Mentality, string][] = [['defensiva', 'Defensiva'], ['equilibrada', 'Equilibrada'], ['ofensiva', 'Ofensiva']];

const mood = (v: number) => (v >= 80 ? 'Muito feliz' : v >= 62 ? 'Feliz' : v >= 42 ? 'Normal' : v >= 25 ? 'Chateado' : 'Insatisfeito');
export const status = (p: Player) => (p.injured > 0 ? `Lesionado, ${p.injured} ${p.injured > 1 ? 'jogos' : 'jogo'}` : p.suspended > 0 ? 'Suspenso' : '');

export function Court({ five, players, club, tactic, sel, onPick }: { five: number[]; players: Player[]; club: string; tactic: Tactic; sel?: number; onPick?: (id: number) => void }) {
  return (
    <div className="court">
      <svg viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><path d="M70 6 H330 L396 294 H4 Z" /><path d="M39 141 H361" /><ellipse cx="200" cy="141" rx="52" ry="24" /><path d="M128 6 C130 62 270 62 272 6" /><path d="M96 294 C100 200 300 200 304 294" /></svg>
      {five.map((id, i) => {
        const p = players.find((x) => x.id === id); if (!p) return null;
        const [x, y] = SPOT[tactic.formation][i], slot = SLOTS[tactic.formation][i], k = 0.76 + y / 420;
        return <button key={id} className={`cp ${sel === id ? 'on' : ''}`} style={{ left: `${50 + (x - 50) * k}%`, top: `${y}%` }} disabled={!onPick} onClick={() => onPick?.(id)} aria-pressed={sel === id}><span className="cpf"><Face p={p} club={club} size={58} /><span><Ovr p={p} /><small className={fit(p, slot) < 1 ? 'warn' : ''}>{slot}</small></span></span><Bar v={p.energy} label="Energia" /><b>{p.name}</b></button>;
      })}
    </div>
  );
}

export function Team() {
  const { career, act } = useGame(), c = career!, sq = K.mySquad(c);
  const [sel, setSel] = useState<number>(sq.five[4]), [view, setView] = useState<'quinteto' | 'tatica' | 'lista'>('quinteto'), [open, setOpen] = useState(false);
  const p = sq.players.find((x) => x.id === sel) ?? sq.players[0];
  const pick = (id: number) => {
    if (id === sel) { setOpen(true); return; }
    const a = sq.five.indexOf(sel), b = sq.five.indexOf(id);
    // dois toques trocam: o primeiro escolhe, o segundo faz a troca
    if (swap && (a >= 0 || b >= 0)) {
      const ok = act((d) => { const s = K.mySquad(d), out = s.players.find((x) => x.id === (a >= 0 && b >= 0 ? -1 : a >= 0 ? id : sel)); if (out && !available(out)) return `${out.name} está fora: ${status(out).toLowerCase()}.`; if (a >= 0 && b >= 0) { s.five[a] = id; s.five[b] = sel; } else if (a >= 0) s.five[a] = id; else s.five[b] = sel; return undefined; });
      if (ok) { setSwap(false); setSel(id); }
      return;
    }
    setSel(id);
  };
  const [swap, setSwap] = useState(false);
  const bench = sq.players.filter((x) => !sq.five.includes(x.id)).sort((a, b) => 'GFAP'.indexOf(a.pos[0]) - 'GFAP'.indexOf(b.pos[0]) || ovr(b) - ovr(a));
  const setT = (t: Partial<Tactic>) => act((d) => { const s = K.mySquad(d); s.tactic = { ...s.tactic, ...t }; });
  return (
    <div className="team">
      <div className="seg">{([['quinteto', 'Quinteto'], ['tatica', 'Tática'], ['lista', 'Lista']] as const).map(([k, n]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>{n}</button>)}</div>
      <div className="tgrid">
        <div className="tleft">
          {view === 'quinteto' && <>
            <Court five={sq.five} players={sq.players} club={c.clubId} tactic={sq.tactic} sel={sel} onPick={pick} />
            <div className="row wrap"><button className={`btn ${swap ? 'on' : ''}`} onClick={() => setSwap(!swap)}>{swap ? `Trocar ${p.name} por...` : `Trocar ${p.name}`}</button><button className="btn" onClick={() => act((d) => { const s = K.mySquad(d); s.five = bestFive(s); }, 'Melhor quinteto escalado')}>Escalar o melhor</button></div>
            <section className="panel"><h3>Banco</h3><div className="bench">{bench.map((x) => <button key={x.id} className={`bp ${sel === x.id ? 'on' : ''} ${available(x) ? '' : 'off'}`} onClick={() => pick(x.id)}><Face p={x} club={c.clubId} size={44} /><span><b>{x.name}</b><small>{status(x) || x.pos}</small></span><Ovr p={x} /><Bar v={x.energy} label="Energia" /></button>)}</div></section>
          </>}
          {view === 'tatica' && <TacticPanel t={sq.tactic} set={setT} />}
          {view === 'lista' && <div className="panel scroll"><table className="list"><thead><tr><th>Nº</th><th>Pos</th><th>Nome</th><th>Geral</th><th>Idade</th><th>Jogos</th><th>Gols</th><th>Assist.</th><th>Nota</th><th>Energia</th></tr></thead><tbody>{[...sq.players].sort((a, b) => 'GFAP'.indexOf(a.pos[0]) - 'GFAP'.indexOf(b.pos[0]) || ovr(b) - ovr(a)).map((x) => <tr key={x.id} className={sel === x.id ? 'me' : ''} onClick={() => setSel(x.id)}><td>{x.num}</td><td>{x.pos}</td><td><button className="tn" onClick={() => { setSel(x.id); setOpen(true); }}><Face p={x} club={c.clubId} size={30} />{x.name}</button></td><td><Ovr p={x} /></td><td>{x.age}</td><td>{x.apps}</td><td>{x.goals}</td><td>{x.assists}</td><td>{x.apps ? (x.ratingSum / x.apps).toFixed(1).replace('.', ',') : '-'}</td><td><Bar v={x.energy} label="Energia" /></td></tr>)}</tbody></table></div>}
        </div>
        <aside className="panel card"><PlayerCard p={p} club={c.clubId} /><div className="row wrap"><button className="btn" onClick={() => setOpen(true)}>Contrato e venda</button></div></aside>
      </div>
      {open && <Manage p={p} onClose={() => setOpen(false)} />}
    </div>
  );
}

export function TacticPanel({ t, set, live }: { t: Tactic; set: (t: Partial<Tactic>) => void; live?: boolean }) {
  return (
    <div className="tact">
      <fieldset><legend>Formação</legend><div className="opts">{FORMS.map(([k, d]) => <button key={k} className={`opt ${t.formation === k ? 'on' : ''}`} aria-pressed={t.formation === k} onClick={() => set({ formation: k })}><MiniCourt f={k} /><b>{k}</b>{!live && <small>{d}</small>}</button>)}</div></fieldset>
      <fieldset><legend>Marcação</legend><div className="opts">{PRESSES.map(([k, n, d]) => <button key={k} className={`opt ${t.press === k ? 'on' : ''}`} aria-pressed={t.press === k} onClick={() => set({ press: k })}><b>{n}</b>{!live && <small>{d}</small>}</button>)}</div></fieldset>
      <fieldset><legend>Postura</legend><div className="seg">{MENTS.map(([k, n]) => <button key={k} className={t.mentality === k ? 'on' : ''} aria-pressed={t.mentality === k} onClick={() => set({ mentality: k })}>{n}</button>)}</div></fieldset>
      <label className="sw"><input type="checkbox" checked={t.autoSub} onChange={(e) => set({ autoSub: e.target.checked })} /><span><b>Rodízio automático</b><small>O auxiliar troca quem cansa. Desligue para decidir todas as trocas.</small></span></label>
    </div>
  );
}
function MiniCourt({ f }: { f: Formation }) {
  return <svg className="mini" viewBox="0 0 60 80" aria-hidden="true"><rect x="2" y="2" width="56" height="76" rx="2" /><path d="M2 40 H58 M18 2 C18 16 42 16 42 2 M18 78 C18 64 42 64 42 78" />{SPOT[f].map(([x, y], i) => <circle key={i} cx={x * 0.56 + 2} cy={y * 0.76 + 2} r="4" className={i ? '' : 'gk'} />)}</svg>;
}

export function PlayerCard({ p, club }: { p: Player; club: string }) {
  const keys = (Object.keys(ATTR_NAME) as (keyof Attrs)[]).filter((k) => (p.pos === 'GOL' ? ['gol', 'pas', 'vel', 'fis'].includes(k) : k !== 'gol'));
  return (
    <>
      <div className="chead"><Face p={p} club={club} size={112} /><div><span className="cpos"><Ovr p={p} /> {POS_NAME[p.pos]}</span><h2>{p.name}</h2><span className="dim">Camisa {p.num}{status(p) ? `. ${status(p)}` : ''}</span></div></div>
      <div className="cgrid">
        <dl><dt>Energia</dt><dd>{p.energy}%</dd><dt>Ânimo</dt><dd>{mood(p.morale)}</dd><dt>Rendimento</dt><dd>{Math.round(condition(p) * 100)}%</dd><dt>Pé</dt><dd>{p.foot === 'D' ? 'Direito' : 'Esquerdo'}</dd><dt>Idade</dt><dd>{p.age}</dd><dt>Altura</dt><dd>{(p.height / 100).toFixed(2).replace('.', ',')} m</dd></dl>
        <dl className="attrs">{keys.map((k) => <div key={k}><dt>{ATTR_NAME[k]}</dt><dd><Bar v={p.a[k]} label={ATTR_NAME[k]} tone={p.a[k] >= 80 ? 'g' : p.a[k] >= 65 ? 'b' : p.a[k] >= 50 ? 'y' : 'r'} />{p.a[k]}</dd></div>)}</dl>
      </div>
      {p.real && <p className="dim">Nome, número e posição seguem a LNF 2026. Idade, altura, pé, atributos e valores são estimativas do jogo.</p>}
    </>
  );
}

function Manage({ p, onClose }: { p: Player; onClose: () => void }) {
  const { act, career } = useGame(), [sure, setSure] = useState(false);
  return (
    <Modal title={p.name} onClose={onClose} wide>
      <PlayerCard p={p} club={career!.clubId} />
      <dl className="inline"><div><dt>Salário</dt><dd>{money(p.wage)} por mês</dd></div><div><dt>Contrato</dt><dd>{p.contract} {p.contract > 1 ? 'temporadas' : 'temporada'}</dd></div><div><dt>Valor de mercado</dt><dd>{money(value(p))}</dd></div></dl>
      <div className="row wrap end">
        {sure ? <><span>Rescindir custa {money(K.releaseCost(p))}.</span><button className="btn" onClick={() => setSure(false)}>Cancelar</button><button className="btn danger" onClick={() => { if (act((c) => K.release(c, p.id), `${p.name} deixou o clube`)) onClose(); }}>Rescindir</button></> : <>
          <button className="btn ghost" onClick={() => setSure(true)}>Rescindir contrato</button>
          <button className="btn" onClick={() => act((c) => K.toggleListed(c, p.id), p.listed ? `${p.name} saiu da lista` : `${p.name} está à venda`)}>{p.listed ? 'Tirar da lista de venda' : 'Colocar à venda'}</button>
          <button className="cta" onClick={() => act((c) => K.renew(c, p.id), `${p.name} renovou por mais duas temporadas`)}>Renovar contrato</button></>}
      </div>
    </Modal>
  );
}
