import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { ambience, cue, setSound, soundOn, stopAmbience } from '../../audio/arena';
import { CLUB } from '../../data/clubs';
import { BIG, narrate } from '../../engine/match/narration';
import { MatchSim, STEP, type Ev, type RP, type Side } from '../../engine/match/sim';
import { ovr } from '../../engine/players';
import { useGame } from '../../store/game';
import { usePlay } from '../../store/play';
import { Bar, Crest, Face, Modal } from '../kit';
import { nav } from '../nav';
import { TacticPanel } from '../screens/Team';
import { Arena, kits, snapshot, type CamMode, type Frame } from './arena';
import { Controls, type Btn } from './controls';
import { Help, Touch, Who } from './Pilot';

const SPEEDS = [1, 2, 4, 8];
const CAMS: [CamMode, string][] = [['tv', 'TV'], ['fundo', 'Fundo'], ['prancheta', 'Prancheta']];
type Panel = 'time' | 'tatica' | 'lances' | 'numeros' | null;
const clockText = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
const halfName = (m: MatchSim) => (m.shootout ? 'Pênaltis' : ['1º tempo', '2º tempo', 'Prorrogação 1', 'Prorrogação 2'][m.half - 1]);

export function MatchView() {
  const { match, finishMatch } = useGame(), m = match!.sim, me = (m.user ?? 0) as Side;
  const cv = useRef<HTMLCanvasElement>(null), arena = useRef<Arena | null>(null);
  const [, tick] = useReducer((x: number) => x + 1, 0);
  const [speed, setSpeed] = useState(2), [paused, setPaused] = useState(false), [cam, setCam] = useState<CamMode>('tv'), [panel, setPanel] = useState<Panel>(null);
  const [big, setBig] = useState<Ev | null>(null), [line, setLine] = useState('Os times estão em quadra.'), [replay, setReplay] = useState(false), [snd, setSnd] = useState(soundOn()), [pick, setPick] = useState<number | null>(null);
  const { mode: way, level, helped, set: setWay } = usePlay(), pilot = way === 'jogador' && m.phase !== 'fim';
  const [help, setHelp] = useState(pilot && !helped), [touch, setTouch] = useState(() => matchMedia('(pointer: coarse)').matches);
  // quem joga vê a partida em tempo real
  const live = useRef({ speed, paused, cam }); live.current = { speed: pilot ? 1 : speed, paused: paused || help, cam };
  const skip = useRef(false), charge = useRef(-1), bar = useRef<HTMLElement>(null), replaying = useRef(false); replaying.current = replay;
  const press = useCallback((b: Btn, down: boolean) => {
    if (!m.pilot || live.current.paused) { charge.current = -1; return; }
    if (replaying.current) { if (down) skip.current = true; return; }
    const att = m.attacking;
    if (b === 'b' && !down) { if (charge.current >= 0 && att) { m.command('chute', charge.current); navigator.vibrate?.(15); } charge.current = -1; return; }
    if (!down) return;
    if (b === 'a') m.command(att ? 'passe' : 'troca'); else if (b === 'b') { if (att) charge.current = 0; else m.command('bote'); } else if (att) m.command('drible');
  }, [m]);
  const [ctl] = useState(() => new Controls(press, () => { if (!document.querySelector('dialog[open]')) setPaused((p) => !p); }));
  const playing = pilot && !paused && !help;
  useEffect(() => { if (pilot) m.takeControl(me, level); else m.release(); charge.current = -1; tick(); }, [m, me, pilot, level]);
  useEffect(() => {
    if (!playing) return;
    (document.activeElement as HTMLElement | null)?.blur(); setPanel(null);
    nav.locked = () => !document.querySelector('dialog[open]');
    const key = (e: KeyboardEvent) => { if (!nav.locked() || !ctl.key(e, e.type === 'keydown')) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.type === 'keydown') setTouch(false); };
    const finger = (e: PointerEvent) => { if (e.pointerType === 'touch') setTouch(true); };
    const away = () => { ctl.clear(); if (document.hidden) setPaused(true); };
    window.addEventListener('keydown', key, true); window.addEventListener('keyup', key, true); window.addEventListener('pointerdown', finger); window.addEventListener('blur', away); document.addEventListener('visibilitychange', away);
    return () => { nav.locked = () => false; ctl.clear(); charge.current = -1; window.removeEventListener('keydown', key, true); window.removeEventListener('keyup', key, true); window.removeEventListener('pointerdown', finger); window.removeEventListener('blur', away); document.removeEventListener('visibilitychange', away); };
  }, [playing, ctl]);
  const home = CLUB[m.teams[0].squad.clubId], away = CLUB[m.teams[1].squad.clubId], my = m.teams[me], col = kits(home, away);

  useEffect(() => {
    const el = cv.current!, all = m.teams.flatMap((t) => t.squad.players);
    try { arena.current = new Arena(el, home, away, all); arena.current.setScore(m.teams[0].score, m.teams[1].score); if (!m.events.some((e) => e.type === 'gol')) arena.current.open(); } catch { /* sem WebGL: usa a prancheta 2D */ }
    const g2 = arena.current ? null : el.getContext('2d');
    const ro = new ResizeObserver(() => arena.current?.resize()); ro.observe(el);
    let raf = 0, last = performance.now(), acc = 0, seen = 0, ui = 0, mode = '', squeak = 0;
    let had = false;
    const buf: Frame[] = []; let rep: { at: number; cam?: 1 | 2 | 3; hold?: number; frames: Frame[] } | undefined, repIn = -1, bigT: ReturnType<typeof setTimeout> | undefined;
    if (import.meta.env.DEV || location.hash === '#teste') (window as unknown as { __m: unknown }).__m = { m, arena: arena.current, ctl };
    const events = () => {
      while (seen < m.events.length) {
        const e = m.events[seen++], mine = e.side === me;
        const txt = narrate(m, e);
        if (txt && !['troca', 'fora', 'bloqueio', 'desarme'].includes(e.type)) setLine(txt); else if (txt && live.current.speed <= 2) setLine(txt);
        if (BIG.includes(e.type)) { setBig(e); clearTimeout(bigT); bigT = setTimeout(() => setBig(null), e.type === 'gol' ? 3000 : 1900); }
        if (e.type === 'gol') { cue(mine ? 'gol' : 'gol-contra'); arena.current?.bump(e.side); arena.current?.setScore(m.teams[0].score, m.teams[1].score); navigator.vibrate?.(mine ? [60, 40, 140] : 60); if (live.current.speed <= 2 && arena.current) repIn = 1.5; } else if (e.type === 'defesa' || e.type === 'fora' || e.type === 'bloqueio') cue('uh');
        else if (e.type === 'trave') cue('trave'); else if (['falta', 'penalti', 'tiro10', 'inicio', 'tempo'].includes(e.type)) cue('apito'); else if (e.type === 'intervalo' || e.type === 'prorrogacao') { cue('sirene'); } else if (e.type === 'fim') { cue('fim'); cue('sirene'); } else if (e.type === 'cobranca') cue(e.ok ? (mine ? 'gol' : 'gol-contra') : 'uh');
      }
    };
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (t - last) / 1000); last = t;
      const { speed: sp, paused: stop, cam: c } = live.current, a = arena.current;
      if (a) { a.mode = c; a.back = m.dir(me); a.play = !!m.pilot; a.aim = m.passTarget()?.rp.p.id ?? 0; a.marked = new Set(m.teams[me].court.filter((x) => (m.pilot ? m.pilot.active : m.ball.owner) === x).map((x) => x.rp.p.id)); }
      if (m.pilot) {
        if (ctl.poll(!stop && nav.locked())) setTouch(false);
        const s = ctl.read(), back = m.dir(me), p = m.pilot;
        [p.mx, p.my] = a?.fromEnd ? [back * s.y, -back * s.x] : [s.x, s.y]; p.sprint = s.sprint;
        if (charge.current >= 0) { if (!m.attacking) charge.current = -1; else if (!stop) charge.current = Math.min(1, charge.current + dt / 0.9); }
        if (bar.current) bar.current.style.transform = `scaleX(${Math.max(0, charge.current)})`;
        if (m.attacking !== had) { had = m.attacking; tick(); }
      }
      if (repIn > 0 && !stop) { repIn -= dt; if (repIn <= 0) { rep = { at: 0, frames: buf.slice(-Math.round(1.5 * sp / STEP) - 85, -Math.round(1.5 * sp / STEP) + 14) }; repIn = -1; if (rep.frames.length < 20) rep = undefined; else { setReplay(true); a?.cut(); } } }
      if (rep) {
        // a jogada passa em ritmo de replay e desacelera no gol, já vista de trás da rede
        const slow = rep.at > rep.frames.length - 40 ? 0.34 : 0.7, angle = rep.at > rep.frames.length - 46 ? 2 : 1;
        if (rep.cam !== 3 && angle !== rep.cam) { rep.cam = angle; a?.cut(); }
        if (!stop) rep.at += dt / STEP * slow;
        // no ginásio com telão, o replay termina mostrando o placar novo
        if (!skip.current && rep.at >= rep.frames.length - 1 && a?.hasPanel && (rep.hold ?? 0) < 2.6) {
          if (rep.cam !== 3) { rep.cam = 3; a.cut(); a.setScore(m.teams[0].score, m.teams[1].score); }
          if (!stop) rep.hold = (rep.hold ?? 0) + dt;
          a.draw(rep.frames[rep.frames.length - 1], stop ? 0 : dt, 0.95, 3); return;
        }
        if (skip.current || rep.at >= rep.frames.length - 1) { rep = undefined; skip.current = false; setReplay(false); a?.cut(); } else a?.draw(mix(rep.frames[Math.floor(rep.at)], rep.frames[Math.floor(rep.at) + 1], rep.at % 1), stop ? 0 : dt * slow, 0.95, angle);
        return;
      }
      skip.current = false;
      if (!stop) acc += dt * sp;
      let n = 0;
      while (acc >= STEP && n++ < 30) { acc -= STEP; m.step(STEP); buf.push(snapshot(m)); if (buf.length > 260) buf.shift(); if (m.ball.mode !== mode) { mode = m.ball.mode; if (sp <= 2) { if (mode === 'chute') cue('chute'); else if (mode === 'passe') cue('toque'); } } }
      if (n >= 30) acc = 0;
      if (sp <= 2 && !stop && m.phase === 'bola' && (squeak -= dt * sp) < 0) { squeak = 0.35 + Math.random() * 0.9; cue('tenis'); }
      events();
      ambience(stop ? 0.1 : m.heat, !stop && m.phase !== 'intervalo');
      const f = buf.length > 1 && acc < STEP ? mix(buf[buf.length - 2], buf[buf.length - 1], acc / STEP) : snapshot(m);
      if (a) a.draw(f, stop ? 0 : dt * Math.min(sp, 3), m.heat); else if (g2) flat(g2, f, col);
      if ((ui -= dt) < 0) { ui = 0.2; tick(); }
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); clearTimeout(bigT); ro.disconnect(); arena.current?.dispose(); arena.current = null; stopAmbience(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m, ctl]);

  const toEnd = useCallback(() => { m.finish(); setPaused(false); tick(); }, [m]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      if (e.key === ' ' ) { e.preventDefault(); if (replay) skip.current = true; else setPaused((p) => !p); } else if (m.pilot && (e.key === 'v' || e.key === 'V')) setCam((x) => CAMS[(CAMS.findIndex((y) => y[0] === x) + 1) % 3][0]); else if (['1', '2', '3', '4'].includes(e.key)) setSpeed(SPEEDS[+e.key - 1]);
      else if (e.key === 'c' || e.key === 'C') setCam((x) => CAMS[(CAMS.findIndex((y) => y[0] === x) + 1) % 3][0]);
      else if (e.key === 'g' || e.key === 'G') m.setTactic(me, { flyGk: !m.teams[me].tactic.flyGk });
      else if (e.key === 't' || e.key === 'T') m.askTimeout(me);
      else if (e.key === 'Escape') setPanel(null);
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [m, me, replay]);

  const five = [...my.court].sort((a, b) => a.slot - b.slot), bench = m.bench(my).sort((a, b) => b.energy + ovr(b.p) - a.energy - ovr(a.p));
  const change = (inn: RP) => { if (pick == null) { setPick(five[1]?.rp.p.id ?? null); return; } if (m.sub(me, pick, inn.p.id)) { setLine(`Troca no ${CLUB[my.squad.clubId].name}: entra ${inn.p.name}.`); setPick(null); tick(); } };
  const togglePanel = (p: Panel) => setPanel((x) => (x === p ? null : p));
  const over = m.phase === 'fim', rest = m.phase === 'intervalo';

  return (
    <div className={`match ${panel ? 'haspanel' : ''} ${pilot ? 'pilot' : ''} ${playing ? 'playing' : ''}`} style={{ '--h': col[0].shirt, '--a': col[1].shirt } as React.CSSProperties}>
      <div className="stage">
        <canvas ref={cv} aria-label="Quadra ao vivo" />
        <div className="bug" aria-live="off">
          {[0, 1].map((s) => { const t = m.teams[s]; return <div key={s} className="bugt"><i style={{ background: col[s].shirt }} /><Crest id={t.squad.clubId} size={26} /><b>{CLUB[t.squad.clubId].short}</b><strong>{t.score}</strong><span className="fouls" title={`${t.fouls} faltas no período`} aria-label={`${t.fouls} faltas`}>{m.shootout ? t.pens.map((ok, i) => <em key={i} className={ok ? 'ok' : 'no'} />) : [0, 1, 2, 3, 4].map((i) => <em key={i} className={i < t.fouls ? 'on' : ''} />)}</span>{t.shortFor > 0 && <small className="short">{clockText(t.shortFor)}</small>}{t.tactic.flyGk && <small className="fly">5 no ataque</small>}</div>; })}
          <div className="bugc"><b>{m.shootout ? 'Pênaltis' : clockText(m.clock)}</b><small>{m.shootout ? '' : halfName(m)}</small></div>
        </div>
        {big && !replay && <div className={`banner ${big.type}`} style={{ '--b': col[big.side].shirt, '--bi': col[big.side].ink } as React.CSSProperties}><Banner m={m} e={big} /></div>}
        {replay && <button className="replay" onClick={() => { skip.current = true; }}>Replay <small>Pular</small></button>}
        <p className="line" aria-live="polite">{line}</p>
        {playing && !replay && !rest && !over && <Who m={m} bar={bar} />}
        {playing && touch && !replay && !rest && !over && <Touch ctl={ctl} press={press} attacking={m.attacking} />}
        <div className="ctl">
          <button className="ib" onClick={() => setPaused(!paused)} aria-label={paused ? 'Continuar' : 'Pausar'}><svg viewBox="0 0 24 24"><path d={paused ? 'M7 4 L20 12 L7 20 Z' : 'M6 4 H10 V20 H6 Z M14 4 H18 V20 H14 Z'} fill="currentColor" /></svg></button>
          {pilot ? <button className="ib w" onClick={() => setHelp(true)}>Comandos</button> : <div className="seg s">{SPEEDS.map((s) => <button key={s} className={s === speed ? 'on' : ''} aria-pressed={s === speed} onClick={() => setSpeed(s)}>{s}x</button>)}</div>}
          <button className="ib w" onClick={() => setCam(CAMS[(CAMS.findIndex((x) => x[0] === cam) + 1) % 3][0])} aria-label="Trocar câmera"><svg viewBox="0 0 24 24"><path d="M3 7 H15 V17 H3 Z M15 11 L21 7 V17 L15 13 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>{CAMS.find((x) => x[0] === cam)![1]}</button>
          <button className="ib" onClick={() => { setSound(!snd); setSnd(!snd); }} aria-label={snd ? 'Desligar som' : 'Ligar som'}><svg viewBox="0 0 24 24"><path d={`M4 9 H8 L13 5 V19 L8 15 H4 Z ${snd ? 'M16 9 C18 11 18 13 16 15 M18.5 6.5 C22 10 22 14 18.5 17.5' : 'M17 9 L22 15 M22 9 L17 15'}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /></svg></button>
        </div>
      </div>

      <div className="desk">
        <div className="quick">
          <button className="btn way" onClick={() => { setWay({ mode: pilot ? 'tecnico' : 'jogador' }); setPaused(false); if (!pilot && !helped) setHelp(true); }}>{pilot ? 'Voltar a ser técnico' : 'Controlar jogadores'}</button>
          <button className={`btn ${my.tactic.flyGk ? 'on' : ''}`} aria-pressed={my.tactic.flyGk} onClick={() => { m.setTactic(me, { flyGk: !my.tactic.flyGk }); tick(); }}>Goleiro-linha</button>
          <button className="btn" disabled={my.timeouts <= 0 || my.wantTimeout || m.half > 2} onClick={() => { m.askTimeout(me); tick(); }}>{my.wantTimeout ? 'Tempo pedido' : my.timeouts > 0 && m.half <= 2 ? 'Pedir tempo' : 'Tempo já usado'}</button>
          {([['time', 'Trocas'], ['tatica', 'Tática'], ['lances', 'Lances'], ['numeros', 'Números']] as [Panel, string][]).map(([k, n]) => <button key={k} className={`btn t ${panel === k ? 'on' : ''}`} aria-expanded={panel === k} onClick={() => togglePanel(k)}>{n}</button>)}
        </div>
        <div className="chips">{five.map((a) => <button key={a.rp.p.id} className={`chip ${pick === a.rp.p.id ? 'on' : ''} ${m.ball.owner === a ? 'ball' : ''}`} onClick={() => { setPick(pick === a.rp.p.id ? null : a.rp.p.id); setPanel('time'); }}><Face p={a.rp.p} club={my.squad.clubId} size={34} /><span><b>{a.rp.p.name}</b><Bar v={a.rp.energy} label="Energia" /></span>{a.rp.goals > 0 && <em>{a.rp.goals}</em>}{a.rp.yellow > 0 && <i className="yc" />}</button>)}</div>
        {panel && <aside className="mpanel">
          <button className="x" onClick={() => setPanel(null)} aria-label="Fechar painel">×</button>
          {panel === 'time' && <><h3>{pick != null ? `Quem entra no lugar de ${five.find((a) => a.rp.p.id === pick)?.rp.p.name ?? '...'}?` : 'Toque em quem sai, depois em quem entra'}</h3><div className="bench">{bench.map((r) => <button key={r.p.id} className="bp" disabled={pick == null} onClick={() => change(r)}><Face p={r.p} club={my.squad.clubId} size={38} /><span><b>{r.p.name}</b><small>{r.p.pos}</small></span><b className="ovr">{ovr(r.p)}</b><Bar v={r.energy} label="Energia" /></button>)}</div></>}
          {panel === 'tatica' && <TacticPanel live t={my.tactic} set={(t) => { m.setTactic(me, t); tick(); }} />}
          {panel === 'lances' && <ol className="feed">{[...m.events].reverse().filter((e) => e.type !== 'troca').slice(0, 40).map((e) => <li key={e.id} className={e.type}><b>{e.half > 4 ? 'P' : `${e.min}'`}</b><span>{narrate(m, e)}</span></li>)}</ol>}
          {panel === 'numeros' && <Stats m={m} />}
          <button className="btn ghost" onClick={toEnd}>Ir para o fim do jogo</button>
        </aside>}
      </div>

      {help && <Help touch={touch} onClose={() => { setHelp(false); setWay({ helped: true }); }} />}
      {rest && !replay && !help && <Rest m={m} go={(t) => { m.resume(t); setPaused(false); tick(); }} />}
      {over && !replay && <Over m={m} done={finishMatch} />}
    </div>
  );
}

