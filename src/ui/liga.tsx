import { useId, type ReactNode } from 'react';
import { CLUB } from '../data/clubs';
import { STAGE_NAME } from '../engine/season';
import type { Career, Fixture, Stage } from '../engine/types';
import { useCrests } from '../store/crests';
import { Crest } from './kit';

/** Peças da identidade da Liga: placar em cartão, taça e cartaz de decisão. */
export const decisive = (s: Stage) => s === 'semi' || s === 'final';
export const roundName = (f: Pick<Fixture, 'stage' | 'leg' | 'round'>) => (f.stage === 'fase' ? `Rodada ${f.round}` : `${STAGE_NAME[f.stage]}${f.leg ? (f.leg === 1 ? ', ida' : ', volta') : ''}`);

/** Nome em pé na borda do cartão; os muito compridos viram sigla. */
const upright = (id: string) => (CLUB[id].name.length > 11 ? CLUB[id].short : CLUB[id].name);

export function ScoreCard({ home, away, score, pens, label, tone = 'liga', big, mark }: { home: string; away: string; score?: [number, number]; pens?: [number, number]; label?: ReactNode; tone?: 'liga' | 'ouro'; big?: boolean; mark?: 'v' | 'e' | 'd' }) {
  const side = (id: string) => <span className="scc" style={{ background: CLUB[id].c[0] }}><Crest id={id} size={big ? 128 : 96} /></span>;
  const name = (id: string) => <small className={upright(id).length > 8 ? 'long' : ''}>{upright(id)}</small>;
  const says = `${CLUB[home].name} ${score ? score[0] : ''} x ${score ? score[1] : ''} ${CLUB[away].name}${pens ? `, ${pens[0]} a ${pens[1]} nos pênaltis` : ''}`;
  return (
    <div className={`score ${tone} ${big ? 'big' : ''}`}>
      {label && <p className="scl">{label}{mark && <i className={mark}>{{ v: 'Vitória', e: 'Empate', d: 'Derrota' }[mark]}</i>}</p>}
      <div className="scb" role="img" aria-label={says}>
        {name(home)}{side(home)}<b>{score?.[0] ?? '-'}</b><b>{score?.[1] ?? '-'}</b>{side(away)}{name(away)}
      </div>
      {pens && <p className="scp">{pens[0]} x {pens[1]} nos pênaltis</p>}
    </div>
  );
}

/** Taça de lâminas douradas sobre a bola, desenhada para o jogo. */
export function Trophy({ className = '' }: { className?: string }) {
  const k = `tr${useId()}`;
  return (
    <svg className={`trophy ${className}`} viewBox="0 0 200 330" aria-hidden="true">
      <defs>
        <linearGradient id={`${k}a`} x1="0" x2="1"><stop offset="0" stopColor="#8a6420" /><stop offset=".35" stopColor="#fff0b4" /><stop offset=".6" stopColor="#d9a63c" /><stop offset="1" stopColor="#7a5417" /></linearGradient>
        <linearGradient id={`${k}b`} x1="0" x2="1"><stop offset="0" stopColor="#5d4013" /><stop offset=".5" stopColor="#c8932f" /><stop offset="1" stopColor="#f7dc8d" /></linearGradient>
        <radialGradient id={`${k}c`} cx="38%" cy="30%" r="75%"><stop offset="0" stopColor="#fff6cf" /><stop offset=".4" stopColor="#e0ab42" /><stop offset="1" stopColor="#5b3c10" /></radialGradient>
      </defs>
      <path d="M8 6 L30 0 C54 70 72 150 74 236 L60 246 C58 160 40 80 8 6 Z" fill={`url(#${k}a)`} /><path d="M192 6 L170 0 C146 70 128 150 126 236 L140 246 C142 160 160 80 192 6 Z" fill={`url(#${k}b)`} />
      <path d="M42 14 L74 20 C84 90 88 160 88 226 L77 230 C76 150 64 80 42 14 Z" fill={`url(#${k}b)`} /><path d="M158 14 L126 20 C116 90 112 160 112 226 L123 230 C124 150 136 80 158 14 Z" fill={`url(#${k}a)`} />
      <path d="M82 26 H118 C112 95 109 160 108 222 H92 C91 160 88 95 82 26 Z" fill={`url(#${k}a)`} />
      <circle cx="100" cy="246" r="38" fill={`url(#${k}c)`} />
      <path d="M100 228 L116 240 L110 258 H90 L84 240 Z M100 228 V209 M116 240 L135 233 M110 258 L121 275 M90 258 L79 275 M84 240 L65 233" fill="none" stroke="#5b3c10" strokeWidth="2.4" strokeOpacity=".75" />
      <path d="M52 270 H148 L156 322 C130 332 70 332 44 322 Z" fill={`url(#${k}a)`} /><path d="M52 270 C80 280 120 280 148 270 L149 277 C120 287 80 287 51 277 Z" fill="#fff" opacity=".35" />
      <rect x="72" y="292" width="56" height="20" rx="2" fill="#2b1d08" opacity=".55" />
    </svg>
  );
}

/** Marca da liga: a imagem que a pessoa carregou (chave "lnf" do pacote) ou só a taça do jogo. */
export function LeagueMark({ size = 64 }: { size?: number }) {
  const own = useCrests((s) => s.imgs.lnf);
  return own ? <img className="lmark" src={own.src} width={size} height={size} alt="Liga Nacional de Futsal" draggable={false} /> : <Trophy className="lmark" />;
}

/** Cartaz de semifinal, final e título. */
export function Poster({ clubs, word, over, under, tone = 'preto', children }: { clubs: string[]; word: string; over?: string; under?: string; tone?: 'preto' | 'laranja'; children?: ReactNode }) {
  return (
    <section className={`poster ${tone}`} style={{ '--n': word.length } as React.CSSProperties}>
      <svg className="plines" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {tone === 'laranja'
          ? Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12, r = 900, w = 0.055; return <path key={i} d={`M400 220 L${400 + r * Math.cos(a - w)} ${220 + r * Math.sin(a - w)} L${400 + r * Math.cos(a + w)} ${220 + r * Math.sin(a + w)} Z`} fill="#ffd98a" opacity=".13" />; })
          : <g fill="none" stroke="#d9b14a" strokeWidth="2" opacity=".5"><path d="M-160 500 L250 150 H550 L960 500 M400 150 V500" /><ellipse cx="400" cy="318" rx="150" ry="62" /><path d="M108 272 C250 262 300 380 90 500 M692 272 C550 262 500 380 710 500" /><path d="M250 150 V40 H550 V150 M250 40 L400 -20 L550 40" /></g>}
      </svg>
      {over && <p className="pover">{over}</p>}
      <div className={`pmid n${clubs.length}`}>{clubs[0] && <Crest id={clubs[0]} size={150} />}<Trophy />{clubs[1] && <Crest id={clubs[1]} size={150} />}</div>
      <h2 className="pword">{word}</h2>
      {under && <p className="punder">{under}</p>}
      {children}
    </section>
  );
}

/** Jogos de mata-mata que um clube já fez, na ordem. */
export const pathOf = (c: Career, id: string, comp: Fixture['comp']) => c.fixtures.filter((f) => f.comp === comp && f.stage !== 'fase' && f.stage !== 'final' && f.score && (f.home === id || f.away === id));
