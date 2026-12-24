/** Gerador determinístico (mulberry32): a mesma semente repete o mesmo jogo, o que deixa os testes confiáveis. */
export class Rng {
  constructor(public seed: number) {}
  next(): number {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = this.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  chance(p: number) { return this.next() < p; }
  pick<T>(xs: readonly T[]): T { return xs[Math.floor(this.next() * xs.length)]; }
  /** Normal padrão (Box-Muller). */
  gauss() { return Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(2 * Math.PI * this.next()); }
  weighted<T>(xs: readonly T[], w: (x: T) => number): T {
    const ws = xs.map((x) => Math.max(0, w(x)));
    let r = this.next() * ws.reduce((a, b) => a + b, 0);
    for (let i = 0; i < xs.length; i++) { r -= ws[i]; if (r < 0) return xs[i]; }
    return xs[xs.length - 1];
  }
  shuffle<T>(xs: readonly T[]): T[] {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  poisson(l: number) { const e = Math.exp(-l); let k = 0, p = 1; do { k++; p *= this.next(); } while (p > e); return k - 1; }
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
