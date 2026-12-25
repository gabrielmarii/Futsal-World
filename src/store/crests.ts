import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { create } from 'zustand';
import { CLUB } from '../data/clubs';

/**
 * Escudos que a pessoa carrega por conta própria. Ficam só neste aparelho (IndexedDB): o jogo publicado não traz nenhum.
 * Pacote: arquivo JSON { "escudos": { "<id do clube>": "<https://... ou data:image/...>" } }.
 */
const DB = 'futsal-world', STORE = 'escudos', SIDE = 256;
/** Além dos clubes, o pacote pode trazer a marca da liga. */
const LEAGUE = 'lnf';
type Imgs = Record<string, HTMLImageElement>;
/** `auto`: andamento do pacote que veio junto com o jogo, quando a pessoa usa uma versão particular com ele. */
export const useCrests = create<{ imgs: Imgs; auto?: { done: number; total: number; failed: string[] } }>(() => ({ imgs: {} }));
/** Só imagens guardadas por inteiro podem ir para as texturas 3D; as abertas direto do site servem apenas para os menus. */
export const crestFor3D = (id: string) => { const i = useCrests.getState().imgs[id]; return i?.src.startsWith('data:') ? i : undefined; };

let opening: Promise<IDBDatabase> | undefined;
const db = () => (opening ??= new Promise<IDBDatabase>((ok, no) => {
  const q = indexedDB.open(DB, 1);
  q.onupgradeneeded = () => q.result.createObjectStore(STORE);
  q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
}));
async function write(fn: (s: IDBObjectStore) => void) {
  const t = (await db()).transaction(STORE, 'readwrite'); fn(t.objectStore(STORE));
  await new Promise<void>((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); });
}
const image = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('imagem inválida')); i.src = src; });

/** Reduz e guarda como PNG, com a proporção original e fundo transparente. */
async function normalize(src: string): Promise<HTMLImageElement> {
  const i = await image(src), w = i.naturalWidth || SIDE, h = i.naturalHeight || SIDE, k = SIDE / Math.max(w, h), c = document.createElement('canvas');
  c.width = c.height = SIDE;
  c.getContext('2d')!.drawImage(i, (SIDE - w * k) / 2, (SIDE - h * k) / 2, w * k, h * k);
  return image(c.toDataURL('image/png'));
}
const save = async (id: string, src: string) => keep(id, await normalize(src));
async function keep(id: string, img: HTMLImageElement) {
  await write((s) => s.put(img.src, id));
  useCrests.setState((s) => ({ imgs: { ...s.imgs, [id]: img } }));
}
const asDataUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(b); });

async function download(url: string): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const r = await CapacitorHttp.get({ url, responseType: 'blob', headers: { 'User-Agent': navigator.userAgent, Accept: 'image/*' }, connectTimeout: 15000, readTimeout: 15000 });
    if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
    const type = Object.entries(r.headers).find(([k]) => k.toLowerCase() === 'content-type')?.[1] ?? 'image/png';
    return `data:${type.split(';')[0]};base64,${r.data}`;
  }
  const r = await fetch(url, { signal: AbortSignal.timeout(15000), credentials: 'omit' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return asDataUrl(await r.blob());
}

/** Guarda a imagem no aparelho; se o site não deixar, usa a imagem direto do endereço. */
async function fetchCrest(id: string, src: string) {
  if (src.startsWith('data:')) return save(id, src);
  for (let i = 0; i < 2; i++) try { return await save(id, await download(src)); } catch { /* tenta de novo */ }
  await keep(id, await image(src));
}
async function pull(list: [string, string][], progress: (done: number, total: number) => void) {
  const failed: string[] = [], queue = [...list]; let done = 0; progress(0, list.length);
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let x = queue.shift(); x; x = queue.shift()) {
      try { await fetchCrest(x[0], x[1]); } catch { failed.push(CLUB[x[0]]?.name ?? 'Liga Nacional'); }
      progress(++done, list.length);
    }
  }));
  return failed;
}
const parse = (text: string) => Object.entries((JSON.parse(text) as { escudos: Record<string, unknown> }).escudos)
  .filter((x): x is [string, string] => (!!CLUB[x[0]] || x[0] === LEAGUE) && typeof x[1] === 'string' && /^(https:\/\/|data:image\/)/.test(x[1]));

/** O jogo publicado não traz escudos.json; numa versão particular ele fica ao lado do index.html e é carregado sozinho. */
let running = false;
export async function autoPack() {
  if (running) return;
  running = true;
  try {
    const r = await fetch('./escudos.json'); if (!r.ok) return;
    const missing = parse(await r.text()).filter(([id]) => !crestFor3D(id));
    if (!missing.length) return;
    const set = (done: number, total: number, failed: string[] = []) => useCrests.setState({ auto: { done, total, failed } });
    const failed = await pull(missing, (a, b) => set(a, b)); set(missing.length, missing.length, failed);
  } catch { /* sem pacote junto do jogo */ } finally { running = false; }
}

export async function loadCrests() {
  try {
    const s = (await db()).transaction(STORE).objectStore(STORE), all = <T,>(q: IDBRequest<T>) => new Promise<T>((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
    const [keys, vals] = await Promise.all([all(s.getAllKeys()), all(s.getAll() as IDBRequest<string[]>)]);
    const imgs: Imgs = {};
    await Promise.all(keys.map(async (k, i) => { try { imgs[String(k)] = await image(vals[i]); } catch { /* fica o desenho do jogo */ } }));
    useCrests.setState({ imgs });
  } catch { /* sem IndexedDB: segue com os desenhos do jogo */ }
  await autoPack();
  // sem internet na abertura: tenta quando a conexão voltar
  window.addEventListener('online', () => void autoPack());
}
export const setCrest = async (id: string, file: Blob) => save(id, await asDataUrl(file));
export async function clearCrests() { await write((s) => s.clear()); useCrests.setState({ imgs: {} }); }

/** Lê o pacote e devolve os clubes que não deram certo. Lança erro se o arquivo não for um pacote. */
export async function loadPack(file: Blob, progress: (done: number, total: number) => void): Promise<{ ok: number; failed: string[] }> {
  let list: [string, string][];
  try { list = parse(await file.text()); } catch { throw new Error('Este arquivo não é um pacote de escudos.'); }
  if (!list.length) throw new Error('O pacote não tem escudo de nenhum clube do jogo.');
  const failed = await pull(list, progress);
  return { ok: list.length - failed.length, failed };
}
