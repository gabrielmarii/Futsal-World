/** Entrada do modo jogador: junta toque, teclado e controle em um direcional e três botões. */
export type Btn = 'a' | 'b' | 'c';
const STICK: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, 1], KeyS: [0, -1] };
const KEYS: Record<string, Btn> = { KeyJ: 'a', KeyK: 'b', KeyL: 'c', KeyZ: 'a', KeyX: 'b', KeyC: 'c' };
/** Botões do controle padrão: A, X e B, Y. */
const PAD: [number, Btn][] = [[0, 'a'], [2, 'b'], [1, 'b'], [3, 'c']];

export class Controls {
  /** Direcional do toque, em eixos da tela: x para a direita, y para cima. */
  touch = { x: 0, y: 0, sprint: false };
  private held = new Set<string>();
  private pad = { x: 0, y: 0, sprint: false };
  private was: boolean[] = [];
  constructor(private press: (b: Btn, down: boolean) => void, private pause: () => void) {}

  /** Devolve se a tecla é do jogo. */
  key(e: KeyboardEvent, down: boolean): boolean {
    const b = KEYS[e.code], move = e.code in STICK || e.code.startsWith('Shift');
    if (e.ctrlKey || e.metaKey || e.altKey || (!b && !move)) return false;
    if (move) { if (down) this.held.add(e.code); else this.held.delete(e.code); } else if (!e.repeat) this.press(b, down);
    return true;
  }
  clear() { this.held.clear(); this.touch = { x: 0, y: 0, sprint: false }; this.pad = { x: 0, y: 0, sprint: false }; }
  /** Lê o controle uma vez por quadro. `playing` falso só acompanha os botões, para nada disparar na volta. */
  poll(playing: boolean): boolean {
    const g = navigator.getGamepads?.().find((x) => x);
    if (!g) { this.was = []; this.pad = { x: 0, y: 0, sprint: false }; return false; }
    const b = g.buttons.map((x) => x.pressed), was = this.was; this.was = b;
    if (b[9] && !was[9]) this.pause();
    if (!playing) { this.pad = { x: 0, y: 0, sprint: false }; return false; }
    const dead = Math.hypot(g.axes[0], g.axes[1]) > 0.18;
    this.pad = { x: b[15] ? 1 : b[14] ? -1 : dead ? g.axes[0] : 0, y: b[12] ? 1 : b[13] ? -1 : dead ? -g.axes[1] : 0, sprint: !!(b[7] || b[5]) };
    let used = dead;
    for (const [i, k] of PAD) if (!!b[i] !== !!was[i]) { this.press(k, !!b[i]); used = true; }
    return used;
  }
  /** Direção final, com tamanho de no máximo 1. */
  read() {
    let x = 0, y = 0, sprint = false;
    for (const k of this.held) if (k in STICK) { x += STICK[k][0]; y += STICK[k][1]; } else sprint = true;
    if (!x && !y) { const s = this.pad.x || this.pad.y ? this.pad : this.touch; x = s.x; y = s.y; sprint ||= s.sprint; }
    const l = Math.max(1, Math.hypot(x, y));
    return { x: x / l, y: y / l, sprint };
  }
}
