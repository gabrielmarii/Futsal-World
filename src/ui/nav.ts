import { useEffect } from 'react';

/** Durante o modo jogador, setas e botões são da partida, não do menu. */
export const nav = { locked: () => false };

/** Navegação de console: setas e controle movem o foco para o botão mais próximo naquela direção. */
function moveFocus(dx: number, dy: number) {
  const root = document.querySelector('dialog[open]') ?? document;
  const els = [...root.querySelectorAll<HTMLElement>('button:not(:disabled),[href],input,select')].filter((e) => e.offsetParent && !e.closest('[inert]'));
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || cur === document.body || !els.includes(cur)) { (root.querySelector<HTMLElement>('[data-first]') ?? els[0])?.focus(); return; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best: HTMLElement | undefined, bs = 1e9;
  for (const e of els) {
    if (e === cur) continue;
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - ax, y = r.top + r.height / 2 - ay;
    const ahead = x * dx + y * dy, side = Math.abs(x * dy) + Math.abs(y * dx);
    if (ahead <= 4) continue;
    const s = ahead + side * 2.2;
    if (s < bs) { bs = s; best = e; }
  }
  best?.focus(); best?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
export function useConsoleNav(tab: (d: 1 | -1) => void, back: () => void) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (nav.locked()) return;
      if ((e.target as HTMLElement).matches?.('input,select') && e.key !== 'Escape') return;
      const m: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (m[e.key]) { e.preventDefault(); document.body.classList.add('keys'); moveFocus(...m[e.key]); } else if (e.key === 'q' || e.key === 'Q') tab(-1);
      else if (e.key === 'e' || e.key === 'E') tab(1);
      else if (e.key === 'Escape' && !document.querySelector('dialog[open]')) back();
    };
    window.addEventListener('keydown', key);
    // controle: direcional, A confirma, B volta, L1 e R1 trocam de aba
    let raf = 0, was: boolean[] = [], rep = 0;
    const poll = () => {
      raf = requestAnimationFrame(poll);
      const g = navigator.getGamepads?.().find((x) => x);
      if (!g) return;
      if (nav.locked()) { was = g.buttons.map((x) => x.pressed); return; }
      const b = g.buttons.map((x) => x.pressed), hit = (i: number) => b[i] && !was[i];
      const ax = Math.abs(g.axes[0]) > 0.6 ? Math.sign(g.axes[0]) : 0, ay = Math.abs(g.axes[1]) > 0.6 ? Math.sign(g.axes[1]) : 0, now = performance.now();
      if (hit(12)) moveFocus(0, -1); if (hit(13)) moveFocus(0, 1); if (hit(14)) moveFocus(-1, 0); if (hit(15)) moveFocus(1, 0);
      if ((ax || ay) && now > rep) { rep = now + 220; moveFocus(ax, ax ? 0 : ay); }
      if (!ax && !ay) rep = 0;
      if (hit(0)) (document.activeElement as HTMLElement)?.click();
      if (hit(1)) { const d = document.querySelector<HTMLElement>('dialog[open] .x'); if (d) d.click(); else back(); }
      if (hit(4)) tab(-1); if (hit(5)) tab(1);
      if (b.some(Boolean)) document.body.classList.add('keys');
      was = b;
    };
    raf = requestAnimationFrame(poll);
    return () => { window.removeEventListener('keydown', key); cancelAnimationFrame(raf); };
  }, [tab, back]);
}
