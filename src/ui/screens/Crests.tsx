import { useRef, useState } from 'react';
import { CLUBS } from '../../data/clubs';
import { clearCrests, loadPack, setCrest, useCrests } from '../../store/crests';
import { useGame } from '../../store/game';
import { Crest, Modal } from '../kit';

export function Crests({ onClose }: { onClose: () => void }) {
  const say = useGame((s) => s.say), n = Object.keys(useCrests((s) => s.imgs)).length;
  const pack = useRef<HTMLInputElement>(null), one = useRef<HTMLInputElement>(null), club = useRef('');
  const [prog, setProg] = useState<[number, number] | null>(null), [note, setNote] = useState('');
  const takePack = async (f?: File) => {
    if (!f) return;
    setNote('');
    try {
      const r = await loadPack(f, (a, b) => setProg([a, b]));
      setNote(r.failed.length ? `${r.ok} escudos carregados. Não deu certo com: ${r.failed.join(', ')}. Confira a internet e carregue o pacote de novo.` : `${r.ok} escudos carregados.`);
    } catch (e) { setNote((e as Error).message); }
    setProg(null);
  };
  const takeOne = async (f?: File) => {
    if (!f) return;
    try { await setCrest(club.current, f); } catch { say('Não foi possível abrir essa imagem. Use PNG, JPG ou SVG.', true); }
  };
  return (
    <Modal title="Escudos" onClose={onClose} wide>
      <p>Toque em um clube para escolher a imagem, ou carregue um pacote com todos. As imagens ficam só neste aparelho.</p>
      <div className="row wrap">
        <button data-first="" className="cta" disabled={!!prog} onClick={() => pack.current!.click()}>{prog ? `Carregando ${prog[0]} de ${prog[1]}` : 'Carregar pacote'}</button>
        {n > 0 && <button className="btn" disabled={!!prog} onClick={() => void clearCrests().then(() => setNote('Os desenhos do jogo voltaram.'))}>Voltar aos desenhos do jogo</button>}
      </div>
      <p role="status" className="dim">{note}</p>
      <div className="clubs">{CLUBS.map((c) => <button key={c.id} className="clubt" disabled={!!prog} aria-label={`Trocar escudo do ${c.name}`} onClick={() => { club.current = c.id; one.current!.click(); }}><Crest id={c.id} size={52} /><b>{c.name}</b></button>)}</div>
      <input ref={pack} type="file" hidden onChange={(e) => { void takePack(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={one} type="file" accept="image/*" hidden onChange={(e) => { void takeOne(e.target.files?.[0]); e.target.value = ''; }} />
    </Modal>
  );
}
