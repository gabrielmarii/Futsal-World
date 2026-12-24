import { create } from 'zustand';
import type { Level } from '../engine/match/sim';

/** Como a pessoa joga a partida. Fica guardado no aparelho, fora da carreira. */
export type PlayMode = 'tecnico' | 'jogador';
const KEY = 'futsal-world:modo';
interface Saved { mode: PlayMode; level: Level; helped: boolean }
const start: Saved = { mode: 'tecnico', level: 'normal', helped: false };
const load = (): Saved => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { mode: s.mode === 'jogador' ? 'jogador' : 'tecnico', level: ['facil', 'normal', 'dificil'].includes(s.level) ? s.level : 'normal', helped: s.helped === true };
  } catch { return start; }
};
export const usePlay = create<Saved & { set(p: Partial<Saved>): void }>((set, get) => ({
  ...load(),
  set: (p) => { set(p); const { mode, level, helped } = get(); try { localStorage.setItem(KEY, JSON.stringify({ mode, level, helped })); } catch { /* vale só nesta sessão */ } },
}));
