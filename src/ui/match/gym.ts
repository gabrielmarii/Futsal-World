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
  if (w.win) {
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
  const s = g.createLinearGradient(0, 0, 0, c.height); s.addColorStop(0, 'rgba(0,0,0,.38)'); s.addColorStop(0.45, 'rgba(0,0,0,0)'); s.addColorStop(0.9, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = s; g.fillRect(0, 0, c.width, c.height);
  return texture(c);
}

function signMesh(s: Sign) {
  const S = Math.min(72, 1400 / s.w), [c, g] = canvas(s.w * S, s.h * S);
  if (s.bg) { g.fillStyle = s.bg; g.fillRect(0, 0, c.width, c.height); }
  if (s.t) { g.fillStyle = s.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${c.height * (s.bg ? 0.74 : 0.92)}px ${FONT}`; g.fillText(s.t, c.width / 2, c.height * 0.54, c.width * 0.94); }
  return new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshLambertMaterial({ map: texture(c), transparent: !s.bg, emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0 }));
}

/** Frente da arquibancada: parede, grade, alambrado e degraus, no eixo local do lado. */
export function tierBody(p: Paint, t: Tier, w: number, first: boolean) {
  const y = t.y ?? 1, z = -(t.z ?? 0), steps = Array.isArray(t.step) ? t.step : [t.step];
  for (let i = 0; i < t.rows; i++) {
    p.box(w, STEP, ROW, 0, y + i * STEP, z - i * ROW, steps[i % steps.length]);
    if (t.aisle) for (const a of t.aisles ?? []) for (const k of [0, 1]) p.box(1.1, STEP / 2, ROW / 2, a, y + i * STEP + STEP / 2 + (k ? STEP / 4 : -STEP / 8) + 0.02, z - i * ROW + (k ? -ROW / 4 : ROW / 4), t.aisle);
  }
  const top = y + 0.15, low = first ? 0 : y - 0.75;
  if (y > 0.5) p.box(w, top - low, 0.1, 0, (top + low) / 2, z + 0.55, t.base);
  if (t.rail) rail(p, w, top, z + 0.55, t.rail);
}
function rail(p: Paint, w: number, y: number, z: number, c: string) {
  for (const h of [0.45, 0.9]) p.box(w, 0.05, 0.05, 0, y + h, z, c);
  for (let x = -w / 2; x <= w / 2 + 0.01; x += w / Math.round(w / 1.5)) p.box(0.06, 0.92, 0.06, x, y + 0.46, z, c);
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
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, high), new THREE.MeshLambertMaterial({ map: wallTexture({ ...v.wall, ...v.ends?.[s] }, len, high) }));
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
