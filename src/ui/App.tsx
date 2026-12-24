import { useCallback, useEffect } from 'react';
import { CLUB } from '../data/clubs';
import * as K from '../engine/career';
import { compName } from '../engine/season';
import { useGame, type Tab } from '../store/game';
import { Crest, Modal, day, money } from './kit';
import { useConsoleNav } from './nav';
import { Central } from './screens/Central';
import { Club } from './screens/Club';
import { Market } from './screens/Market';
import { NewCareer } from './screens/NewCareer';
import { Friendly, Pre } from './screens/Pre';
import { Season, SeasonOver } from './screens/Season';
import { Team } from './screens/Team';
import { Title } from './screens/Title';
import { MatchView } from './match/MatchView';

const TABS: [Tab, string][] = [['central', 'Central'], ['elenco', 'Elenco'], ['mercado', 'Transferências'], ['clube', 'Escritório'], ['temporada', 'Temporada']];

export function App() {
  const { screen, tab, setTab, go, career, toast, match } = useGame();
  const turn = useCallback((d: 1 | -1) => {
    const g = useGame.getState();
    if (g.screen !== 'hub' || document.querySelector('dialog[open]')) return;
    const i = TABS.findIndex((t) => t[0] === g.tab);
    g.setTab(TABS[(i + d + TABS.length) % TABS.length][0]);
  }, []);
  const back = useCallback(() => {
    const g = useGame.getState();
    if (g.screen === 'pre') g.go('hub'); else if (g.screen === 'nova' || g.screen === 'amistoso') g.go('titulo');
    else if (g.screen === 'hub') { if (g.tab !== 'central') g.setTab('central'); else g.go('titulo'); }
  }, []);
  useConsoleNav(turn, back);
  // botão voltar do Android: segue o mesmo caminho do Esc
  useEffect(() => {
    history.pushState(null, '');
    const pop = () => { history.pushState(null, ''); const d = document.querySelector<HTMLElement>('dialog[open] .x'); if (d) d.click(); else back(); };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, [back]);
  useEffect(() => { document.querySelector('main')?.scrollTo(0, 0); }, [tab, screen]);

  const club = career ? CLUB[career.clubId] : undefined;
  return (
    <div className="app" style={club && (screen === 'hub' || screen === 'pre') ? ({ '--club': club.c[0], '--club2': club.c[1] } as React.CSSProperties) : undefined}>
      {screen === 'titulo' && <Title />}
      {screen === 'nova' && <NewCareer />}
      {screen === 'amistoso' && <Friendly />}
      {screen === 'pre' && career && <Pre />}
      {screen === 'partida' && match && <MatchView key={match.fixture?.id ?? 'amistoso'} />}
      {screen === 'hub' && career && club && (
        <>
          <Backdrop />
          <header className="top">
            <button className="id" onClick={() => go('titulo')} aria-label="Voltar ao menu inicial">
              <Crest id={club.id} size={52} /><span><b>{club.name}</b><small>{career.coach}</small></span>
            </button>
            <nav className="tabs" aria-label="Áreas da carreira">
              {TABS.map(([t, n]) => <button key={t} className={t === tab ? 'on' : ''} aria-current={t === tab ? 'page' : undefined} onClick={() => setTab(t)}><TabIcon t={t} /><span>{n}</span>{t === 'mercado' && career.offers.length > 0 && <i className="dot">{career.offers.length}</i>}</button>)}
            </nav>
            <div className="cash"><b>{money(career.money)}</b><small>{day(K.today(career), { day: '2-digit', month: 'short', year: 'numeric' })}</small></div>
          </header>
          <main>
            {tab === 'central' && <Central />}{tab === 'elenco' && <Team />}{tab === 'mercado' && <Market />}{tab === 'clube' && <Club />}{tab === 'temporada' && <Season />}
          </main>
          <footer className="hints"><span><kbd>Q</kbd><kbd>E</kbd>Trocar de área</span><span><kbd>Setas</kbd>Navegar</span><span><kbd>Enter</kbd>Confirmar</span><span><kbd>Esc</kbd>Voltar</span></footer>
          {career.seasonOver ? <SeasonOver /> : career.press && tab === 'central' && <Press />}
        </>
      )}
      {toast && <div key={toast.n} className={`toast ${toast.bad ? 'bad' : ''}`} role="status">{toast.text}</div>}
    </div>
  );
}

/** Fundo: as linhas da quadra em perspectiva, iluminadas na cor do clube. */
export function Backdrop() {
  return (
    <svg className="bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs><radialGradient id="glow" cx="50%" cy="100%" r="85%"><stop offset="0" stopColor="var(--club)" stopOpacity=".5" /><stop offset="1" stopColor="var(--club)" stopOpacity="0" /></radialGradient></defs>
      <rect width="1600" height="900" fill="url(#glow)" />
      <g fill="none" stroke="#fff" strokeOpacity=".09" strokeWidth="5"><path d="M-300 900 L420 470 H1180 L1900 900" /><path d="M800 470 V900" /><ellipse cx="800" cy="668" rx="250" ry="86" /><path d="M170 620 C420 610 520 740 270 900" /><path d="M1430 620 C1180 610 1080 740 1330 900" /></g>
    </svg>
  );
}
function TabIcon({ t }: { t: Tab }) {
  const d: Record<Tab, string> = { central: 'M4 11 L12 4 L20 11 V20 H14 V14 H10 V20 H4 Z', elenco: 'M8 4 L4 7 L6 11 L8 10 V20 H16 V10 L18 11 L20 7 L16 4 C15 7 9 7 8 4 Z', mercado: 'M4 8 H17 L13 4 M20 16 H7 L11 20', clube: 'M4 20 V8 L12 4 L20 8 V20 M9 20 V13 H15 V20', temporada: 'M7 4 H17 V10 A5 5 0 0 1 7 10 Z M12 15 V19 M8 20 H16 M7 6 H4 C4 9 5 10 7 10 M17 6 H20 C20 9 19 10 17 10' };
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d[t]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" /></svg>;
}
function Press() {
  const { career, act } = useGame();
  const p = career!.press!;
  const last = [...career!.fixtures].reverse().find((f) => f.score && (f.home === career!.clubId || f.away === career!.clubId));
  return (
    <Modal title="Entrevista na beira da quadra">
      <p className="lead">“{p.q}”</p>{last && <p className="dim">Depois do jogo da {compName(last)}.</p>}
      <div className="stack">{(['grupo', 'ambicao', 'cobranca'] as const).map((t, i) => <button key={t} data-first={i ? undefined : ''} className="opt" onClick={() => act((c) => K.answerPress(c, t))}><b>{K.TONES[p.ctx][t]}</b><small>{K.TONE_FX[t]}</small></button>)}</div>
    </Modal>
  );
}
