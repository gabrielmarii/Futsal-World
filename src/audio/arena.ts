// Som do ginásio sintetizado na hora (Web Audio), sem arquivos: torcida, bateria, apito, bola e tênis na quadra.
// Baseado no módulo de estádio do projeto "Vida de Torcedor".
const KEY = 'futsal-world:som';
let on = (() => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } })();
let ctx: AudioContext | undefined, master: GainNode | undefined, noise: AudioBuffer | undefined, unlocked = false;
let amb: { src: AudioBufferSourceNode; gain: GainNode; bp: BiquadFilterNode } | undefined, beat = 0, beatN = 0;

export const soundOn = () => on;
export function setSound(v: boolean) {
  on = v;
  try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* vale só nesta sessão */ }
  if (master) master.gain.value = v ? 0.45 : 0;
}
if (typeof window !== 'undefined') for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => { unlocked = true; void ctx?.resume(); });
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) void ctx?.suspend(); else if (unlocked) void ctx?.resume(); });

function ready(): AudioContext | undefined {
  if (!on || !unlocked || document.hidden) return undefined;
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return undefined; }
    master = ctx.createGain(); master.gain.value = 0.45; master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0); let l = 0;
    for (let i = 0; i < d.length; i++) { l = (l + 0.04 * (Math.random() * 2 - 1)) / 1.04; d[i] = l * 6; }
  }
  return ctx;
}
export function ambience(heat: number, drums: boolean) {
  const c = ready();
  if (!c || !master) return;
  if (!amb) {
    const src = c.createBufferSource(), bp = c.createBiquadFilter(), gain = c.createGain();
    src.buffer = noise!; src.loop = true; bp.type = 'bandpass'; bp.Q.value = 0.5; gain.gain.value = 0;
    src.connect(bp); bp.connect(gain); gain.connect(master); src.start(); amb = { src, gain, bp };
  }
  amb.gain.gain.setTargetAtTime(0.06 + heat * 0.4, c.currentTime, 0.3); amb.bp.frequency.setTargetAtTime(480 + heat * 700, c.currentTime, 0.4);
  // bateria da torcida: samba simples que cresce com o jogo
  if (!drums) return;
  if (beat < c.currentTime) beat = c.currentTime + 0.05;
  while (beat < c.currentTime + 0.25) {
    const i = beatN++ % 16;
    if (i % 8 === 4) thump(beat, 62, 0.5 * (0.25 + heat), 0.3); else if (i % 8 === 0) thump(beat, 84, 0.26 * (0.25 + heat), 0.2);
    if ([0, 3, 6, 10, 12].includes(i)) hiss(beat, 2400, 0.05 * (0.3 + heat), 0.05);
    beat += 0.135;
  }
}
export function stopAmbience() { if (amb && ctx) { const a = amb; amb = undefined; a.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.15); setTimeout(() => a.src.stop(), 700); } }

function thump(at: number, f: number, v: number, dur: number) {
  const o = ctx!.createOscillator(), g = ctx!.createGain();
  o.frequency.setValueAtTime(f * 1.8, at); o.frequency.exponentialRampToValueAtTime(f, at + 0.05);
  g.gain.setValueAtTime(Math.max(0.0002, v), at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(master!); o.start(at); o.stop(at + dur);
}
function hiss(at: number, f: number, v: number, dur: number, to = f) {
  const s = ctx!.createBufferSource(), b = ctx!.createBiquadFilter(), g = ctx!.createGain();
  s.buffer = noise!; b.type = 'bandpass'; b.Q.value = 0.8; b.frequency.setValueAtTime(f, at); b.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(v * 4, at + Math.min(0.3, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(b); b.connect(g); g.connect(master!); s.start(at, Math.random()); s.stop(at + dur + 0.05);
}
function whistle(at: number, dur: number) {
  const o = ctx!.createOscillator(), l = ctx!.createOscillator(), lg = ctx!.createGain(), g = ctx!.createGain();
  o.frequency.value = 2900; l.frequency.value = 38; lg.gain.value = 90; l.connect(lg); lg.connect(o.frequency);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.28, at + 0.03); g.gain.setValueAtTime(0.28, at + dur - 0.04); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(master!); o.start(at); l.start(at); o.stop(at + dur + 0.05); l.stop(at + dur + 0.05);
}
export type Cue = 'apito' | 'fim' | 'gol' | 'gol-contra' | 'uh' | 'chute' | 'toque' | 'trave' | 'tenis' | 'sirene';
export function cue(k: Cue) {
  const c = ready();
  if (!c) return;
  const t = c.currentTime;
  if (k === 'apito') whistle(t, 0.28);
  else if (k === 'fim') { whistle(t, 0.3); whistle(t + 0.45, 0.3); whistle(t + 0.9, 0.7); } else if (k === 'gol') { hiss(t, 380, 0.55, 3.6, 1500); hiss(t + 0.1, 900, 0.25, 2.6, 500); } else if (k === 'gol-contra') hiss(t, 900, 0.14, 1.6, 230);
  else if (k === 'uh') hiss(t, 420, 0.24, 1.1, 1100);
  else if (k === 'chute') { thump(t, 95, 0.75, 0.13); hiss(t, 1500, 0.05, 0.06); } else if (k === 'toque') thump(t, 130, 0.2, 0.07);
  else if (k === 'trave') { for (const f of [820, 1330]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); o.connect(g); g.connect(master!); o.start(t); o.stop(t + 0.5); } hiss(t + 0.1, 420, 0.3, 1.2, 1200); } else if (k === 'tenis') {
    // tênis cantando no piso
    const o = c.createOscillator(), g = c.createGain(), f = 1500 + Math.random() * 900; o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.35, t + 0.07);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); o.connect(g); g.connect(master!); o.start(t); o.stop(t + 0.1);
  } else { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 220; g.gain.setValueAtTime(0.16, t); g.gain.setValueAtTime(0.16, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1); o.connect(g); g.connect(master!); o.start(t); o.stop(t + 1.1); }
}