const ang = (a: number, b: number, k: number) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };
/** Interpola dois quadros para o movimento ficar liso em telas de 60 Hz ou mais. */
function mix(p: Frame, q: Frame | undefined, k: number): Frame {
  if (!q) return p;
  const l = (a: number, b: number) => (Math.abs(b - a) > 2 ? b : a + (b - a) * k);
  return { bx: l(p.bx, q.bx), by: l(p.by, q.by), bz: l(p.bz, q.bz), a: q.a.map((x) => { const o = p.a.find((y) => y.id === x.id); return o ? { ...x, x: l(o.x, x.x), y: l(o.y, x.y), face: ang(o.face, x.face, k) } : x; }) };
}
/** Prancheta em 2D para aparelhos sem WebGL. */
function flat(g: CanvasRenderingContext2D, f: Frame, col: { shirt: string }[]) {
  const c = g.canvas, w = (c.width = c.clientWidth), h = (c.height = c.clientHeight), s = Math.min(w / 44, h / 24), X = (x: number) => w / 2 + x * s, Y = (y: number) => h / 2 - y * s;
  g.fillStyle = '#d9a566'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(X(-20), Y(10), 40 * s, 20 * s); g.beginPath(); g.moveTo(X(0), Y(10)); g.lineTo(X(0), Y(-10)); g.stroke(); g.beginPath(); g.arc(X(0), Y(0), 3 * s, 0, 7); g.stroke();
  for (const a of f.a) { g.fillStyle = a.gk ? '#2fbf71' : col[a.side].shirt; g.beginPath(); g.arc(X(a.x), Y(a.y), 0.6 * s, 0, 7); g.fill(); g.stroke(); }
  g.fillStyle = '#ffd02e'; g.beginPath(); g.arc(X(f.bx), Y(f.by), 0.3 * s, 0, 7); g.fill();
}

