import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Side4, Sign, Tier, Venue, Wall } from './venues';

/** Paredes, cobertura, grades e placas de um ginásio, montadas a partir da ficha em venues.ts. */
export const ROW = 0.95, STEP = 0.55;
const FONT = '"Saira Condensed", sans-serif';
export const SIDES: Record<Side4, { x: number; z: number; ry: number }> = {
  fundo: { x: 0, z: -15.2, ry: 0 }, frente: { x: 0, z: 15.2, ry: Math.PI }, esquerda: { x: -25.4, z: 0, ry: Math.PI / 2 }, direita: { x: 25.4, z: 0, ry: -Math.PI / 2 },
};

/** Junta peças de várias cores numa malha só. */
export class Paint {
  private parts: THREE.BufferGeometry[] = [];
  private c = new THREE.Color();
  add(g: THREE.BufferGeometry, color: string) {
    const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3); this.c.set(color);
    for (let i = 0; i < n; i++) this.c.toArray(a, i * 3);
    q.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (q !== g) g.dispose(); this.parts.push(q);
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: string) { this.add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color); }
  bar(a: THREE.Vector3, b: THREE.Vector3, t: number, color: string) {
    const d = b.clone().sub(a), m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize()), new THREE.Vector3(1, 1, 1));
    this.add(new THREE.BoxGeometry(t, t, d.length()).applyMatrix4(m), color);
  }
  mesh(side: THREE.Side = THREE.FrontSide) {
    if (!this.parts.length) return new THREE.Group();
    const m = new THREE.Mesh(mergeGeometries(this.parts)!, new THREE.MeshLambertMaterial({ vertexColors: true, side })); this.parts.forEach((p) => p.dispose()); this.parts = []; return m;
  }
}

const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return [c, c.getContext('2d')!] as const; };
const texture = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

/** Recuo da parede do fundo de um lado, medido a partir da frente da arquibancada. */
const depth = (v: Venue, s: Side4) => { const t = v.sides[s]; return t?.length ? Math.max(...t.map((k) => (k.z ?? 0) + k.rows * ROW)) + 0.6 : s === 'fundo' || s === 'frente' ? -0.8 : -1.2; };
export const width = (v: Venue, s: Side4) => (s === 'esquerda' || s === 'direita' ? 27 : v.sides.esquerda && v.sides.direita ? 50 : 47);

export function room(v: Venue) {
  return { x0: -25.4 - depth(v, 'esquerda'), x1: 25.4 + depth(v, 'direita'), z0: -15.2 - depth(v, 'fundo'), z1: 15.2 + depth(v, 'frente') };
}

/** Altura da cobertura em cada ponto da largura (z). */
function roofLine(v: Venue, z0: number, z1: number) {
  const { kind, h, up } = v.roof, m = (z0 + z1) / 2, r = (z1 - z0) / 2;
  return (z: number) => { const u = Math.min(1, Math.abs((z - m) / r)); return h + up * (kind === 'arco' ? Math.sqrt(1 - u * u * 0.96) * 1.25 - 0.25 : 1 - u); };
}

