import * as THREE from 'three';
import type { Club } from '../../data/clubs';
import type { Agent, MatchSim } from '../../engine/match/sim';
import type { Player } from '../../engine/types';
import { HAIR, SKIN } from './looks';

/**
 * Ginásio em 3D. Só desenha: quem manda é o MatchSim. Trabalha com quadros (Frame), então o mesmo código
 * mostra o jogo ao vivo e o replay do gol.
 * Eixos: x da simulação = x; y da simulação = -z; altura = y.
 */
export type CamMode = 'tv' | 'fundo' | 'prancheta';
interface AFrame { id: number; side: 0 | 1; gk: boolean; x: number; y: number; face: number; sp: number; kick: number; dive: number; dir: number; cel: number }
export interface Frame { bx: number; by: number; bz: number; a: AFrame[] }


export const snapshot = (m: MatchSim): Frame => ({
  bx: m.ball.x, by: m.ball.y, bz: m.ball.z,
  a: m.teams.flatMap((t) => t.court.map((p: Agent) => ({ id: p.rp.p.id, side: t.side, gk: p.slot === 0, x: p.x, y: p.y, face: p.face, sp: Math.hypot(p.vx, p.vy), kick: p.kick, dive: p.dive, dir: p.diveDir, cel: p.celebrate }))),
});

const lum = (h: string) => { const c = new THREE.Color(h); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11; };
const near = (a: string, b: string) => { const x = new THREE.Color(a), y = new THREE.Color(b); return Math.hypot(x.r - y.r, x.g - y.g, x.b - y.b) < 0.38; };
/** Uniformes: o visitante usa a segunda cor quando as camisas se confundem. */
export function kits(h: Club, a: Club): { shirt: string; short: string; ink: string }[] {
  const kit = (s: string, o: string) => ({ shirt: s, short: o, ink: lum(s) > 0.35 ? '#10131c' : '#ffffff' });
  const away = near(h.c[0], a.c[0]) ? (near(h.c[0], a.c[1]) ? (lum(h.c[0]) > 0.4 ? '#1a1f33' : '#f4f6fa') : a.c[1]) : a.c[0];
  return [kit(h.c[0], h.c[1]), kit(away, away === a.c[0] ? a.c[1] : a.c[0])];
}

const G = {
  torso: new THREE.CapsuleGeometry(0.2, 0.34, 4, 10), hip: new THREE.CapsuleGeometry(0.17, 0.1, 3, 8), head: new THREE.SphereGeometry(0.135, 14, 12),
  hair: new THREE.SphereGeometry(0.146, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), arm: new THREE.CapsuleGeometry(0.055, 0.22, 3, 6), fore: new THREE.CapsuleGeometry(0.045, 0.22, 3, 6),
  thigh: new THREE.CapsuleGeometry(0.092, 0.24, 3, 8), shin: new THREE.CapsuleGeometry(0.065, 0.28, 3, 8), shoe: new THREE.BoxGeometry(0.26, 0.09, 0.11), blob: new THREE.CircleGeometry(0.42, 18),
};
const mat = (c: string) => new THREE.MeshLambertMaterial({ color: c });

function numberTex(n: number, ink: string) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = ink; g.font = '800 50px "Saira Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 32, 35);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

