import { produce } from 'immer';
import { create } from 'zustand';
import type { MatchSim } from '../engine/match/sim';
import * as K from '../engine/career';
import type { Career, Fixture } from '../engine/types';

const KEY = 'futsal-world:carreira';
export type Tab = 'central' | 'elenco' | 'mercado' | 'clube' | 'temporada';
export type Screen = 'titulo' | 'nova' | 'amistoso' | 'hub' | 'pre' | 'partida';

/** Saves da primeira versão tinham dois clubes que não jogaram a Silver 2026: viram os que entraram no lugar. */
function load(): Career | null {
  try { const c = JSON.parse((localStorage.getItem(KEY) ?? 'null').replaceAll('esportefuturo', 'saomiguel').replaceAll('sorriso', 'lages')); return c?.version === 1 ? c : null; } catch { return null; }
}
interface State {
  career: Career | null; screen: Screen; tab: Tab; toast?: { text: string; bad: boolean; n: number }; match?: { sim: MatchSim; fixture?: Fixture };
  go(s: Screen): void; setTab(t: Tab): void; say(text: string, bad?: boolean): void;
  start(coach: string, clubId: string): void;
  /** Altera a carreira. Se `fn` devolver um texto, é o motivo de não ter dado certo. */
  act(fn: (c: Career) => string | undefined | void, ok?: string): boolean;
  play(sim: MatchSim, fixture?: Fixture): void; finishMatch(): void;
}
let toastN = 0;
export const useGame = create<State>((set, get) => ({
  career: load(), screen: 'titulo', tab: 'central',
  go: (screen) => set({ screen }),
  setTab: (tab) => set({ tab }),
  say: (text, bad = false) => { const n = ++toastN; set({ toast: { text, bad, n } }); setTimeout(() => { if (get().toast?.n === n) set({ toast: undefined }); }, 3200); },
  start: (coach, clubId) => set({ career: K.newCareer(coach, clubId, (Date.now() ^ (Math.random() * 1e9)) | 0), screen: 'hub', tab: 'central' }),
  act: (fn, ok) => {
    const cur = get().career;
    if (!cur) return false;
    let why: string | undefined;
    const nextC = produce(cur, (d) => { why = fn(d as Career) ?? undefined; });
    if (why) { get().say(why, true); return false; }
    set({ career: nextC });
    if (ok) get().say(ok);
    return true;
  },
  play: (sim, fixture) => set({ match: { sim, fixture }, screen: 'partida' }),
  finishMatch: () => {
    const m = get().match;
    if (m?.fixture) { const id = m.fixture.id; get().act((c) => { const f = c.fixtures.find((x) => x.id === id)!; K.applyMatch(c, f, m.sim); K.closeSlot(c); }); set({ match: undefined, screen: 'hub', tab: 'central' }); } else set({ match: undefined, screen: 'titulo' });
  },
}));

let timer: ReturnType<typeof setTimeout> | undefined, last = useGame.getState().career;
const flush = () => {
  clearTimeout(timer); timer = undefined;
  try { localStorage.setItem(KEY, JSON.stringify(last)); } catch { useGame.getState().say('Não foi possível salvar: o armazenamento do aparelho está cheio.', true); }
};
useGame.subscribe((s) => { if (s.career !== last) { last = s.career; clearTimeout(timer); timer = setTimeout(flush, 300); } });
// fechar o app logo depois de uma ação não pode perder o save
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden && timer) flush(); });
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { if (timer) flush(); });
