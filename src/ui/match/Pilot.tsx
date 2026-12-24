import { useRef, useState, type PointerEvent, type RefObject } from 'react';
import { FOUR, type Level, type MatchSim } from '../../engine/match/sim';
import { usePlay, type PlayMode } from '../../store/play';
import { Bar, Modal } from '../kit';
import type { Btn, Controls } from './controls';

const R = 58;
/** Direcional que nasce onde o polegar encosta, e três botões que mudam de função conforme a posse. */
export function Touch({ ctl, press, attacking }: { ctl: Controls; press: (b: Btn, down: boolean) => void; attacking: boolean }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null), knob = useRef<HTMLElement>(null), id = useRef(-1), o = useRef({ x: 0, y: 0 });
  const start = (e: PointerEvent<HTMLDivElement>) => {
    if (id.current >= 0) return;
    const b = e.currentTarget.getBoundingClientRect(); id.current = e.pointerId; o.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId); setAt({ x: e.clientX - b.left, y: e.clientY - b.top });
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id.current) return;
    const dx = e.clientX - o.current.x, dy = e.clientY - o.current.y, l = Math.hypot(dx, dy), k = l > R ? R / l : 1;
    // até a borda ele anda; passando dela, corre
    ctl.touch = l < 8 ? { x: 0, y: 0, sprint: false } : { x: (dx * k) / R, y: (-dy * k) / R, sprint: l > R * 1.15 };
    if (knob.current) { knob.current.style.transform = `translate(${dx * k}px,${dy * k}px)`; knob.current.classList.toggle('run', l > R * 1.15); }
  };
  const end = (e: PointerEvent) => { if (e.pointerId !== id.current) return; id.current = -1; ctl.touch = { x: 0, y: 0, sprint: false }; setAt(null); };
  const btn = (b: Btn, label: string) => (
    <button key={b} type="button" tabIndex={-1} className={`tb ${b}`} disabled={b === 'c' && !attacking} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press(b, true); }} onPointerUp={() => press(b, false)} onPointerCancel={() => press(b, false)}>{label}</button>
  );
  return (
    <div className="touch" onContextMenu={(e) => e.preventDefault()}>
      <div className="stick" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        <span className={at ? 'base on' : 'base'} style={at ? { left: at.x, top: at.y, bottom: 'auto' } : undefined}><i ref={knob} key={at ? 'on' : 'off'} /></span>
      </div>
      <div className="tbs">{btn('c', 'Drible')}{btn('a', attacking ? 'Passe' : 'Trocar')}{btn('b', attacking ? 'Chute' : 'Bote')}</div>
    </div>
  );
}

/** Quem está na sua mão, a força do chute e o que fazer na bola parada. */
export function Who({ m, bar }: { m: MatchSim; bar: RefObject<HTMLElement | null> }) {
  const p = m.pilot, a = p?.active, r = m.restart, kick = r?.kind === 'penalti' || r?.kind === 'tiro10';
  if (!p || !a) return null;
  const tip = r && kick && r.side !== p.side ? 'Segure o direcional para o canto que o goleiro vai defender'
    : m.countdown != null ? `${kick ? 'Mire com o direcional, segure e solte o chute' : 'Sua bola: aponte e passe'} (${Math.ceil(Math.min(FOUR, m.countdown))})`
      : m.ball.owner === a && a.slot === 0 && !m.teams[p.side].tactic.flyGk ? 'Goleiro: aponte e passe em até 4 segundos' : '';
  return <div className="who">{tip && <p>{tip}</p>}<div><b>{a.rp.p.num} {a.rp.p.name}</b><Bar v={a.rp.energy} label="Energia" /></div><i className="power"><u ref={bar} /></i></div>;
}

const MODES: [PlayMode, string][] = [['tecnico', 'Técnico'], ['jogador', 'Jogador']];
const LEVELS: [Level, string][] = [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']];
/** Escolha feita antes de entrar em quadra. */
export function ModePick() {
  const { mode, level, set } = usePlay();
  return (
    <div className="modepick">
      <div><span id="mp-m">Como jogar</span><div className="seg" role="group" aria-labelledby="mp-m">{MODES.map(([k, n]) => <button key={k} className={k === mode ? 'on' : ''} aria-pressed={k === mode} onClick={() => set({ mode: k })}>{n}</button>)}</div></div>
      {mode === 'jogador' && <div><span id="mp-l">Dificuldade</span><div className="seg" role="group" aria-labelledby="mp-l">{LEVELS.map(([k, n]) => <button key={k} className={k === level ? 'on' : ''} aria-pressed={k === level} onClick={() => set({ level: k })}>{n}</button>)}</div></div>}
    </div>
  );
}

export function Help({ touch, onClose }: { touch: boolean; onClose: () => void }) {
  const rows: [string, string, string, string][] = [
    ['Mover', 'Polegar esquerdo', 'WASD ou setas', 'Analógico esquerdo'],
    ['Correr', 'Puxe além do círculo', 'Shift', 'RT ou RB'],
    ['Passe / trocar de marcador', 'Passe / Trocar', 'J ou Z', 'A'],
    ['Chute (segure para dar força) / bote', 'Chute / Bote', 'K ou X', 'X ou B'],
    ['Drible', 'Drible', 'L ou C', 'Y'],
    ['Pausa, trocas e tática', 'Botão de pausa', 'Espaço', 'Start'],
  ];
  return (
    <Modal title="Você joga" onClose={onClose} wide>
      <p>Você controla o jogador com o anel amarelo. O anel branco mostra quem recebe o passe. O direcional também mira o canto do chute.</p>
      <table className="keys"><thead><tr><th />{touch ? <th>Na tela</th> : <><th>Teclado</th><th>Controle</th></>}</tr></thead><tbody>{rows.map(([n, t, k, g]) => <tr key={n}><td>{n}</td>{touch ? <td>{t}</td> : <><td>{k}</td><td>{g}</td></>}</tr>)}</tbody></table>
      <p className="dim">Na defesa, solte o direcional e o jogador marca sozinho. Bote pelas costas costuma dar falta.</p>
      <div className="row end"><button className="cta big" data-first="" onClick={onClose}>Jogar</button></div>
    </Modal>
  );
}