class Doll {
  root = new THREE.Group(); body = new THREE.Group();
  legs: [THREE.Group, THREE.Group][] = []; arms: [THREE.Group, THREE.Group][] = [];
  ph = Math.random() * 6; used = true;
  ring: THREE.Mesh; disc: THREE.Group;
  constructor(p: Player, kit: { shirt: string; short: string; ink: string }, gk: boolean, shadow: THREE.Material) {
    const skin = mat(SKIN[p.look.skin]), shirt = mat(gk ? (kit.shirt === '#2fbf71' ? '#e8c21a' : '#2fbf71') : kit.shirt), short = mat(gk ? '#14202c' : kit.short), sock = gk ? short : shirt, shoe = mat(['#f5f5f5', '#ffd02e', '#ff5a36', '#20d0c0'][p.id % 4]);
    const k = p.height / 178;
    const add = (o: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const e = new THREE.Mesh(g, m); e.position.set(x, y, z); o.add(e); return e; };
    const joint = (o: THREE.Object3D, x: number, y: number, z: number) => { const e = new THREE.Group(); e.position.set(x, y, z); o.add(e); return e; };
    const b = this.body;
    const torso = add(b, G.torso, shirt, 0, 1.2, 0); torso.scale.set(0.82, 1, 1.12);
    add(b, G.hip, short, 0, 0.92, 0).scale.set(0.95, 1, 1.12);
    add(b, G.head, skin, 0.02, 1.66, 0);
    if (p.look.hair !== 0) { const h = add(b, G.hair, mat(HAIR[p.look.hairColor]), -0.012, 1.675, 0); h.rotation.z = 0.28; if (p.look.hair === 4) h.scale.set(1.12, 1.25, 1.14); }
    if (p.look.beard > 1) { const h = add(b, G.hair, mat(HAIR[p.look.hairColor]), 0.03, 1.635, 0); h.rotation.z = -2.3; h.scale.setScalar(0.94); }
    const num = add(b, new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: numberTex(p.num, gk ? '#10131c' : kit.ink), transparent: true }), -0.178, 1.27, 0); num.rotation.y = -Math.PI / 2;
    for (const z of [-1, 1]) {
      const hip = joint(b, 0, 0.88, z * 0.11); add(hip, G.thigh, short, 0, -0.14, 0).scale.set(1.08, 0.8, 1.08); add(hip, G.thigh, skin, 0, -0.24, 0).scale.set(0.86, 0.9, 0.86);
      const knee = joint(hip, 0, -0.43, 0); add(knee, G.shin, sock, 0, -0.19, 0); add(knee, G.shoe, shoe, 0.06, -0.4, 0);
      this.legs.push([hip, knee]);
      const sh = joint(b, 0, 1.42, z * 0.25); add(sh, G.arm, shirt, 0, -0.1, 0).scale.set(1.25, 0.75, 1.25); add(sh, G.arm, skin, 0, -0.16, 0);
      const el = joint(sh, 0, -0.3, 0); add(el, G.fore, gk ? shirt : skin, 0, -0.13, 0); if (gk) add(el, G.head, mat('#f4f6fa'), 0, -0.3, 0).scale.setScalar(0.55);
      this.arms.push([sh, el]);
    }
    b.scale.setScalar(k);
    this.root.add(b);
    const s = new THREE.Mesh(G.blob, shadow); s.rotation.x = -Math.PI / 2; s.position.y = 0.012; this.root.add(s);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.56, 28), new THREE.MeshBasicMaterial({ color: '#ffd02e', transparent: true, opacity: 0.95 }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.02; this.ring.visible = false; this.root.add(this.ring);
    // ficha com o número, usada na prancheta
    this.disc = new THREE.Group(); this.disc.position.y = 2.1; this.disc.visible = false;
    const flat = (g: THREE.BufferGeometry, m: THREE.Material, y: number) => { const e = new THREE.Mesh(g, m); e.rotation.x = -Math.PI / 2; e.position.y = y; this.disc.add(e); };
    flat(new THREE.CircleGeometry(0.95, 28), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 0); flat(new THREE.CircleGeometry(0.84, 28), new THREE.MeshBasicMaterial({ color: shirt.color }), 0.02);
    flat(new THREE.PlaneGeometry(1.35, 1.35), num.material as THREE.Material, 0.04); this.root.add(this.disc);
  }
  pose(f: AFrame, dt: number) {
    const b = this.body;
    this.root.position.set(f.x, 0, -f.y); b.rotation.set(0, f.face, 0); b.position.set(0, 0, 0);
    this.ph += dt * (3 + f.sp * 2.1);
    const amp = Math.min(1, f.sp / 5), s = Math.sin(this.ph);
    this.legs.forEach(([h, k], i) => { const q = i ? s : -s; h.rotation.z = q * 0.95 * amp + 0.08; k.rotation.z = -(Math.max(0, -Math.cos(this.ph + (i ? 0 : Math.PI))) * 1.35 * amp + 0.12); });
    this.arms.forEach(([h, e], i) => { h.rotation.set((i ? -1 : 1) * 0.16, 0, (i ? -s : s) * 0.85 * amp); e.rotation.z = 0.35 + amp * 0.9; });
    b.rotation.z = -amp * 0.12;
    if (f.kick > 0) { const t = 1 - f.kick / 0.35; this.legs[1][0].rotation.z = t < 0.3 ? -0.9 : 1.35 * (1 - (t - 0.3)); this.legs[1][1].rotation.z = t < 0.3 ? -1.3 : -0.1; this.arms[0][0].rotation.z = 0.9; }
    if (f.gk && f.dive <= 0 && f.sp < 2) { this.arms.forEach(([h, e], i) => { h.rotation.set((i ? -1 : 1) * 0.5, 0, 0.6); e.rotation.z = 0.7; }); this.legs.forEach(([h, k], i) => { h.rotation.set((i ? -1 : 1) * 0.18, 0, 0.45); k.rotation.z = -0.8; }); b.position.y = -0.1; }
    if (f.dive > 0) {
      const t = Math.min(1, (0.7 - f.dive) / 0.25), out = f.x > 0 ? Math.PI : 0, side = f.dir * Math.cos(out) > 0 ? 1 : -1;
      b.rotation.order = 'YXZ'; b.rotation.y = out; b.rotation.x = -side * 1.25 * t; b.position.y = 0.25 * Math.sin(t * Math.PI) - 0.0; b.position.z = -f.dir * 0.7 * t;
      this.arms.forEach(([h, e]) => { h.rotation.z = 2.7 * t; e.rotation.z = 0.1; });
    }
    if (f.cel > 0) { this.arms.forEach(([h, e], i) => { h.rotation.set((i ? -1 : 1) * 0.5, 0, 2.7); e.rotation.z = 0.2; }); b.position.y = Math.abs(Math.sin(this.ph * 0.6)) * 0.28; }
  }
}

