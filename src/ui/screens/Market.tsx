import { useMemo, useState } from 'react';
import { CLUB } from '../../data/clubs';
import * as K from '../../engine/career';
import { ovr } from '../../engine/players';
import type { Player, Pos } from '../../engine/types';
import { useGame } from '../../store/game';
import { Crest, Face, Modal, Ovr, money } from '../kit';
import { PlayerCard } from './Team';

type Row = { p: Player; club?: string; price: number };
export function Market() {
  const { career, act } = useGame(), c = career!;
  const [pos, setPos] = useState<Pos | ''>(''), [src, setSrc] = useState<'clubes' | 'livres'>('clubes'), [q, setQ] = useState(''), [can, setCan] = useState(true), [sel, setSel] = useState<Row | null>(null);
  const rows = useMemo(() => {
    const xs: Row[] = src === 'livres' ? c.market.map((p) => ({ p, price: K.askWage(c, p) })) : Object.values(c.squads).filter((s) => s.clubId !== c.clubId).flatMap((s) => s.players.map((p) => ({ p, club: s.clubId, price: K.askPrice(c, s.clubId, p) })));
    const n = q.trim().toLowerCase();
    return xs.filter((r) => (!pos || r.p.pos === pos) && (!can || r.price <= c.money) && (!n || r.p.name.toLowerCase().includes(n) || (r.club && CLUB[r.club].name.toLowerCase().includes(n)))).sort((a, b) => ovr(b.p) - ovr(a.p)).slice(0, 60);
  }, [c, pos, src, q, can]);
  const open = K.windowOpen(c);
  return (
    <div className="market">
      {c.offers.length > 0 && <section className="panel"><h3>Propostas recebidas</h3><div className="offers">{c.offers.map((o) => { const p = K.mySquad(c).players.find((x) => x.id === o.playerId); return p && <div key={o.id} className="offer"><Face p={p} club={c.clubId} size={46} /><span><b>{p.name}</b><small>{CLUB[o.clubId].name} oferece {money(o.value)}</small></span><Crest id={o.clubId} size={32} /><button className="btn" onClick={() => act((d) => K.rejectOffer(d, o.id), 'Proposta recusada')}>Recusar</button><button className="cta" onClick={() => act((d) => K.acceptOffer(d, o.id), `${p.name} vendido por ${money(o.value)}`)}>Vender</button></div>; })}</div></section>}
      <div className="filters">
        <div className="seg">{([['clubes', 'Em clubes'], ['livres', 'Sem clube']] as const).map(([k, n]) => <button key={k} className={src === k ? 'on' : ''} onClick={() => setSrc(k)}>{n}</button>)}</div>
        <div className="seg">{([['', 'Todos'], ['GOL', 'Goleiros'], ['FIX', 'Fixos'], ['ALA', 'Alas'], ['PIV', 'Pivôs']] as const).map(([k, n]) => <button key={k} className={pos === k ? 'on' : ''} onClick={() => setPos(k)}>{n}</button>)}</div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nome ou clube" aria-label="Buscar nome ou clube" />
        <label className="chk"><input type="checkbox" checked={can} onChange={(e) => setCan(e.target.checked)} />Só o que cabe no caixa</label>
      </div>
      {!open && <p className="note">A janela está fechada. Ela reabre no começo da próxima temporada.</p>}
      <div className="mlist">{rows.map((r) => <button key={r.p.id} className="mrow" onClick={() => setSel(r)}><Face p={r.p} club={r.club ?? c.clubId} size={48} /><span className="mn"><b>{r.p.name}</b><small>{r.p.pos}, {r.p.age} anos</small></span><span className="mc">{r.club ? <><Crest id={r.club} size={24} />{CLUB[r.club].name}</> : 'Sem clube'}</span><Ovr p={r.p} /><b className="mp">{money(r.price)}</b></button>)}{!rows.length && <p className="dim">Nenhum jogador com esses filtros. Desmarque “Só o que cabe no caixa” para ver todos.</p>}</div>
      {sel && <Modal title={sel.club ? `Contratar do ${CLUB[sel.club].name}` : 'Contratar jogador sem clube'} onClose={() => setSel(null)} wide>
        <PlayerCard p={sel.p} club={sel.club ?? c.clubId} />
        <dl className="inline"><div><dt>{sel.club ? 'Preço' : 'Luvas'}</dt><dd>{money(sel.price)}</dd></div><div><dt>Salário</dt><dd>{money(K.askWage(c, sel.p))} por mês</dd></div><div><dt>Caixa depois</dt><dd>{money(c.money - sel.price)}</dd></div></dl>
        <div className="row end"><button className="btn" onClick={() => setSel(null)}>Cancelar</button><button className="cta" disabled={!open} onClick={() => { if (act((d) => (sel.club ? K.buy(d, sel.club, sel.p.id) : K.signFree(d, sel.p.id)), `${sel.p.name} contratado`)) setSel(null); }}>Contratar</button></div>
      </Modal>}
    </div>
  );
}
