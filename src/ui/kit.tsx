import { useEffect, useId, useRef, type ReactNode } from 'react';
import { CLUB } from '../data/clubs';
import { ovr } from '../engine/players';
import { useCrests } from '../store/crests';
import type { Player } from '../engine/types';
import { HAIR, SKIN } from './match/looks';

export const money = (v: number) => (Math.abs(v) >= 1e6 ? `R$ ${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} mi` : `R$ ${Math.round(v).toLocaleString('pt-BR')}`);
export const day = (iso: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: '2-digit', month: 'short' }) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', ...o }).replaceAll('.', '');
const light = (h: string) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255 > 0.55; };

/** Escudo carregado pela pessoa ou, sem ele, o desenho genérico nas cores do clube. */
export function Crest({ id, size = 40 }: { id: string; size?: number }) {
  const c = CLUB[id], [a, b, d] = c.c, ink = light(a) ? '#10131c' : '#fff', k = `cr${useId()}`, own = useCrests((s) => s.imgs[id]);
  if (own) return <img className="crest" src={own.src} width={size} height={size} alt={c.name} draggable={false} />;
  const shape = { escudo: 'M50 4 L92 14 V52 C92 76 72 90 50 97 C28 90 8 76 8 52 V14 Z', redondo: 'M50 4 A46 46 0 1 1 49.9 4 Z', losango: 'M50 2 L95 32 L82 84 L50 98 L18 84 L5 32 Z', faixa: 'M10 6 H90 V58 C90 78 70 90 50 97 C30 90 10 78 10 58 Z' }[c.crest];
  return (
    <svg className="crest" viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={c.name}>
      <clipPath id={k}><path d={shape} /></clipPath>
      <g clipPath={`url(#${k})`}>
        <rect width="100" height="100" fill={a} />
        {c.crest === 'faixa' && <path d="M0 0 L26 0 L100 78 V100 H76 L0 22 Z" fill={b} />}
        {c.crest === 'escudo' && <path d="M0 0 H100 V30 H0 Z" fill={b} />}
        {c.crest === 'redondo' && <circle cx="50" cy="50" r="46" fill="none" stroke={b} strokeWidth="13" />}
        {c.crest === 'losango' && <path d="M0 66 L50 50 L100 66 V100 H0 Z" fill={b} />}
      </g>
      <path d={shape} fill="none" stroke={d} strokeWidth="4" />
      <text x="50" y={c.crest === 'escudo' ? 66 : 57} textAnchor="middle" fontSize={c.short.length > 3 ? 25 : 31} fontWeight="800" fill={ink} stroke={a} strokeWidth="5" paintOrder="stroke" fontFamily="Saira Condensed, sans-serif">{c.short}</text>
    </svg>
  );
}