function wallTexture(w: Wall, len: number, high: number) {
  const S = Math.min(22, 1600 / len), [c, g] = canvas(len * S, high * S), Y = (y: number) => c.height - y * S;
  g.fillStyle = w.c; g.fillRect(0, 0, c.width, c.height);
  for (const [y, h, k] of w.bands ?? []) { g.fillStyle = k; g.fillRect(0, Y(y + h), c.width, h * S); }
  if (w.brick) {
    g.fillStyle = w.brick; g.globalAlpha = 0.55;
    for (let j = 0; j * 0.4 < high; j++) { g.fillRect(0, Y(j * 0.4), c.width, 1); for (let x = (j % 2) * 0.4; x < len; x += 0.8) g.fillRect(x * S, Y(j * 0.4 + 0.4), 1, 0.4 * S); }
    g.globalAlpha = 1;
  }
  if (w.panels) { g.fillStyle = w.panels; for (let y = 1.2; y < high; y += 1.2) g.fillRect(0, Y(y), c.width, 1.5); }
  if (w.win?.kind === 'grade') {
    // vidro contínuo em malha fina
    const { y, h, c: glass, frame } = w.win; g.fillStyle = glass; g.fillRect(0, Y(y + h), c.width, h * S); g.fillStyle = frame;
    for (let x = 0; x < len; x += 0.8) g.fillRect(x * S, Y(y + h), 1.2, h * S); for (let k = 0; k <= h; k += 0.6) g.fillRect(0, Y(y + k), c.width, 1.2);
  } else if (w.win) {
    const { y, h, c: glass, frame, kind, step = 2 } = w.win;
    for (let x = 0.3; x < len - 0.3; x += step) {
      if (kind === 'cobogo') {
        // blocos vazados: círculos em grade, com pilar entre os painéis
        const p = step - 0.7; g.fillStyle = frame; g.fillRect(x * S, Y(y + h), p * S, h * S); g.fillStyle = glass;
        for (let a = 0.24; a < p - 0.1; a += 0.47) for (let b = 0.24; b < h - 0.1; b += 0.47) { g.beginPath(); g.arc((x + a) * S, Y(y + b), 0.2 * S, 0, 7); g.fill(); }
      } else {
        g.fillStyle = frame; g.fillRect((x - 0.1) * S, Y(y + h + 0.1), step * S, (h + 0.2) * S);
        const l = g.createLinearGradient(0, Y(y + h), 0, Y(y)); l.addColorStop(0, glass); l.addColorStop(1, `${glass}c0`); g.fillStyle = l; g.fillRect(x * S, Y(y + h), (step - 0.2) * S, h * S);
        g.fillStyle = frame; if (h > 1.4) for (let k = 1; k * 1.1 < h; k++) g.fillRect(x * S, Y(y + k * 1.1), step * S, 1.5);
      }
    }
  }
  if (w.cols) { g.fillStyle = w.cols[1]; for (let x = w.cols[0] / 2; x < len; x += w.cols[0]) g.fillRect((x - 0.25) * S, 0, 0.5 * S, c.height); }
  // sombra junto ao teto e ao piso
  const s = g.createLinearGradient(0, 0, 0, c.height); s.addColorStop(0, w.win?.kind === 'grade' ? 'rgba(0,0,0,.05)' : 'rgba(0,0,0,.38)'); s.addColorStop(0.45, 'rgba(0,0,0,0)'); s.addColorStop(0.9, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = s; g.fillRect(0, 0, c.width, c.height);
  return texture(c);
}

/** Bandeiras penduradas e a camisa gigante. */
function emblem(g: CanvasRenderingContext2D, art: NonNullable<Sign['art']>, w: number, h: number) {
  const box = (c: string, x: number, y: number, a: number, b: number) => { g.fillStyle = c; g.fillRect(x * w, y * h, a * w, b * h); }, shape = (c: string, ...p: number[][]) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y]) => g.lineTo(x * w, y * h)); g.fill(); };
  if (art === 'camisa') { shape('#17181c', [0.24, 0.04], [0, 0.24], [0.14, 0.4], [0.26, 0.32], [0.74, 0.32], [0.86, 0.4], [1, 0.24], [0.76, 0.04]); shape('#e9a51c', [0.3, 0.03], [0.24, 0.12], [0.24, 0.98], [0.76, 0.98], [0.76, 0.12], [0.7, 0.03], [0.5, 0.1]); }
  else if (art === 'brasil') { box('#0f8a3c', 0, 0, 1, 1); shape('#f7d116', [0.5, 0.08], [0.9, 0.5], [0.5, 0.92], [0.1, 0.5]); g.fillStyle = '#1b2f86'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.23, 0, 7); g.fill(); }
  else if (art === 'sao-paulo') { for (let i = 0; i < 9; i++) box(i % 2 ? '#ffffff' : '#17181c', i / 9, 0, 1 / 9 + 0.01, 1); box('#d3202f', 0, 0, 0.45, 0.32); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w * 0.22, h * 0.16, w * 0.15, 0, 7); g.fill(); }
  else { box('#e0a81c', 0, 0, 1, 1); shape('#c9302a', [0, 0], [1, 0], [1, 1]); g.fillStyle = '#f0e6d0'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.2, 0, 7); g.fill(); }
}

