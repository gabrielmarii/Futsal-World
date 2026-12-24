import { useEffect, useRef, useState } from 'react';
import { setSound, soundOn } from '../../audio/arena';
import { CLUB, CLUBS } from '../../data/clubs';
import { MatchSim, STEP } from '../../engine/match/sim';
import { makeSquad } from '../../engine/players';
import { Rng } from '../../engine/rng';
import { useCrests } from '../../store/crests';
import { useGame } from '../../store/game';
import { Crest, Modal } from '../kit';
import { Crests } from './Crests';
import { Arena, snapshot } from '../match/arena';

/** Abertura: um jogo de verdade rola ao fundo, no mesmo ginásio 3D da carreira. */
export function Title() {
  const { go, career } = useGame();
  const ref = useRef<HTMLCanvasElement>(null);
  const auto = useCrests((s) => s.auto), [crests, setCrests] = useState(false);
  const [ask, setAsk] = useState(false), [snd, setSnd] = useState(soundOn());
  useEffect(() => {
    const cv = ref.current!, r = new Rng(Date.now()), [a, b] = r.shuffle(CLUBS.slice(0, 16)); let id = 1, raf = 0, last = 0, acc = 0, arena: Arena | undefined;
    const mk = () => new MatchSim({ home: makeSquad(r, a, () => id++), away: makeSquad(r, b, () => id++), seed: r.int(1, 1e9) });
    let sim = mk();
    try { arena = new Arena(cv, a, b, sim.teams.flatMap((t) => t.squad.players), true); } catch { return; }
    arena.orbit = true;
    const ro = new ResizeObserver(() => arena!.resize()); ro.observe(cv);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.08, (t - last) / 1000); 
      if (t - last < 30) return; // 30 quadros bastam no fundo e poupam bateria
      last = t; acc += dt;
      while (acc > STEP) { acc -= STEP; if (sim.phase === 'intervalo') sim.resume(); if (sim.phase === 'fim') { sim = mk(); arena!.addPlayers(sim.teams.flatMap((x) => x.squad.players)); } sim.step(STEP); }
      arena!.draw(snapshot(sim), dt, sim.heat);
      if (still) cancelAnimationFrame(raf);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); arena!.dispose(); };
  }, []);
  return (
    <div className="title">
      <canvas ref={ref} aria-hidden="true" />
      <div className="tmenu">
        <h1>Futsal<br />World</h1>
        {career && <button data-first="" className="cta big" onClick={() => go('hub')}><Crest id={career.clubId} size={46} /><span>Continuar carreira<small>{CLUB[career.clubId].name}, temporada {career.season}</small></span></button>}
        <button data-first={career ? undefined : ''} className={career ? 'btn' : 'cta big'} onClick={() => (career ? setAsk(true) : go('nova'))}>Nova carreira</button>
        <button className="btn" onClick={() => go('amistoso')}>Amistoso</button>
        <button className="btn" onClick={() => setCrests(true)}>Escudos</button>
        <button className="btn ghost" onClick={() => { setSound(!snd); setSnd(!snd); }} aria-pressed={snd}>Som: {snd ? 'ligado' : 'desligado'}</button>
        {auto && (auto.done < auto.total ? <p role="status">Buscando escudos: {auto.done} de {auto.total}</p> : auto.failed.length > 0 && <p role="status">Faltaram os escudos de: {auto.failed.join(', ')}. O jogo tenta de novo na próxima abertura.</p>)}
      </div>
      {crests && <Crests onClose={() => setCrests(false)} />}
      {ask && <Modal title="Começar outra carreira?" onClose={() => setAsk(false)}><p>A carreira atual no {CLUB[career!.clubId].name} será substituída quando você assumir o novo clube.</p><div className="row end"><button className="btn" onClick={() => setAsk(false)}>Cancelar</button><button className="cta" onClick={() => go('nova')}>Nova carreira</button></div></Modal>}
    </div>
  );
}
