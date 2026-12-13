import { useEffect, useState } from 'react';
import type { StudyRepository } from '../../services/repositories/StudyRepository.ts';
import type { PlanData, StudyService } from '../../services/studyService.ts';

type Prog = Awaited<ReturnType<StudyService['progress']>>;
const pct = (v: number | null) => (v === null ? 'sem dados' : Math.round(v * 100) + '%');

export function ProgressPage({ svc, repo, ver, go }: { svc: StudyService; repo: StudyRepository; ver: number; go: (p: 'prac') => void }) {
  const [p, setP] = useState<Prog | null>(null);
  const [plan, setPlan] = useState<PlanData | null>(null);
  useEffect(() => {
    void (async () => { setP(await svc.progress()); const ex = (await repo.list('exams', { status: 'active' }))[0]; setPlan(ex ? await svc.plan(ex.id) : null); })();
  }, [ver, repo, svc]);
  if (!p) return <h1>Meu progresso</h1>;
  if (p.events === 0 && !plan) return <div><h1>Meu progresso</h1><div className="cd mt" style={{ textAlign: 'center' }}><b>Ainda não há atividade registrada</b><p className="mu">Faça flashcards ou um simulado e seu progresso aparece aqui. Só entram dados registrados por você.</p><button className="bt p" onClick={() => go('prac')}>Ir para Praticar</button></div></div>;
  const stats: [string, string | number][] = [['Tempo registrado', p.minutes + ' min'], ['Flashcards revisados', p.flashcardsReviewed], ['Questões respondidas', p.quizAnswered], ['Acerto nos simulados', pct(p.quizAccuracy)]];
  return (
    <div>
      <h1>Meu progresso</h1>
      <p className="mu mt2">Somente dados que você registrou. Domínio (acertos) e cumprimento do plano são medidas diferentes.</p>
      <div className="g g4 mt">{stats.map(([l, v]) => <div className="cd" key={l}><small>{l}</small><b style={{ display: 'block', fontSize: 20 }}>{v}</b></div>)}</div>
      {plan && <div className="cd mt2"><h2>Plano: {plan.exam.name}</h2><p className="mu">Cumprimento do plano: {plan.indicators.activitiesDonePct}% das atividades concluídas. Assuntos estudados: {plan.indicators.topicsStudied} de {plan.state.topics.length}. Dias até a prova: {plan.indicators.daysLeft}.</p></div>}
      <div className="g g2 mt2">
        <div className="cd"><div className="row sb2"><h2>Assuntos dominados</h2><span className="ch ok">{p.mastered.length}</span></div>
          {p.mastered.length === 0 && <p className="mu mt2">Domínio exige ao menos 3 respostas com 80% de acerto.</p>}
          {p.mastered.map((t) => <div className="row sb2 mt2" key={t.topicId}><span>{t.title}</span><small>{pct(t.accuracy)}</small></div>)}</div>
        <div className="cd"><div className="row sb2"><h2>Precisam de reforço</h2><span className="ch wa">{p.needsWork.length}</span></div>
          {p.needsWork.length === 0 && <p className="mu mt2">Nenhum assunto abaixo de 60% de acerto.</p>}
          {p.needsWork.map((t) => <div className="row sb2 mt2" key={t.topicId}><span>{t.title}</span><small>{pct(t.accuracy)}</small></div>)}
          {p.needsWork.length > 0 && <button className="bt mt2" onClick={() => go('prac')}>Praticar</button>}</div>
      </div>
    </div>
  );
}