function signMesh(s: Sign) {
  const S = Math.min(72, 1400 / s.w), [c, g] = canvas(s.w * S, s.h * S);
  if (s.art) emblem(g, s.art, c.width, c.height);
  if (s.bg) { g.fillStyle = s.bg; g.fillRect(0, 0, c.width, c.height); }
  if (s.t) { g.fillStyle = s.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${c.height * (s.art ? 0.4 : s.bg ? 0.74 : 0.92)}px ${FONT}`; g.fillText(s.t, c.width / 2, c.height * 0.54, c.width * 0.94); }
  return new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshLambertMaterial({ map: texture(c), transparent: !s.bg, side: s.art ? THREE.DoubleSide : THREE.FrontSide }));
}

/** Frente da arquibancada: parede, grade, alambrado e degraus, no eixo local do lado. */
export function tierBody(p: Paint, t: Tier, w: number, first: boolean) {
  const y = t.y ?? 1, z = -(t.z ?? 0), steps = Array.isArray(t.step) ? t.step : [t.step];
  for (let i = 0; i < t.rows; i++) {
    const cut = t.cut && i >= t.cut[2] ? t.cut : null;
    for (const [a, b] of cut ? [[-w / 2, cut[0]], [cut[1], w / 2]] : [[-w / 2, w / 2]]) p.box(b - a, STEP, ROW, (a + b) / 2, y + i * STEP, z - i * ROW, steps[i % steps.length]);
    if (t.aisle) for (const a of t.aisles ?? []) if (!cut || a <= cut[0] || a >= cut[1]) for (const k of [0, 1]) p.box(1.1, STEP / 2, ROW / 2, a, y + i * STEP + STEP / 2 + (k ? STEP / 4 : -STEP / 8) + 0.02, z - i * ROW + (k ? -ROW / 4 : ROW / 4), t.aisle);
  }
  const top = y + 0.15, low = first ? 0 : y - 0.75;
  if (y > 0.5) p.box(w, top - low, 0.1, 0, (top + low) / 2, z + 0.55, t.base);
  if (t.rail) rail(p, w, t.railFloor ? 0.1 : top, z + (t.railFloor ? 0.75 : 0.55), t.rail);
  const at = (x: number, row: number, up: number) => new THREE.Vector3(x, y + STEP / 2 + row * STEP + up, z - row * ROW);
  if (t.rail && t.sideRail) for (const x of [-w / 2, w / 2]) { for (const h of [0.5, 1]) p.bar(at(x, 0, h), at(x, t.rows - 0.5, h), 0.07, t.rail); for (let i = 0; i < t.rows; i += 2) p.bar(at(x, i, 0), at(x, i, 1), 0.06, t.rail); }
  if (t.cut) {
    // patamar atrás do trecho baixo, com grade e os lados fechados
    const [a, b, r] = t.cut, m = (a + b) / 2, d = (t.rows - r) * ROW, h = y + r * STEP, zc = z - (r - 0.5) * ROW; p.box(b - a, 0.2, d, m, h - 0.1, zc - d / 2, steps[0]);
    for (const x of [a, b]) for (let i = r; i < t.rows; i++) p.box(0.12, (i - r + 1) * STEP, ROW, x, h + ((i - r) * STEP) / 2 , z - i * ROW, t.base);
    if (t.rail) { for (const k of [0.45, 0.9]) p.box(b - a, 0.05, 0.05, m, h + k, zc, t.rail); for (let x = a; x <= b + 0.01; x += (b - a) / 12) p.box(0.06, 0.92, 0.06, x, h + 0.46, zc, t.rail); }
  }
}
function rail(p: Paint, w: number, y: number, z: number, c: string) {
  for (const h of [0.45, 0.9]) p.box(w, 0.05, 0.05, 0, y + h, z, c);
  for (let x = -w / 2; x <= w / 2 + 0.01; x += w / Math.round(w / 1.5)) p.box(0.06, 0.92, 0.06, x, y + 0.46, z, c);
}
/**
 * Setor da torcida visitante: a ponta direita da lateral em frente às câmeras, depois da última escada.
 * Os clubes não divulgam o lugar exato; é uma escolha do jogo, igual em todos os ginásios.
 */
export function awaySector(v: Venue) {
  const t = v.sides.fundo![0], w = width(v, 'fundo'), last = Math.max(...(t.aisles ?? [])), from = last > 10 ? last + 0.75 : 14;
  return { from, to: w / 2, tier: t };
}
/** Divisória em degraus entre a torcida da casa e a visitante. */
export function awayFence(p: Paint, v: Venue) {
  const { from, to, tier: t } = awaySector(v), y = (t.y ?? 1) + STEP / 2, z = -(t.z ?? 0), c = t.rail ?? '#c9ccd0';
  for (const x of v.corners ? [from, to - 0.1] : [from]) {
    const at = (row: number, up: number) => new THREE.Vector3(x, y + row * STEP + up, z - row * ROW), end = t.rows - 0.6;
    for (const h of [0.35, 0.8, 1.25]) if (end > 0.5) p.bar(at(-0.4, h), at(end, h), 0.06, c);
    for (let i = 0; i < t.rows; i++) p.bar(at(i, 0), at(i, 1.3), 0.06, c);
  }
}
/** Faixa com o nome do visitante na grade do setor. */
export function awayBanner(v: Venue, name: string, bg: string, ink: string, crest: CanvasImageSource | null | undefined) {
  const { from, to, tier: t } = awaySector(v), w = to - from - 1, h = 0.95, S = 110, [c, g] = canvas(w * S, h * S), e = crest ? c.height * 0.9 : 0;
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = ink; g.fillRect(0, 0, c.width, 5); g.fillRect(0, c.height - 5, c.width, 5);
  g.font = `800 ${c.height * 0.72}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, c.width / 2 + e / 2, c.height * 0.54, c.width - e - 40);
  if (crest) g.drawImage(crest, 14, c.height * 0.05, e, e);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: texture(c) })), z = -(t.z ?? 0);
  m.position.set((from + to) / 2, t.railFloor ? 0.62 : (t.y ?? 1) + 0.6, z + (t.railFloor ? 0.82 : 0.64));
  // sem arquibancada, a faixa vai na parede, acima da torcida
  if ((t.y ?? 1) < 0.5) m.position.set(m.position.x, 2.7, 0.1 - depth(v, 'fundo')); return m;
}