const HAIRS = [
  null,
  'M27 42 C24 18 40 10 52 11 C68 11 78 22 73 42 C70 32 66 28 50 28 C36 28 31 32 27 42 Z',
  'M27 44 C22 20 34 8 54 10 C74 11 78 26 73 44 C72 34 70 30 62 27 C52 31 36 28 31 31 Z',
  'M28 40 C26 22 34 16 50 16 C66 16 74 22 72 40 C70 30 64 25 50 25 C36 25 30 30 28 40 Z',
  'M24 46 C14 30 24 6 50 6 C76 6 86 30 76 46 C75 34 68 27 50 27 C32 27 25 34 24 46 Z',
  'M34 24 C36 6 64 6 66 24 C60 19 40 19 34 24 Z',
  'M27 48 C20 20 36 9 52 10 C70 10 80 22 73 48 L71 36 C60 34 48 30 42 24 C38 32 32 34 29 37 Z',
  'M28 38 C28 24 36 17 50 14 C58 4 70 14 66 20 C72 24 73 32 72 38 C68 28 62 26 50 26 C38 26 32 30 28 38 Z',
];
/** Retrato desenhado a partir da aparência do jogador. */
/** Atleta real: camisa com o número, em vez de um rosto que não seria o dele. */
function Shirt({ num, a, b, size }: { num: number; a: string; b: string; size: number }) {
  const n = parseInt(a.slice(1), 16), ink = (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 140 ? '#10131c' : '#ffffff';
  return (
    <svg className="face" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <path d="M34 12 L8 26 L16 50 L27 45 V94 H73 V45 L84 50 L92 26 L66 12 C62 22 38 22 34 12 Z" fill={a} stroke="#ffffff" strokeOpacity=".28" strokeWidth="1.5" />
      <path d="M34 12 C38 22 62 22 66 12 L61 10 C58 16 42 16 39 10 Z M10.5 34 L16 50 L27 45 L24 37 L18 40 L15 32 Z M89.5 34 L84 50 L73 45 L76 37 L82 40 L85 32 Z" fill={b} />
      <path d="M62 24 C68 44 68 70 64 94 H73 V45 Z" fill="#000" opacity=".12" />
      <text x="50" y="70" textAnchor="middle" fontSize="42" fontWeight="800" fill={ink} fontFamily="Saira Condensed, sans-serif">{num}</text>
    </svg>
  );
}
export function Face({ p, club, size = 56 }: { p: Pick<Player, 'look' | 'pos' | 'num' | 'real'>; club: string; size?: number }) {
  const { skin, hair, hairColor, beard, brow, jaw } = p.look, s = SKIN[skin], h = HAIR[hairColor], [a, b] = CLUB[club].c;
  const shirt = p.pos === 'GOL' ? '#2fbf71' : a, neck = p.pos === 'GOL' ? '#14202c' : b, jw = [20, 22, 24][jaw];
  if (p.real) return <Shirt num={p.num} a={shirt} b={neck} size={size} />;
  return (
    <svg className="face" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <path d="M6 100 C8 80 24 75 38 72 H62 C76 75 92 80 94 100 Z" fill={shirt} />
      <path d="M36 72 C40 84 60 84 64 72 L60 70 H40 Z" fill={neck} />
      <path d="M40 58 H60 V72 C56 80 44 80 40 72 Z" fill={s} /><path d="M40 62 C46 71 54 71 60 62 V68 C54 74 46 74 40 68 Z" fill="#000" opacity=".2" />
      <ellipse cx="27.5" cy="44" rx="4" ry="6" fill={s} /><ellipse cx="72.5" cy="44" rx="4" ry="6" fill={s} />
      <path d={`M28 36 C28 14 72 14 72 36 V46 C72 58 ${50 + jw - 6} 68 50 69 C${50 - jw + 6} 68 28 58 28 46 Z`} fill={s} />
      <path d="M62 20 C70 26 72 32 72 46 C72 58 62 67 50 69 C62 60 66 44 62 20 Z" fill="#000" opacity=".1" />
      {beard > 0 && <path d={beard === 3 ? 'M28 44 C30 52 36 52 40 54 C46 51 54 51 60 54 C64 52 70 52 72 44 V48 C72 62 62 73 50 73 C38 73 28 62 28 48 Z' : beard === 2 ? 'M39 55 C46 51 54 51 61 55 C63 66 56 71 50 71 C44 71 37 66 39 55 Z' : 'M30 50 C34 56 40 54 50 54 C60 54 66 56 70 50 C69 62 60 69 50 69 C40 69 31 62 30 50 Z'} fill={h} opacity={beard === 1 ? 0.28 : 0.92} />}
      {HAIRS[hair] && <path d={HAIRS[hair]!} fill={h} />}
      {[39, 61].map((x) => <g key={x}><path d={`M${x - 6} ${36 - brow} Q${x} ${33 - brow} ${x + 6} ${36 - brow + (x < 50 ? 0.8 : -0.2)}`} stroke={h === HAIR[4] ? '#8a8478' : h} strokeWidth="2.4" fill="none" strokeLinecap="round" /><ellipse cx={x} cy="42" rx="4.4" ry="2.6" fill="#fff" /><circle cx={x} cy="42" r="2.1" fill="#20140d" /></g>)}
      <path d="M50 42 L47.5 51 Q50 53 53 51" stroke="#000" strokeOpacity=".3" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M44 59 Q50 61.5 56 59" stroke="#5a1f1a" strokeOpacity=".8" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export const tier = (v: number) => (v >= 80 ? 'n-top' : v >= 73 ? 'n-ok' : v >= 66 ? 'n-mid' : 'n-low');
export const Ovr = ({ p }: { p: Player }) => <b className={`ovr ${tier(ovr(p))}`}>{ovr(p)}</b>;
export function Bar({ v, label, tone }: { v: number; label?: string; tone?: string }) {
  return <span className="bar" role="img" aria-label={label ? `${label}: ${Math.round(v)}` : undefined}><i style={{ width: `${Math.max(3, Math.min(100, v))}%` }} className={tone ?? (v >= 70 ? 'g' : v >= 45 ? 'y' : 'r')} /></span>;
}
export function Modal({ title, onClose, children, wide }: { title: string; onClose?: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; d.showModal(); d.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true }); d.scrollTop = 0; return () => d.close(); }, []);
  return (
    <dialog ref={ref} className={wide ? 'wide' : ''} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose?.(); }} onClick={(e) => { if (e.target === ref.current) onClose?.(); }}>
      <div className="dlg"><header><h2>{title}</h2>{onClose && <button className="x" onClick={onClose} aria-label="Fechar">×</button>}</header>{children}</div>
    </dialog>
  );
}