function courtTexture(home: Club) {
  const S = 44, W = 46, H = 26, c = document.createElement('canvas');
  c.width = W * S; c.height = H * S;
  const g = c.getContext('2d')!, X = (x: number) => (x + W / 2) * S, Y = (y: number) => (H / 2 - y) * S;
  // área externa pintada na cor do mandante; quadra em taco claro
  g.fillStyle = home.c[0]; g.fillRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(8,14,34,.45)'; g.fillRect(0, 0, c.width, c.height);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < 20 * 5; j++) for (let x = -20 - rnd() * 2; x < 20;) {
    const l = 1.4 + rnd() * 1.6, a = Math.max(-20, x), b = Math.min(20, x + l), t = rnd();
    g.fillStyle = `hsl(${31 + t * 5} ${52 + t * 10}% ${59 + t * 8}%)`; g.fillRect(X(a), Y(10 - j / 5), (b - a) * S - 1, S / 5 - 0.6); x += l;
  }
  // áreas pintadas
  const area = (d: number) => { g.beginPath(); g.moveTo(X(d * 20), Y(7.5)); g.arc(X(d * 20), Y(1.5), 6 * S, -Math.PI / 2, d > 0 ? -Math.PI : 0, d > 0); g.lineTo(X(d * 14), Y(-1.5)); g.arc(X(d * 20), Y(-1.5), 6 * S, d > 0 ? Math.PI : 0, Math.PI / 2, d > 0); g.closePath(); };
  g.globalAlpha = 0.82; g.fillStyle = home.c[0]; for (const d of [-1, 1]) { area(d); g.fill(); }
  g.beginPath(); g.arc(X(0), Y(0), 3 * S, 0, 7); g.fill(); g.globalAlpha = 1;
  // manchas de luz dos refletores
  for (const x of [-14, -5, 5, 14]) for (const y of [-5, 5]) { const r = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), 5 * S); r.addColorStop(0, 'rgba(255,255,255,.2)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(X(x - 5), Y(y + 5), 10 * S, 10 * S); }
  g.strokeStyle = g.fillStyle = '#ffffff'; g.lineWidth = 0.1 * S;
  g.strokeRect(X(-20), Y(10), 40 * S, 20 * S);
  g.beginPath(); g.moveTo(X(0), Y(10)); g.lineTo(X(0), Y(-10)); g.stroke();
  g.beginPath(); g.arc(X(0), Y(0), 3 * S, 0, 7); g.stroke();
  const dot = (x: number, y = 0, r = 0.1) => { g.beginPath(); g.arc(X(x), Y(y), r * S, 0, 7); g.fill(); };
  dot(0);
  for (const d of [-1, 1]) {
    area(d); g.stroke(); dot(d * 14); dot(d * 10); dot(d * 10, 5, 0.07); dot(d * 10, -5, 0.07);
    for (const y of [-10, 10]) { g.beginPath(); g.arc(X(d * 20), Y(y), 0.25 * S, 0, 7); g.stroke(); }
    for (const x of [5, 10]) { g.beginPath(); g.moveTo(X(d * x), Y(-9.6)); g.lineTo(X(d * x), Y(-10.4)); g.stroke(); }
  }
  g.font = `800 ${2.1 * S}px "Saira Condensed", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,.92)';
  g.fillText(home.short, X(0), Y(0) + 0.1 * S);
  g.font = `700 ${1 * S}px "Saira Condensed", sans-serif`; g.fillText(home.city.toUpperCase(), X(0), Y(-11.6)); 
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function boardTexture(home: Club, away: Club) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 64;
  const g = c.getContext('2d')!;
  const xs: [string, string, string][] = [['FUTSAL WORLD', '#0b1c4a', '#ffd02e'], [home.name.toUpperCase(), home.c[0], lum(home.c[0]) > 0.35 ? '#10131c' : '#fff'], ['QUADRA FORTE', '#f4f6fa', '#1447d4'], ['CAFÉ SERRANO', '#5a2d16', '#ffe9c4'], [away.name.toUpperCase(), away.c[0], lum(away.c[0]) > 0.35 ? '#10131c' : '#fff'], ['BANCO PRUMO', '#0c8f7a', '#fff']];
  const w = 2048 / xs.length;
  xs.forEach(([t, b, f], i) => { g.fillStyle = b; g.fillRect(i * w, 0, w, 64); g.fillStyle = f; g.font = '800 44px "Saira Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, i * w + w / 2, 35, w - 24); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}

export class Arena {
  private r: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(38, 1, 0.5, 160);
  private dolls = new Map<string, Doll>(); private ball: THREE.Mesh; private ballShadow: THREE.Mesh; private boards: THREE.Texture;
  private uni = { t: { value: 0 }, heat: { value: 0.2 } };
  private shadow: THREE.MeshBasicMaterial; private kit: ReturnType<typeof kits>;
  private look = new THREE.Vector3(); private pos = new THREE.Vector3(0, 14, 26); private shake = 0; private first = true;
  private players = new Map<number, Player>();
  mode: CamMode = 'tv'; portrait = false; orbit = false;
  /** Lado atacado pela pessoa, para a câmera de fundo. */
  back: 1 | -1 = 1;
  marked = new Set<number>();

  constructor(private canvas: HTMLCanvasElement, home: Club, away: Club, players: Player[], low = false) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2));
    this.kit = kits(home, away);
    this.addPlayers(players);
    const s = this.scene;
    s.background = new THREE.Color('#050a1c'); s.fog = new THREE.Fog('#050a1c', 45, 95);
    s.add(new THREE.HemisphereLight('#eaf0ff', '#b08a5c', 1.9));
    const sun = new THREE.DirectionalLight('#ffffff', 1.7); sun.position.set(-8, 24, 14); s.add(sun);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 26), new THREE.MeshLambertMaterial({ map: courtTexture(home) })); floor.rotation.x = -Math.PI / 2; s.add(floor);
    const under = new THREE.Mesh(new THREE.PlaneGeometry(140, 110), mat('#0b142e')); under.rotation.x = -Math.PI / 2; under.position.y = -0.03; s.add(under);
    this.shadow = new THREE.MeshBasicMaterial({ color: '#1a0f05', transparent: true, opacity: 0.32, depthWrite: false });
    this.goals(); this.stands(home, away, low);
    this.boards = boardTexture(home, away);
    const bm = new THREE.MeshBasicMaterial({ map: this.boards });
    const board = (w: number, x: number, z: number, ry: number) => { const g = new THREE.BoxGeometry(w, 0.8, 0.12), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * w) / 34); const m = new THREE.Mesh(g, bm); m.position.set(x, 0.42, z); m.rotation.y = ry; s.add(m); };
    board(42, 0, -12.6, 0); board(22, -22.7, 0, Math.PI / 2); board(22, 22.7, 0, -Math.PI / 2);
    const bt = document.createElement('canvas'); bt.width = 128; bt.height = 64; const bg = bt.getContext('2d')!; bg.fillStyle = '#fff3b0'; bg.fillRect(0, 0, 128, 64); bg.fillStyle = '#e4481c'; for (let i = 0; i < 8; i++) { bg.beginPath(); bg.arc(i * 18 + 8, i % 2 ? 18 : 46, 8, 0, 7); bg.fill(); }
    const btx = new THREE.CanvasTexture(bt); btx.colorSpace = THREE.SRGBColorSpace;
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), new THREE.MeshLambertMaterial({ map: btx, emissive: '#554400' })); s.add(this.ball);
    this.ballShadow = new THREE.Mesh(new THREE.CircleGeometry(0.2, 14), this.shadow); this.ballShadow.rotation.x = -Math.PI / 2; this.ballShadow.position.y = 0.015; s.add(this.ballShadow);
    this.officials(); this.resize();
  }
  addPlayers(ps: Player[]) { for (const p of ps) this.players.set(p.id, p); }

  private goals() {
    const red = mat('#e02b2b'), white = mat('#ffffff'), line = new THREE.LineBasicMaterial({ color: '#dfe7ff', transparent: true, opacity: 0.38 });
    for (const d of [-1, 1]) {
      const g = new THREE.Group(); g.position.x = d * 20; this.scene.add(g);
      const bar = (vertical: boolean, len: number, x: number, y: number, z: number) => { const n = Math.round(len / 0.2); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, vertical ? 0.2 : 0.08, vertical ? 0.08 : len / n), i % 2 ? white : red); m.position.set(x, vertical ? y + 0.1 + i * 0.2 : y, vertical ? z : z - len / 2 + (i + 0.5) * (len / n)); g.add(m); } };
      bar(true, 2, 0, 0, -1.54); bar(true, 2, 0, 0, 1.54); bar(false, 3.16, 0, 2.04, 0);
      const p: number[] = [], D = d * 1.0, T = d * 0.45;
      const q = (a: number[], b: number[]) => p.push(...a, ...b);
      for (let i = 0; i <= 15; i++) { const z = -1.5 + i * 0.2; q([T, 2, z], [D, 0, z]); q([0, 2, z], [T, 2, z]); }
      for (let i = 0; i <= 10; i++) { const k = i / 10, x = T + (D - T) * k, y = 2 * (1 - k); q([x, y, -1.5], [x, y, 1.5]); for (const z of [-1.5, 1.5]) q([0, y, z], [x, y, z]); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.add(new THREE.LineSegments(geo, line));
    }
  }

  private stands(home: Club, away: Club, low: boolean) {
    const rows = 11, step = mat('#13224c'), spots: [number, number, number, boolean][] = [];
    const block = (w: number, cx: number, cz: number, ry: number) => {
      const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry; this.scene.add(g); g.updateMatrixWorld();
      for (let i = 0; i < rows; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, 0.95), step); m.position.set(0, 1 + i * 0.55, -i * 0.95); g.add(m);
        for (let x = -w / 2 + 0.4; x < w / 2 - 0.3; x += low ? 0.95 : 0.62) if (Math.random() < 0.86) { const v = new THREE.Vector3(x + (Math.random() - 0.5) * 0.15, 1.28 + i * 0.55, -i * 0.95).applyMatrix4(g.matrixWorld); spots.push([v.x, v.y, v.z, ry === 0 ? v.x > 15 : false]); }
      }
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, 0.1), mat(home.c[0])); wall.position.set(0, 0.7, 0.55); g.add(wall);
    };
    block(50, 0, -15.2, 0); block(27, -25.4, 0, Math.PI / 2); block(27, 25.4, 0, -Math.PI / 2);
    const geo = new THREE.CapsuleGeometry(0.2, 0.42, 2, 5);
    geo.translate(0, 0.3, 0);
    const m = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    // a torcida pula na placa de vídeo: custa quase nada mesmo no celular
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.uni.t; sh.uniforms.uH = this.uni.heat;
      sh.vertexShader = 'uniform float uT;uniform float uH;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*43758.5);\ntransformed.y+=abs(sin(uT*(6.0+ph*2.0)+ph*6.3))*uH*uH*0.62;\n#endif');
    };
    const crowd = new THREE.InstancedMesh(geo, m, spots.length), heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 6, 5).translate(0, 0.82, 0), m, spots.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    spots.forEach(([x, y, z, visitor], i) => {
      o.position.set(x, y, z); o.updateMatrix(); crowd.setMatrixAt(i, o.matrix); heads.setMatrixAt(i, o.matrix);
      const club = visitor ? away : home, k = Math.random();
      crowd.setColorAt(i, c.set(k < 0.52 ? club.c[0] : k < 0.78 ? club.c[1] : ['#5b6684', '#a9b2c8', '#7c4a3a', '#31406b'][i % 4]).multiplyScalar(0.62 + Math.random() * 0.3));
      heads.setColorAt(i, c.set(SKIN[Math.floor(Math.random() * 6)]).multiplyScalar(0.75));
    });
    crowd.frustumCulled = heads.frustumCulled = false; this.scene.add(crowd, heads);
    // vigas e refletores
    for (const x of [-18, -6, 6, 18]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 44), mat('#101c40')); beam.position.set(x, 13.5, -4); this.rig.add(beam);
      for (const z of [-10, -3, 4]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.7), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })); l.position.set(x, 13.1, z); this.rig.add(l); }
    }
    this.scene.add(this.rig);
  }
  private officials() {
    // dois árbitros de preto nas laterais
    for (const [id, x, z] of [[-1, -4, -10.7], [-2, 5, 10.8]] as const) {
      const p = { id: 0, height: 178, num: 0, look: { skin: 2, hair: 1, hairColor: 0, beard: 0, brow: 0, jaw: 0 } } as Player;
      const d = new Doll(p, { shirt: '#16181f', short: '#16181f', ink: '#16181f' }, false, this.shadow); d.root.position.set(x, 0, z); d.body.rotation.y = z > 0 ? Math.PI / 2 : -Math.PI / 2; this.scene.add(d.root); this.refs.push(d); void id;
    }
  }
  private refs: Doll[] = []; private rig = new THREE.Group();

  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.portrait = h > w * 1.05; this.cam.updateProjectionMatrix();
  }
  bump() { this.shake = 0.5; }
  cut() { this.first = true; }

  draw(f: Frame, dt: number, heat: number, replay = false) {
    this.uni.t.value += dt; this.uni.heat.value += (heat - this.uni.heat.value) * Math.min(1, dt * 3);
    this.boards.offset.x += dt * 0.012; this.rig.visible = this.mode !== 'prancheta' || replay || this.orbit;
    this.ball.scale.setScalar(this.rig.visible ? 1 : 2.2);
    if (this.refs[1]) this.refs[1].root.visible = this.mode === 'fundo';
    for (const d of this.dolls.values()) d.used = false;
    for (const a of f.a) {
      const key = `${a.id}${a.gk ? 'g' : ''}`; let d = this.dolls.get(key);
      if (!d) { const p = this.players.get(a.id); if (!p) continue; d = new Doll(p, this.kit[a.side], a.gk, this.shadow); this.dolls.set(key, d); this.scene.add(d.root); }
      d.used = true; d.pose(a, dt); const top = this.mode === 'prancheta' && !replay; d.ring.visible = this.marked.has(a.id) && !replay && !top; d.disc.visible = top; d.body.visible = !top; d.disc.rotation.y = this.portrait ? -this.back * Math.PI / 2 : 0;
    }
    for (const d of this.dolls.values()) d.root.visible = d.used;
    const px = this.ball.position.x, pz = this.ball.position.z;
    this.ball.position.set(f.bx, 0.19 + f.bz, -f.by); this.ball.rotation.z -= (f.bx - px) / 0.19; this.ball.rotation.x += (-f.by - pz) / 0.19;
    this.ballShadow.position.set(f.bx, 0.015, -f.by); this.ballShadow.scale.setScalar(1 + f.bz * 0.4);
    this.refs.forEach((r, i) => { r.root.position.x += (Math.max(-15, Math.min(15, f.bx * 0.8 + (i ? 3 : -3))) - r.root.position.x) * Math.min(1, dt * 1.4); });
    this.camera(f, dt, replay);
    this.r.render(this.scene, this.cam);
  }

  private camera(f: Frame, dt: number, replay: boolean) {
    const p = new THREE.Vector3(), l = new THREE.Vector3(), c = this.cam;
    const bx = Math.max(-16, Math.min(16, f.bx)), bz = -f.by;
    let fov = 38;
    if (this.orbit) { const t = this.uni.t.value * 0.05; p.set(Math.sin(t) * 17, 7.5, 13 + Math.cos(t) * 5); l.set(bx * 0.4, 0.8, -1); fov = 44; } else if (replay) { const e = Math.sign(f.bx || 1); p.set(e * 11.5, 2.4, 9); l.set(e * 18, 0.9, bz * 0.7); fov = 42; } else if (this.mode === 'prancheta') {
      if (this.portrait) { p.set(0.01, 46 / Math.min(1, c.aspect * 1.75), 0); c.up.set(this.back, 0, 0); } else { p.set(0, Math.max(33, 62 / c.aspect), 0.01); c.up.set(0, 1, 0); }
      l.set(0, 0, 0);
    } else if (this.mode === 'fundo' || (this.portrait && this.mode === 'tv')) { const b = this.back; p.set(bx * 0.75 - b * (this.portrait ? 17 : 15), this.portrait ? 12.5 : 8.5, bz * 0.45); l.set(bx * 0.85 + b * 4, 0, bz * 0.62); fov = this.portrait ? 50 : 44; } else { p.set(bx * 0.62, 10.8, 21.5 + bz * 0.12); l.set(bx * 0.8, 0.2, -0.6 + bz * 0.3); fov = c.aspect > 1.9 ? 32 : 36; }
    if (this.mode !== 'prancheta' || replay || this.orbit) c.up.set(0, 1, 0);
    const k = this.first || this.mode === 'prancheta' ? 1 : Math.min(1, dt * (replay ? 4 : 2.4));
    this.pos.lerp(p, k); this.look.lerp(l, k); this.first = false;
    this.shake = Math.max(0, this.shake - dt);
    c.position.copy(this.pos); if (this.shake > 0 && this.mode !== 'prancheta') { c.position.x += Math.sin(this.shake * 70) * this.shake * 0.12; c.position.y += Math.cos(this.shake * 60) * this.shake * 0.12; }
    c.lookAt(this.look); if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
  }
  dispose() {
    this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh || (o as THREE.LineSegments).isLineSegments) { if (!Object.values(G).includes(m.geometry as never)) m.geometry.dispose(); for (const x of Array.isArray(m.material) ? m.material : [m.material]) { (x as THREE.MeshLambertMaterial).map?.dispose(); x.dispose(); } } });
    this.r.dispose(); this.r.forceContextLoss();
  }
}