/** Trecho curvo da frente de um anel recuado. */
export function cornerFront(p: Paint, t: Tier, a0: number) {
  const r = (t.z ?? 0) - 0.55, y = t.y ?? 1; if (r < 0.4) return;
  p.add(new THREE.CylinderGeometry(r, r, 0.9, 12, 1, true, a0 + Math.PI / 2, Math.PI / 2).translate(0, y - 0.3, 0), t.base);
  if (t.rail) p.add(new THREE.CylinderGeometry(r, r, 0.06, 12, 1, true, a0 + Math.PI / 2, Math.PI / 2).translate(0, y + 1.05, 0), t.rail);
}
let mesh: THREE.CanvasTexture | undefined;
export function chainLink(w: number, y: number, h: number) {
  if (!mesh) { const [c, g] = canvas(64, 64); g.strokeStyle = 'rgba(214,220,228,.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 32); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.closePath(); g.stroke(); mesh = texture(c); mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping; }
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 2.6, uv.getY(i) * h * 2.6);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: mesh.clone(), transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide })); m.position.set(0, y + h / 2, 0.55); return m;
}

export function placeSigns(v: Venue, into: (s: Side4) => THREE.Group) {
  for (const s of v.signs ?? []) {
    const m = signMesh(s), at = s.at ?? 'parede'; m.position.set(s.x, s.y, at === 'parede' ? 0.08 - depth(v, s.side) : at === 'grade' ? 0.63 : 0.63 - at); into(s.side).add(m);
  }
}
/** Placar preso na parede, com a mesma imagem do telão. */
export function wallScreen(v: Venue, tex: THREE.Texture, into: (s: Side4) => THREE.Group) {
  const s = v.screen; if (!s || typeof s === 'string') return;
  const h = s.w * (440 / 1024), z = 0.12 - depth(v, s.side), f = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.3, h + 0.3, 0.12), new THREE.MeshLambertMaterial({ color: '#0c0d10' })), m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, h), new THREE.MeshBasicMaterial({ map: tex }));
  f.position.set(s.x, s.y, z); m.position.set(s.x, s.y, z + 0.08); into(s.side).add(f, m);
}

