import type { PlanData, StudyService } from '../../services/studyService.ts';

export function ActivityList({ data, date, svc, onChange }: { data: PlanData; date: string; svc: StudyService; onChange: () => void }) {
  const items = data.result.activities.filter((a) => a.date === date);
  const title = (id: string) => data.state.topics.find((t) => t.id === id)?.title ?? '';
  const run = (fn: () => Promise<void>) => () => { void fn().then(onChange); };
  if (!items.length) return <p className="mu">Nada programado para este dia.</p>;
  return (
    <div>
      {items.map((a) => (
        <div className="pr" key={a.key}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <b>{title(a.topicId)}</b>
            <small style={{ display: 'block' }}>{a.kind === 'new' ? 'Conteúdo novo' : 'Revisão'}{a.late ? ', atrasado' : ''}, {a.minutes} min</small>
          </div>
          {a.kind === 'new' ? (
            <button className="bt p" onClick={run(() => svc.completeTopic(a.topicId))}>Concluir</button>
          ) : (
            <div className="row">
              <button className="bt" onClick={run(() => svc.completeReview(a.topicId, 'bad'))}>Tive dificuldade</button>
              <button className="bt p" onClick={run(() => svc.completeReview(a.topicId, 'good'))}>Dominei</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
