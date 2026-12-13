import { useEffect, useState } from 'react';
import type { StudyRepository } from '../../services/repositories/StudyRepository.ts';
import type { StudyService } from '../../services/studyService.ts';
import type { Question, TopicRec } from '../../types/domain.ts';

type Due = Awaited<ReturnType<StudyService['dueCards']>>[number];
interface Props { svc: StudyService; repo: StudyRepository; ver: number; bump: () => void; go: (p: 'prog') => void }

export function PracticePage({ svc, repo, ver, bump, go }: Props) {
  const [tab, setTab] = useState<'fc' | 'qz'>('fc');
  const [topics, setTopics] = useState<TopicRec[]>([]);
  const [pick, setPick] = useState<string[]>([]); // vazio = todos
  useEffect(() => { void repo.list('topics').then(setTopics); }, [ver, repo]);
  if (topics.length === 0) return <div><h1>Praticar</h1><div className="cd mt" style={{ textAlign: 'center' }}><b>Nada para praticar ainda</b><p className="mu">Flashcards e simulados são ligados aos seus assuntos. Crie um assunto no Plano ou use os dados de exemplo.</p></div></div>;
  return (
    <div style={{ maxWidth: 680, margin: '0 auto' }}>
      <h1>Praticar</h1>
      <p className="mu mt2">Escolha assuntos (ou deixe vazio para todos).</p>
      <div className="row wr mt2" role="group" aria-label="Assuntos">
        {topics.map((t) => <button key={t.id} className={'ch' + (pick.includes(t.id) ? ' on' : '')} aria-pressed={pick.includes(t.id)} onClick={() => setPick((p) => (p.includes(t.id) ? p.filter((x) => x !== t.id) : [...p, t.id]))}>{t.title}</button>)}
      </div>
      <div className="seg mt" style={{ maxWidth: 320 }} role="group" aria-label="Tipo de prática">
        <button className={tab === 'fc' ? 'on' : ''} aria-pressed={tab === 'fc'} onClick={() => setTab('fc')}>Flashcards</button>
        <button className={tab === 'qz' ? 'on' : ''} aria-pressed={tab === 'qz'} onClick={() => setTab('qz')}>Simulado</button>
      </div>
      <div className="mt">{tab === 'fc' ? <Flash svc={svc} pick={pick} bump={bump} /> : <Quiz svc={svc} pick={pick.length ? pick : topics.map((t) => t.id)} bump={bump} go={go} />}</div>
    </div>
  );
}

function Flash({ svc, pick, bump }: { svc: StudyService; pick: string[]; bump: () => void }) {
  const [q, setQ] = useState<Due[] | null>(null);
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const [ok, setOk] = useState(0);
  const start = async () => { setQ(await svc.dueCards(pick)); setI(0); setFlip(false); setOk(0); };
  if (!q) return <div className="cd"><p className="mu">Cartões previstos para hoje.</p><button className="bt p mt2" onClick={() => void start()}>Começar sessão</button></div>;
  if (!q.length) return <div className="cd"><b>Nada para revisar hoje</b><p className="mu">Os cartões voltam nas datas agendadas. Escolha outros assuntos ou volte amanhã.</p><button className="bt mt2" onClick={() => setQ(null)}>Voltar</button></div>;
  if (i >= q.length) return <div className="cd" style={{ textAlign: 'center' }}><h2>Sessão concluída</h2><p className="mu mt2">Você já sabia {ok} de {q.length}. Registrado no progresso. Os não dominados voltam amanhã; os dominados, em 3 dias.</p><button className="bt p mt2" onClick={() => setQ(null)}>Nova sessão</button></div>;
  const c = q[i];
  const answer = async (known: boolean) => { await svc.answerCard(c.card.id, known); if (known) setOk((o) => o + 1); setFlip(false); setI(i + 1); bump(); };
  return (
    <div>
      <div className="row sb2"><small>Cartão {i + 1} de {q.length}, {c.topicTitle}</small><small>{ok} dominados</small></div>
      <div className="fc mt2" role="button" tabIndex={0} aria-label={flip ? 'Resposta: ' + c.card.back : 'Pergunta: ' + c.card.front + '. Pressione para virar'} onClick={() => setFlip(!flip)} onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && setFlip(!flip)}>
        <div className={'fi' + (flip ? ' f' : '')}><div className="fs"><small>Pergunta</small>{c.card.front}</div><div className="fs b"><small>Resposta</small>{c.card.back}</div></div>
      </div>
      <div className="row mt" style={{ justifyContent: 'center' }}>
        <button className="bt" onClick={() => void answer(false)}>Revisar depois</button>
        <button className="bt p" onClick={() => void answer(true)}>Já sei</button>
      </div>
    </div>
  );
}

function Quiz({ svc, pick, bump, go }: { svc: StudyService; pick: string[]; bump: () => void; go: (p: 'prog') => void }) {
  const [qs, setQs] = useState<Question[] | null>(null);
  const [sel, setSel] = useState<Record<string, number>>({});
  const [res, setRes] = useState<{ correct: number; total: number } | null>(null);
  const start = async () => { setQs(await svc.quizQuestions(pick)); setSel({}); setRes(null); };
  const finish = async () => {
    const by = new Map<string, { questionId: string; choice: number }[]>();
    for (const q of qs ?? []) if (sel[q.id] !== undefined) by.set(q.topicId, [...(by.get(q.topicId) ?? []), { questionId: q.id, choice: sel[q.id] }]);
    let correct = 0, total = 0;
    for (const [topicId, answers] of by) { const r = await svc.recordQuiz(topicId, answers); correct += r.correct; total += r.total; }
    setRes({ correct, total }); bump();
  };
  if (!qs) return <div className="cd"><p className="mu">Questões dos assuntos escolhidos. O resultado alimenta seu progresso e a prioridade do plano.</p><button className="bt p mt2" onClick={() => void start()}>Começar simulado</button></div>;
  if (!qs.length) return <div className="cd"><b>Sem questões para estes assuntos</b><button className="bt mt2" onClick={() => setQs(null)}>Voltar</button></div>;
  return (
    <div>
      {qs.map((q, n) => (
        <fieldset className="cd mt2" key={q.id} style={{ border: '1px solid var(--bd)' }} disabled={!!res}>
          <legend><b>{n + 1}. {q.prompt}</b></legend>
          {q.options.map((o, j) => <button key={j} className={'op' + (res ? (j === q.answer ? ' ok' : sel[q.id] === j ? ' bad' : '') : sel[q.id] === j ? ' s' : '')} aria-pressed={sel[q.id] === j} onClick={() => setSel({ ...sel, [q.id]: j })}>{o}</button>)}
          {res && <div className="ex"><b>{sel[q.id] === undefined ? 'Sem resposta. ' : sel[q.id] === q.answer ? 'Correto. ' : 'Incorreto. '}</b>{q.explanation}</div>}
        </fieldset>))}
      <div className="row mt2 wr">
        {res ? <><span className={'ch ' + (res.total && res.correct / res.total >= 0.6 ? 'ok' : 'wa')}>{res.correct} de {res.total} respondidas corretas</span><button className="bt p" onClick={() => go('prog')}>Ver progresso</button><button className="bt" onClick={() => setQs(null)}>Novo simulado</button></>
          : <button className="bt p" disabled={Object.keys(sel).length === 0} onClick={() => void finish()}>Corrigir simulado</button>}
      </div>
    </div>
  );
}
