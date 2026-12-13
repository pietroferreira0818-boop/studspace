import { useEffect, useState } from 'react';
import type { StudyRepository } from '../../services/repositories/StudyRepository.ts';
import type { TutorMode, TutorProvider } from '../../services/ai/TutorProvider.ts';
import type { Conversation } from '../../types/domain.ts';
import { askTutor } from './askTutor.ts';

const MODES: [TutorMode, string, string][] = [['professor', 'Professor', 'Explica passo a passo.'], ['socratic', 'Socrático', 'Guia você com perguntas.'], ['examiner', 'Examinador', 'Testa e corrige seu conhecimento.'], ['summarizer', 'Resumidor', 'Condensa o conteúdo em tópicos.']];
interface Props { repo: StudyRepository; provider: TutorProvider; notebookId?: string; ver: number; bump: () => void }

export function TutorChat({ repo, provider, notebookId, ver, bump }: Props) {
  const [mode, setMode] = useState<TutorMode>('professor');
  const [q, setQ] = useState('');
  const [conv, setConv] = useState<Conversation | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { void repo.list('conversations').then((l) => setConv(l.find((c) => c.notebookId === notebookId) ?? null)); }, [ver, notebookId, repo]);
  const send = async () => {
    if (!q.trim() || busy) return;
    setBusy(true); setErr('');
    try { setConv(await askTutor(repo, provider, { notebookId, mode, question: q.trim() })); setQ(''); bump(); }
    catch { setErr('Não foi possível obter a resposta. Tente novamente.'); }
    finally { setBusy(false); }
  };
  return (
    <div className="cd">
      <div className="row sb2 wr"><b>Tutor IA</b><span className="ch wa">Respostas simuladas</span></div>
      <div className="seg mt2" role="group" aria-label="Modo do tutor">
        {MODES.map(([k, l]) => <button key={k} className={mode === k ? 'on' : ''} aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>)}
      </div>
      <small style={{ display: 'block', marginTop: 6 }}>{MODES.find((m) => m[0] === mode)?.[2]}</small>
      <div className="msgs" aria-live="polite" style={{ maxHeight: 360 }}>
        {!conv?.messages.length && <p className="mu">Pergunte sobre {notebookId ? 'este caderno' : 'seus materiais'}. O tutor usa só as fontes marcadas.</p>}
        {conv?.messages.map((m, i) => (
          <div key={i} className={'m ' + (m.role === 'user' ? 'u' : 'a')}>
            {m.role === 'user' ? m.text : <p>{m.text}</p>}
            {m.sources.length > 0 && <div className="refs">{m.sources.map((s) => <span className="ch" key={s}>{s} (demonstrativa)</span>)}</div>}
          </div>))}
        {busy && <div className="m a"><p className="mu">Gerando resposta simulada...</p></div>}
      </div>
      {err && <p role="alert" style={{ color: 'var(--bad)' }}>{err}</p>}
      <div className="cb mt2">
        <input aria-label="Sua pergunta" placeholder="Digite sua dúvida" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void send()} />
        <button className="rb sd" aria-label="Enviar" disabled={busy} onClick={() => void send()}>➤</button>
      </div>
    </div>
  );
}
