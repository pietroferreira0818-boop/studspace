import { useEffect, useState } from 'react';
import type { StudyRepository } from '../../services/repositories/StudyRepository.ts';
import type { PlanData, StudyService } from '../../services/studyService.ts';
import { ActivityList } from '../planner/ActivityList.tsx';

interface Props { svc: StudyService; repo: StudyRepository; ver: number; today: string; bump: () => void; go: (p: 'plan') => void }

export function Dashboard({ svc, repo, ver, today, bump, go }: Props) {
  const [data, setData] = useState<PlanData | null>(null);
  useEffect(() => {
    void (async () => { const ex = (await repo.list('exams', { status: 'active' }))[0]; setData(ex ? await svc.plan(ex.id) : null); })();
  }, [ver, repo, svc]);
  const h = new Date().getHours();
  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <h1>{h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}</h1>
      {!data ? (
        <div className="cd mt">
          <h2>Por onde começar?</h2>
          <p className="mu mt2">Informe a data da prova e os assuntos. O StudySpace distribui o estudo e agenda as revisões.</p>
          <button className="bt p mt2" onClick={() => go('plan')}>Quero me preparar para uma prova</button>
        </div>
      ) : (
        <div className="cd mt">
          <div className="row sb2 wr"><h2>Hoje</h2><span className="ch">{data.exam.name}: faltam {data.indicators.daysLeft} dias</span></div>
          {data.result.warnings.map((w) => <div className="ex" key={w}>{w}</div>)}
          <div className="mt2"><ActivityList data={data} date={today} svc={svc} onChange={bump} /></div>
          <button className="bt mt2" onClick={() => go('plan')}>Ver plano completo</button>
        </div>
      )}
    </div>
  );
}