function Banner({ m, e }: { m: MatchSim; e: Ev }) {
  const r = m.teams[e.side].roster.find((x) => x.p.id === e.p), id = m.teams[e.side].squad.clubId;
  const T: Partial<Record<Ev['type'], string>> = { gol: 'Gol!', trave: 'Na trave!', vermelho: 'Expulso', penalti: 'Pênalti', tiro10: 'Tiro livre sem barreira', goleirolinha: 'Goleiro-linha', prorrogacao: 'Prorrogação', penaltis: 'Pênaltis' };
  return <>{r && e.type !== 'goleirolinha' ? <Face p={r.p} club={id} size={84} /> : <Crest id={id} size={64} />}<div><strong>{T[e.type]}</strong>{r && <span>{r.p.name}{e.type === 'gol' ? `, ${e.min}'` : ''}</span>}</div></>;
}

export function Stats({ m }: { m: MatchSim }) {
  const [a, b] = m.teams, tot = a.st.poss + b.st.poss || 1, pct = (x: number, y: number) => (y ? Math.round((x / y) * 100) : 0);
  const rows: [string, number, number, string?][] = [['Posse de bola', Math.round((a.st.poss / tot) * 100), 100 - Math.round((a.st.poss / tot) * 100), '%'], ['Chutes', a.st.shots, b.st.shots], ['No gol', a.st.onTarget, b.st.onTarget], ['Defesas', a.st.saves, b.st.saves], ['Passes certos', pct(a.st.passOk, a.st.passes), pct(b.st.passOk, b.st.passes), '%'], ['Escanteios', a.st.corners, b.st.corners], ['Faltas', a.st.fouls, b.st.fouls]];
  return <div className="stats">{rows.map(([n, x, y, u = '']) => <div key={n}><b>{x}{u}</b><span>{n}</span><b>{y}{u}</b><i><u style={{ flex: x || 0.001 }} /><s style={{ flex: y || 0.001 }} /></i></div>)}</div>;
}
function Head({ m }: { m: MatchSim }) {
  const [a, b] = m.teams;
  return <div className="res"><span><Crest id={a.squad.clubId} size={62} />{CLUB[a.squad.clubId].name}</span><strong>{a.score} x {b.score}{a.pens.length > 0 && <small>{a.pens.filter(Boolean).length} x {b.pens.filter(Boolean).length} nos pênaltis</small>}</strong><span><Crest id={b.squad.clubId} size={62} />{CLUB[b.squad.clubId].name}</span></div>;
}
function Rest({ m, go }: { m: MatchSim; go: (t: 'cobrar' | 'motivar' | 'acalmar') => void }) {
  const next = m.half === 1 ? 'Intervalo' : m.half === 2 ? 'Vai ter prorrogação' : 'Virada de lado na prorrogação';
  return (
    <Modal title={next} wide><Head m={m} /><div className="two"><Stats m={m} /><div className="stack"><h3>O que você diz no vestiário?</h3>
      <button className="opt" data-first="" onClick={() => go('motivar')}><b>“Eu acredito em vocês. Vamos juntos!”</b><small>Funciona melhor quando o jogo está difícil.</small></button>
      <button className="opt" onClick={() => go('cobrar')}><b>“Isso não é o nosso futsal. Quero mais!”</b><small>Acorda o time que está perdendo. Irrita quem está bem.</small></button>
      <button className="opt" onClick={() => go('acalmar')}><b>“Calma. Bola no pé e cabeça no lugar.”</b><small>Recupera um pouco de energia e ajuda a segurar vantagem.</small></button></div></div></Modal>
  );
}
function Over({ m, done }: { m: MatchSim; done: () => void }) {
  const best = m.teams.flatMap((t) => t.roster.filter((r) => r.secs > 0).map((r) => ({ r, t }))).sort((a, b) => b.r.rating - a.r.rating);
  const star = best[0], goals = m.events.filter((e) => e.type === 'gol'), nm = (id?: number) => m.teams.flatMap((t) => t.roster).find((r) => r.p.id === id)?.p.name;
  return (
    <Modal title="Fim de jogo" wide><Head m={m} />
      <div className="glist">{[0, 1].map((s) => <ul key={s}>{goals.filter((e) => e.side === s).map((e) => <li key={e.id}>{nm(e.p)} {e.min}'</li>)}</ul>)}</div>
      <div className="two"><Stats m={m} /><div><div className="star"><Face p={star.r.p} club={star.t.squad.clubId} size={92} /><div><small>Melhor em quadra</small><b>{star.r.p.name}</b><span>Nota {star.r.rating.toFixed(1).replace('.', ',')}</span></div></div>
        <table className="rat"><tbody>{best.filter((x) => x.t.side === (m.user ?? 0)).slice(0, 8).map(({ r }) => <tr key={r.p.id}><td>{r.p.name}</td><td>{Math.round(r.secs / 60)} min</td><td>{r.goals ? `${r.goals} ${r.goals > 1 ? 'gols' : 'gol'}` : ''}</td><td><b>{r.rating.toFixed(1).replace('.', ',')}</b></td></tr>)}</tbody></table></div></div>
      <div className="row end"><button className="cta big" data-first="" onClick={done}>Continuar</button></div></Modal>
  );
}
