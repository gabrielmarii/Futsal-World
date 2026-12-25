import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Club } from '../../data/clubs';
import { crestFor3D } from '../../store/crests';
import type { Agent, MatchSim } from '../../engine/match/sim';
import type { Player } from '../../engine/types';
import { HAIR, SKIN } from './looks';
import { ROW, SIDES, awayBanner, awayFence, awaySector, STEP, Paint, chainLink, cornerFront, lampPoints, placeSigns, roof, tierBody, wallScreen, walls, width } from './gym';
import { SEAT, VENUES, type Side3, type Side4, type Tier } from './venues';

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
    const add = (o: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const e = new THREE.Mesh(g, m); e.position.set(x, y, z); e.castShadow = true; o.add(e); return e; };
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
  // piso de taco ou de placas coloridas, com a área externa e as pinturas de cada ginásio
  const v = VENUES[home.id], tile = typeof v.court === 'string';
  g.fillStyle = v.apron === 'taco' ? '#000' : v.apron; g.fillRect(0, 0, c.width, c.height);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, plates = (x0: number, y0: number, w: number, h: number) => { for (let x = 0; x < w; x += 0.5) for (let y = 0; y < h; y += 0.5) { g.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${rnd() * 0.05})` : `rgba(0,0,0,${rnd() * 0.05})`; g.fillRect(X(x0 + x), Y(y0 - y), S / 2 - 1, S / 2 - 1); } };
  if (tile) { g.fillStyle = v.court as string; g.fillRect(X(-20), Y(10), 40 * S, 20 * S); plates(-23, 13, 46, 26); }
  else {
    const [hu, sa, li] = v.court as [number, number, number], ex = v.apron === 'taco' ? 23 : 20, ey = v.apron === 'taco' ? 13 : 10;
    for (let j = 0; j < ey * 10; j++) for (let x = -ex - rnd() * 2; x < ex;) {
      const l = 1.4 + rnd() * 1.6, a = Math.max(-ex, x), b = Math.min(ex, x + l), t = rnd();
      g.fillStyle = `hsl(${hu + t * 5} ${sa + t * 10}% ${li + t * 8}%)`; g.fillRect(X(a), Y(ey - j / 5), (b - a) * S - 1, S / 5 - 0.6); x += l;
    }
  }
  const area = (d: number) => { g.beginPath(); g.moveTo(X(d * 20), Y(7.5)); g.arc(X(d * 20), Y(1.5), 6 * S, -Math.PI / 2, d > 0 ? -Math.PI : 0, d > 0); g.lineTo(X(d * 14), Y(-1.5)); g.arc(X(d * 20), Y(-1.5), 6 * S, d > 0 ? Math.PI : 0, Math.PI / 2, d > 0); g.closePath(); };
  if (v.mid) { g.globalAlpha = 0.94; g.fillStyle = v.mid; g.fillRect(X(-10), Y(6), 20 * S, 12 * S); }
  if (v.areas) { g.globalAlpha = 0.92; g.fillStyle = v.areas; for (const d of [-1, 1]) { area(d); g.fill(); } }
  g.globalAlpha = 1;
  // a luz do ginásio clareia o piso colorido: escurece um pouco para chegar ao tom das fotos
  if (tile) { g.fillStyle = 'rgba(0,8,20,.2)'; g.fillRect(0, 0, c.width, c.height); }
  if (v.centre) { g.fillStyle = v.centre[1]; g.beginPath(); g.arc(X(0), Y(0), 2.95 * S, 0, 7); g.fill(); g.fillStyle = v.centre[0]; g.beginPath(); g.arc(X(0), Y(0), 2.6 * S, 0, 7); g.fill(); }
  g.globalAlpha = 1;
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
  const own = crestFor3D(home.id);
  if (own) g.drawImage(own, X(-2.45), Y(2.45), 4.9 * S, 4.9 * S); else { if (v.ink) g.fillStyle = v.ink; g.fillText(home.short, X(0), Y(0) + 0.1 * S); g.fillStyle = 'rgba(255,255,255,.92)'; }
  g.font = `700 ${1 * S}px "Saira Condensed", sans-serif`; g.fillText(v.apronText ?? home.city.toUpperCase(), X(0), Y(-11.6)); 
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function boardTexture(home: Club, away: Club) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 64;
  const g = c.getContext('2d')!;
  const own = [, crestFor3D(home.id), crestFor3D('lnf'), , crestFor3D(away.id)];
  const xs: [string, string, string][] = [['FUTSAL WORLD', '#0b1c4a', '#ffd02e'], [home.name.toUpperCase(), home.c[0], lum(home.c[0]) > 0.35 ? '#10131c' : '#fff'], ['LIGA NACIONAL', '#0353f5', '#ffffff'], ['CAFÉ SERRANO', '#5a2d16', '#ffe9c4'], [away.name.toUpperCase(), away.c[0], lum(away.c[0]) > 0.35 ? '#10131c' : '#fff'], ['BANCO PRUMO', '#0c8f7a', '#fff']];
  const w = 2048 / xs.length;
  xs.forEach(([t, b, f], i) => { g.fillStyle = b; g.fillRect(i * w, 0, w, 64); g.fillStyle = f; g.font = '800 44px "Saira Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const e = own[i], room = w - (e ? 88 : 24), tw = Math.min(room, g.measureText(t).width); g.fillText(t, i * w + w / 2 + (e ? 32 : 0), 35, room); if (e) g.drawImage(e, i * w + w / 2 - tw / 2 - 32, 4, 56, 56); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}

/** Brilho do taco encerado: soma o reflexo da cena, mais forte quando a câmera olha rasante. */
const GLOSS = {
  name: 'PisoEncerado',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: 'uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vW;void main(){vUv=textureMatrix*vec4(position,1.0);vW=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: `uniform sampler2D tDiffuse;varying vec4 vUv;varying vec3 vW;
void main(){vec2 u=vUv.xy/vUv.w;vec3 c=vec3(0.0);
for(int i=-3;i<=3;i++){float k=float(i);c+=texture2D(tDiffuse,u+vec2(k*0.0007*(mod(k,2.0)*2.0-1.0),k*0.0034)).rgb*(0.25-0.035*abs(k));}
float f=pow(1.0-abs(normalize(cameraPosition-vW).y),2.5);
gl_FragColor=vec4(c*(0.05+0.27*f),1.0);
#include <colorspace_fragment>
}`,
};
/** 2 = reflexo e sombras; 1 = só sombras; 0 = leve. Fica valendo para as próximas partidas. */
let quality = 2;
const INTRO = 4.5, CONFETTI = 150, TRAIL = 14;

export class Arena {
  private r: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(38, 1, 0.5, 160);
  private dolls = new Map<string, Doll>(); private ball: THREE.Mesh; private ballShadow: THREE.Mesh; private boards: THREE.Texture;
  private uni = { t: { value: 0 }, heat: { value: 0.2 } };
  private shadow: THREE.MeshBasicMaterial; private kit: ReturnType<typeof kits>;
  private look = new THREE.Vector3(); private pos = new THREE.Vector3(0, 14, 26); private shake = 0; private first = true;
  private players = new Map<number, Player>();
  private sun: THREE.DirectionalLight; private gloss?: Reflector; private slow = 0; private frames = 0; private lastT = 0;
  private nets: { d: number; geo: THREE.BufferGeometry; rest: Float32Array; hit: number; z: number }[] = [];
  private paper: THREE.InstancedMesh; private bits: { p: THREE.Vector3; v: THREE.Vector3; s: number }[] = []; private paperT = 9;
  private trail: THREE.Mesh; private path: THREE.Vector3[] = [];
  /** Baixa a qualidade sozinha quando o aparelho não acompanha. */
  auto = true;
  mode: CamMode = 'tv'; portrait = false; orbit = false;
  /** Lado atacado pela pessoa, para a câmera de fundo. */
  back: 1 | -1 = 1;
  marked = new Set<number>();
  /** Modo jogador: câmera mais perto da bola, e o anel branco em quem recebe o passe. */
  play = false; aim = 0;
  /** A câmera olha a quadra de lado ou por trás do gol? Define para onde o direcional leva. */
  get fromEnd() { return this.portrait || this.mode === 'fundo'; }
  /** Segundos que faltam do passeio de câmera pela abertura. */
  intro = 0;

  constructor(private canvas: HTMLCanvasElement, home: Club, away: Club, players: Player[], low = false) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2));
    this.r.shadowMap.enabled = !low; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.kit = kits(home, away);
    this.addPlayers(players);
    const s = this.scene;
    const night = VENUES[home.id].night; s.background = new THREE.Color(night); s.fog = new THREE.Fog(night, 45, 95);
    s.add(new THREE.HemisphereLight('#dfe8ff', '#a87d50', 1.55));
    const sun = this.sun = new THREE.DirectionalLight('#fff6e6', 2.1); sun.position.set(-8, 24, 12); s.add(sun);
    const rim = new THREE.DirectionalLight('#8fb4ff', 0.9); rim.position.set(10, 9, -18); s.add(rim);
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 16, bottom: -16, near: 5, far: 50 }); sun.shadow.mapSize.set(2048, 1400); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; sun.shadow.intensity = 0.62; sun.shadow.radius = 2.5;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 26), new THREE.MeshLambertMaterial({ map: courtTexture(home) })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
    if (!low) {
      const g = this.gloss = new Reflector(new THREE.PlaneGeometry(46, 26), { shader: GLOSS, textureWidth: 768, textureHeight: 432, multisample: 0 });
      const gm = g.material as THREE.ShaderMaterial; gm.transparent = true; gm.blending = THREE.AdditiveBlending; gm.depthWrite = false;
      g.rotation.x = -Math.PI / 2; g.position.y = 0.006; s.add(g);
    }
    const under = new THREE.Mesh(new THREE.PlaneGeometry(140, 110), mat(VENUES[home.id].under)); under.rotation.x = -Math.PI / 2; under.position.y = -0.03; s.add(under);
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
    this.ball.castShadow = true;
    // rastro da bola em chute forte: uma fita que acompanha as últimas posições
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    const tc = new Float32Array(TRAIL * 6), ti: number[] = [];
    for (let i = 0; i < TRAIL; i++) { const k = (1 - i / (TRAIL - 1)) ** 2 * 0.55; tc.fill(k, i * 6, i * 6 + 6); if (i) ti.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); }
    tg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); tg.setIndex(ti);
    this.trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, color: '#fff0a8', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.trail.frustumCulled = false; this.trail.visible = false; s.add(this.trail);
    this.paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONFETTI); this.paper.frustumCulled = false; this.paper.visible = false; s.add(this.paper);
    this.officials(); this.applyQuality(); this.resize();
  }
  private applyQuality() { this.sun.castShadow = quality > 0 && this.r.shadowMap.enabled; this.shadow.opacity = this.sun.castShadow ? 0.16 : 0.32; if (quality < 1) this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25)); }
  /** Média acima de 27 ms por quadro durante uns 2 segundos: desliga o efeito mais caro. */
  private pace() {
    const t = performance.now(), d = t - this.lastT; this.lastT = t;
    if (!this.auto || !quality || !this.gloss || d > 400) return;
    this.slow += d; if (++this.frames < 80) return;
    if (this.slow / this.frames > 27) { quality--; this.applyQuality(); this.resize(); }
    this.slow = this.frames = 0;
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
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const net = new THREE.LineSegments(geo, line); net.frustumCulled = false; g.add(net);
      this.nets.push({ d, geo, rest: new Float32Array(p), hit: 9, z: 0 });
      g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    }
  }

  private stands(home: Club, away: Club, low: boolean) {
    const v = VENUES[home.id], gap = low ? 0.95 : SEAT;
    /** Quem ocupa o lugar: casa, visitante ou segurança de colete. */
    type Fan = 'casa' | 'visitante' | 'seguranca';
    type Spot = [number, number, number, Fan];
    let spots: Spot[] = [], chairs: { m: THREE.Matrix4; c: string }[] = [];
    const o = new THREE.Object3D(), c = new THREE.Color(), groups = {} as Record<Side4, THREE.Group>;
    this.scene.add(this.far, this.near);
    for (const s of Object.keys(SIDES) as Side4[]) { const g = groups[s] = new THREE.Group(), p = SIDES[s]; g.position.set(p.x, 0, p.z); g.rotation.y = p.ry; g.updateMatrixWorld(); (s === 'frente' ? this.near : this.far).add(g); }
    const zone = awaySector(v);
    const sit = (g: THREE.Object3D, t: Tier, side: Side3, x: number, y: number, z: number, row: number, turn = 0) => {
      const w = new THREE.Vector3(x, y, z).applyMatrix4(g.matrixWorld), col = t.seat?.(x, row, side);
      if (col) { o.position.copy(w); o.rotation.set(0, g.rotation.y + turn, 0); o.updateMatrix(); chairs.push({ m: o.matrix.clone(), c: col }); }
      if (side === 'fundo' && t === zone.tier && x > zone.from - 0.9) {
        // cordão vazio junto da divisória, com um segurança a cada três degraus
        const guard = x < zone.from + 0.9; if (guard ? x < zone.from || x > zone.from + SEAT + 0.05 || row % 3 : Math.random() > 0.93) return;
        spots.push([w.x, w.y, w.z, guard ? 'seguranca' : 'visitante']); return;
      }
      if (Math.random() > (v.mosaic?.(side, x) ? 0.04 : t.crowd ?? v.crowd ?? (col ? 0.55 : 0.8))) return;
      spots.push([w.x + (Math.random() - 0.5) * 0.12, w.y, w.z, 'casa']);
    };
    const block = (side: Side4) => {
      const g = groups[side], w = width(v, side), p = new Paint();
      v.sides[side]?.forEach((t, level) => {
        const y = t.y ?? 1, z = -(t.z ?? 0), n = Math.floor((w / 2 - 0.35) / gap); tierBody(p, t, w, !level);
        for (let i = 0; i < t.rows; i++) for (let k = -n; k <= n; k++) { const x = k * gap; if (!t.aisles?.some((a) => Math.abs(a - x) < 0.75) && !(t.cut && i >= t.cut[2] && x > t.cut[0] && x < t.cut[1])) sit(g, t, side, x, y + 0.28 + i * STEP, z - i * ROW, i); }
        if (t.fence && !low) g.add(chainLink(w, y + 0.15, 4.2));
      });
      g.add(p.mesh());
    };
    /** Canto arredondado que emenda duas arquibancadas. `a0` é o ângulo inicial do quarto de volta. */
    const corner = (cx: number, cz: number, a0: number, into: THREE.Group) => {
      if (!v.corners) return;
      const g = new THREE.Group(), p = new Paint(); g.position.set(cx, 0, cz); into.add(g); g.updateMatrixWorld();
      for (const t of v.sides.fundo!) {
        const steps = Array.isArray(t.step) ? t.step : [t.step], z = t.z ?? 0;
        for (let i = 0; i < t.rows; i++) {
          const r0 = 0.05 + z + i * ROW, y = (t.y ?? 1) + 0.275 + i * STEP, col = steps[i % steps.length];
          p.add(new THREE.RingGeometry(r0, r0 + 0.98, 14, 1, a0, Math.PI / 2).rotateX(-Math.PI / 2).translate(0, y, 0), col);
          p.add(new THREE.CylinderGeometry(r0, r0, 0.56, 14, 1, true, a0 + Math.PI / 2, Math.PI / 2).translate(0, y - 0.28, 0), col);
          const n = Math.floor((r0 + 0.5) * (Math.PI / 2) / gap); for (let k = 0; k < n; k++) { const a = a0 + ((k + 0.5) / n) * Math.PI / 2; sit(g, t, 'canto', Math.cos(a) * (r0 + 0.5), y, -Math.sin(a) * (r0 + 0.5), i, a - Math.PI / 2); }
        }
        cornerFront(p, t, a0);
      }
      g.add(p.mesh(THREE.DoubleSide));
    };
    block('fundo'); block('esquerda'); block('direita'); corner(25, -14, 0, this.far); corner(-25, -14, Math.PI / 2, this.far);
    placeSigns(v, (s) => groups[s]);
    const p = new Paint(), flagY = (zone.tier.y ?? 1) + 1.9; awayFence(p, v); groups.fundo.add(p.mesh(), awayBanner(v, away.name.toUpperCase(), away.c[0], lum(away.c[0]) > 0.35 ? '#10131c' : '#ffffff', crestFor3D(away.id)));
    // bandeiras da torcida visitante
    for (let i = 0; i < 3; i++) {
      const row = Math.min(zone.tier.rows - 1, 1 + i * (v.sides.fundo!.length > 1 ? 1 : 3)), flag = new THREE.Group(), q = new Paint(); q.box(0.05, 2.4, 0.05, 0, 0.2, 0, '#d8d8d8');
      away.c.forEach((k, j) => q.box(1.5, 0.32, 0.02, 0.78, 1.24 - j * 0.32, 0, k)); flag.add(q.mesh());
      flag.position.set(zone.from + 2 + ((zone.to - zone.from - 4.5) * ((i * 2) % 3)) / 2, flagY + row * STEP, -(zone.tier.z ?? 0) - row * ROW); groups.fundo.add(flag); this.flags.push(flag);
    }
    if (v.screen) this.board(home, away);
    if (v.screen === 'telao') this.hall(low); else { walls(v, (s) => groups[s]); roof(v, this.rig, this.near, low); wallScreen(v, this.panelTex!, (s) => groups[s]); }
    if (v.screen === 'telao' || v.screen === 'cubo') this.cube(home, v.screen === 'cubo');
    const geo = new THREE.CapsuleGeometry(0.2, 0.42, 2, 5);
    geo.translate(0, 0.3, 0);
    const m = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    // a torcida pula na placa de vídeo: custa quase nada mesmo no celular
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.uni.t; sh.uniforms.uH = this.uni.heat;
      sh.vertexShader = 'uniform float uT;uniform float uH;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*43758.5);\ntransformed.y+=abs(sin(uT*(6.0+ph*2.0)+ph*6.3))*uH*uH*0.62;\n#endif');
    };
    const people = (into: THREE.Group) => {
    if (!spots.length) return;
    const crowd = new THREE.InstancedMesh(geo, m, spots.length), heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 6, 5).translate(0, 0.82, 0), m, spots.length);
    o.rotation.set(0, 0, 0);
    spots.forEach(([x, y, z, who], i) => {
      o.position.set(x, y, z); o.updateMatrix(); crowd.setMatrixAt(i, o.matrix); heads.setMatrixAt(i, o.matrix);
      const club = who === 'casa' ? home : away, k = Math.random() * (who === 'casa' ? 1 : 0.84);
      crowd.setColorAt(i, who === 'seguranca' ? c.set('#d9f21c') : c.set(k < 0.52 ? club.c[0] : k < 0.78 ? club.c[1] : ['#5b6684', '#a9b2c8', '#7c4a3a', '#31406b'][i % 4]).multiplyScalar(0.62 + Math.random() * 0.3));
      heads.setColorAt(i, c.set(SKIN[Math.floor(Math.random() * 6)]).multiplyScalar(0.75));
    });
    crowd.frustumCulled = heads.frustumCulled = false; into.add(crowd, heads);
    };
    const back = new THREE.BoxGeometry(0.46, 0.4, 0.06).translate(0, 0.27, -0.2), seat = new THREE.BoxGeometry(0.46, 0.07, 0.4).translate(0, 0.1, 0);
    const chair = mergeGeometries([back, seat])!, cm = new THREE.MeshPhongMaterial({ color: '#ffffff', shininess: 60, specular: '#555555' });
    const seats = (into: THREE.Group) => { if (!chairs.length) return; const q = new THREE.InstancedMesh(chair, cm, chairs.length); chairs.forEach((x, i) => { q.setMatrixAt(i, x.m); q.setColorAt(i, c.set(x.c)); }); q.frustumCulled = false; into.add(q); };
    people(this.far); seats(this.far);
    // o lado das câmeras de TV: some quando a câmera está dentro dele
    const all = spots; spots = []; chairs = [];
    block('frente'); corner(25, 14, -Math.PI / 2, this.near); corner(-25, 14, Math.PI, this.near);
    people(this.near); seats(this.near); spots = all;
    // feixes de luz descendo dos refletores
    const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float h;varying vec3 n;varying vec3 v;void main(){h=uv.y;vec4 m=modelViewMatrix*vec4(position,1.0);n=normalMatrix*normal;v=-m.xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying float h;varying vec3 n;varying vec3 v;void main(){float e=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(vec3(0.72,0.82,1.0)*h*h*e*e*0.085,1.0);}' });
    if (!low) for (const x of [-18, -6, 6, 18]) for (const z of [-10, 4]) { const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 4.2, 12.6, 20, 1, true), beamMat); c2.position.set(x, 6.8, z); this.rig.add(c2); }
    this.scene.add(this.rig);
    // flashes na arquibancada
    const fl = new Float32Array(90 * 3); for (let i = 0; i < 90; i++) { const q = spots[Math.floor(Math.random() * spots.length)]; fl.set([q[0], q[1] + 0.9, q[2]], i * 3); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fl, 3));
    const flash = new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: this.uni.t, uH: this.uni.heat },
      vertexShader: 'uniform float uT;uniform float uH;varying float a;void main(){float r=fract(sin(dot(position.xz,vec2(12.98,78.23)))*43758.5);float k=fract(uT*(0.16+r*0.12)+r*7.0);a=smoothstep(0.035,0.0,k)*uH*uH;vec4 m=modelViewMatrix*vec4(position,1.0);gl_PointSize=a*420.0/-m.z;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-0.5);gl_FragColor=vec4(vec3(0.9,0.95,1.0)*a*pow(max(0.0,1.0-d*2.0),3.0)*1.6,1.0);}' })); flash.frustumCulled = false; this.scene.add(flash);
  }
  /** Wlamir Marques: arco metálico até o chão, vãos envidraçados e panos na grade. */
  private hall(low: boolean) {
    const steel = mat('#26272c'), parts: THREE.BufferGeometry[] = [];
    for (let x = -36; x <= 36; x += 6) parts.push(new THREE.TorusGeometry(31, 0.16, 4, 30, Math.PI).scale(1, 0.56, 1).rotateY(Math.PI / 2).translate(x, 2, 0));
    for (let i = 1; i < 14; i++) { const a = (i / 14) * Math.PI; parts.push(new THREE.BoxGeometry(76, 0.1, 0.1).translate(0, 2 + Math.sin(a) * 31 * 0.56, Math.cos(a) * 31)); }
    this.rig.add(new THREE.Mesh(mergeGeometries(parts)!, steel)); parts.forEach((x) => x.dispose());
    const lamps: number[] = []; for (let x = -27; x <= 27; x += 9) for (const z of [-15, -9, -3, 3, 9]) lamps.push(x + (z % 2) * 1.5, 16.4 - Math.abs(z) * 0.18, z);
    this.rig.add(lampPoints(lamps, '#edf4ff'));
    // vão envidraçado nas duas pontas do arco
    const w = document.createElement('canvas'); w.width = 512; w.height = 256; const wg = w.getContext('2d')!; const sky = wg.createLinearGradient(0, 0, 0, 256); sky.addColorStop(0, '#39424f'); sky.addColorStop(1, '#6d7988'); wg.fillStyle = sky; wg.fillRect(0, 0, 512, 256);
    wg.strokeStyle = '#15171b'; for (let i = 0; i <= 64; i++) { wg.lineWidth = i % 8 ? 1 : 5; wg.beginPath(); wg.moveTo(i * 8, 0); wg.lineTo(i * 8, 256); wg.stroke(); } for (let i = 0; i <= 20; i++) { wg.lineWidth = i % 4 ? 1.5 : 3; wg.beginPath(); wg.moveTo(0, i * 12.8); wg.lineTo(512, i * 12.8); wg.stroke(); }
    const wt = new THREE.CanvasTexture(w); wt.colorSpace = THREE.SRGBColorSpace; const wm = new THREE.MeshBasicMaterial({ map: wt, side: THREE.DoubleSide });
    for (const d of [-1, 1]) { const q = new THREE.CircleGeometry(30.6, 32, 0, Math.PI), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) - 0.5) * 2); const e = new THREE.Mesh(q.scale(1, 0.56, 1), wm); e.position.set(d * 39, 2, 0); e.rotation.y = Math.PI / 2; this.rig.add(e); }
    // panos listrados na grade do fundo
    if (!low) { const st: THREE.BufferGeometry[] = []; for (let i = 0; i < 16; i++) st.push(new THREE.PlaneGeometry(0.4, 1).translate(-21 + i * 0.8, 0.75, -14.57), new THREE.PlaneGeometry(0.4, 1).translate(9 + i * 0.8, 0.75, -14.57)); this.far.add(new THREE.Mesh(mergeGeometries(st)!, mat('#e9e9ea'))); st.forEach((x) => x.dispose()); }
  }
  /** Imagem do placar, usada no telão e nos placares de parede. */
  private board(home: Club, away: Club) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 440; this.panel = c;
    this.panelTex = new THREE.CanvasTexture(c); this.panelTex.colorSpace = THREE.SRGBColorSpace; this.teams = [home, away]; this.setScore(0, 0);
  }
  /** Placar suspenso de quatro faces; o pequeno é o dos ginásios menores. */
  private cube(home: Club, small: boolean) {
    // telão de quatro faces, mais estreito embaixo, preso a uma armação
    const steel = mat('#26272c');
    const scr = new THREE.MeshBasicMaterial({ map: this.panelTex!, fog: false }), dark = mat('#0b0b0d'), under = document.createElement('canvas'); under.width = under.height = 512;
    const ug = under.getContext('2d')!; ug.fillStyle = '#0c0c0e'; ug.fillRect(0, 0, 512, 512); ug.fillStyle = '#c01a24';
    // raios em volta do escudo, como no fundo do telão de verdade
    for (let i = 0; i < 20; i++) { const an = (i / 20) * Math.PI * 2, l = i % 2 ? 196 : 246, h = 0.05; ug.beginPath(); ug.moveTo(256 + Math.cos(an - h) * 150, 256 + Math.sin(an - h) * 150); ug.lineTo(256 + Math.cos(an + 0.1) * l, 256 + Math.sin(an + 0.1) * l); ug.lineTo(256 + Math.cos(an + h) * 150, 256 + Math.sin(an + h) * 150); ug.fill(); }
    const own = crestFor3D(home.id); if (own) ug.drawImage(own, 106, 106, 300, 300); else { ug.fillStyle = '#ffffff'; ug.font = '800 150px "Saira Condensed", sans-serif'; ug.textAlign = 'center'; ug.textBaseline = 'middle'; ug.fillText(home.short, 256, 266); }
    const ut = new THREE.CanvasTexture(under); ut.colorSpace = THREE.SRGBColorSpace;
    const bg = new THREE.BoxGeometry(9.2, 3.9, 9.2), bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) if (bp.getY(i) < 0) { bp.setX(i, bp.getX(i) * 0.93); bp.setZ(i, bp.getZ(i) * 0.93); }
    const cube = new THREE.Mesh(bg, [scr, scr, dark, new THREE.MeshBasicMaterial({ map: ut }), scr, scr]); cube.position.set(0, 11.6, 0); this.tv.add(cube); this.rig.add(this.tv);
    const fr: THREE.BufferGeometry[] = []; for (const y of [14.6, 15.1]) for (const d of [-4.2, 4.2]) fr.push(new THREE.BoxGeometry(8.6, 0.14, 0.14).translate(0, y, d), new THREE.BoxGeometry(0.14, 0.14, 8.6).translate(d, y, 0));
    for (const x of [-4.2, 4.2]) for (const z of [-4.2, 4.2]) fr.push(new THREE.CylinderGeometry(0.04, 0.04, 5).translate(x, 15.8, z));
    this.tv.add(new THREE.Mesh(mergeGeometries(fr.map((x) => x.toNonIndexed()))!, steel)); fr.forEach((x) => x.dispose());
    if (small) { this.tv.scale.setScalar(0.5); this.tv.position.y = 6.6; }
    this.hang = true;
  }
  private panel?: HTMLCanvasElement; private panelTex?: THREE.CanvasTexture; private teams: Club[] = [];
  private score: [number, number] = [0, 0]; private page = 0;
  get hasPanel() { return this.hang; }
  private hang = false; private flags: THREE.Group[] = [];
  /** Atualiza o telão, quando o ginásio tem um. */
  setScore(a: number, b: number) { this.score = [a, b]; this.page = 0; this.pageT = 0; this.paint(); }
  private pageT = 0;
  private get phrases() { const t = this.teams[0]; return VENUES[t.id].phrases ?? [[t.name.toUpperCase(), t.city.toUpperCase()]]; }
  /** Placar por 9 segundos, depois uma frase da casa por 4. */
  private screen(dt: number) {
    if (!this.panel) return;
    this.pageT += dt; const n = this.phrases.length * 2;
    if (this.pageT > (this.page % 2 ? 4 : 9)) { this.pageT = 0; this.page = (this.page + 1) % n; this.paint(); }
  }
  private paint() {
    if (!this.panel) return;
    const g = this.panel.getContext('2d')!, F = '"Saira Condensed", sans-serif'; g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, 1024, 440); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (this.page % 2) {
      const e = crestFor3D(this.teams[0].id), x = e ? 372 : 512; g.fillStyle = '#ffffff'; g.font = `800 176px ${F}`; this.phrases[(this.page - 1) / 2].forEach((t, i) => g.fillText(t, x, 140 + i * 172, e ? 660 : 940)); if (e) g.drawImage(e, 716, 90, 260, 260);
    } else {
      this.teams.forEach((t, i) => { const x = i ? 824 : 200, e = crestFor3D(t.id); if (e) g.drawImage(e, x - 95, 22, 190, 190); else { g.fillStyle = t.c[0]; g.fillRect(x - 130, 48, 260, 136); g.fillStyle = lum(t.c[0]) > 0.35 ? '#10131c' : '#fff'; g.font = `800 112px ${F}`; g.fillText(t.short, x, 122, 240); } g.fillStyle = '#ffffff'; g.font = `800 210px ${F}`; g.fillText(String(this.score[i]), x, 326); });
      g.fillStyle = '#ffd02e'; g.font = `800 110px ${F}`; g.fillText('x', 512, 326); g.font = `800 64px ${F}`; g.fillText('AO VIVO', 512, 122);
    }
    this.panelTex!.needsUpdate = true;
  }
  private officials() {
    // dois árbitros de preto nas laterais
    for (const [id, x, z] of [[-1, -4, -10.7], [-2, 5, 10.8]] as const) {
      const p = { id: 0, height: 178, num: 0, look: { skin: 2, hair: 1, hairColor: 0, beard: 0, brow: 0, jaw: 0 } } as Player;
      const d = new Doll(p, { shirt: '#16181f', short: '#16181f', ink: '#16181f' }, false, this.shadow); d.root.position.set(x, 0, z); d.body.rotation.y = z > 0 ? Math.PI / 2 : -Math.PI / 2; this.scene.add(d.root); this.refs.push(d); void id;
    }
  }
  private refs: Doll[] = []; private rig = new THREE.Group();
  private far = new THREE.Group(); private near = new THREE.Group(); private tv = new THREE.Group();

  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.portrait = h > w * 1.05; this.cam.updateProjectionMatrix();
  }
  /** Abre a partida com um passeio pelo ginásio, a não ser que a pessoa prefira menos movimento. */
  open() { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.intro = INTRO; }
  /** Gol: treme a câmera e solta papel picado nas cores de quem marcou. */
  bump(side: 0 | 1) {
    this.shake = 0.5; this.paperT = 0; this.paper.visible = true;
    const k = this.kit[side], c = new THREE.Color(), x = this.ball.position.x > 0 ? 1 : -1;
    this.bits = Array.from({ length: CONFETTI }, (_, i) => {
      this.paper.setColorAt(i, c.set([k.shirt, k.short, '#ffffff', '#ffd02e'][i % 4]));
      const w = i % 2 ? 1 : -1; return { p: new THREE.Vector3(x * (14 + Math.random() * 5), 0.4, w * 11.5), v: new THREE.Vector3((Math.random() - 0.6) * x * 7, 7 + Math.random() * 6, -w * (1.5 + Math.random() * 6)), s: Math.random() * 9 };
    });
    if (this.paper.instanceColor) this.paper.instanceColor.needsUpdate = true;
  }
  private effects(f: Frame, dt: number, replay: boolean) {
    // papel picado
    this.paper.visible = this.paperT < 5.5 && !replay && this.mode !== 'prancheta';
    if (this.paperT < 5.5 && !replay) {
      this.paperT += dt; const o = new THREE.Object3D(), drag = Math.exp(-dt * 1.5);
      this.bits.forEach((b, i) => { if (b.p.y > 0.03) { b.v.multiplyScalar(drag); b.v.y -= 5.2 * dt; b.p.addScaledVector(b.v, dt); b.p.x += Math.sin(this.paperT * 5 + b.s) * dt * 0.7; o.rotation.set(this.paperT * 5 + b.s, b.s, this.paperT * 3); } else { b.p.y = 0.03; o.rotation.set(-Math.PI / 2, 0, b.s); } o.position.copy(b.p); o.updateMatrix(); this.paper.setMatrixAt(i, o.matrix); });
      this.paper.instanceMatrix.needsUpdate = true;
    }
    // rede estufa quando a bola entra
    for (const n of this.nets) {
      const inside = f.bx * n.d > 20.05 && Math.abs(f.by) < 1.6 && f.bz < 2;
      if (inside && n.hit > 1.6) { n.hit = 0; n.z = -f.by; }
      if (n.hit > 1.6) continue;
      n.hit += dt; const a = n.geo.attributes.position as THREE.BufferAttribute, w = n.hit > 1.6 ? 0 : Math.exp(-n.hit * 2.6) * Math.cos(n.hit * 11) * 0.42;
      for (let i = 0; i < a.count; i++) { const x = n.rest[i * 3], y = n.rest[i * 3 + 1], z = n.rest[i * 3 + 2], q = Math.min(1, Math.abs(x)) * Math.exp(-((z - n.z) ** 2) * 0.9 - (y - 0.6) ** 2 * 0.7); a.setX(i, x + n.d * w * q); }
      a.needsUpdate = true;
    }
    // rastro
    const b = this.ball.position, last = this.path[0], step = last ? last.distanceTo(b) : 0;
    if (step > 4) this.path = [];
    if (dt > 0) { this.path.unshift(b.clone()); this.path.length = Math.min(this.path.length, TRAIL); }
    const v = dt > 0 ? step / dt : 0; this.trail.visible = this.path.length === TRAIL && v > 13 && this.mode !== 'prancheta';
    if (this.trail.visible) { const a = this.trail.geometry.attributes.position as THREE.BufferAttribute; this.path.forEach((p, i) => { const h = 0.17 * (1 - i / TRAIL); a.setXYZ(i * 2, p.x, p.y + h, p.z); a.setXYZ(i * 2 + 1, p.x, p.y - h, p.z); }); a.needsUpdate = true; }
  }
  cut() { this.first = true; }

  /** `replay`: 0 é ao vivo; 1 é a câmera baixa ao lado do gol; 2 é a de trás da rede; 3 mostra o telão. */
  draw(f: Frame, dt: number, heat: number, replay: 0 | 1 | 2 | 3 = 0) {
    this.pace(); if (this.gloss) this.gloss.visible = quality > 1 && (this.mode !== 'prancheta' || replay > 0);
    this.uni.t.value += dt; this.uni.heat.value += (heat - this.uni.heat.value) * Math.min(1, dt * 3);
    this.boards.offset.x += dt * 0.012; this.rig.visible = this.mode !== 'prancheta' || replay > 0 || this.orbit;
    this.ball.scale.setScalar(this.rig.visible ? 1 : 2.2);
    if (this.refs[1]) this.refs[1].root.visible = this.mode === 'fundo';
    for (const d of this.dolls.values()) d.used = false;
    for (const a of f.a) {
      const key = `${a.id}${a.gk ? 'g' : ''}`; let d = this.dolls.get(key);
      if (!d) { const p = this.players.get(a.id); if (!p) continue; d = new Doll(p, this.kit[a.side], a.gk, this.shadow); this.dolls.set(key, d); this.scene.add(d.root); }
      d.used = true; d.pose(a, dt); const top = this.mode === 'prancheta' && !replay; const aimed = this.play && a.id === this.aim; d.ring.visible = (aimed || this.marked.has(a.id)) && !replay && (!top || this.play); (d.ring.material as THREE.MeshBasicMaterial).color.set(aimed ? '#ffffff' : '#ffd02e'); d.ring.scale.setScalar(top ? 2.1 : this.play && !aimed ? 1.25 : 1); d.disc.visible = top; d.body.visible = !top; d.disc.rotation.y = this.portrait ? -this.back * Math.PI / 2 : 0;
    }
    for (const d of this.dolls.values()) d.root.visible = d.used;
    const px = this.ball.position.x, pz = this.ball.position.z;
    this.ball.position.set(f.bx, 0.19 + f.bz, -f.by); this.ball.rotation.z -= (f.bx - px) / 0.19; this.ball.rotation.x += (-f.by - pz) / 0.19;
    this.ballShadow.position.set(f.bx, 0.015, -f.by); this.ballShadow.scale.setScalar(1 + f.bz * 0.4);
    this.refs.forEach((r, i) => { r.root.position.x += (Math.max(-15, Math.min(15, f.bx * 0.8 + (i ? 3 : -3))) - r.root.position.x) * Math.min(1, dt * 1.4); });
    this.flags.forEach((g, i) => { g.rotation.z = Math.sin(this.uni.t.value * 2.2 + i * 2) * 0.22; g.rotation.y = Math.sin(this.uni.t.value * 1.7 + i) * 0.35; });
    this.effects(f, dt, replay > 0); this.screen(dt); this.camera(f, dt, replay);
    this.r.render(this.scene, this.cam);
  }

  private camera(f: Frame, dt: number, replay: 0 | 1 | 2 | 3) {
    const p = new THREE.Vector3(), l = new THREE.Vector3(), c = this.cam;
    const bx = Math.max(-16, Math.min(16, f.bx)), bz = -f.by;
    let fov = 38;
    if (this.orbit) { const t = this.uni.t.value * 0.05; p.set(Math.sin(t) * 17, 7.5, 13 + Math.cos(t) * 5); l.set(bx * 0.4, 0.8, -1); fov = 44; } else if (replay === 3) { const t = this.pageT; p.set(-13 + t * 0.8, 4.4, 7.5); l.set(0, this.portrait ? 11.2 : 12.2, 0); fov = this.portrait ? 74 : 56; } else if (replay === 2) { const e = Math.sign(f.bx || 1); p.set(e * 23.2, 2.7, bz * 0.25 + 1.6); l.set(e * 12, 0.7, bz * 0.6); fov = 52; } else if (replay) { const e = Math.sign(f.bx || 1); p.set(e * 11.5, 2.4, 9); l.set(e * 18, 0.9, bz * 0.7); fov = 42; } else if (this.mode === 'prancheta') {
      if (this.portrait) { p.set(0.01, 46 / Math.min(1, c.aspect * 1.75), 0); c.up.set(this.back, 0, 0); } else { p.set(0, Math.max(33, 62 / c.aspect), 0.01); c.up.set(0, 1, 0); }
      l.set(0, 0, 0);
    } else if (this.mode === 'fundo' || (this.portrait && this.mode === 'tv')) { const b = this.back; p.set(bx * 0.75 - b * (this.portrait ? 17 : 15), this.portrait ? 12.5 : 8.5, bz * 0.45); l.set(bx * 0.85 + b * 4, 0, bz * 0.62); fov = this.portrait ? 50 : 44; } else { p.set(bx * (this.play ? 0.8 : 0.62), 10.8, 21.5 + bz * 0.12); l.set(bx * (this.play ? 0.9 : 0.8), 0.2, -0.6 + bz * (this.play ? 0.45 : 0.3)); fov = (c.aspect > 1.9 ? 32 : 36) - (this.play ? 6 : 0); }
    if (this.mode !== 'prancheta' || replay || this.orbit) c.up.set(0, 1, 0);
    const opening = this.intro > 0 && this.mode !== 'prancheta' && !replay;
    if (opening) { const t = 1 - this.intro / INTRO, e = t * t * (3 - 2 * t); p.set(-22 + 7 * e, 7.6 - e * 1.2, 11.5); l.set(10, 6.2 - e * 4.2, this.hang ? -3 : -9); fov = this.portrait ? 78 : this.hang ? 60 : 52; this.intro -= dt; if (this.intro <= 0) this.first = true; }
    const k = opening || (this.first && this.intro <= 0) || this.mode === 'prancheta' ? 1 : Math.min(1, dt * (replay ? 4 : this.play ? 3.2 : 2.4));
    this.pos.lerp(p, k); this.look.lerp(l, k); if (!opening && this.intro <= 0) this.first = false;
    this.shake = Math.max(0, this.shake - dt);
    c.position.copy(this.pos); if (this.shake > 0 && this.mode !== 'prancheta') { c.position.x += Math.sin(this.shake * 70) * this.shake * 0.12; c.position.y += Math.cos(this.shake * 60) * this.shake * 0.12; }
    // câmera alta por dentro da quadra: o telão taparia o jogo
    this.tv.visible = c.position.y < 9.3 || c.position.z > 13.5;
    this.near.visible = c.position.z < 13.5 && c.position.y < 14;
    c.lookAt(this.look); if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
  }
  dispose() {
    this.gloss?.dispose(); this.sun.shadow.dispose();
    this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh || (o as THREE.LineSegments).isLineSegments) { if (!Object.values(G).includes(m.geometry as never)) m.geometry.dispose(); for (const x of Array.isArray(m.material) ? m.material : [m.material]) { (x as THREE.MeshLambertMaterial).map?.dispose(); x.dispose(); } } });
    this.r.dispose(); this.r.forceContextLoss();
  }
}