export function walls(v: Venue, into: (s: Side4) => THREE.Group) {
  const r = room(v), high = v.roof.h + v.roof.up;
  for (const s of ['fundo', 'frente', 'esquerda', 'direita'] as Side4[]) {
    const long = s === 'fundo' || s === 'frente', len = long ? r.x1 - r.x0 : r.z1 - r.z0, off = long ? (r.x0 + r.x1) / 2 : (r.z0 + r.z1) / 2;
    const map = wallTexture({ ...v.wall, ...v.ends?.[s] }, len, high), m = new THREE.Mesh(new THREE.PlaneGeometry(len, high), new THREE.MeshLambertMaterial({ map }));
    // vidro grande deixa entrar luz do dia
    if (v.wall.win?.kind === 'grade') Object.assign(m.material, { emissive: new THREE.Color('#ffffff'), emissiveMap: map, emissiveIntensity: 0.28 });
    m.position.set(s === 'fundo' ? off : s === 'frente' ? -off : s === 'esquerda' ? -off : off, high / 2, -depth(v, s)); into(s).add(m);
  }
}

/** Cobertura. A metade da frente vai em `near`, que some quando a câmera está atrás dela. */
export function roof(v: Venue, rig: THREE.Group, near: THREE.Group, low: boolean) {
  const { x0, x1, z0, z1 } = room(v), R = v.roof, dim = `#${new THREE.Color(R.c).multiplyScalar(0.62).getHexString()}`;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), cut = 10, lamps: number[] = [];
  if (R.kind === 'cupula') {
    // vigas em leque até a claraboia do centro
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rad = Math.hypot(x1 - x0, z1 - z0) / 2, y = (r: number) => R.h + R.up * (1 - (r / rad) ** 1.6), p = new Paint(), prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) { const r = 5 + ((rad - 5) * i) / 12; prof.push(new THREE.Vector2(r, y(r))); }
    const dome = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), new THREE.MeshBasicMaterial({ color: dim, side: THREE.DoubleSide })); dome.position.set(cx, 0, cz); rig.add(dome);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 4; k++) { const r = 5 + ((rad - 5) * k) / 4, q = 5 + ((rad - 5) * (k + 1)) / 4; p.bar(V(cx + c * r, y(r) - 0.4, cz + s * r), V(cx + c * q, y(q) - 0.4, cz + s * q), 0.6, R.steel); } }
    const beams = p.mesh(); rig.add(beams);
    const sky = new THREE.Mesh(new THREE.CircleGeometry(5.1, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: R.sky ?? '#ffffff', fog: false })); sky.position.set(cx, y(5) + 0.1, cz); rig.add(sky);
    const q = new Paint(); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; q.bar(V(cx, y(5), cz), V(cx + Math.cos(a) * 5, y(5), cz + Math.sin(a) * 5), 0.1, R.steel); } q.add(new THREE.TorusGeometry(5.1, 0.45, 5, 40).rotateX(Math.PI / 2).translate(cx, y(5) - 0.2, cz), '#e9e4d4'); rig.add(q.mesh());
    for (const r of [10, 17]) for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * Math.PI * 2; lamps.push(cx + Math.cos(a) * r * 1.2, y(r) - 1, cz + Math.sin(a) * r * 0.9); }
  } else {
    const y = roofLine(v, z0, z1), n = R.kind === 'aguas' ? 8 : 16, zs = Array.from({ length: n + 1 }, (_, i) => z0 + ((z1 - z0) * i) / n);
    const [c, g] = canvas(64, 8); g.fillStyle = dim; g.fillRect(0, 0, 64, 8); g.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < 4; i++) g.fillRect(i * 16, 0, 5, 8);
    const tx = texture(c); tx.wrapS = THREE.RepeatWrapping; const panel = new THREE.MeshBasicMaterial({ map: tx });
    for (const front of [false, true]) {
      const pos: number[] = [], uv: number[] = [], seg = zs.slice(0, -1).map((a, i) => [a, zs[i + 1]]).filter(([a, b]) => ((a + b) / 2 > cut) === front);
      for (const [a, b] of seg) { const q = [[x0, a], [x1, a], [x1, b], [x0, a], [x1, b], [x0, b]]; for (const [x, z] of q) { pos.push(x, y(z), z); uv.push(x / 2, z); } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const into = front ? near : rig; into.add(new THREE.Mesh(geo, panel));
      // tesouras treliçadas e terças
      const p = new Paint(), d = R.truss ?? 0.8, step = low ? 9 : 6, count = Math.round((x1 - x0) / step);
      for (let i = 0; i <= count; i++) {
        const x = x0 + ((x1 - x0) * i) / count;
        seg.forEach(([a, b], k) => { p.bar(V(x, y(a) - 0.12, a), V(x, y(b) - 0.12, b), 0.16, R.steel); p.bar(V(x, y(a) - d, a), V(x, y(b) - d, b), 0.14, R.steel); if (!low) { const up = k % 2; p.bar(V(x, y(a) - (up ? d : 0.12), a), V(x, y(b) - (up ? 0.12 : d), b), 0.08, R.steel); } });
      }
      // malha espacial: treliça também no sentido do comprimento
      if (R.grid && !low) zs.forEach((z, i) => { if (i % 3 || (z > cut) !== front) return; p.box(x1 - x0, 0.12, 0.12, (x0 + x1) / 2, y(z) - d, z, R.steel); for (let k = 0; k < count * 2; k++) { const a = x0 + ((x1 - x0) * k) / (count * 2), b = x0 + ((x1 - x0) * (k + 1)) / (count * 2); p.bar(V(a, y(z) - (k % 2 ? d : 0.1), z), V(b, y(z) - (k % 2 ? 0.1 : d), z), 0.07, R.steel); } });
      zs.forEach((z, i) => { if (i % 2 === 0 && (z > cut) === front) p.box(x1 - x0, 0.1, 0.1, (x0 + x1) / 2, y(z) - 0.1, z, R.steel); });
      into.add(p.mesh());
    }
    if (R.sky) { const zc = (z0 + z1) / 2, m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 1.3).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: R.sky })); m.position.set((x0 + x1) / 2, y(zc) - 0.14, zc); rig.add(m); }
    const [nx, nz] = R.lamps ?? [8, 5]; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const z = -11 + (nz > 1 ? (j * 20) / (nz - 1) : 11); lamps.push(-24 + (i * 48) / (nx - 1), y(z) - (R.truss ?? 0.8) - 0.2, z); }
  }
  rig.add(lampPoints(lamps, R.lamp ?? '#edf4ff'));
}

/** Luminárias: um disco aceso com halo. */
export function lampPoints(at: number[], color: string) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  return new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color).convertLinearToSRGB() } },
    vertexShader: 'void main(){vec4 m=modelViewMatrix*vec4(position,1.0);gl_PointSize=min(90.0,1500.0/-m.z);gl_Position=projectionMatrix*m;}',
    fragmentShader: 'uniform vec3 c;void main(){float d=length(gl_PointCoord-0.5)*2.0;gl_FragColor=vec4(c*(smoothstep(0.2,0.1,d)+0.35*pow(max(0.0,1.0-d),3.0)),1.0);}' }));
}
